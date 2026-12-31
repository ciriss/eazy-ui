#!/usr/bin/env node
/**
 * eazy-ui visual verifier — real Chrome through `playwright-core`, no bundled
 * browser download. It serves the production build from `dist/` with a local
 * node:http static server and drives the Component Studio at the two viewports
 * the repo contract requires: desktop 1440x900 and mobile 375x812.
 *
 * What it proves (machine-readable results in artifacts/verify/summary.json):
 *   A. every registry primitive's Stage route at both viewports: no page-level
 *      horizontal overflow, no console/page errors, no unexpected failed
 *      requests, screenshot captured;
 *   B. Spec view at both viewports: one [data-spec-section] per registry id,
 *      same order as the registry, no overflow/errors, screenshot;
 *   C. six-state inspector click-through for every registry primitive: each
 *      non-default state must change the Stage DOM signature and all six
 *      signatures must be distinct. `command-palette` is the single documented
 *      allowlist (its Stage specimen is a launcher trigger, not the overlay);
 *   D. app keyboard probes: Cmd/Ctrl+K opens the palette, Esc closes it and
 *      returns focus, `[`/`]` cycle the primitive, `\` switches to Compose;
 *   E. reduced motion through both paths — emulated OS
 *      `prefers-reduced-motion: reduce` and the Studio "Motion" toggle — with
 *      `.btn` transition-duration and `.animate-spin` animation-duration both
 *      at or below 0.02s, screenshots, and a non-reduced baseline proving the
 *      assertion is meaningful;
 *   F. Compose view at both viewports: no overflow/errors, screenshot;
 *   G. Stage DOM geometry: compact badge/icon centering, selected/current/error
 *      hover paint, clipped interactive controls, and enabled controls nested
 *      inside aria-disabled ancestors. Light-theme six-state coverage includes
 *      every registered component.
 *
 * Registry counts are intentionally derived from the `STUDIO_PRIMITIVES` array:
 * no route/spec/state/screenshot count is hardcoded, so a correctly wired new
 * primitive keeps this verifier green.
 *
 * Console diagnostics: failed requests are tracked by URL. Only `favicon.ico`
 * is benign; any other failed request, console error or page error is a check
 * failure.
 *
 * Usage:
 *   npm run build && node scripts/verify-visual.mjs
 *   node scripts/verify-visual.mjs --views=desktop        # debug: one viewport
 *   node scripts/verify-visual.mjs --ids=progress,tabs    # debug: one subset
 *   node scripts/verify-visual.mjs --out=artifacts/verify-debug
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createStaticServer } from './verify/static-server.mjs';
import { readLibrarySections, readStudioPrimitives } from './verify/studio-source.mjs';
import {
  CHROME_CANDIDATES,
  DEFAULT_CHROME_ARGS as CHROME_ARGS,
  chunkItems,
  defaultConcurrency,
  resolveChromePath,
} from './verify/browser.mjs';

const require = createRequire(import.meta.url);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..');
const DIST_DIR = path.join(REPO_ROOT, 'dist');

const VIEWPORTS = [
  { id: 'desktop', width: 1440, height: 900, isMobile: false, hasTouch: false },
  { id: 'mobile', width: 375, height: 812, isMobile: true, hasTouch: true },
];
const CONTROL_VIEWPORT = VIEWPORTS[0];

/**
 * The studio ships two themes. The verifier runs the full matrix in both unless
 * `--themes=` narrows it; check ids carry the theme so summary.json stays traceable.
 */
const THEMES = [
  { id: 'dark', label: 'Graphite' },
  { id: 'light', label: 'Ice' },
];

const CENTER_TOLERANCE_X_PX = 2;
const CENTER_TOLERANCE_Y_PX = 3;
const CLIP_TOLERANCE_PX = 2;

/** Forced-state presets exposed by the workbench bar (`STATE_OPTIONS` in App.tsx). */
const INTERACTIVE_STATES = [
  { id: 'default', label: 'Live' },
  { id: 'hover', label: 'Hover' },
  { id: 'focus-visible', label: 'Focus' },
  { id: 'active', label: 'Active' },
  { id: 'loading', label: 'Loading' },
  { id: 'disabled', label: 'Disabled' },
];

/**
 * Documented exception to check C — exactly one primitive.
 * `command-palette`'s Stage specimen is a launcher trigger (the search field that
 * opens the palette), not the overlay itself: the overlay is a portal rendered by
 * the shell's ⌘K flow, so no forced state can meaningfully restyle this specimen.
 * The six-state DOM signature is therefore expected to stay identical here.
 */
const STATE_ALLOWLIST = new Map([
  [
    'command-palette',
    'Stage specimen is the launcher trigger, not the ⌘K overlay (portal rendered by the shell), so forced states cannot restyle it',
  ],
]);

/** Visual-fidelity allowlist (kept separate from the state-distinctness allowlist). */
const STATE_VISUAL_ALLOWLIST = new Map([
  [
    'tooltip',
    'tooltip overlay renders in a body-level portal outside the stage scope; its DOM/portal reaction is covered by the state signature check',
  ],
]);

const STATE_PRESET_GROUP = '[role="group"][aria-label="Component interactive state preset"]';
const OVERFLOW_TOLERANCE_PX = 1;
const REDUCED_MOTION_MAX_SECONDS = 0.02;
const MIN_SCREENSHOT_BYTES = 1024;

/**
 * Failed requests that are environmental rather than product defects.
 */
const BENIGN_RESOURCE_PATTERNS = [
  // Browser/CI default favicon probe; the app ships an inline data-URL icon.
  /\/favicon\.ico(?:$|\?)/,
];



/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

function truncate(value, maxLength) {
  const text = String(value ?? '');
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function toRepoRelative(absolutePath) {
  return path.relative(REPO_ROOT, absolutePath).split(path.sep).join('/');
}

function readGitState() {
  try {
    const head = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).trim();
    const fullHead = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).trim();
    const status = execFileSync('git', ['status', '--porcelain'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);
    return { head, fullHead, dirty: status.length > 0, status: status.slice(0, 60) };
  } catch (error) {
    return {
      head: 'unknown',
      fullHead: 'unknown',
      dirty: null,
      status: [],
      error: truncate(error instanceof Error ? error.message : error, 300),
    };
  }
}

function readPlaywrightCoreVersion() {
  try {
    return require('playwright-core/package.json').version;
  } catch {
    return 'unknown';
  }
}


function parseArguments(argv) {
  const options = {
    outDir: 'artifacts/verify',
    views: null,
    ids: null,
    themes: null,
    sections: null,
  };
  for (const argument of argv) {
    if (argument === '--help' || argument === '-h') {
      options.help = true;
    } else if (argument.startsWith('--out=')) {
      options.outDir = argument.slice('--out='.length);
    } else if (argument.startsWith('--views=')) {
      options.views = argument
        .slice('--views='.length)
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
    } else if (argument.startsWith('--ids=')) {
      options.ids = argument
        .slice('--ids='.length)
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
    } else if (argument.startsWith('--themes=')) {
      options.themes = argument
        .slice('--themes='.length)
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
    } else if (argument.startsWith('--sections=')) {
      options.sections = argument
        .slice('--sections='.length)
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
    } else {
      throw new Error(`Unknown argument: ${argument} (see --help)`);
    }
  }
  return options;
}

/** Parse a computed CSS time list ("140ms, 130ms" / "1e-05s") to its largest value in seconds. */
function parseTimeListSeconds(value) {
  if (!value) return 0;
  let maximum = 0;
  for (const part of String(value).split(',')) {
    const match = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(ms|s)\s*$/i.exec(part);
    if (!match) continue;
    const amount = Number(match[1]);
    const seconds = match[2].toLowerCase() === 'ms' ? amount / 1000 : amount;
    if (Number.isFinite(seconds)) maximum = Math.max(maximum, seconds);
  }
  return maximum;
}

function maxDurationSeconds(samples, property) {
  let maximum = 0;
  for (const sample of samples) {
    maximum = Math.max(maximum, parseTimeListSeconds(sample[property]));
  }
  return maximum;
}

/* ------------------------------------------------------------------ */
/* Diagnostics: console errors, page errors, failed requests           */
/* ------------------------------------------------------------------ */

function isBenignResourceUrl(url) {
  if (!url) return false;
  return BENIGN_RESOURCE_PATTERNS.some((pattern) => pattern.test(url));
}

function describeIssues(diagnostics) {
  const parts = [];
  for (const entry of diagnostics.consoleErrors.slice(0, 2)) {
    parts.push(`console error: ${truncate(entry.text, 160)}${entry.url ? ` (${entry.url})` : ''}`);
  }
  for (const entry of diagnostics.pageErrors.slice(0, 2)) {
    parts.push(`page error: ${truncate(entry.text, 160)}`);
  }
  for (const entry of diagnostics.failedResponses.slice(0, 3)) {
    parts.push(`HTTP ${entry.status}: ${entry.url}`);
  }
  for (const entry of diagnostics.failedRequests.slice(0, 2)) {
    parts.push(`failed request: ${entry.url} (${entry.error})`);
  }
  return parts.join(' | ');
}

function diagnosticsCounts(diagnostics) {
  return {
    consoleErrors: diagnostics.consoleErrors.length,
    pageErrors: diagnostics.pageErrors.length,
    failedResponses: diagnostics.failedResponses.length,
    failedRequests: diagnostics.failedRequests.length,
    ignoredBenignRequests: diagnostics.ignored.length,
  };
}

function diagnosticsSummary(diagnostics) {
  return [
    `consoleErrors=${diagnostics.consoleErrors.length}`,
    `pageErrors=${diagnostics.pageErrors.length}`,
    `failedResponses=${diagnostics.failedResponses.length}`,
    `failedRequests=${diagnostics.failedRequests.length}`,
    `ignoredBenignRequests=${diagnostics.ignored.length}`,
  ].join(', ');
}

/**
 * Attaches listeners once per page. `take()` returns the unexamined slice since
 * the previous take, with benign resource failures separated from real failures.
 */
function attachDiagnostics(page) {
  const raw = {
    consoleErrors: [],
    pageErrors: [],
    failedResponses: [],
    failedRequests: [],
    finishedUrls: new Set(),
  };

  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    let url = '';
    try {
      url = message.location()?.url ?? '';
    } catch {
      url = '';
    }
    raw.consoleErrors.push({ text: message.text(), url });
  });
  page.on('pageerror', (error) => {
    raw.pageErrors.push({
      text: error.message,
      stack: truncate((error.stack ?? '').split('\n').slice(0, 3).join(' | '), 400),
    });
  });
  page.on('response', (response) => {
    if (response.status() >= 400) {
      raw.failedResponses.push({ url: response.url(), status: response.status() });
    }
  });
  page.on('requestfailed', (request) => {
    raw.failedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText ?? 'request failed',
    });
  });
  page.on('requestfinished', (request) => {
    raw.finishedUrls.add(request.url());
  });

  const evaluateSnapshot = (snapshot) => {
    const ignored = [];
    const consoleErrors = [];
    for (const entry of snapshot.consoleErrors) {
      if (isBenignResourceUrl(entry.url) || isBenignResourceUrl(entry.text)) {
        ignored.push(entry.url || truncate(entry.text, 120));
        continue;
      }
      consoleErrors.push(entry);
    }
    const failedResponses = [];
    for (const entry of snapshot.failedResponses) {
      if (isBenignResourceUrl(entry.url)) {
        ignored.push(`HTTP ${entry.status} ${entry.url}`);
        continue;
      }
      failedResponses.push(entry);
    }
    const failedRequests = [];
    for (const entry of snapshot.failedRequests) {
      if (isBenignResourceUrl(entry.url)) {
        ignored.push(entry.url);
        continue;
      }
      // Intentional reloads and hash navigations cancel in-flight lazy chunks.
      // If the same URL later finishes, the abort is not a missing asset.
      if (entry.error === 'net::ERR_ABORTED' && raw.finishedUrls.has(entry.url)) {
        ignored.push(`${entry.url} (aborted, later loaded)`);
        continue;
      }
      failedRequests.push(entry);
    }

    // Chromium surfaces resource load failures as console errors with the failing
    // URL attached as the message location. If that location is missing, only
    // correlate a bare "Failed to load resource" with benign failures observed in
    // the same window; any non-benign failure keeps the console error fatal.
    const hasNonBenignFailure = failedResponses.length > 0 || failedRequests.length > 0;
    const hasBenignFailure = ignored.length > 0;
    const attributedConsoleErrors = [];
    for (const entry of consoleErrors) {
      const isBareResourceFailure = !entry.url && /failed to load resource/i.test(entry.text);
      if (isBareResourceFailure && hasBenignFailure && !hasNonBenignFailure) {
        ignored.push(`unattributed console error matched a benign resource failure: ${truncate(entry.text, 120)}`);
        continue;
      }
      attributedConsoleErrors.push(entry);
    }

    return {
      consoleErrors: attributedConsoleErrors,
      pageErrors: snapshot.pageErrors,
      failedResponses,
      failedRequests,
      ignored,
      issueCount:
        attributedConsoleErrors.length +
        snapshot.pageErrors.length +
        failedResponses.length +
        failedRequests.length,
    };
  };

  return {
    take() {
      const snapshot = {
        consoleErrors: raw.consoleErrors.splice(0),
        pageErrors: raw.pageErrors.splice(0),
        failedResponses: raw.failedResponses.splice(0),
        failedRequests: raw.failedRequests.splice(0),
      };
      return evaluateSnapshot(snapshot);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Page helpers                                                        */
/* ------------------------------------------------------------------ */

const settle = (page, milliseconds = 90) =>
  page.evaluate(
    (delay) =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setTimeout(resolve, delay);
          });
        });
      }),
    milliseconds,
  );

async function setStudioRoute(page, { component, item, section = 'components', view }) {
  const targetItem = item ?? component;
  const nextHash =
    view === 'library'
      ? '#view=library'
      : `#section=${section}&item=${targetItem}&view=${view}`;
  await page.evaluate((hash) => {
    if (window.location.hash !== hash) window.location.hash = hash;
  }, nextHash);
}

async function waitForRoute(
  page,
  { component, item, section = 'components', view, sectionCount = null },
) {
  const expectedItem = item ?? component;
  await page.waitForFunction(
    ({ expectedSection, expectedItemId, expectedView, expectedSections }) => {
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const sectionParam =
        params.get('section') ?? (params.get('component') ? 'components' : null);
      const itemParam = params.get('item') ?? params.get('component');
      if (sectionParam !== expectedSection) return false;
      if (itemParam !== expectedItemId) return false;
      if (expectedView === 'stage') {
        return (
          document.querySelector(`[data-stage-component="${expectedItemId}"]`) !== null ||
          document.querySelector(`[data-plate="${expectedItemId}"]`) !== null
        );
      }
      if (expectedView === 'spec') {
        const sections = [...document.querySelectorAll('[data-spec-section]')];
        return (
          expectedSections !== null &&
          sections.length === expectedSections &&
          (sections.length !== 1 ||
            sections[0].getAttribute('data-spec-section') === expectedItemId)
        );
      }
      if (expectedView === 'composed') {
        return document.body.innerText.includes('App Launch Teaser');
      }
      return false;
    },
    {
      expectedSection: section,
      expectedItemId: expectedItem,
      expectedView: view,
      expectedSections: sectionCount,
    },
    { timeout: 15000 },
  );
}

async function measureOverflow(page) {
  return page.evaluate(() => {
    const documentElement = document.documentElement;
    const body = document.body;
    const innerWidth = window.innerWidth;
    const scrollWidth = documentElement.scrollWidth;
    return {
      innerWidth,
      scrollWidth,
      overflowPx: Math.max(0, scrollWidth - innerWidth),
      bodyScrollWidth: body ? body.scrollWidth : null,
      viewportHeight: window.innerHeight,
      documentHeight: documentElement.scrollHeight,
    };
  });
}

async function captureScreenshot(page, absolutePath) {
  await fs.promises.mkdir(path.dirname(absolutePath), { recursive: true });
  await page.screenshot({ path: absolutePath });
  const stats = await fs.promises.stat(absolutePath);
  return stats.size;
}

async function selectForcedState(page, label) {
  const group = page.locator(STATE_PRESET_GROUP).first();
  await group.waitFor({ state: 'visible', timeout: 10000 });
  await group.getByRole('button', { name: label, exact: true }).click({ timeout: 10000 });
  await page.waitForFunction(
    (stateLabel) => {
      const groups = document.querySelectorAll(
        '[role="group"][aria-label="Component interactive state preset"]',
      );
      for (const groupElement of groups) {
        for (const candidate of groupElement.querySelectorAll('button')) {
          if (candidate.textContent?.trim() === stateLabel) {
            return candidate.getAttribute('aria-pressed') === 'true';
          }
        }
      }
      return false;
    },
    label,
    { timeout: 5000 },
  );
}

/**
 * SHA-256 of the Stage subtree with inline `style` and generated `id` attributes
 * stripped (framer-motion writes per-frame transforms/paths without any semantic
 * meaning for a state signature). Attributes — data-state, data-forced-state,
 * aria-*, class, disabled, text — are kept, so a real state response always moves
 * the signature.
 */
async function captureStageSignature(page) {
  return page.evaluate(async () => {
    const root = document.querySelector('[data-stage-component]');
    if (!root) return { ok: false, reason: 'no [data-stage-component] root found' };

    const normalize = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        return (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const element = node;
      const attributes = [...element.attributes]
        .filter((attribute) => attribute.name !== 'style' && attribute.name !== 'id')
        .map((attribute) => `${attribute.name}=${attribute.value}`)
        .sort();
      let output = `<${element.tagName.toLowerCase()} ${attributes.join(' ')}>`;
      for (const child of element.childNodes) output += normalize(child);
      return `${output}</${element.tagName.toLowerCase()}>`;
    };

    const serialized = normalize(root);
    let digest = '';
    if (globalThis.crypto?.subtle) {
      const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
      digest = [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    } else {
      let hash = 2166136261;
      for (let index = 0; index < serialized.length; index += 1) {
        hash ^= serialized.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
      }
      digest = (hash >>> 0).toString(16).padStart(8, '0');
    }

    const stateHints = [root, ...root.querySelectorAll('*')]
      .filter(
        (element) =>
          element.hasAttribute('data-state') ||
          element.hasAttribute('data-forced-state') ||
          element.hasAttribute('aria-busy') ||
          element.hasAttribute('disabled'),
      )
      .slice(0, 12)
      .map(
        (element) =>
          `${element.tagName.toLowerCase()}: state=${element.getAttribute('data-state') ?? ''} forced=${element.getAttribute('data-forced-state') ?? ''} busy=${element.getAttribute('aria-busy') ?? ''}`,
      );

    return { ok: true, digest, length: serialized.length, stateHints };
  });
}

async function waitForElementCount(page, selector, minimum, timeout = 4000) {
  await page
    .waitForFunction(
      ({ targetSelector, targetMinimum }) => document.querySelectorAll(targetSelector).length >= targetMinimum,
      { targetSelector: selector, targetMinimum: minimum },
      { timeout },
    )
    .catch(() => {});
  return page.evaluate((targetSelector) => document.querySelectorAll(targetSelector).length, selector);
}

async function measureMotion(page, selector, properties) {
  return page.evaluate(
    ({ targetSelector, targetProperties }) => {
      const nodes = [...document.querySelectorAll(targetSelector)];
      const samples = nodes.slice(0, 8).map((node) => {
        const style = getComputedStyle(node);
        const values = {};
        for (const property of targetProperties) {
          values[property] = style.getPropertyValue(property);
        }
        return values;
      });
      return { count: nodes.length, samples };
    },
    { targetSelector: selector, targetProperties: properties },
  );
}

async function openStudioPage({
  browser,
  origin,
  viewport,
  initialId,
  theme = 'dark',
  section = 'components',
}) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    isMobile: viewport.isMobile,
    hasTouch: viewport.hasTouch,
    deviceScaleFactor: 1,
    colorScheme: theme,
  });
  await context.addInitScript(
    ({ nextTheme }) => {
      try {
        window.localStorage.setItem('eazy-ui.theme', nextTheme);
      } catch {
        // storage may be unavailable; the data-theme attribute still resolves
      }
    },
    { nextTheme: theme },
  );
  const page = await context.newPage();
  const diagnostics = attachDiagnostics(page);
  await page.goto(`${origin}/#section=${section}&item=${initialId}&view=stage`, {
    waitUntil: 'domcontentloaded',
    timeout: 20000,
  });
  await waitForRoute(page, { section, item: initialId, view: 'stage' });
  await page.evaluate(() => {
    const theme = document.documentElement.dataset.theme ?? '';
    if (theme) return theme;
    return 'dark';
  });
  await page.evaluate(() =>
    document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true,
  );
  await settle(page, 120);
  return { context, page, diagnostics };
}

/* ------------------------------------------------------------------ */
/* Check report                                                        */
/* ------------------------------------------------------------------ */

class CheckReport {
  constructor() {
    this.checks = [];
  }

  add(check) {
    const normalized = {
      id: check.id,
      group: check.group ?? '',
      pass: Boolean(check.pass),
      detail: check.detail ?? '',
      counts: check.counts ?? {},
      artifacts: check.artifacts ?? [],
      ...(check.measurements ? { measurements: check.measurements } : {}),
    };
    this.checks.push(normalized);
    const label = normalized.pass ? 'PASS' : 'FAIL';
    const detail = normalized.detail ? `  ${normalized.detail}` : '';
    console.log(`${label}  ${normalized.id}${detail}`);
    return normalized;
  }

  get failures() {
    return this.checks.filter((check) => !check.pass);
  }
}

class BufferedReport {
  constructor() {
    this.checks = [];
  }

  add(check) {
    this.checks.push(check);
    return check;
  }

  flushInto(target) {
    for (const check of this.checks) target.add(check);
  }
}

/* ------------------------------------------------------------------ */
/* Check A/B/F: static server contract                                 */
/* ------------------------------------------------------------------ */

async function runStaticServerContractChecks({ origin, report }) {
  const request = async (pathname) => {
    const response = await fetch(`${origin}${pathname}`);
    return {
      status: response.status,
      contentType: response.headers.get('content-type') ?? '',
      body: await response.text(),
    };
  };

  const assetsDir = path.join(DIST_DIR, 'assets');
  const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
  const javascriptAsset = assetFiles.find((file) => file.endsWith('.js')) ?? null;
  const styleAsset = assetFiles.find((file) => file.endsWith('.css')) ?? null;

  const index = await request('/');
  const spaFallback = await request('/some/spa/route');
  const missingAsset = await request('/assets/definitely-missing-hashed-asset.js');
  const traversal = await request('/..%2Fpackage.json');
  const javascript = javascriptAsset ? await request(`/assets/${javascriptAsset}`) : null;
  const stylesheet = styleAsset ? await request(`/assets/${styleAsset}`) : null;

  const problems = [];
  if (index.status !== 200 || !index.contentType.includes('text/html') || !index.body.includes('id="root"')) {
    problems.push('GET / did not serve the SPA index.html');
  }
  if (spaFallback.status !== 200 || !spaFallback.contentType.includes('text/html')) {
    problems.push(`SPA fallback for an extensionless route returned ${spaFallback.status}`);
  }
  if (missingAsset.status !== 404) {
    problems.push(`missing hashed asset returned ${missingAsset.status} instead of 404`);
  }
  if (traversal.status !== 403) {
    problems.push(`path traversal returned ${traversal.status} instead of 403`);
  }
  if (!javascriptAsset) problems.push('no built .js asset found in dist/assets');
  if (!styleAsset) problems.push('no built .css asset found in dist/assets');
  if (javascript && (javascript.status !== 200 || !/javascript/.test(javascript.contentType))) {
    problems.push(`built JS asset was served as "${javascript.contentType}"`);
  }
  if (stylesheet && (stylesheet.status !== 200 || !stylesheet.contentType.includes('text/css'))) {
    problems.push(`built CSS asset was served as "${stylesheet.contentType}"`);
  }

  report.add({
    id: 'server:contract',
    group: 'preflight',
    pass: problems.length === 0,
    detail:
      problems.length === 0
        ? 'SPA fallback, MIME types, missing-asset 404, traversal 403 and built asset MIME types behave as required'
        : problems.join('; '),
    counts: {
      indexStatus: index.status,
      spaFallbackStatus: spaFallback.status,
      missingAssetStatus: missingAsset.status,
      traversalStatus: traversal.status,
      javascriptAsset,
      styleAsset,
    },
    artifacts: [],
  });
}

async function inspectStageGeometry(page) {
  return page.evaluate(
    ({ centerX, centerY, clipTol }) => {
      const stage = document.querySelector('[data-stage-component], [data-plate]');
      if (!(stage instanceof HTMLElement)) {
        return { ok: false, failures: ['stage root missing'], counts: {} };
      }
      const failures = [];
      const visible = (el) => {
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return (
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          Number(style.opacity) > 0.01 &&
          rect.width > 0 &&
          rect.height > 0
        );
      };

      let centered = 0;
      const measureCenter = (boxRect, contentRect, label) => {
        const dx = Math.abs(contentRect.left + contentRect.width / 2 - (boxRect.left + boxRect.width / 2));
        const dy = Math.abs(contentRect.top + contentRect.height / 2 - (boxRect.top + boxRect.height / 2));
        centered += 1;
        if (dx > centerX || dy > centerY) {
          failures.push(`badge/icon center drift ${dx.toFixed(1)}x${dy.toFixed(1)}px on ${label}`);
        }
      };
      for (const box of stage.querySelectorAll('*')) {
        if (!(box instanceof HTMLElement) || !visible(box)) continue;
        const rect = box.getBoundingClientRect();
        const size = Math.min(rect.width, rect.height);
        const ratio = rect.width / Math.max(rect.height, 0.01);
        if (size < 16 || size > 44 || ratio < 0.82 || ratio > 1.22) continue;
        const kids = [...box.children].filter((child) => child instanceof Element && visible(child));
        const text = (box.textContent ?? '').trim();
        const label = box.className || box.tagName;
        if (kids.length === 1) {
          const child = kids[0];
          const isSvg = child.tagName.toLowerCase() === 'svg' || Boolean(child.querySelector('svg'));
          const shortText = text.length > 0 && text.length <= 3;
          if (!isSvg && !shortText) continue;
          measureCenter(rect, child.getBoundingClientRect(), label);
          continue;
        }
        // Pure-text digit badges (Stepper marks) have no element children.
        // Axis labels such as heatmap weekdays are short text too, so only
        // measure boxes that actually center their content.
        if (kids.length === 0 && text.length >= 1 && text.length <= 2) {
          const style = window.getComputedStyle(box);
          const centersContent =
            style.display.includes('flex') ||
            style.display.includes('grid') ||
            style.textAlign === 'center' ||
            style.placeItems.includes('center') ||
            style.justifyItems === 'center';
          if (!centersContent) continue;
          const range = document.createRange();
          range.selectNodeContents(box);
          const textRect = range.getBoundingClientRect();
          if (textRect.width > 0 && textRect.height > 0) measureCenter(rect, textRect, label);
        }
      }

      const controlSelector =
        'button, a[href], input, select, textarea, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="option"]';
      let controls = 0;
      for (const control of stage.querySelectorAll(controlSelector)) {
        if (!(control instanceof HTMLElement) || !visible(control)) continue;
        const disabled =
          control.disabled === true ||
          control.getAttribute('aria-disabled') === 'true' ||
          control.closest('[disabled], [aria-disabled="true"]') !== control &&
            Boolean(control.closest('[aria-disabled="true"]'));
        const ancestorDisabled = control.parentElement?.closest('[aria-disabled="true"]');
        if (ancestorDisabled && control.disabled !== true && control.getAttribute('aria-disabled') !== 'true') {
          failures.push(
            `enabled control nested in aria-disabled ancestor: ${(control.getAttribute('aria-label') || control.textContent || control.tagName).trim().slice(0, 40)}`,
          );
        }
        if (control.disabled === true || control.getAttribute('aria-disabled') === 'true') continue;
        controls += 1;
        const rect = control.getBoundingClientRect();
        let ancestor = control.parentElement;
        let scrollableX = false;
        let scrollableY = false;
        while (ancestor && ancestor !== stage.parentElement) {
          const style = window.getComputedStyle(ancestor);
          if (style.overflowX === 'auto' || style.overflowX === 'scroll') scrollableX = true;
          if (style.overflowY === 'auto' || style.overflowY === 'scroll') scrollableY = true;
          const clipsX = (style.overflowX === 'hidden' || style.overflowX === 'clip') && !scrollableX;
          const clipsY = (style.overflowY === 'hidden' || style.overflowY === 'clip') && !scrollableY;
          if (clipsX || clipsY) {
            const clip = ancestor.getBoundingClientRect();
            const clippedX = clipsX && (rect.left < clip.left - clipTol || rect.right > clip.right + clipTol);
            const clippedY = clipsY && (rect.top < clip.top - clipTol || rect.bottom > clip.bottom + clipTol);
            const intersects =
              rect.right > clip.left && rect.left < clip.right && rect.bottom > clip.top && rect.top < clip.bottom;
            if ((clippedX || clippedY) && intersects && ancestor.contains(control)) {
              failures.push(
                `enabled control clipped by overflow ancestor: ${(control.getAttribute('aria-label') || control.textContent || control.tagName).trim().slice(0, 40)}`,
              );
              break;
            }
          }
          ancestor = ancestor.parentElement;
        }
        void disabled;
      }

      return {
        ok: failures.length === 0,
        failures: failures.slice(0, 8),
        counts: { centered, controls, failures: failures.length },
      };
    },
    { centerX: CENTER_TOLERANCE_X_PX, centerY: CENTER_TOLERANCE_Y_PX, clipTol: CLIP_TOLERANCE_PX },
  );
}

async function inspectStateHover(page) {
  const tokens = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.background = 'var(--bg-hover)';
    document.body.appendChild(probe);
    const hover = getComputedStyle(probe).backgroundColor;
    probe.style.background = 'var(--danger-soft)';
    const danger = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { hover, danger };
  });

  const handles = await page.$$(
    '[data-stage-component] [aria-selected="true"], [data-stage-component] [aria-pressed="true"], [data-stage-component] [aria-expanded="true"], [data-stage-component] [aria-current], [data-stage-component] [data-status="error"], [data-plate] [aria-selected="true"], [data-plate] [aria-pressed="true"]',
  );
  const freeze = await page.addStyleTag({
    content:
      '*,*::before,*::after{transition-property:none!important;transition-duration:0s!important;animation:none!important}',
  });
  const failures = [];
  let checked = 0;
  for (const handle of handles.slice(0, 12)) {
    const before = await handle.evaluate((el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        bg: style.backgroundColor,
        visible: style.display !== 'none' && rect.width > 0 && rect.height > 0,
        error: el.getAttribute('data-status') === 'error',
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      };
    });
    if (!before.visible || before.disabled) continue;
    try {
      await handle.hover({ force: true, timeout: 1500 });
    } catch {
      continue;
    }
    // Transitions are frozen for this probe so the sampled color is the settled
    // hover paint, not a mid-flight frame of background-color.
    const after = await handle.evaluate((el) => getComputedStyle(el).backgroundColor);
    checked += 1;
    const restingIsStatePaint =
      before.bg !== tokens.hover &&
      before.bg !== 'rgba(0, 0, 0, 0)' &&
      before.bg !== 'transparent';
    if (restingIsStatePaint && after === tokens.hover) {
      failures.push(`hover degraded state background to --bg-hover (${before.bg} → ${after})`);
    }
    if (before.error && before.bg !== tokens.hover && after === tokens.hover) {
      failures.push('error state lost danger paint under hover');
    }
    if (before.error && after !== before.bg && after === tokens.hover) {
      failures.push('error hover background collapsed to --bg-hover');
    }
  }
  await page.mouse.move(0, 0).catch(() => {});
  await freeze.evaluate((node) => node.remove()).catch(() => {});
  return { ok: failures.length === 0, failures: failures.slice(0, 8), counts: { checked, failures: failures.length } };
}

/* ------------------------------------------------------------------ */
/* Check A: Stage routes at both viewports                             */
/* ------------------------------------------------------------------ */

async function runStageRouteChecks({
  page,
  diagnostics,
  sessions,
  viewport,
  viewsDir,
  items,
  theme,
  screenshots = true,
  report,
}) {
  const workers = sessions && sessions.length > 0 ? sessions : [{ page, diagnostics }];
  const shards = chunkItems(items, workers.length);
  const shardReports = await Promise.all(
    shards.map(async (shardItems, shardIdx) => {
      const worker = workers[shardIdx];
      const localReport = new BufferedReport();
      for (const item of shardItems) {
        const section = item.section ?? 'components';
        const id = item.id ?? item;
        const label = section === 'components' ? id : `${section}-${id}`;
        const check = {
          id: `stage:${theme}:${viewport.id}:${label}`,
          group: 'stage-routes',
          pass: false,
          detail: '',
          counts: {},
          artifacts: [],
        };
        try {
          await setStudioRoute(worker.page, { section, item: id, view: 'stage' });
          await waitForRoute(worker.page, { section, item: id, view: 'stage' });
          await worker.page
            .waitForFunction(
              () => !document.querySelector('[aria-label="Loading component stage"]'),
              { timeout: 8000 },
            )
            .catch(() => {});
          await settle(worker.page, 35);
          const present = await worker.page.evaluate(
            ({ expectedSection, expectedId }) =>
              expectedSection === 'components'
                ? document.querySelector(`[data-stage-component="${expectedId}"]`) !== null
                : document.querySelector(`[data-plate="${expectedId}"]`) !== null,
            { expectedSection: section, expectedId: id },
          );
          const overflow = await measureOverflow(worker.page);
          // A centered flex scroll container silently clips the top of over-tall
          // content: at scrollTop=0 the content's top edge sits above the port.
          const vertical = await worker.page.evaluate(() => {
            const root = document.querySelector('[data-stage-component]');
            if (!root) return null;
            // The stage overlays absolutely positioned chrome (summary, corners,
            // ledger); the scrollable content is the first in-flow child.
            const content = [...root.children].find((element) => {
              const style = window.getComputedStyle(element);
              if (style.position === 'absolute' || style.position === 'fixed') return false;
              if (element.getAttribute('aria-hidden') === 'true') return false;
              return element.getBoundingClientRect().height > 0;
            });
            if (!content) return null;
            const rootRect = root.getBoundingClientRect();
            const contentRect = content.getBoundingClientRect();
            return {
              clippedTop: Math.max(0, Math.round(rootRect.top - contentRect.top)),
              scrollTop: Math.round(root.scrollTop),
              scrollHeight: root.scrollHeight,
              clientHeight: root.clientHeight,
            };
          });
          let screenshotBytes = null;
          let screenshotPath = null;
          if (screenshots) {
            screenshotPath = path.join(viewsDir, `stage-${label}.png`);
            screenshotBytes = await captureScreenshot(worker.page, screenshotPath);
          }
          const geometry = section === 'components' || section === 'screens' || section === 'blocks'
            ? await inspectStageGeometry(worker.page)
            : { ok: true, failures: [], counts: {} };
          const hover =
            section === 'components' ? await inspectStateHover(worker.page) : { ok: true, failures: [], counts: {} };
          const issues = worker.diagnostics.take();
          const clippedTop = vertical?.clippedTop ?? 0;
          const pass =
            present &&
            overflow.overflowPx <= OVERFLOW_TOLERANCE_PX &&
            clippedTop <= 2 &&
            issues.issueCount === 0 &&
            geometry.ok &&
            hover.ok &&
            (screenshots ? screenshotBytes >= MIN_SCREENSHOT_BYTES : true);

          check.pass = pass;
          check.counts = {
            present,
            clippedTop,
            scrollTop: vertical?.scrollTop ?? null,
            ...overflow,
            ...diagnosticsCounts(issues),
            geometry: geometry.counts,
            hover: hover.counts,
            ...(screenshots ? { screenshotBytes } : {}),
          };
          check.artifacts = screenshotPath ? [toRepoRelative(screenshotPath)] : [];
          check.detail = [
            `present=${present}`,
            `clippedTop=${clippedTop}px`,
            `overflow=${overflow.overflowPx}px (scrollWidth=${overflow.scrollWidth}, innerWidth=${overflow.innerWidth})`,
            `console/page errors=${issues.consoleErrors.length + issues.pageErrors.length}`,
            `failed requests=${issues.failedResponses.length + issues.failedRequests.length}`,
            `geometry=${geometry.counts.failures ?? 0}`,
            `stateHover=${hover.counts.failures ?? 0}`,
            issues.ignored.length > 0 ? `ignored benign requests=${issues.ignored.length}` : null,
          ]
            .filter(Boolean)
            .join(', ');

          if (!pass) {
            const reasons = [];
            if (!present) reasons.push(`stage root for ${section}/${id} not found`);
            if (clippedTop > 2) {
              reasons.push(`stage content top is clipped ${clippedTop}px above the scrollport at scrollTop=0`);
            }
            if (overflow.overflowPx > OVERFLOW_TOLERANCE_PX) {
              reasons.push(
                `horizontal overflow ${overflow.overflowPx}px exceeds ${OVERFLOW_TOLERANCE_PX}px tolerance (scrollWidth=${overflow.scrollWidth} innerWidth=${overflow.innerWidth})`,
              );
            }
            if (issues.issueCount > 0) reasons.push(describeIssues(issues));
            if (!geometry.ok) reasons.push(...geometry.failures);
            if (!hover.ok) reasons.push(...hover.failures);
            if (screenshots && screenshotBytes < MIN_SCREENSHOT_BYTES) {
              reasons.push(`screenshot is only ${screenshotBytes} bytes`);
            }
            check.detail = `${reasons.join('; ')}; ${check.detail}`;
          }
        } catch (error) {
          check.pass = false;
          check.detail = `route check crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
        }
        localReport.add(check);
      }
      return localReport;
    }),
  );
  for (const localReport of shardReports) localReport.flushInto(report);
}

/* ------------------------------------------------------------------ */
/* Check B: Spec view at both viewports                                */
/* ------------------------------------------------------------------ */

async function runSpecChecks({
  page,
  diagnostics,
  sessions,
  viewport,
  viewsDir,
  items,
  theme,
  screenshotIds = [],
  report,
}) {
  const workers = sessions && sessions.length > 0 ? sessions : [{ page, diagnostics }];
  const check = {
    id: `spec:${theme}:${viewport.id}`,
    group: 'spec-view',
    pass: false,
    detail: '',
    counts: {},
    artifacts: [],
  };
  const failures = [];
  const screenshotTargets = new Set(screenshotIds);
  let checked = 0;
  try {
    const shards = chunkItems(items, workers.length);
    const shardOutputs = await Promise.all(
      shards.map(async (shardItems, shardIdx) => {
        const worker = workers[shardIdx];
        const localFailures = [];
        const localArtifacts = [];
        let localChecked = 0;
        for (const item of shardItems) {
          const section = item.section ?? 'components';
          const id = item.id ?? item;
          try {
            await setStudioRoute(worker.page, { section, item: id, view: 'spec' });
            await waitForRoute(worker.page, { section, item: id, view: 'spec', sectionCount: 1 });
            await settle(worker.page, 0);
            const spec = await worker.page.evaluate(({ expectedId }) => {
              const sections = [...document.querySelectorAll('[data-spec-section]')];
              const root = sections[0] ?? null;
              const text = root ? (root.textContent ?? '') : '';
              return {
                count: sections.length,
                attr: root?.getAttribute('data-spec-section') ?? null,
                hasCode: root ? root.querySelectorAll('code').length > 0 : false,
                textLength: text.length,
              };
            }, { expectedId: id });
            const componentOk =
              section !== 'components' || (spec.hasCode && spec.textLength > 160);
            const ok =
              spec.count === 1 && spec.attr === id && spec.textLength > 80 && componentOk;
            if (!ok) {
              localFailures.push(
                `${section}/${id}: count=${spec.count} attr=${spec.attr} code=${spec.hasCode} text=${spec.textLength}`,
              );
            }
            localChecked += 1;
            const label = section === 'components' ? id : `${section}-${id}`;
            if (screenshotTargets.has(`${section}:${id}`)) {
              const screenshotPath = path.join(viewsDir, `spec-${label}.png`);
              const bytes = await captureScreenshot(worker.page, screenshotPath);
              if (bytes < MIN_SCREENSHOT_BYTES) localFailures.push(`${section}/${id}: empty screenshot`);
              localArtifacts.push(toRepoRelative(screenshotPath));
            }
          } catch (error) {
            localFailures.push(
              `${section}/${id}: ${truncate(error instanceof Error ? error.message : error, 160)}`,
            );
          }
        }
        const overflow = await measureOverflow(worker.page);
        const issues = worker.diagnostics.take();
        return { localFailures, localArtifacts, localChecked, overflow, issues };
      }),
    );

    let worstOverflow = { innerWidth: viewport.width, scrollWidth: viewport.width, overflowPx: 0 };
    const mergedIssues = {
      consoleErrors: [],
      pageErrors: [],
      failedResponses: [],
      failedRequests: [],
      ignored: [],
      issueCount: 0,
    };
    for (const out of shardOutputs) {
      failures.push(...out.localFailures);
      check.artifacts.push(...out.localArtifacts);
      checked += out.localChecked;
      if (out.overflow.overflowPx >= worstOverflow.overflowPx) worstOverflow = out.overflow;
      mergedIssues.consoleErrors.push(...out.issues.consoleErrors);
      mergedIssues.pageErrors.push(...out.issues.pageErrors);
      mergedIssues.failedResponses.push(...out.issues.failedResponses);
      mergedIssues.failedRequests.push(...out.issues.failedRequests);
      mergedIssues.ignored.push(...out.issues.ignored);
      mergedIssues.issueCount += out.issues.issueCount;
    }
    const pass =
      failures.length === 0 &&
      worstOverflow.overflowPx <= OVERFLOW_TOLERANCE_PX &&
      mergedIssues.issueCount === 0;
    check.pass = pass;
    check.counts = {
      items: checked,
      expectedItems: items.length,
      failures: failures.length,
      ...worstOverflow,
      ...diagnosticsCounts(mergedIssues),
    };
    check.detail = pass
      ? `${checked}/${items.length} spec sheets render one [data-spec-section] with props or build notes; overflow=${worstOverflow.overflowPx}px`
      : `${failures.length} spec failure(s): ${failures.slice(0, 6).join('; ')}${failures.length > 6 ? ' …' : ''}; overflow=${worstOverflow.overflowPx}px`;
  } catch (error) {
    check.pass = false;
    check.detail = `spec check crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
  }
  report.add(check);
}

/* ------------------------------------------------------------------ */
/* Check F: Compose view at both viewports                             */
/* ------------------------------------------------------------------ */

async function runComposeChecks({ page, diagnostics, viewport, viewsDir, registryIds, theme, report }) {
  console.log(`\n── Compose view · ${theme} · ${viewport.id} ${viewport.width}x${viewport.height} ──`);
  const check = {
    id: `compose:${theme}:${viewport.id}`,
    group: 'compose-view',
    pass: false,
    detail: '',
    counts: {},
    artifacts: [],
  };
  try {
    const firstId = registryIds[0];
    await setStudioRoute(page, { component: firstId, view: 'composed' });
    await waitForRoute(page, { component: firstId, view: 'composed' });
    await settle(page, 160);

    const composed = await page.evaluate(() => ({
      marker: document.body.innerText.includes('App Launch Teaser'),
      hash: window.location.hash,
      stageRoots: document.querySelectorAll('[data-stage-component]').length,
    }));
    const overflow = await measureOverflow(page);
    const screenshotPath = path.join(viewsDir, 'composed.png');
    const screenshotBytes = await captureScreenshot(page, screenshotPath);
    const issues = diagnostics.take();
    const pass =
      composed.marker &&
      composed.stageRoots === 0 &&
      overflow.overflowPx <= OVERFLOW_TOLERANCE_PX &&
      issues.issueCount === 0 &&
      screenshotBytes >= MIN_SCREENSHOT_BYTES;

    check.pass = pass;
    check.counts = {
      marker: composed.marker,
      ...overflow,
      ...diagnosticsCounts(issues),
      screenshotBytes,
    };
    check.artifacts = [toRepoRelative(screenshotPath)];
    check.detail = `compose marker=${composed.marker}, overflow=${overflow.overflowPx}px, ${diagnosticsSummary(issues)}`;
    if (!pass) {
      const reasons = [];
      if (!composed.marker) reasons.push('Compose marker "App Launch Teaser" not found');
      if (composed.stageRoots !== 0) reasons.push('stage-only DOM still rendered in Compose view');
      if (overflow.overflowPx > OVERFLOW_TOLERANCE_PX) {
        reasons.push(`horizontal overflow ${overflow.overflowPx}px`);
      }
      if (issues.issueCount > 0) reasons.push(describeIssues(issues));
      if (screenshotBytes < MIN_SCREENSHOT_BYTES) reasons.push('empty screenshot');
      check.detail = `${reasons.join('; ')}; ${check.detail}`;
    }
  } catch (error) {
    check.pass = false;
    check.detail = `compose check crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
  }
  report.add(check);
}

/* ------------------------------------------------------------------ */
/* Check C: six-state inspector click-through                          */
/* ------------------------------------------------------------------ */

/**
 * Forced states must be real, not attribute-only: capture computed styles of the
 * stage root and its interactive elements so CSS-only state fidelity is asserted.
 */
async function captureStateEvidence(page) {
  return page.evaluate(() => {
    const stage = document.querySelector('[data-stage-component]');
    if (!(stage instanceof HTMLElement)) return null;
    const visible = (el) => {
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.01;
    };
    const styleFingerprint = (el) => {
      const style = window.getComputedStyle(el);
      return [
        style.backgroundColor,
        style.color,
        style.boxShadow,
        style.transform,
        style.scale,
        style.opacity,
        style.borderColor,
        style.outlineColor,
        style.outlineWidth,
      ].join('|');
    };
    // Computed-style digest over every visible element: a forced state that only
    // flips data-* attributes (no pixel change anywhere) is not a real state.
    // aria-hidden elements still paint pixels (e.g. checkbox tick scale), so they
    // count for visual-state fidelity even though they are excluded from AT.
    const allVisible = [...stage.querySelectorAll('*')].filter(
      (el) => el instanceof HTMLElement && visible(el),
    );
    let styleDigest = 0;
    for (const el of allVisible.slice(0, 400)) {
      const fingerprint = styleFingerprint(el);
      for (let index = 0; index < fingerprint.length; index += 1) {
        styleDigest = (styleDigest * 31 + fingerprint.charCodeAt(index)) | 0;
      }
    }
    const selector =
      'button, input, select, textarea, [role="button"], [role="spinbutton"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="slider"]';
    const interactive = [...stage.querySelectorAll(selector)].filter(
      (el) => el instanceof HTMLElement && !el.closest('[aria-hidden="true"]') && visible(el),
    );
    const disableable = [...stage.querySelectorAll('button, input, select, textarea, [aria-disabled="true"]')];
    return {
      rootStyle: styleFingerprint(stage),
      styleDigest: `${allVisible.length}:${styleDigest}`,
      interactive: interactive.slice(0, 60).map((el, index) => ({
        key: `${el.tagName}:${el.getAttribute('aria-label') ?? (el.textContent ?? '').trim().slice(0, 24) ?? index}`,
        style: styleFingerprint(el),
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
        state: el.getAttribute('data-forced-state') ?? el.getAttribute('data-state'),
      })),
      disabledCount: disableable.filter(
        (el) => el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      ).length,
      busyCount: stage.querySelectorAll('[aria-busy="true"]').length,
      loadingSignal: [...stage.querySelectorAll('.animate-spin, [role="status"], [data-loading="true"]')].filter(
        visible,
      ).length,
    };
  });
}

function compareStateEvidence(defaultEvidence, stateEvidence) {
  if (!defaultEvidence || !stateEvidence) return { rootChanged: false, interactiveChanged: 0 };
  const rootChanged =
    defaultEvidence.styleDigest !== stateEvidence.styleDigest ||
    defaultEvidence.rootStyle !== stateEvidence.rootStyle;
  const byKey = new Map(stateEvidence.interactive.map((entry) => [entry.key, entry.style]));
  let interactiveChanged = 0;
  for (const entry of defaultEvidence.interactive) {
    if (byKey.has(entry.key) && byKey.get(entry.key) !== entry.style) interactiveChanged += 1;
  }
  return { rootChanged, interactiveChanged };
}

async function runStateInspectorChecks({ page, diagnostics, ids, theme = 'dark', report }) {
  console.log(`\n── Six-state inspector · ${theme} · ${ids.length} primitives ──`);
  for (const id of ids) {
    const check = {
      id: `state:${theme}:${id}`,
      group: 'state-inspector',
      pass: false,
      detail: '',
      counts: {},
      artifacts: [],
    };
    try {
      await setStudioRoute(page, { component: id, view: 'stage' });
      await waitForRoute(page, { component: id, view: 'stage' });
      await settle(page, 24);

      const signatures = {};
      const evidence = {};
      const isAllowlisted = STATE_ALLOWLIST.has(id);
      const isVisualAllowlisted = STATE_VISUAL_ALLOWLIST.has(id);
      for (const state of INTERACTIVE_STATES) {
        await selectForcedState(page, state.label);
        await settle(page, state.id === 'default' ? 16 : 18);
        let capture = await captureStageSignature(page);
        if (!capture.ok) {
          throw new Error(`could not capture stage DOM for state "${state.id}": ${capture.reason}`);
        }
        let stateEv = await captureStateEvidence(page);
        // Adaptive settle: if a non-default state has not diverged yet (e.g. mid-transition),
        // wait one extra frame window and re-sample before declaring a failure.
        if (state.id !== 'default' && !isAllowlisted) {
          const sameDom = capture.digest === signatures.default;
          const needsStyle =
            !isVisualAllowlisted &&
            (state.id === 'hover' || state.id === 'focus-visible' || state.id === 'active');
          const visualDelta = needsStyle ? compareStateEvidence(evidence.default, stateEv) : null;
          const sameStyle =
            visualDelta !== null &&
            visualDelta.rootChanged === false &&
            visualDelta.interactiveChanged === 0;
          if (sameDom || sameStyle) {
            await settle(page, 70);
            const retry = await captureStageSignature(page);
            if (retry.ok) capture = retry;
            stateEv = await captureStateEvidence(page);
          }
        }
        signatures[state.id] = capture.digest;
        evidence[state.id] = stateEv;
      }

      const issues = diagnostics.take();
      const signatureGroups = new Map();
      for (const [stateId, digest] of Object.entries(signatures)) {
        const bucket = signatureGroups.get(digest) ?? [];
        bucket.push(stateId);
        signatureGroups.set(digest, bucket);
      }
      const distinctSignatures = signatureGroups.size;
      const duplicateGroups = [...signatureGroups.values()].filter((bucket) => bucket.length > 1);
      const statesMatchingDefault = INTERACTIVE_STATES.filter(
        (state) => state.id !== 'default' && signatures[state.id] === signatures.default,
      ).map((state) => state.id);
      const allowlistReason = STATE_ALLOWLIST.get(id) ?? null;
      const signaturesDistinct = distinctSignatures === INTERACTIVE_STATES.length;
      // Recurring failure mode from the ablation: "forced active only scales the
      // container / buttons ignore forced hover" — a state that only flips a data-*
      // attribute is not a real state. Require a computed-style change for hover,
      // focus-visible and active, plus a real disabled/loading signal.
      const defaultEvidence = evidence.default;
      const stateVisual = {};
      for (const state of INTERACTIVE_STATES) {
        if (state.id === 'default') continue;
        stateVisual[state.id] = compareStateEvidence(defaultEvidence, evidence[state.id]);
      }
      const visualIssues = [];
      for (const stateId of ['hover', 'focus-visible', 'active']) {
        const visual = stateVisual[stateId];
        if (!visual || (visual.rootChanged === false && visual.interactiveChanged === 0)) {
          visualIssues.push(`${stateId} changes only data attributes, not computed styles`);
        }
      }
      const loadingEvidence = evidence.loading ?? {};
      const loadingReacted =
        Number(loadingEvidence.busyCount ?? 0) > 0 ||
        Number(loadingEvidence.loadingSignal ?? 0) > 0 ||
        stateVisual.loading?.rootChanged === true ||
        stateVisual.loading?.interactiveChanged > 0;
      if (!loadingReacted) visualIssues.push('loading has no busy/spinner/disabled/visual signal');
      const disabledEvidence = evidence.disabled ?? {};
      const disabledReacted =
        Number(disabledEvidence.disabledCount ?? 0) > 0 ||
        Number(disabledEvidence.busyCount ?? 0) > 0 ||
        stateVisual.disabled?.rootChanged === true ||
        stateVisual.disabled?.interactiveChanged > 0;
      if (!disabledReacted) visualIssues.push('disabled has no disabled/visual signal');
      // Portal-based primitives paint their overlay outside the stage scope; the
      // DOM/portal reaction is asserted by the signature check instead.
      const visualFidelityPass =
        allowlistReason || STATE_VISUAL_ALLOWLIST.has(id) ? true : visualIssues.length === 0;
      const pass = allowlistReason
        ? issues.issueCount === 0
        : signaturesDistinct &&
          statesMatchingDefault.length === 0 &&
          visualFidelityPass &&
          issues.issueCount === 0;

      check.pass = pass;
      check.counts = {
        states: INTERACTIVE_STATES.length,
        distinctSignatures,
        statesMatchingDefault: statesMatchingDefault.length,
        allowlisted: Boolean(allowlistReason),
        hoverStyleChanged: stateVisual.hover?.rootChanged === true || stateVisual.hover?.interactiveChanged > 0,
        activeStyleChanged: stateVisual.active?.rootChanged === true || stateVisual.active?.interactiveChanged > 0,
        loadingReacted,
        disabledReacted,
        ...diagnosticsCounts(issues),
      };
      check.measurements = {
        signatures: Object.fromEntries(
          Object.entries(signatures).map(([stateId, digest]) => [stateId, digest.slice(0, 16)]),
        ),
        styleDigests: Object.fromEntries(
          Object.entries(evidence).map(([stateId, snapshot]) => [stateId, snapshot?.styleDigest ?? null]),
        ),
      };
      if (pass) {
        check.detail = allowlistReason
          ? `allowlisted: ${allowlistReason} (${distinctSignatures} distinct signature(s) captured)`
          : `${distinctSignatures}/${INTERACTIVE_STATES.length} distinct Stage DOM signatures; computed-style state fidelity verified`;
      } else {
        const reasons = [];
        if (allowlistReason) {
          // Allowlisted primitives are exempt from the distinctness rule only; any
          // runtime error during the click-through is still a real failure.
          check.detail = `${allowlistReason}; unexpected diagnostics: ${describeIssues(issues)}`;
        } else {
          if (!signaturesDistinct) {
            reasons.push(`${distinctSignatures}/${INTERACTIVE_STATES.length} distinct Stage DOM signatures`);
          }
          if (duplicateGroups.length > 0) {
            reasons.push(
              `identical signature groups: ${duplicateGroups.map((bucket) => bucket.join(' = ')).join('; ')}`,
            );
          }
          if (statesMatchingDefault.length > 0) {
            reasons.push(`DOM unchanged vs default for: ${statesMatchingDefault.join(', ')}`);
          }
          if (visualIssues.length > 0) reasons.push(...visualIssues);
          if (issues.issueCount > 0) reasons.push(describeIssues(issues));
          check.detail = reasons.join('; ') || 'state signature check failed';
        }
        check.detail = `${check.detail}; states=${INTERACTIVE_STATES.map((state) => state.id).join(',')}`;
      }
    } catch (error) {
      check.pass = false;
      check.detail = `state click-through crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
    }
    report.add(check);
  }
}

/* ------------------------------------------------------------------ */
/* Check D: app keyboard probes                                        */
/* ------------------------------------------------------------------ */

async function runKeyboardChecks({ page, diagnostics, allIds, availableIds, viewsDir, report }) {
  console.log('\n── App keyboard probes ──');
  const startId = allIds[0];

  try {
    await setStudioRoute(page, { component: startId, view: 'stage' });
    await waitForRoute(page, { component: startId, view: 'stage' });
    await settle(page, 80);
    // The state inspector leaves the last forced state active; reset to default.
    if ((await page.locator(STATE_PRESET_GROUP).count()) > 0) {
      await selectForcedState(page, 'Live').catch(() => {});
      await settle(page, 60);
    }
  } catch (error) {
    report.add({
      id: 'keyboard:setup',
      group: 'keyboard',
      pass: false,
      detail: `keyboard probe setup failed: ${truncate(error instanceof Error ? error.message : error, 300)}`,
      counts: {},
      artifacts: [],
    });
    return;
  }

  /* --- ⌘/Ctrl+K opens the palette; Esc closes it and returns focus. --- */
  {
    const check = {
      id: 'keyboard:palette',
      group: 'keyboard',
      pass: false,
      detail: '',
      counts: {},
      artifacts: [],
    };
    const palette = page.locator('[role="dialog"][aria-label="Command palette"]');
    try {
      const trigger = page.locator('main [aria-label="Open command palette"]').first();
      await trigger.focus({ timeout: 5000 });
      const focusBefore = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? '',
        ariaLabel: document.activeElement?.getAttribute('aria-label') ?? '',
      }));

      await page.keyboard.press('Control+K');
      await palette.waitFor({ state: 'visible', timeout: 5000 });
      const opened = true;
      const inputFocused = await page
        .waitForFunction(
          () => {
            const active = document.activeElement;
            return (
              active !== null &&
              active.tagName === 'INPUT' &&
              active.closest('[role="dialog"][aria-label="Command palette"]') !== null
            );
          },
          undefined,
          { timeout: 5000 },
        )
        .then(() => true)
        .catch(() => false);

      const paletteScreenshotPath = path.join(viewsDir, 'palette-open.png');
      const paletteScreenshotBytes = await captureScreenshot(page, paletteScreenshotPath);

      await page.keyboard.press('Escape');
      try {
        await palette.waitFor({ state: 'detached', timeout: 5000 });
      } catch {
        // Fall back to the explicit visibility assertion below.
      }
      const closed = (await palette.count()) === 0 || !(await palette.isVisible().catch(() => false));
      const focusRestored = await page
        .waitForFunction(
          () => {
            const active = document.activeElement;
            return (
              active !== null &&
              active.getAttribute?.('aria-label') === 'Open command palette' &&
              active.closest('main') !== null
            );
          },
          undefined,
          { timeout: 5000 },
        )
        .then(() => true)
        .catch(() => false);

      const issues = diagnostics.take();
      const pass =
        opened && inputFocused && closed && focusRestored && issues.issueCount === 0;

      check.pass = pass;
      check.counts = {
        opened,
        inputFocused,
        closed,
        focusRestored,
        focusBefore,
        paletteScreenshotBytes,
        ...diagnosticsCounts(issues),
      };
      check.artifacts = [toRepoRelative(paletteScreenshotPath)];
      check.detail = `Ctrl/Cmd+K opened=${opened}, palette input focused=${inputFocused}, Esc closed=${closed}, focus returned to trigger=${focusRestored}, ${diagnosticsSummary(issues)}`;
      if (!pass) {
        const reasons = [];
        if (!opened) reasons.push('palette did not open');
        if (!inputFocused) reasons.push('palette search input did not receive focus');
        if (!closed) reasons.push('Escape did not close the palette');
        if (!focusRestored) reasons.push('focus was not returned to the palette trigger');
        if (issues.issueCount > 0) reasons.push(describeIssues(issues));
        check.detail = `${reasons.join('; ')}; ${check.detail}`;
      }
    } catch (error) {
      check.pass = false;
      check.detail = `palette keyboard probe crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
    }
    report.add(check);
  }

  /* --- `[` / `]` cycle the registry primitive and force the Stage view. --- */
  {
    const check = {
      id: 'keyboard:cycle',
      group: 'keyboard',
      pass: false,
      detail: '',
      counts: {},
      artifacts: [],
    };
    try {
      await page.evaluate(() => {
        const active = document.activeElement;
        if (active instanceof HTMLElement) active.blur();
      });
      const startIndex = availableIds.indexOf(startId);
      const expectedNext =
        availableIds.length > 0
          ? availableIds[(Math.max(0, startIndex) + 1) % availableIds.length]
          : startId;

      await page.keyboard.press('BracketRight');
      const forwardOk = await waitForRoute(page, { component: expectedNext, view: 'stage' })
        .then(() => true)
        .catch(() => false);
      const forwardRoute = await page.evaluate(() => window.location.hash);

      await page.keyboard.press('BracketLeft');
      const backwardOk = await waitForRoute(page, { component: startId, view: 'stage' })
        .then(() => true)
        .catch(() => false);
      const backwardRoute = await page.evaluate(() => window.location.hash);
      const issues = diagnostics.take();
      const pass = forwardOk && backwardOk && issues.issueCount === 0;

      check.pass = pass;
      check.counts = {
        startId,
        expectedNext,
        forwardOk,
        backwardOk,
        forwardRoute,
        backwardRoute,
        ...diagnosticsCounts(issues),
      };
      check.detail = `"]" advanced ${startId} → ${expectedNext}=${forwardOk}, "[" returned → ${startId}=${backwardOk} (view forced to stage=${backwardRoute.includes('view=stage')}), ${diagnosticsSummary(issues)}`;
      if (!pass) {
        const reasons = [];
        if (!forwardOk) reasons.push(`"]" did not cycle to ${expectedNext}`);
        if (!backwardOk) reasons.push(`"[" did not cycle back to ${startId}`);
        if (!backwardRoute.includes('view=stage')) reasons.push('cycling did not force the Stage view');
        if (issues.issueCount > 0) reasons.push(describeIssues(issues));
        check.detail = `${reasons.join('; ')}; ${check.detail}`;
      }
    } catch (error) {
      check.pass = false;
      check.detail = `cycle keyboard probe crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
    }
    report.add(check);
  }

  /* --- `\` switches to the Compose view. --- */
  {
    const check = {
      id: 'keyboard:compose',
      group: 'keyboard',
      pass: false,
      detail: '',
      counts: {},
      artifacts: [],
    };
    try {
      await page.keyboard.press('Backslash');
      const composedOk = await page
        .waitForFunction(
          () => {
            const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
            return (
              params.get('view') === 'composed' &&
              document.body.innerText.includes('App Launch Teaser')
            );
          },
          undefined,
          { timeout: 5000 },
        )
        .then(() => true)
        .catch(() => false);
      const route = await page.evaluate(() => window.location.hash);
      const issues = diagnostics.take();
      const pass = composedOk && issues.issueCount === 0;

      check.pass = pass;
      check.counts = { composedOk, route, ...diagnosticsCounts(issues) };
      check.detail = `"\\" opened Compose view=${composedOk} (${route}), ${diagnosticsSummary(issues)}`;
      if (!pass) {
        const reasons = [];
        if (!composedOk) reasons.push('"\\" did not switch to the Compose view');
        if (issues.issueCount > 0) reasons.push(describeIssues(issues));
        check.detail = `${reasons.join('; ')}; ${check.detail}`;
      }
    } catch (error) {
      check.pass = false;
      check.detail = `compose keyboard probe crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
    }
    report.add(check);
  }
}

/* ------------------------------------------------------------------ */
/* Check E: reduced motion (OS emulation + Studio toggle)              */
/* ------------------------------------------------------------------ */

async function runReducedMotionChecks({ browser, origin, outDir, theme, report }) {
  console.log(`\n── Reduced motion · ${theme} ──`);
  const reducedMotionDir = path.join(outDir, 'reduced-motion', theme);

  /* --- E1: emulated OS `prefers-reduced-motion: reduce`. --- */
  {
    const check = {
      id: `motion:os-preference:${theme}`,
      group: 'reduced-motion',
      pass: false,
      detail: '',
      counts: {},
      artifacts: [],
    };
    const context = await browser.newContext({
      viewport: { width: CONTROL_VIEWPORT.width, height: CONTROL_VIEWPORT.height },
      reducedMotion: 'reduce',
      colorScheme: theme,
    });
    await context.addInitScript(
      ({ nextTheme }) => {
        try {
          window.localStorage.setItem('eazy-ui.theme', nextTheme);
        } catch {
          // ignore
        }
      },
      { nextTheme: theme },
    );
    try {
      const page = await context.newPage();
      const diagnostics = attachDiagnostics(page);
      await page.goto(`${origin}/#section=components&item=inline-alert&view=stage`, {
        waitUntil: 'domcontentloaded',
        timeout: 20000,
      });
      await waitForRoute(page, { section: 'components', item: 'inline-alert', view: 'stage' });
      await page.evaluate(() =>
        document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true,
      );
      await selectForcedState(page, 'Loading');
      await waitForElementCount(page, '.animate-spin', 1);
      await settle(page, 100);

      const mediaMatched = await page.evaluate(() =>
        window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      );
      const spinMetrics = await measureMotion(page, '.animate-spin', ['animation-duration']);
      const spinSeconds = maxDurationSeconds(spinMetrics.samples, 'animation-duration');
      const spinnerScreenshot = path.join(reducedMotionDir, 'os-spinner-desktop.png');
      const spinnerScreenshotBytes = await captureScreenshot(page, spinnerScreenshot);

      await setStudioRoute(page, { component: 'command-palette', view: 'stage' });
      await waitForRoute(page, { component: 'command-palette', view: 'stage' });
      await settle(page, 90);
      const buttonMetrics = await measureMotion(page, '.btn', ['transition-duration']);
      const buttonSeconds = maxDurationSeconds(buttonMetrics.samples, 'transition-duration');
      const buttonsScreenshot = path.join(reducedMotionDir, 'os-buttons-desktop.png');
      const buttonsScreenshotBytes = await captureScreenshot(page, buttonsScreenshot);
      const issues = diagnostics.take();

      const pass =
        mediaMatched &&
        spinMetrics.count > 0 &&
        buttonMetrics.count > 0 &&
        spinSeconds <= REDUCED_MOTION_MAX_SECONDS &&
        buttonSeconds <= REDUCED_MOTION_MAX_SECONDS &&
        issues.issueCount === 0 &&
        spinnerScreenshotBytes >= MIN_SCREENSHOT_BYTES &&
        buttonsScreenshotBytes >= MIN_SCREENSHOT_BYTES;

      check.pass = pass;
      check.counts = {
        mediaMatched,
        animateSpinCount: spinMetrics.count,
        animateSpinMaxDurationSeconds: Number(spinSeconds.toFixed(6)),
        animateSpinSamples: spinMetrics.samples.slice(0, 3),
        btnCount: buttonMetrics.count,
        btnMaxTransitionDurationSeconds: Number(buttonSeconds.toFixed(6)),
        btnSamples: buttonMetrics.samples.slice(0, 3),
        spinnerScreenshotBytes,
        buttonsScreenshotBytes,
        ...diagnosticsCounts(issues),
      };
      check.artifacts = [
        toRepoRelative(spinnerScreenshot),
        toRepoRelative(buttonsScreenshot),
      ];
      check.detail = `OS media matched=${mediaMatched}, .btn transition max=${buttonSeconds.toFixed(4)}s (${buttonMetrics.count} el), .animate-spin animation max=${spinSeconds.toFixed(4)}s (${spinMetrics.count} el), threshold=${REDUCED_MOTION_MAX_SECONDS}s, ${diagnosticsSummary(issues)}`;
      if (!pass) {
        const reasons = [];
        if (!mediaMatched) reasons.push('emulated prefers-reduced-motion media query did not match');
        if (buttonMetrics.count === 0) reasons.push('no .btn element present to measure');
        if (spinMetrics.count === 0) reasons.push('no .animate-spin element present to measure');
        if (buttonSeconds > REDUCED_MOTION_MAX_SECONDS) {
          reasons.push(`.btn transition-duration ${buttonSeconds.toFixed(4)}s > ${REDUCED_MOTION_MAX_SECONDS}s`);
        }
        if (spinSeconds > REDUCED_MOTION_MAX_SECONDS) {
          reasons.push(`.animate-spin animation-duration ${spinSeconds.toFixed(4)}s > ${REDUCED_MOTION_MAX_SECONDS}s`);
        }
        if (issues.issueCount > 0) reasons.push(describeIssues(issues));
        check.detail = `${reasons.join('; ')}; ${check.detail}`;
      }
    } catch (error) {
      check.pass = false;
      check.detail = `OS reduced-motion check crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
    } finally {
      await context.close().catch(() => {});
    }
    report.add(check);
  }

  /* --- E2: Studio "Motion" toggle path (`[aria-label="Simulate prefers-reduced-motion"]`). --- */
  {
    const check = {
      id: `motion:studio-toggle:${theme}`,
      group: 'reduced-motion',
      pass: false,
      detail: '',
      counts: {},
      artifacts: [],
    };
    const context = await browser.newContext({
      viewport: { width: CONTROL_VIEWPORT.width, height: CONTROL_VIEWPORT.height },
    });
    try {
      const page = await context.newPage();
      const diagnostics = attachDiagnostics(page);
      await page.goto(`${origin}/#section=components&item=inline-alert&view=stage`, {
        waitUntil: 'domcontentloaded',
        timeout: 20000,
      });
      await waitForRoute(page, { section: 'components', item: 'inline-alert', view: 'stage' });
      await page.evaluate(() =>
        document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true,
      );

      // Baseline: prove motion is actually running before the toggle, otherwise the
      // reduced-motion assertion would be vacuous.
      await selectForcedState(page, 'Loading');
      await waitForElementCount(page, '.animate-spin', 1);
      await settle(page, 90);
      const baselineSpin = await measureMotion(page, '.animate-spin', ['animation-duration']);
      const baselineSpinSeconds = maxDurationSeconds(baselineSpin.samples, 'animation-duration');

      await setStudioRoute(page, { component: 'command-palette', view: 'stage' });
      await waitForRoute(page, { component: 'command-palette', view: 'stage' });
      await settle(page, 90);
      const baselineButton = await measureMotion(page, '.btn', ['transition-duration']);
      const baselineButtonSeconds = maxDurationSeconds(baselineButton.samples, 'transition-duration');

      const toggle = page.locator('main [aria-label="Simulate prefers-reduced-motion"]').first();
      await toggle.click({ timeout: 5000 });
      await page.waitForFunction(() => document.querySelector('[data-reduced-motion="true"]') !== null, undefined, {
        timeout: 5000,
      });
      const togglePressed = (await toggle.getAttribute('aria-pressed')) === 'true';

      const reducedButton = await measureMotion(page, '.btn', ['transition-duration']);
      const reducedButtonSeconds = maxDurationSeconds(reducedButton.samples, 'transition-duration');
      const buttonsScreenshot = path.join(reducedMotionDir, 'toggle-buttons-desktop.png');
      const buttonsScreenshotBytes = await captureScreenshot(page, buttonsScreenshot);

      await setStudioRoute(page, { component: 'inline-alert', view: 'stage' });
      await waitForRoute(page, { section: 'components', item: 'inline-alert', view: 'stage' });
      await selectForcedState(page, 'Loading');
      await waitForElementCount(page, '.animate-spin', 1);
      await settle(page, 90);
      const reducedSpin = await measureMotion(page, '.animate-spin', ['animation-duration']);
      const reducedSpinSeconds = maxDurationSeconds(reducedSpin.samples, 'animation-duration');
      const spinnerScreenshot = path.join(reducedMotionDir, 'toggle-spinner-desktop.png');
      const spinnerScreenshotBytes = await captureScreenshot(page, spinnerScreenshot);
      const issues = diagnostics.take();

      const pass =
        togglePressed &&
        reducedButton.count > 0 &&
        reducedSpin.count > 0 &&
        reducedButtonSeconds <= REDUCED_MOTION_MAX_SECONDS &&
        reducedSpinSeconds <= REDUCED_MOTION_MAX_SECONDS &&
        baselineButtonSeconds > REDUCED_MOTION_MAX_SECONDS &&
        baselineSpinSeconds > REDUCED_MOTION_MAX_SECONDS &&
        issues.issueCount === 0 &&
        buttonsScreenshotBytes >= MIN_SCREENSHOT_BYTES &&
        spinnerScreenshotBytes >= MIN_SCREENSHOT_BYTES;

      check.pass = pass;
      check.counts = {
        togglePressed,
        baselineBtnMaxTransitionDurationSeconds: Number(baselineButtonSeconds.toFixed(6)),
        baselineAnimateSpinMaxDurationSeconds: Number(baselineSpinSeconds.toFixed(6)),
        btnCount: reducedButton.count,
        btnMaxTransitionDurationSeconds: Number(reducedButtonSeconds.toFixed(6)),
        animateSpinCount: reducedSpin.count,
        animateSpinMaxDurationSeconds: Number(reducedSpinSeconds.toFixed(6)),
        buttonsScreenshotBytes,
        spinnerScreenshotBytes,
        ...diagnosticsCounts(issues),
      };
      check.artifacts = [toRepoRelative(buttonsScreenshot), toRepoRelative(spinnerScreenshot)];
      check.detail = `toggle pressed=${togglePressed}, baseline .btn=${baselineButtonSeconds.toFixed(4)}s → ${reducedButtonSeconds.toFixed(4)}s, baseline .animate-spin=${baselineSpinSeconds.toFixed(4)}s → ${reducedSpinSeconds.toFixed(4)}s, threshold=${REDUCED_MOTION_MAX_SECONDS}s, ${diagnosticsSummary(issues)}`;
      if (!pass) {
        const reasons = [];
        if (!togglePressed) reasons.push('Motion toggle did not report aria-pressed=true');
        if (reducedButton.count === 0) reasons.push('no .btn element present to measure');
        if (reducedSpin.count === 0) reasons.push('no .animate-spin element present to measure');
        if (baselineButtonSeconds <= REDUCED_MOTION_MAX_SECONDS) {
          reasons.push(`non-reduced .btn baseline was already ${baselineButtonSeconds.toFixed(4)}s (assertion would be vacuous)`);
        }
        if (baselineSpinSeconds <= REDUCED_MOTION_MAX_SECONDS) {
          reasons.push(`non-reduced .animate-spin baseline was already ${baselineSpinSeconds.toFixed(4)}s (assertion would be vacuous)`);
        }
        if (reducedButtonSeconds > REDUCED_MOTION_MAX_SECONDS) {
          reasons.push(`toggled .btn transition-duration ${reducedButtonSeconds.toFixed(4)}s > ${REDUCED_MOTION_MAX_SECONDS}s`);
        }
        if (reducedSpinSeconds > REDUCED_MOTION_MAX_SECONDS) {
          reasons.push(`toggled .animate-spin animation-duration ${reducedSpinSeconds.toFixed(4)}s > ${REDUCED_MOTION_MAX_SECONDS}s`);
        }
        if (issues.issueCount > 0) reasons.push(describeIssues(issues));
        check.detail = `${reasons.join('; ')}; ${check.detail}`;
      }
    } catch (error) {
      check.pass = false;
      check.detail = `Studio toggle reduced-motion check crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
    } finally {
      await context.close().catch(() => {});
    }
    report.add(check);
  }
}

/* ------------------------------------------------------------------ */
/* Summary + entry point                                               */
/* ------------------------------------------------------------------ */

async function waitForLibraryCards(page, expectedCount) {
  await page.waitForFunction(
    (expected) => document.querySelectorAll('[data-library-card]').length === expected,
    expectedCount,
    { timeout: 20000 },
  );
}

async function waitForLibraryNetwork(page) {
  // Let in-flight lazy chunks finish before filter clicks or leaving the catalog.
  // Real missing assets and HTTP failures stay fatal in diagnostics.
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
}

async function runLibraryIndexChecks({
  page,
  origin,
  diagnostics,
  viewport,
  viewsDir,
  theme,
  library,
  screenshots = true,
  report,
}) {
  console.log(
    `\n── Library index · ${theme} · ${viewport.id} ${viewport.width}x${viewport.height} ──`,
  );
  const check = {
    id: `library:${theme}:${viewport.id}`,
    group: 'library-index',
    pass: false,
    detail: '',
    counts: {},
    artifacts: [],
  };
  try {
    await page.evaluate(() => {
      if (window.location.hash !== '#view=library') window.location.hash = '#view=library';
    });
    await waitForLibraryCards(page, library.total);
    await settle(page, 320);
    await waitForLibraryNetwork(page);

    const themeAttr = await page.evaluate(() => document.documentElement.dataset.theme);
    const cardAttrs = await page.evaluate(() =>
      [...document.querySelectorAll('[data-library-card]')].map((element) =>
        element.getAttribute('data-library-card'),
      ),
    );
    const countOk = cardAttrs.length === library.total;
    const attrShapeOk = cardAttrs.every(
      (value) => typeof value === 'string' && /^[a-z]+\/[a-z][a-z0-9-]+$/.test(value),
    );

    // Section filter: the segmented control must narrow the catalog to one section.
    const filterGroup = page.locator(
      '[role="radiogroup"][aria-label="Filter by library section"]',
    );
    await waitForLibraryNetwork(page);
    await filterGroup.locator('[role="radio"]', { hasText: 'Screens' }).first().click();
    const screensCount = library.sections.screens.ids.length;
    await waitForLibraryCards(page, screensCount);
    await waitForLibraryNetwork(page);
    const screenCards = await page.evaluate(() =>
      [...document.querySelectorAll('[data-library-card]')].map((element) =>
        element.getAttribute('data-library-card'),
      ),
    );
    const filterOk =
      screenCards.length === screensCount &&
      screenCards.every((value) => value?.startsWith('screens/'));
    await waitForLibraryNetwork(page);
    await filterGroup.locator('[role="radio"]', { hasText: 'All' }).first().click();
    await waitForLibraryCards(page, library.total);
    await waitForLibraryNetwork(page);

    // Category filter (Components only) must narrow without emptying the page.
    let categoryCount = null;
    let categoryOk = true;
    try {
      await waitForLibraryNetwork(page);
      await filterGroup
        .locator('[role="radio"]', { hasText: 'Components' })
        .first()
        .click({ timeout: 5000 });
      await page.waitForFunction(
        (expected) => document.querySelectorAll('[data-library-card]').length === expected,
        library.componentCount,
        { timeout: 8000 },
      );
      const categorySelect = page.locator('select');
      if ((await categorySelect.count()) > 0) {
        const optionValues = await categorySelect.locator('option').evaluateAll((options) =>
          options.map((option) => option.value).filter((value) => value !== 'all'),
        );
        if (optionValues.length > 0) {
          await page.evaluate((value) => {
            const select = document.querySelector('select');
            if (!select) return;
            const setter = Object.getOwnPropertyDescriptor(
              HTMLSelectElement.prototype,
              'value',
            )?.set;
            setter?.call(select, value);
            select.dispatchEvent(new Event('change', { bubbles: true }));
          }, optionValues[0]);
          await page
            .waitForFunction(
              (total) => {
                const count = document.querySelectorAll('[data-library-card]').length;
                return count > 0 && count < total;
              },
              library.total,
              { timeout: 6000 },
            )
            .catch(() => {});
          categoryCount = await page.evaluate(
            () => document.querySelectorAll('[data-library-card]').length,
          );
          categoryOk = categoryCount > 0 && categoryCount < library.total;
          // The first category can load a new chunk. Check its preview before reloading the document.
          if (categoryOk) {
            await page.locator('[data-library-card]').first().locator('.preview-content [data-state]').first()
              .waitFor({ state: 'attached', timeout: 6000 });
            await waitForLibraryNetwork(page);
          }
        }
      }
    } catch (error) {
      categoryOk = false;
    } finally {
      // Recover deterministically: a broken category filter hides its own
      // select, and a same-document hash change keeps the index state, so a
      // real reload is the only reliable way back to the unfiltered catalog.
      await page.evaluate(() => {
        window.location.hash = '#view=library';
      });
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForLibraryCards(page, library.total);
      await waitForLibraryNetwork(page);
    }

    // Search must narrow the catalog without losing the page.
    const search = page.locator('input[aria-label="Search the library"]');
    await waitForLibraryNetwork(page);
    await search.fill('approval');
    await page.waitForFunction(
      (total) => {
        const count = document.querySelectorAll('[data-library-card]').length;
        return count > 0 && count < total;
      },
      library.total,
      { timeout: 8000 },
    );
    const searchCount = await page.evaluate(
      () => document.querySelectorAll('[data-library-card]').length,
    );
    await search.fill('');
    await waitForLibraryCards(page, library.total);
    await waitForLibraryNetwork(page);

    let screenshotBytes = null;
    if (screenshots) {
      const screenshotPath = path.join(viewsDir, 'library.png');
      screenshotBytes = await captureScreenshot(page, screenshotPath);
      check.artifacts.push(toRepoRelative(screenshotPath));
    }

    // Opening a card must land on that item's stage.
    await waitForLibraryNetwork(page);
    const firstCard = page.locator('[data-library-card]').first();
    const firstAttr = await firstCard.getAttribute('data-library-card');
    const [firstSection, firstId] = (firstAttr ?? '').split('/');
    await firstCard.click();
    await waitForRoute(page, { section: firstSection, item: firstId, view: 'stage' });
    const opened = await page.evaluate(
      ({ section, id }) =>
        section === 'components'
          ? document.querySelector(`[data-stage-component="${id}"]`) !== null
          : document.querySelector(`[data-plate="${id}"]`) !== null,
      { section: firstSection, id: firstId },
    );
    await page.evaluate(() => {
      window.location.hash = '#view=library';
    });
    await waitForLibraryCards(page, library.total);
    await settle(page, 120);
    await waitForLibraryNetwork(page);

    const hiddenFocusables = await page.evaluate(() => {
      const hidden = [...document.querySelectorAll('[aria-hidden="true"]')];
      return hidden.reduce(
        (total, node) =>
          total +
          node.querySelectorAll(
            'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ).length,
        0,
      );
    });
    const overflow = await measureOverflow(page);
    const issues = diagnostics.take();
    const pass =
      hiddenFocusables === 0 &&
      countOk &&
      attrShapeOk &&
      filterOk &&
      categoryOk &&
      (categoryCount === null || (categoryCount > 0 && categoryCount < library.total)) &&
      searchCount > 0 &&
      searchCount < library.total &&
      opened &&
      themeAttr === theme &&
      overflow.overflowPx <= OVERFLOW_TOLERANCE_PX &&
      issues.issueCount === 0 &&
      (screenshots ? screenshotBytes >= MIN_SCREENSHOT_BYTES : true);

    check.pass = pass;
    check.counts = {
      cards: cardAttrs.length,
      expectedCards: library.total,
      countOk,
      filterOk,
      categoryOk,
      categoryCount,
      screensCount,
      searchCount,
      opened,
      hiddenFocusables,
      themeAttr,
      ...overflow,
      ...diagnosticsCounts(issues),
      ...(screenshots ? { screenshotBytes } : {}),
    };
    check.detail = pass
      ? `${cardAttrs.length}/${library.total} cards, section filter ${screensCount} screens, category filter ${categoryCount ?? 'n/a'}, search ${searchCount} cards, first card opened=${opened}, hiddenFocusables=${hiddenFocusables}, theme=${themeAttr}, overflow=${overflow.overflowPx}px`
      : `cards=${cardAttrs.length}/${library.total}, filter=${filterOk}, category=${categoryOk}/${categoryCount}, search=${searchCount}, opened=${opened}, hiddenFocusables=${hiddenFocusables}, theme=${themeAttr}, overflow=${overflow.overflowPx}px, ${describeIssues(issues)}`;
  } catch (error) {
    check.pass = false;
    check.detail = `library index check crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
  }
  report.add(check);
}

/**
 * Theme system: the pre-paint bootstrap resolves the OS preference, the toolbar
 * toggle pins the other theme and the choice survives a reload.
 */
async function runThemeSystemChecks({ browser, origin, library, report }) {
  console.log('\n── Theme system · toggle + persistence + system default ──');
  const toggleCheck = {
    id: 'theme:toggle-persist',
    group: 'theme',
    pass: false,
    detail: '',
    counts: {},
    artifacts: [],
  };
  const systemCheck = {
    id: 'theme:system-default',
    group: 'theme',
    pass: false,
    detail: '',
    counts: {},
    artifacts: [],
  };
  try {
    const context = await browser.newContext({
      viewport: {
        width: CONTROL_VIEWPORT.width,
        height: CONTROL_VIEWPORT.height,
      },
      colorScheme: 'dark',
    });
    try {
      const page = await context.newPage();
      const diagnostics = attachDiagnostics(page);
      await page.goto(`${origin}/#view=library`, {
        waitUntil: 'domcontentloaded',
        timeout: 20000,
      });
      await waitForLibraryCards(page, library.total);
      const initial = await page.evaluate(() => document.documentElement.dataset.theme);
      await page.locator('button[aria-label="Switch to light theme"]').first().click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', {
        timeout: 5000,
      });
      const stored = await page.evaluate(() => window.localStorage.getItem('eazy-ui.theme'));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForLibraryCards(page, library.total);
      const afterReload = await page.evaluate(() => document.documentElement.dataset.theme);
      const issues = diagnostics.take();
      const pass =
        initial === 'dark' && stored === 'light' && afterReload === 'light' && issues.issueCount === 0;
      toggleCheck.pass = pass;
      toggleCheck.counts = {
        initial,
        stored,
        afterReload,
        ...diagnosticsCounts(issues),
      };
      toggleCheck.detail = `initial dark → toggle light (stored=${stored}) → reload theme=${afterReload}, errors=${issues.issueCount}`;
    } finally {
      await context.close().catch(() => {});
    }
    const lightContext = await browser.newContext({
      viewport: {
        width: CONTROL_VIEWPORT.width,
        height: CONTROL_VIEWPORT.height,
      },
      colorScheme: 'light',
    });
    try {
      const page = await lightContext.newPage();
      const diagnostics = attachDiagnostics(page);
      await page.goto(`${origin}/#view=library`, {
        waitUntil: 'domcontentloaded',
        timeout: 20000,
      });
      await waitForLibraryCards(page, library.total);
      const resolved = await page.evaluate(() => document.documentElement.dataset.theme);
      const scheme = await page.evaluate(() => document.documentElement.style.colorScheme);
      const issues = diagnostics.take();
      const pass = resolved === 'light' && scheme === 'light' && issues.issueCount === 0;
      systemCheck.pass = pass;
      systemCheck.counts = { resolved, scheme, ...diagnosticsCounts(issues) };
      systemCheck.detail = `OS colorScheme=light with no stored preference resolved data-theme=${resolved}, color-scheme=${scheme}`;
    } finally {
      await lightContext.close().catch(() => {});
    }
  } catch (error) {
    toggleCheck.pass = false;
    toggleCheck.detail = `theme check crashed: ${truncate(error instanceof Error ? error.message : error, 300)}`;
  }
  report.add(toggleCheck);
  report.add(systemCheck);
}

async function writeSummary({ outDir, summary, report, startedAt }) {
  const payload = {
    ...summary,
    generatedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    thresholds: {
      overflowTolerancePx: OVERFLOW_TOLERANCE_PX,
      reducedMotionMaxSeconds: REDUCED_MOTION_MAX_SECONDS,
      minScreenshotBytes: MIN_SCREENSHOT_BYTES,
    },
    allowlist: [
      ...[...STATE_ALLOWLIST.entries()].map(([id, reason]) => ({ id, kind: 'state-distinctness', reason })),
      ...[...STATE_VISUAL_ALLOWLIST.entries()].map(([id, reason]) => ({ id, kind: 'visual-fidelity', reason })),
    ],
    totals: {
      checks: report.checks.length,
      passed: report.checks.length - report.failures.length,
      failed: report.failures.length,
    },
    checks: report.checks,
    failures: report.failures.map((failure) => ({ id: failure.id, detail: failure.detail })),
  };
  const summaryPath = path.join(outDir, 'summary.json');
  const temporaryPath = `${summaryPath}.tmp`;
  await fs.promises.writeFile(temporaryPath, `${JSON.stringify(payload, null, 2)}\n`);
  await fs.promises.rename(temporaryPath, summaryPath);
  return summaryPath;
}

function printFooter({ report, summaryPath, outDir, startedAt, chromePath, chromeVersion }) {
  const failures = report.failures;
  const durationSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\n${'─'.repeat(64)}`);
  console.log(
    `Checks: ${report.checks.length} total · ${report.checks.length - failures.length} passed · ${failures.length} failed · ${durationSeconds}s`,
  );
  if (failures.length > 0) {
    console.log('Failures:');
    for (const failure of failures) {
      console.log(`  FAIL  ${failure.id}  ${failure.detail}`);
    }
  }
  console.log(`Summary JSON: ${toRepoRelative(summaryPath)}`);
  console.log(`Screenshots: ${toRepoRelative(outDir)}/{desktop,mobile,reduced-motion}/`);
  if (chromePath) console.log(`Chrome: ${chromeVersion ?? 'unknown'} (${chromePath})`);
  console.log(failures.length === 0 ? 'RESULT: PASS' : 'RESULT: FAIL');
}

async function main() {
  const startedAt = Date.now();
  const argv = process.argv.slice(2);
  let options;
  try {
    options = parseArguments(argv);
  } catch (error) {
    console.error(`Visual verifier: ${error instanceof Error ? error.message : error}`);
    console.error('Usage: node scripts/verify-visual.mjs [--views=desktop,mobile] [--themes=dark,light] [--sections=components,screens,blocks,motion] [--ids=a,b] [--out=artifacts/verify]');
    process.exitCode = 1;
    return;
  }
  if (options.help) {
    console.log('Usage: node scripts/verify-visual.mjs [--views=desktop,mobile] [--themes=dark,light] [--sections=components,screens,blocks,motion] [--ids=a,b] [--out=artifacts/verify]');
    return;
  }

  const outDir = path.resolve(REPO_ROOT, options.outDir);
  const report = new CheckReport();
  const summary = {
    schemaVersion: 1,
    command: `node scripts/verify-visual.mjs${argv.length > 0 ? ` ${argv.join(' ')}` : ''}`,
    repoRoot: REPO_ROOT,
    environment: {},
    registry: {},
    viewports: [],
    allowlist: [],
    checks: [],
    failures: [],
    totals: {},
  };

  console.log(`\neazy-ui visual verifier · ${REPO_ROOT}`);
  console.log(`Artifacts: ${toRepoRelative(outDir)}`);

  // Fresh artifact tree: stale screenshots must never be mistaken for this run's evidence.
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'reduced-motion'), { recursive: true });

  /* --- Registry preflight: primitives are discovered, never hardcoded. --- */
  let registry;
  try {
    registry = readStudioPrimitives(REPO_ROOT);
  } catch (error) {
    report.add({
      id: 'registry:contract',
      group: 'preflight',
      pass: false,
      detail: `could not read STUDIO_PRIMITIVES: ${truncate(error instanceof Error ? error.message : error, 500)}`,
      counts: {},
      artifacts: [],
    });
    summary.registry = { error: truncate(error instanceof Error ? error.message : error, 500) };
    summary.repo = readGitState();
    const summaryPath = await writeSummary({ outDir, summary, report, startedAt });
    printFooter({ report, summaryPath, outDir, startedAt });
    process.exitCode = 1;
    return;
  }

  const selectedIds = options.ids
    ? registry.ids.filter((id) => options.ids.includes(id))
    : [...registry.ids];
  if (selectedIds.length === 0) {
    report.add({
      id: 'registry:selection',
      group: 'preflight',
      pass: false,
      detail: `--ids matched none of the ${registry.ids.length} registry primitives`,
      counts: {},
      artifacts: [],
    });
    summary.registry = { source: toRepoRelative(registry.filePath), count: registry.ids.length, ids: registry.ids };
    summary.repo = readGitState();
    const summaryPath = await writeSummary({ outDir, summary, report, startedAt });
    printFooter({ report, summaryPath, outDir, startedAt });
    process.exitCode = 1;
    return;
  }
  const availableIds = registry.ids.filter((_, index) => registry.available[index]);
  const viewports =
    options.views && options.views.length > 0
      ? VIEWPORTS.filter((viewport) => options.views.includes(viewport.id))
      : VIEWPORTS;
  if (viewports.length === 0) {
    throw new Error(`--views matched none of: ${VIEWPORTS.map((viewport) => viewport.id).join(', ')}`);
  }

  report.add({
    id: 'registry:contract',
    group: 'preflight',
    pass: true,
    detail: `discovered ${registry.ids.length} primitive ids from STUDIO_PRIMITIVES (indexes 01..${String(registry.ids.length).padStart(2, '0')}); route/state matrix covers ${selectedIds.length} of them`,
    counts: {
      primitives: registry.ids.length,
      available: availableIds.length,
      selected: selectedIds.length,
      statePresets: INTERACTIVE_STATES.length,
    },
    artifacts: [],
  });
  summary.registry = {
    source: registry.filePaths ? registry.filePaths.map((file) => toRepoRelative(file)) : toRepoRelative(registry.filePath),
    count: registry.ids.length,
    ids: registry.ids,
    available: availableIds,
    selected: selectedIds,
  };
  summary.viewports = viewports.map((viewport) => ({
    id: viewport.id,
    width: viewport.width,
    height: viewport.height,
    isMobile: viewport.isMobile,
  }));

  /* --- Build preflight. --- */
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    report.add({
      id: 'build:dist',
      group: 'preflight',
      pass: false,
      detail: 'dist/index.html is missing — run `npm run build` before the visual verifier',
      counts: {},
      artifacts: [],
    });
    summary.repo = readGitState();
    const summaryPath = await writeSummary({ outDir, summary, report, startedAt });
    printFooter({ report, summaryPath, outDir, startedAt });
    process.exitCode = 1;
    return;
  }

  let server = null;
  let browser = null;
  let chromePath = null;
  let chromeVersion = null;

  try {
    server = await createStaticServer({ rootDir: DIST_DIR });
    console.log(`Static server: ${server.origin} → dist/`);
    await runStaticServerContractChecks({ origin: server.origin, report });

    chromePath = resolveChromePath();
    if (!chromePath) {
      throw new Error(
        `No Chrome/Chromium executable found. Set CHROME_PATH or install one of: ${CHROME_CANDIDATES.join(', ')}`,
      );
    }
    browser = await chromium.launch({ executablePath: chromePath, headless: true, args: CHROME_ARGS });
    chromeVersion = browser.version();
    console.log(`Chrome: ${chromeVersion} (${chromePath})`);

    /* --- Library + theme selection (all derived from the sources). --- */
    let library;
    try {
      library = readLibrarySections(REPO_ROOT);
    } catch (error) {
      throw new Error(
        `could not read the library sections: ${error instanceof Error ? error.message : error}`,
      );
    }
    const knownSections = ['components', 'screens', 'blocks', 'motion'];
    const sectionFilter =
      options.sections && options.sections.length > 0 ? options.sections : knownSections;
    const unknownSections = sectionFilter.filter((section) => !knownSections.includes(section));
    if (unknownSections.length > 0) {
      throw new Error(`--sections matched none of: ${knownSections.join(', ')} (got ${unknownSections.join(', ')})`);
    }
    const chosenThemes =
      options.themes && options.themes.length > 0
        ? THEMES.filter((theme) => options.themes.includes(theme.id))
        : THEMES;
    if (chosenThemes.length === 0) {
      throw new Error(`--themes matched none of: ${THEMES.map((theme) => theme.id).join(', ')}`);
    }

    const componentItems = selectedIds.map((id) => ({ section: 'components', id }));
    const sectionItems = library.items.filter((item) => sectionFilter.includes(item.section));
    const stageItems = [
      ...(sectionFilter.includes('components') ? componentItems : []),
      ...sectionItems,
    ];
    if (stageItems.length === 0) {
      throw new Error('No items selected — check --ids / --sections');
    }
    const initialItem = stageItems[0];
    const specScreenshotIds = [
      ...(componentItems.length > 0 ? [`components:${componentItems[0].id}`] : []),
      ...sectionItems.map((item) => `${item.section}:${item.id}`),
    ];

    summary.themes = chosenThemes.map((theme) => theme.id);
    summary.library = {
      total: library.total,
      components: library.componentCount,
      sections: Object.fromEntries(
        Object.entries(library.sections).map(([section, entry]) => [section, entry.ids.length]),
      ),
      sectionFilter,
    };

    const concurrency = defaultConcurrency(10);

    /* --- A/B/F: every viewport, every theme (parallelized across isolated contexts). --- */
    const passConfigs = [];
    for (const theme of chosenThemes) {
      for (const viewport of viewports) {
        passConfigs.push({ theme, viewport });
      }
    }
    const passReports = await Promise.all(
      passConfigs.map(async ({ theme, viewport }) => {
        const localReport = new BufferedReport();
        const themeOutDir = theme.id === 'dark' ? outDir : path.join(outDir, theme.id);
        const viewsDir = path.join(themeOutDir, viewport.id);
        fs.mkdirSync(viewsDir, { recursive: true });
        // Bound artifact volume: dark gets both viewports, light gets desktop
        // screenshots with a full mobile pass that is checked but not captured.
        const screenshots = theme.id === 'dark' || viewport.id === 'desktop';
        const shardsForPass = screenshots
          ? Math.max(1, Math.min(3, Math.floor((concurrency - 1) / Math.max(1, passConfigs.length - 1))))
          : 1;
        const sessions = await Promise.all(
          Array.from({ length: shardsForPass }, () =>
            openStudioPage({
              browser,
              origin: server.origin,
              viewport,
              theme: theme.id,
              section: initialItem.section,
              initialId: initialItem.id,
            }),
          ),
        );
        const primary = sessions[0];
        try {
          await runLibraryIndexChecks({
            page: primary.page,
            origin: server.origin,
            diagnostics: primary.diagnostics,
            viewport,
            viewsDir,
            theme: theme.id,
            library,
            screenshots,
            report: localReport,
          });
          await runStageRouteChecks({
            page: primary.page,
            diagnostics: primary.diagnostics,
            sessions,
            viewport,
            viewsDir,
            items: stageItems,
            theme: theme.id,
            screenshots,
            report: localReport,
          });
          await runSpecChecks({
            page: primary.page,
            diagnostics: primary.diagnostics,
            sessions,
            viewport,
            viewsDir,
            items: stageItems,
            theme: theme.id,
            screenshotIds: viewport.id === 'desktop' ? specScreenshotIds : [],
            report: localReport,
          });
          if (componentItems.length > 0) {
            await runComposeChecks({
              page: primary.page,
              diagnostics: primary.diagnostics,
              viewport,
              viewsDir,
              registryIds: selectedIds,
              theme: theme.id,
              report: localReport,
            });
          }
        } finally {
          await Promise.all(sessions.map((s) => s.context.close().catch(() => {})));
        }
        return localReport;
      }),
    );
    for (const localReport of passReports) localReport.flushInto(report);

    /* --- C/D/E: six-state shards, keyboard, theme-system and reduced-motion in parallel. --- */
    const darkStateReport = new BufferedReport();
    const keyboardReport = new BufferedReport();
    const lightStateReport = new BufferedReport();
    const themeReport = new BufferedReport();
    const reducedReports = chosenThemes.map(() => new BufferedReport());

    const phaseTwoTasks = [];

    if (componentItems.length > 0) {
      const controlDir = path.join(outDir, CONTROL_VIEWPORT.id);
      fs.mkdirSync(controlDir, { recursive: true });
      const darkShards = chunkItems(selectedIds, Math.min(7, Math.max(1, concurrency - 2)));
      const darkShardReports = darkShards.map(() => new BufferedReport());

      for (let i = 0; i < darkShards.length; i++) {
        const shardIds = darkShards[i];
        const shardReport = darkShardReports[i];
        phaseTwoTasks.push(async () => {
          const session = await openStudioPage({
            browser,
            origin: server.origin,
            viewport: CONTROL_VIEWPORT,
            theme: 'dark',
            initialId: shardIds[0],
          });
          try {
            await runStateInspectorChecks({
              page: session.page,
              diagnostics: session.diagnostics,
              ids: shardIds,
              theme: 'dark',
              report: shardReport,
            });
          } finally {
            await session.context.close().catch(() => {});
          }
        });
      }

      if (sectionFilter.includes('components')) {
        phaseTwoTasks.push(async () => {
          const session = await openStudioPage({
            browser,
            origin: server.origin,
            viewport: CONTROL_VIEWPORT,
            theme: 'dark',
            initialId: componentItems[0].id,
          });
          try {
            await runKeyboardChecks({
              page: session.page,
              diagnostics: session.diagnostics,
              allIds: registry.ids,
              availableIds: availableIds.length > 0 ? availableIds : registry.ids,
              viewsDir: controlDir,
              report: keyboardReport,
            });
          } finally {
            await session.context.close().catch(() => {});
          }
        });
      }

      const lightStateIds = chosenThemes.some((theme) => theme.id === 'light') ? selectedIds : [];
      const lightShards = chunkItems(lightStateIds, Math.min(4, Math.max(1, concurrency - 2)));
      const lightShardReports = lightShards.map(() => new BufferedReport());
      for (let i = 0; i < lightShards.length; i++) {
        const shardIds = lightShards[i];
        const shardReport = lightShardReports[i];
        if (shardIds.length === 0) continue;
        phaseTwoTasks.push(async () => {
          const lightSession = await openStudioPage({
            browser,
            origin: server.origin,
            viewport: CONTROL_VIEWPORT,
            theme: 'light',
            initialId: shardIds[0],
          });
          try {
            await runStateInspectorChecks({
              page: lightSession.page,
              diagnostics: lightSession.diagnostics,
              ids: shardIds,
              theme: 'light',
              report: shardReport,
            });
          } finally {
            await lightSession.context.close().catch(() => {});
          }
        });
      }

      phaseTwoTasks._darkShardReports = darkShardReports;
      phaseTwoTasks._lightShardReports = lightShardReports;
    }

    if (chosenThemes.some((theme) => theme.id === 'light')) {
      phaseTwoTasks.push(() =>
        runThemeSystemChecks({ browser, origin: server.origin, library, report: themeReport }),
      );
    }

    for (let i = 0; i < chosenThemes.length; i++) {
      const theme = chosenThemes[i];
      const targetReport = reducedReports[i];
      phaseTwoTasks.push(() =>
        runReducedMotionChecks({
          browser,
          origin: server.origin,
          outDir,
          theme: theme.id,
          report: targetReport,
        }),
      );
    }

    await Promise.all(phaseTwoTasks.map((task) => task()));

    for (const shardReport of phaseTwoTasks._darkShardReports ?? []) shardReport.flushInto(darkStateReport);
    darkStateReport.flushInto(report);
    keyboardReport.flushInto(report);
    for (const shardReport of phaseTwoTasks._lightShardReports ?? []) shardReport.flushInto(lightStateReport);
    lightStateReport.flushInto(report);
    themeReport.flushInto(report);
    for (const r of reducedReports) r.flushInto(report);
  } catch (error) {
    report.add({
      id: 'fatal',
      group: 'fatal',
      pass: false,
      detail: truncate(error instanceof Error ? `${error.message}` : String(error), 800),
      counts: {},
      artifacts: [],
    });
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) await server.close().catch(() => {});
  }

  summary.environment = {
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    playwrightCore: readPlaywrightCoreVersion(),
    chromePath,
    chromeVersion,
  };
  summary.repo = readGitState();

  const summaryPath = await writeSummary({ outDir, summary, report, startedAt });
  printFooter({ report, summaryPath, outDir, startedAt, chromePath, chromeVersion });
  console.log(`Tree: ${summary.repo.head}${summary.repo.dirty ? ' (dirty)' : ' (clean)'}`);
  if (report.failures.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`Visual verifier crashed: ${error instanceof Error ? error.stack : error}`);
  process.exitCode = 1;
});
