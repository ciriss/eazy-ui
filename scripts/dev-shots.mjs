#!/usr/bin/env node
/**
 * Dev screenshot helper for design QA (not part of `npm run verify`).
 *
 * Serves the built `dist/` and captures any hash route in either theme at
 * desktop and mobile sizes, so a teammate can look at what they actually
 * shipped instead of guessing.
 *
 * Usage:
 *   npm run build
 *   node scripts/dev-shots.mjs --routes=stage:data-table,stage:approval-card --themes=dark,light
 *   node scripts/dev-shots.mjs --routes=library --themes=dark --views=desktop
 *   node scripts/dev-shots.mjs --routes=stage:agent-run --themes=light --hash="#section=screens&item=agent-run&view=stage"
 *   node scripts/dev-shots.mjs --routes=all --ids=approval-card,tool-call-card
 *
 * Route grammar:
 *   library                        → the Library index (default view)
 *   stage:<id>                     → #component=<id>&view=stage
 *   spec:<id>                      → #component=<id>&view=spec
 *   composed                       → #component=prompt-box&view=composed
 *   item:<section>/<id>            → #section=<section>&item=<id>&view=stage
 *   hash:<hash>                    → arbitrary hash passed through as-is
 *
 * Output: artifacts/shots/<theme>/<view>/<route-with-slashes-replaced>.png
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createStaticServer } from './verify/static-server.mjs';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..');
const DIST_DIR = path.join(REPO_ROOT, 'dist');
const DEFAULT_OUT = path.join(REPO_ROOT, 'artifacts/shots');

const VIEWPORTS = {
  desktop: { width: 1440, height: 900, isMobile: false, hasTouch: false },
  mobile: { width: 375, height: 812, isMobile: true, hasTouch: true },
};

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/opt/homebrew/bin/chromium',
].filter(Boolean);

function parseArgs(argv) {
  const options = {
    routes: [],
    themes: ['dark', 'light'],
    views: ['desktop'],
    out: DEFAULT_OUT,
    dist: DIST_DIR,
    wait: 450,
    fullPage: false,
    scroll: 0,
  };
  for (const argument of argv) {
    if (argument.startsWith('--routes=')) options.routes.push(...argument.slice(9).split(','));
    else if (argument.startsWith('--route=')) options.routes.push(argument.slice(8));
    else if (argument.startsWith('--themes=')) options.themes = argument.slice(9).split(',');
    else if (argument.startsWith('--views=')) options.views = argument.slice(8).split(',');
    else if (argument.startsWith('--out=')) options.out = argument.slice(6);
    else if (argument.startsWith('--dist=')) options.dist = path.resolve(REPO_ROOT, argument.slice(7));
    else if (argument.startsWith('--wait=')) options.wait = Number(argument.slice(7));
    else if (argument === '--full') options.fullPage = true;
    else if (argument.startsWith('--scroll=')) options.scroll = Number(argument.slice(9));
    else if (argument === '--help' || argument === '-h') {
      console.log(
        'node scripts/dev-shots.mjs --routes=library,stage:data-table --themes=dark,light --views=desktop,mobile [--out=dir] [--dist=dir] [--wait=450] [--full] [--scroll=px]',
      );
      process.exit(0);
    } else throw new Error(`Unknown argument: ${argument}`);
  }
  options.routes = options.routes.map((value) => value.trim()).filter(Boolean);
  if (options.routes.length === 0) options.routes = ['library'];
  return options;
}

function routeToHash(route) {
  if (route.startsWith('hash:')) return route.slice(5);
  if (route === 'library') return '#view=library';
  if (route === 'composed') return '#component=prompt-box&view=composed';
  if (route.startsWith('stage:')) return `#component=${route.slice(6)}&view=stage`;
  if (route.startsWith('spec:')) return `#component=${route.slice(5)}&view=spec`;
  if (route.startsWith('item:')) {
    const [section, item] = route.slice(5).split('/');
    return `#section=${section}&item=${item}&view=stage`;
  }
  throw new Error(`Unrecognized route: ${route}`);
}

function safeName(route) {
  return route.replace(/^hash:/, '').replace(/[^a-z0-9-]+/gi, '_').slice(0, 80) || 'route';
}

function resolveChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {
      // next
    }
  }
  throw new Error('No Chrome binary found; set CHROME_PATH to test locally.');
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(path.join(options.dist, 'index.html'))) {
    throw new Error(`${path.relative(REPO_ROOT, options.dist)}/ is missing; build first.`);
  }
  fs.rmSync(options.out, { recursive: true, force: true });
  fs.mkdirSync(options.out, { recursive: true });

  const server = await createStaticServer({ rootDir: options.dist });
  const browser = await chromium.launch({
    executablePath: resolveChrome(),
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--autoplay-policy=no-user-gesture-required',
      '--mute-audio',
      '--force-color-profile=srgb',
    ],
  });

  const failures = [];
  try {
    for (const theme of options.themes) {
      for (const view of options.views) {
        const viewport = VIEWPORTS[view];
        if (!viewport) throw new Error(`Unknown viewport: ${view}`);
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          isMobile: viewport.isMobile,
          hasTouch: viewport.hasTouch,
          colorScheme: theme,
          deviceScaleFactor: 1,
        });
        await context.addInitScript(
          ([nextTheme]) => {
            window.localStorage.setItem('eazy-ui.theme', nextTheme);
          },
          [theme],
        );
        const page = await context.newPage();
        const benign = [/\/favicon\.ico/];
        page.on('console', (message) => {
          // Resource 404s are validated through the response listener; the
          // browser's console text does not carry the URL.
          if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) {
            failures.push(`${theme}/${view}: console ${message.text()}`);
          }
        });
        page.on('response', (response) => {
          if (response.status() < 400) return;
          const url = response.url();
          if (benign.some((pattern) => pattern.test(url))) return;
          failures.push(`${theme}/${view}: HTTP ${response.status()} ${url}`);
        });
        page.on('pageerror', (error) => failures.push(`${theme}/${view}: pageerror ${error.message}`));

        for (const route of options.routes) {
          const hash = routeToHash(route);
          const url = `${server.origin}/${hash}`;
          await page.goto(url, { waitUntil: 'networkidle' });
          await page.waitForTimeout(options.wait);
          if (options.fullPage) {
            // Walk the page once so IntersectionObserver-driven previews mount
            // before the full-page capture; then return to the top.
            await page.evaluate(async () => {
              const step = Math.max(320, Math.floor(window.innerHeight * 0.8));
              for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
                window.scrollTo(0, y);
                await new Promise((resolve) => setTimeout(resolve, 90));
              }
              window.scrollTo(0, 0);
            });
            await page.waitForTimeout(options.wait);
          }
          if (options.scroll > 0) {
            await page.evaluate((y) => window.scrollTo(0, y), options.scroll);
            await page.waitForTimeout(240);
          }
          const target = path.join(options.out, theme, view);
          fs.mkdirSync(target, { recursive: true });
          const file = path.join(target, `${safeName(route)}.png`);
          await page.screenshot({ path: file, fullPage: options.fullPage });
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          );
          console.log(
            `${overflow > 1 ? 'OVERFLOW' : 'OK'}  ${theme}/${view}  ${route}  → ${path.relative(REPO_ROOT, file)}${overflow > 1 ? ` (${overflow}px)` : ''}`,
          );
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
  if (failures.length) {
    console.error('\nConsole/page errors:');
    for (const failure of failures) console.error(`  ${failure}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
