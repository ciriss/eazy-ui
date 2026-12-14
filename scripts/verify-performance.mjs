#!/usr/bin/env node
/** Bundle-size and route-level code-loading contract for the production build. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createStaticServer } from './verify/static-server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const CHROME = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean).find((candidate) => {
  try { return fs.statSync(candidate).isFile(); } catch { return false; }
});
if (!CHROME) throw new Error('Real Chrome was not found. Set CHROME_PATH and retry.');

const MAX_CHUNK_BYTES = 500 * 1024;
const assetsDir = path.join(DIST, 'assets');
const assets = fs.readdirSync(assetsDir).filter((file) => file.endsWith('.js')).map((file) => ({
  file,
  bytes: fs.statSync(path.join(assetsDir, file)).size,
})).sort((a, b) => b.bytes - a.bytes);
const oversized = assets.filter((asset) => asset.bytes > MAX_CHUNK_BYTES);
const checks = [];
const record = (id, pass, detail, counts = {}) => {
  checks.push({ id, pass, detail, counts });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
};
record('bundle:no-chunk-over-500kb', oversized.length === 0, oversized.length ? JSON.stringify(oversized) : `${assets.length} JS chunks; largest=${assets[0]?.file} ${assets[0]?.bytes} bytes`, { largest: assets[0], oversized });

const server = await createStaticServer({ rootDir: DIST });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const requests = [];
  const errors = [];
  page.on('response', async (response) => {
    if (response.request().resourceType() !== 'script') return;
    const name = response.url().split('/').pop();
    requests.push({ name, status: response.status() });
  });
  page.on('pageerror', (error) => errors.push(error.message));
  const route = async (section, id) => {
    await page.evaluate(({ section, id }) => { window.location.hash = `#section=${section}&item=${id}&view=stage`; }, { section, id });
    await page.locator(section === 'components' ? `[data-stage-component="${id}"]` : `[data-plate="${id}"]`).waitFor();
    await page.waitForFunction(() => document.querySelector('[aria-label="Loading component stage"]') === null);
  };
  const names = () => requests.map((request) => request.name);
  const has = (fragment) => names().some((name) => name.includes(fragment));

  await page.goto(`${server.origin}/#section=components&item=approval-card&view=stage`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-stage-component="approval-card"]').waitFor();
  await page.waitForFunction(() => document.querySelector('[aria-label="Loading component stage"]') === null);
  const initialRequests = names();
  record(
    'loading:initial-route-is-scoped',
    has('agents-runs') && !has('base-primitives') && !has('ai-output') && !has('agent-views'),
    `ApprovalCard loads agents-runs without Base/AI Output/Agent Views (${initialRequests.length} scripts)`,
    { initialRequests },
  );

  await route('components', 'ai-answer');
  record('loading:next-route-lazy-loads-group', has('ai-output'), 'AI Output chunk loads on demand');
  await route('components', 'approval-card');
  const agentsRunsRequests = requests.filter((request) => request.name.includes('agents-runs')).length;
  record('loading:module-cache-prevents-refetch', agentsRunsRequests === 1, `agents-runs requests after returning=${agentsRunsRequests}`, { agentsRunsRequests });

  await route('components', 'text-field');
  record('loading:base-group-lazy-loads', has('base-primitives'), 'Base primitive chunk loads on demand');
  await route('screens', 'agent-run');
  record('loading:screen-lazy-loads', has('AgentRun'), 'AgentRun plate chunk loads on demand');
  record('loading:no-runtime-errors', errors.length === 0, errors.join(' | ') || 'No JavaScript errors while switching lazy routes', { errors });
} finally {
  await browser.close();
  await server.close();
}

const outDir = path.join(ROOT, 'artifacts', 'verify-performance');
await fs.promises.mkdir(outDir, { recursive: true });
await fs.promises.writeFile(path.join(outDir, 'summary.json'), `${JSON.stringify({ maxChunkBytes: MAX_CHUNK_BYTES, assets, checks }, null, 2)}\n`);
const failures = checks.filter((check) => !check.pass);
console.log(`\nPerformance checks: ${checks.length} total · ${checks.length - failures.length} passed · ${failures.length} failed`);
console.log('Summary JSON: artifacts/verify-performance/summary.json');
if (failures.length > 0) process.exitCode = 1;
