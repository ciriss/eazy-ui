#!/usr/bin/env node
/** Mobile pointer-target audit. Fails below WCAG 2.5.8's 24 CSS px floor. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStaticServer } from './verify/static-server.mjs';
import { readLibrarySections, readStudioPrimitives } from './verify/studio-source.mjs';
import { chunkItems, defaultConcurrency, launchChrome } from './verify/browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MINIMUM = 24;
const RECOMMENDED = 44;
const server = await createStaticServer({ rootDir: path.join(ROOT, 'dist') });
const { browser } = await launchChrome(['--no-sandbox']);
const records = [];
const errors = [];

async function measure(page, scope, targetList = records) {
  const targets = await page.evaluate(() => {
    const selector = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="radio"], [role="tab"], [role="switch"], [role="slider"], [role="spinbutton"], [role="option"], [role="treeitem"], [role="separator"][tabindex]';
    const visible = (element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && rect.width > 0 && rect.height > 0 && !element.closest('[inert],[aria-hidden="true"]');
    };
    return [...document.querySelectorAll(selector)].filter(visible).map((element, index) => {
      const target = element.matches('input[type="checkbox"],input[type="radio"]') && element.closest('label')
        ? element.closest('label')
        : element;
      const rect = target.getBoundingClientRect();
      let left = rect.left;
      let right = rect.right;
      let top = rect.top;
      let bottom = rect.bottom;
      // Generated content belongs to the target too. Include absolute ::before/::after
      // hit areas instead of under-measuring compact controls with expanded pseudo hit boxes.
      for (const pseudo of ['::before', '::after']) {
        const style = getComputedStyle(target, pseudo);
        if (style.content === 'none' || style.position !== 'absolute' || style.pointerEvents === 'none') continue;
        const number = (value) => {
          const parsed = Number.parseFloat(value);
          return Number.isFinite(parsed) ? parsed : null;
        };
        const pseudoLeft = number(style.left);
        const pseudoRight = number(style.right);
        const pseudoTop = number(style.top);
        const pseudoBottom = number(style.bottom);
        if (pseudoLeft !== null && pseudoRight !== null) {
          left = Math.min(left, rect.left + pseudoLeft);
          right = Math.max(right, rect.right - pseudoRight);
        }
        if (pseudoTop !== null && pseudoBottom !== null) {
          top = Math.min(top, rect.top + pseudoTop);
          bottom = Math.max(bottom, rect.bottom - pseudoBottom);
        }
      }
      return {
        key: `${element.tagName}:${index}`,
        name: element.getAttribute('aria-label') || element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 80) || element.tagName,
        tag: element.tagName,
        role: element.getAttribute('role'),
        width: Math.round((right - left) * 100) / 100,
        height: Math.round((bottom - top) * 100) / 100,
      };
    });
  });
  targetList.push({ scope, targets });
}

try {
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));

  const { items } = readLibrarySections(ROOT);
  const allItems = [
    ...readStudioPrimitives(ROOT).ids.map((id) => ({ section: 'components', id })),
    ...items,
  ];
  const shards = chunkItems(allItems, defaultConcurrency(4));
  const shardRecords = await Promise.all(
    shards.map(async (shard, idx) => {
      const workerPage = idx === 0 ? page : await context.newPage();
      if (idx > 0) workerPage.on('pageerror', (error) => errors.push(error.message));
      const local = [];
      for (const { section, id } of shard) {
        await workerPage.goto(`${server.origin}/#section=${section}&item=${id}&view=stage`, { waitUntil: 'domcontentloaded' });
        await workerPage.locator(section === 'components' ? `[data-stage-component="${id}"]` : `[data-plate="${id}"]`).waitFor();
        await workerPage.waitForFunction((currentSection) => {
          if (document.querySelector('[aria-label="Loading component stage"]')) return false;
          if (currentSection !== 'components') {
            const plate = document.querySelector('[data-plate]');
            if (!plate || plate.textContent?.trim() === 'Loading plate') return false;
          }
          return true;
        }, section);
        await measure(workerPage, `${section}/${id}`, local);
      }
      if (idx > 0) await workerPage.close();
      return local;
    }),
  );
  for (const local of shardRecords) records.push(...local);

  await page.goto(`${server.origin}/#view=library`, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Search the library').waitFor();
  await measure(page, 'shell/library');

  await page.goto(`${server.origin}/#section=components&item=action-popover&view=stage`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-stage-component="action-popover"]').waitFor();
  await page.getByRole('button', { name: 'Open library navigation drawer' }).click();
  await page.getByRole('dialog', { name: 'Library navigation' }).waitFor();
  await measure(page, 'shell/mobile-drawer');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Open command palette', exact: true }).first().click();
  await page.getByRole('dialog', { name: 'Command palette' }).waitFor();
  await page.getByRole('combobox').fill('a');
  await measure(page, 'shell/command-palette');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menu').waitFor();
  await measure(page, 'overlay/action-popover');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Delete…', exact: true }).click();
  await page.getByRole('dialog', { name: 'Delete draft?' }).waitFor();
  await measure(page, 'overlay/confirm-dialog');
  await page.keyboard.press('Escape');
  await context.close();
} finally {
  await browser.close();
  await server.close();
}

const flat = records.flatMap((record) => record.targets.map((target) => ({ scope: record.scope, ...target })));
const under24 = flat.filter((target) => target.width < MINIMUM || target.height < MINIMUM);
const under44 = flat.filter((target) => target.width < RECOMMENDED || target.height < RECOMMENDED);
const byScope = Object.fromEntries(records.map((record) => [
  record.scope,
  {
    targets: record.targets.length,
    under24: record.targets.filter((target) => target.width < MINIMUM || target.height < MINIMUM).length,
    under44: record.targets.filter((target) => target.width < RECOMMENDED || target.height < RECOMMENDED).length,
  },
]));
const summary = {
  standard: { minimumCssPx: MINIMUM, recommendedCssPx: RECOMMENDED },
  viewport: { width: 375, height: 812, isMobile: true, hasTouch: true },
  scopes: records.length,
  totalTargets: flat.length,
  under24Count: under24.length,
  under44Count: under44.length,
  runtimeErrors: errors,
  under24,
  byScope,
};
const outDir = path.join(ROOT, 'artifacts', 'hit-targets');
await fs.promises.mkdir(outDir, { recursive: true });
await fs.promises.writeFile(path.join(outDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify({ scopes: records.length, totalTargets: flat.length, under24Count: under24.length, under44Count: under44.length, runtimeErrors: errors, under24 }, null, 2));
console.log('Summary JSON: artifacts/hit-targets/summary.json');
if (under24.length > 0 || errors.length > 0) process.exitCode = 1;
