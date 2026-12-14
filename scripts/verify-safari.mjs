#!/usr/bin/env node
/** Real Safari/WebDriver verification against the production build. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createStaticServer } from './verify/static-server.mjs';
import { readLibrarySections, readStudioPrimitives } from './verify/studio-source.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRIVER_PORT = Number(process.env.SAFARI_DRIVER_PORT ?? 9516);
const DRIVER = spawn('safaridriver', ['--port', String(DRIVER_PORT)], { stdio: 'ignore' });
const server = await createStaticServer({ rootDir: path.join(ROOT, 'dist') });
const checks = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const record = (id, pass, detail, counts = {}) => {
  checks.push({ id, pass, detail, counts });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
};

async function request(method, pathname, body) {
  const response = await fetch(`http://127.0.0.1:${DRIVER_PORT}${pathname}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await response.json();
  if (!response.ok || payload.value?.error) {
    throw new Error(`${method} ${pathname}: ${payload.value?.message ?? payload.value?.error ?? response.status}`);
  }
  return payload.value;
}

async function waitForDriver() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      await request('GET', '/status');
      return;
    } catch {
      await sleep(100);
    }
  }
  throw new Error('safaridriver did not become ready');
}

let sessionId;
let serverOrigin;
try {
  await waitForDriver();
  serverOrigin = server.origin;
  const session = await request('POST', '/session', {
    capabilities: { alwaysMatch: { browserName: 'safari' } },
  });
  sessionId = session.sessionId;
  const execute = async (script, args = []) =>
    request('POST', `/session/${sessionId}/execute/sync`, { script, args });
  const go = async (url) => request('POST', `/session/${sessionId}/url`, { url });
  const back = async () => request('POST', `/session/${sessionId}/back`, {});
  const rect = async (width, height) =>
    request('POST', `/session/${sessionId}/window/rect`, { width, height, x: 0, y: 0 });
  const key = async (value) =>
    request('POST', `/session/${sessionId}/actions`, {
      actions: [{ type: 'key', id: 'keyboard', actions: [{ type: 'keyDown', value }, { type: 'keyUp', value }] }],
    });

  const waitFor = async (script, timeout = 15_000) => {
    const started = Date.now();
    let last;
    while (Date.now() - started < timeout) {
      try {
        last = await execute(`return (${script})`);
        if (last) return last;
      } catch (error) {
        last = error.message;
      }
      await sleep(60);
    }
    throw new Error(`Timed out waiting for ${script}; last=${last}`);
  };

  const route = async (section, id, view = 'stage') => {
    const hash = view === 'library' ? '#view=library' : `#section=${section}&item=${id}&view=${view}`;
    await execute(`window.location.hash=${JSON.stringify(hash)}`);
    if (view === 'library') {
      await waitFor(`document.querySelector('[aria-label="Search the library"]') !== null`);
      return;
    }
    if (view === 'spec') {
      await waitFor(`document.querySelector('[data-spec-section="${id}"]') !== null`);
      return;
    }
    if (view === 'composed') {
      await waitFor(`document.body.innerText.includes('App Launch Teaser')`);
      return;
    }
    const selector = section === 'components' ? `[data-stage-component="${id}"]` : `[data-plate="${id}"]`;
    await waitFor(`document.querySelector('${selector}') !== null`);
    await waitFor(`document.querySelector('[aria-label="Loading component stage"]') === null`);
  };

  const measure = async () => execute(`
    const root = document.querySelector('[data-stage-component],[data-plate]');
    const overflow = Math.max(0, document.documentElement.scrollWidth - innerWidth);
    let clippedTop = 0;
    if (root) {
      const content = [...root.children].find((element) => {
        const style = getComputedStyle(element);
        return style.position !== 'absolute' && style.position !== 'fixed' && element.getAttribute('aria-hidden') !== 'true' && element.getBoundingClientRect().height > 0;
      });
      if (content) clippedTop = Math.max(0, Math.round(root.getBoundingClientRect().top - content.getBoundingClientRect().top));
    }
    const selector = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="radio"], [role="tab"], [role="switch"], [role="slider"], [role="spinbutton"], [role="option"], [role="treeitem"]';
    const under24 = [];
    for (const element of document.querySelectorAll(selector)) {
      const style = getComputedStyle(element);
      const initial = element.getBoundingClientRect();
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0 || initial.width === 0 || initial.height === 0 || element.closest('[inert],[aria-hidden="true"]')) continue;
      const target = element.matches('input[type="checkbox"],input[type="radio"]') && element.closest('label') ? element.closest('label') : element;
      const rect = target.getBoundingClientRect();
      let left = rect.left, right = rect.right, top = rect.top, bottom = rect.bottom;
      for (const pseudo of ['::before','::after']) {
        const paint = getComputedStyle(target, pseudo);
        if (paint.content === 'none' || paint.position !== 'absolute' || paint.pointerEvents === 'none') continue;
        const number = (value) => { const parsed = Number.parseFloat(value); return Number.isFinite(parsed) ? parsed : null; };
        const pl = number(paint.left), pr = number(paint.right), pt = number(paint.top), pb = number(paint.bottom);
        if (pl !== null && pr !== null) { left = Math.min(left, rect.left + pl); right = Math.max(right, rect.right - pr); }
        if (pt !== null && pb !== null) { top = Math.min(top, rect.top + pt); bottom = Math.max(bottom, rect.bottom - pb); }
      }
      if (right - left < 24 || bottom - top < 24) under24.push((element.getAttribute('aria-label') || element.textContent || element.tagName).trim().replace(/\\s+/g,' ').slice(0,70));
    }
    return { present: !!root, overflow, clippedTop, under24 };
  `);

  const primitiveIds = readStudioPrimitives(ROOT).ids;
  const { items } = readLibrarySections(ROOT);
  const allItems = [...primitiveIds.map((id) => ({ section: 'components', id })), ...items];
  const stateLabels = ['Live', 'Hover', 'Focus', 'Active', 'Loading', 'Disabled'];
  const selectState = async (label) => {
    await execute(`[...document.querySelectorAll('[aria-label="Component interactive state preset"] button')].find((button) => button.textContent.trim() === ${JSON.stringify(label)})?.click()`);
    await sleep(70);
  };
  const signature = async () => execute(`
    const root = document.querySelector('[data-stage-component]');
    if (!root) return '';
    const clone = root.cloneNode(true);
    clone.querySelectorAll('[style],[id]').forEach((element) => { element.removeAttribute('style'); element.removeAttribute('id'); });
    return clone.outerHTML;
  `);

  await go(`${serverOrigin}/#view=library`);
  await execute(`
    localStorage.setItem('eazy-ui.theme', 'dark');
    window.__eazyErrors = [];
    addEventListener('error', (event) => window.__eazyErrors.push(String(event.message || event.error || 'error')));
    addEventListener('unhandledrejection', (event) => window.__eazyErrors.push(String(event.reason || 'unhandled rejection')));
  `);

  for (const viewport of [{ id: 'desktop', width: 1440, height: 900 }, { id: 'mobile', width: 375, height: 812 }]) {
    await rect(viewport.width, viewport.height);
    await route('components', 'prompt-box', 'library');
    const library = await execute(`({ cards: document.querySelectorAll('[data-library-card]').length, overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth), innerWidth })`);
    record(`safari:library:${viewport.id}`, library.cards === allItems.length && library.overflow <= 1, `${library.cards}/${allItems.length} cards; overflow=${library.overflow}px; innerWidth=${library.innerWidth}`, library);
    await route('components', 'prompt-box', 'composed');
    const composedOverflow = await execute(`Math.max(0, document.documentElement.scrollWidth - innerWidth)`);
    record(`safari:compose:${viewport.id}`, composedOverflow <= 1, `Compose rendered; overflow=${composedOverflow}px`, { overflow: composedOverflow });

    let routeFailures = 0;
    let targetFailures = 0;
    const failures = [];
    for (const { section, id } of allItems) {
      try {
        await route(section, id, 'stage');
        const result = await measure();
        targetFailures += result.under24.length;
        if (!result.present || result.overflow > 1 || result.clippedTop > 2 || result.under24.length > 0) {
          routeFailures += 1;
          failures.push(`${section}/${id}: ${JSON.stringify(result)}`);
        }
      } catch (error) {
        routeFailures += 1;
        failures.push(`${section}/${id}: ${error.message}`);
      }
    }
    record(`safari:stage-routes:${viewport.id}`, routeFailures === 0, `${allItems.length - routeFailures}/${allItems.length} routes; under24=${targetFailures}; ${failures.slice(0, 3).join(' | ')}`, { failures, targetFailures });

    let specFailures = 0;
    for (const { section, id } of allItems) {
      try {
        await route(section, id, 'spec');
        const valid = await execute(`document.querySelectorAll('[data-spec-section]').length === 1 && document.querySelector('[data-spec-section="${id}"]') !== null && Math.max(0, document.documentElement.scrollWidth - innerWidth) <= 1`);
        if (!valid) specFailures += 1;
      } catch {
        specFailures += 1;
      }
    }
    record(`safari:spec-routes:${viewport.id}`, specFailures === 0, `${allItems.length - specFailures}/${allItems.length} spec sheets`, { specFailures });
  }

  await rect(1440, 900);
  let stateFailures = 0;
  for (const id of primitiveIds) {
    try {
      await route('components', id, 'stage');
      const signatures = [];
      for (const label of stateLabels) {
        await selectState(label);
        signatures.push(await signature());
      }
      const distinct = new Set(signatures).size;
      if (id !== 'command-palette' && distinct !== 6) stateFailures += 1;
      if (id === 'command-palette' && distinct !== 1) stateFailures += 1;
    } catch {
      stateFailures += 1;
    }
  }
  record('safari:six-state-signatures', stateFailures === 0, `${primitiveIds.length - stateFailures}/${primitiveIds.length} primitive state matrices`, { stateFailures });

  await route('components', 'text-field', 'stage');
  await execute(`document.querySelector('[aria-label="Back to the library index"]').click()`);
  await waitFor(`document.querySelector('[aria-label="Search the library"]') !== null`);
  await back();
  await waitFor(`document.querySelector('[data-stage-component="text-field"]') !== null`);
  record('safari:history-back', true, 'Browser Back restores TextField Stage');

  await route('components', 'message-actions', 'stage');
  await execute(`Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new DOMException('Denied', 'NotAllowedError')) } }); document.querySelector('[aria-label="Copy message"]').click()`);
  await waitFor(`document.body.innerText.includes('Copy failed. Check clipboard permissions and try again.')`);
  record('safari:clipboard-rejection', true, 'Clipboard rejection is visible and never reports Copied');

  await route('components', 'tooltip', 'stage');
  await execute(`document.querySelector('[aria-label="Keyboard shortcuts"]').dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))`);
  await waitFor(`document.querySelector('[role="tooltip"]') !== null`);
  await execute(`document.querySelector('[role="tooltip"]').dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))`);
  await sleep(200);
  const tooltipVisible = await execute(`document.querySelector('[role="tooltip"]') !== null`);
  await key('');
  await waitFor(`document.querySelector('[role="tooltip"]') === null`);
  record('safari:tooltip-dismissal', tooltipVisible, 'Tooltip remains hoverable and Escape dismisses it');

  await route('components', 'action-popover', 'stage');
  await execute(`[...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Delete…').click()`);
  await waitFor(`document.querySelector('[role="dialog"]') !== null`);
  const modal = await execute(`({ focus: document.activeElement?.textContent?.trim(), inert: document.querySelector('#root')?.hasAttribute('inert'), overflow: document.body.style.overflow })`);
  await key('');
  await waitFor(`document.querySelector('[role="dialog"]') === null`);
  const restored = await execute(`({ focus: document.activeElement?.textContent?.trim(), inert: document.querySelector('#root')?.hasAttribute('inert'), overflow: document.body.style.overflow })`);
  record('safari:dialog-focus', modal.focus === 'Cancel' && modal.inert && modal.overflow === 'hidden' && restored.focus === 'Delete…' && !restored.inert && restored.overflow !== 'hidden', `initial=${modal.focus}; restored=${restored.focus}`, { modal, restored });

  await route('components', 'approval-card', 'stage');
  await execute(`document.querySelector('[aria-label="Simulate prefers-reduced-motion"]').click()`);
  const motion = await execute(`Math.max(...[...document.querySelectorAll('.btn')].map((element) => parseFloat(getComputedStyle(element).transitionDuration) || 0))`);
  record('safari:reduced-motion', motion <= 0.02, `Studio reduced-motion max .btn transition=${motion}s`, { motion });

  const runtimeErrors = await execute(`window.__eazyErrors || []`);
  record('safari:runtime-errors', runtimeErrors.length === 0, runtimeErrors.join(' | ') || 'No captured JavaScript errors', { runtimeErrors });

} catch (error) {
  record('safari:driver', false, error instanceof Error ? error.message : String(error));
} finally {
  if (sessionId) {
    try { await request('DELETE', `/session/${sessionId}`); } catch { /* already closed */ }
  }
  DRIVER.kill();
  await server.close();
}

const outDir = path.join(ROOT, 'artifacts', 'verify-safari');
await fs.promises.mkdir(outDir, { recursive: true });
await fs.promises.writeFile(
  path.join(outDir, 'summary.json'),
  `${JSON.stringify({ browser: 'Safari WebDriver', driver: 'safaridriver', checks }, null, 2)}\n`,
);

const failures = checks.filter((check) => !check.pass);
console.log(`\nSafari checks: ${checks.length} total · ${checks.length - failures.length} passed · ${failures.length} failed`);
console.log('Summary JSON: artifacts/verify-safari/summary.json');
if (failures.length > 0 || checks.length === 0) process.exitCode = 1;
