#!/usr/bin/env node
/** Focused production-browser checks for interaction outcomes, not screenshots. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStaticServer } from './verify/static-server.mjs';
import { launchChrome } from './verify/browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const checks = [];
const record = (id, pass, detail) => {
  checks.push({ id, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
};

const server = await createStaticServer({ rootDir: path.join(ROOT, 'dist') });
const { browser } = await launchChrome([
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--mute-audio',
]);

try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'dark',
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: () => Promise.reject(new DOMException('Denied by interaction test', 'NotAllowedError')),
      },
    });
  });
  const page = await context.newPage();
  const errors = [];
  const ignoredResources = [];
  const benignResource = (url) => /\/favicon\.ico(?:$|\?)/.test(url);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() < 400) return;
    if (benignResource(response.url())) ignoredResources.push(response.url());
    else errors.push(`HTTP ${response.status()}: ${response.url()}`);
  });
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const url = message.location().url;
    if (benignResource(url) || benignResource(message.text())) {
      ignoredResources.push(url || message.text());
      return;
    }
    if (/failed to load resource/i.test(message.text()) && ignoredResources.length > 0) return;
    errors.push(`${message.text()}${url ? ` (${url})` : ''}`);
  });

  const route = async (id, section = 'components') => {
    await page.goto(`${server.origin}/#section=${section}&item=${id}&view=stage`, {
      waitUntil: 'domcontentloaded',
    });
    await page.locator(`[data-stage-component="${id}"]`).waitFor();
  };

  await route('text-field');
  await page.getByRole('button', { name: 'Back to the library index', exact: true }).click();
  await page.getByLabel('Search the library').waitFor();
  await page.waitForURL(/#view=library$/);
  await page.waitForTimeout(100);
  await page.goBack();
  await page.locator('[data-stage-component="text-field"]').waitFor();
  record(
    'history:back-restores-stage',
    page.url().includes('#section=components&item=text-field&view=stage'),
    'Library navigation pushes one entry; browser Back restores the component Stage',
  );

  await page.goto(`${server.origin}/#view=library&filter=components`);
  const lastCard = page.locator('[data-library-card] > button').last();
  await lastCard.waitFor();
  await lastCard.scrollIntoViewIfNeeded();
  const catalogTop = await page.evaluate(() => window.scrollY);
  const cardId = await lastCard.getAttribute('id');
  await lastCard.click();
  await page.locator('[data-stage-component]').waitFor();
  await page.goBack();
  await page.getByLabel('Filter by component category').waitFor();
  const restoredCatalog = await page.evaluate(() => ({
    top: window.scrollY,
    focus: document.activeElement?.id,
    filter: window.location.hash,
  }));
  record(
    'history:back-restores-catalog',
    catalogTop > 0 && Math.abs(restoredCatalog.top - catalogTop) < 2 && restoredCatalog.focus === cardId &&
      restoredCatalog.filter === '#view=library&filter=components',
    `Restored ${restoredCatalog.focus} at ${restoredCatalog.top}px (left at ${catalogTop}px)`,
  );

  await page.goto(`${server.origin}/#view=library`);
  await page.getByLabel('Jump to section').selectOption('illustrations');
  const jumped = await page.evaluate(() => ({
    top: document.getElementById('library-block-illustrations').getBoundingClientRect().top,
    focus: document.activeElement?.id,
  }));
  record('library:jump-to-section', jumped.focus === 'open-agent-team' && jumped.top > 0 && jumped.top < 200,
    `Jumped to ${jumped.focus} at ${jumped.top}px`);

  await page.getByLabel('Jump to section').selectOption('charts');
  const chartRow = await page.evaluate(() => {
    const trend = document.getElementById('open-trend-chart').getBoundingClientRect();
    const meter = document.getElementById('open-usage-meter').getBoundingClientRect();
    return document.activeElement?.id === 'open-trend-chart' && Math.abs(trend.top - meter.top) < 1 &&
      trend.width > meter.width && trend.top > 0 && trend.top < window.innerHeight;
  });
  record('library:jump-to-collection', chartRow, 'Charts jump focuses the wide trend plot next to the meter');
  const catalogViewport = page.viewportSize();
  await page.keyboard.press('Enter');
  await page.locator('[data-stage-component="trend-chart"]').waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goBack();
  const backToChart = await page.locator('#open-trend-chart').evaluate(card => {
    const rect = card.getBoundingClientRect();
    return document.activeElement === card && rect.top > 0 && rect.bottom < window.innerHeight;
  });
  record('history:catalog-reflow', backToChart, 'After a column change, Back restores the same visible card and focus');
  const searchLibrary = page.getByLabel('Search the library');
  await searchLibrary.fill('Visual effects');
  const matchedVisuals = await page.locator('[data-library-card]').count();
  const clearLibrary = page.getByRole('button', { name: 'Clear search', exact: true });
  const targetsFit = await page.locator('.catalog-bar button, .catalog-search button').evaluateAll(targets =>
    targets.every(target => {
      const { width, height } = target.getBoundingClientRect();
      return width >= 44 && height >= 44;
    }));
  await clearLibrary.click();
  record('library:mobile-toolbar', targetsFit && matchedVisuals > 1 && await searchLibrary.inputValue() === '' &&
    await page.locator('[data-library-card]').count() > matchedVisuals,
    'Toolbar and search buttons keep a 44px target and clearing a collection search restores the index');
  await page.setViewportSize(catalogViewport);

  await route('message-actions');
  await page.getByRole('button', { name: 'Copy message', exact: true }).click();
  await page.getByText('Copy failed. Check clipboard permissions and try again.', { exact: true }).waitFor({
    state: 'attached',
  });
  const copiedButtons = await page.getByRole('button', { name: 'Copied', exact: true }).count();
  record(
    'clipboard:rejection-is-not-success',
    copiedButtons === 0,
    'Rejected Clipboard API shows failure and never renders a Copied button',
  );

  await route('tooltip');
  const helpTrigger = page.getByRole('button', { name: 'Keyboard shortcuts', exact: true });
  await helpTrigger.hover();
  const tooltip = page.getByRole('tooltip');
  await tooltip.waitFor({ state: 'visible', timeout: 2500 });
  await tooltip.hover();
  await page.waitForTimeout(200);
  const tooltipVisible = await tooltip.isVisible();
  await page.keyboard.press('Escape');
  await tooltip.waitFor({ state: 'hidden' });
  record(
    'tooltip:hoverable-and-dismissible',
    tooltipVisible,
    'Pointer can enter the tooltip; Escape dismisses it',
  );

  await route('action-popover');
  const deleteTrigger = page.getByRole('button', { name: 'Delete…', exact: true });
  await deleteTrigger.click();
  const dialog = page.getByRole('dialog', { name: 'Delete draft?' });
  await dialog.waitFor({ state: 'visible' });
  const cancel = page.getByRole('button', { name: 'Cancel', exact: true });
  await cancel.waitFor({ state: 'visible' });
  const modalState = await page.evaluate(() => ({
    activeLabel: document.activeElement?.textContent?.trim(),
    rootInert: document.querySelector('#root')?.hasAttribute('inert'),
    overflow: document.body.style.overflow,
  }));
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  const restored = await page.evaluate(() => ({
    rootInert: document.querySelector('#root')?.hasAttribute('inert'),
    overflow: document.body.style.overflow,
    focusLabel: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim(),
  }));
  record(
    'dialog:inert-scroll-and-focus',
    modalState.activeLabel === 'Cancel' &&
      modalState.rootInert === true &&
      modalState.overflow === 'hidden' &&
      restored.rootInert === false &&
      restored.overflow !== 'hidden' &&
      restored.focusLabel === 'Delete…',
    `Modal initial focus=${modalState.activeLabel}; restored focus=${restored.focusLabel}`,
  );

  await page.mouse.move(0, 0);
  await route('squircle-reel-card');
  const reel = page.getByRole('button', { name: 'Glass Card Launch, 16:9' });
  const transport = page.locator('[data-capsule-item="transport"]');
  const pressed = (control) => control.getAttribute('aria-pressed');
  await reel.focus();
  const idle = (await pressed(reel)) === 'false';
  await reel.press('Space');
  const started = (await pressed(transport)) === 'true';
  await reel.hover();
  await reel.click();
  const stopped = (await pressed(reel)) === 'false' && (await pressed(transport)) === 'false';
  await transport.click();
  const resumed = (await pressed(reel)) === 'true';
  record(
    'reel:shared-playback',
    idle && started && stopped && resumed,
    `Keyboard and dock share playback (idle=${idle}, started=${started}, stopped on hover click=${stopped}, resumed=${resumed})`,
  );

  const share = page.locator('[data-capsule-item="share"]');
  await share.click();
  const rejected = await share.getAttribute('aria-label');
  await page.evaluate(() => { navigator.clipboard.writeText = async () => {}; });
  await share.click();
  const copied = await share.getAttribute('aria-label');
  const fits = await share.evaluate((button) => button.scrollWidth <= button.clientWidth + 1);
  record('dock:share-feedback', rejected === 'Copy link failed, try again' && copied === 'Copied' && fits,
    `Clipboard rejection=${rejected}, retry=${copied}, content fits=${fits}`);

  await page.goto(`${server.origin}/#section=screens&item=agent-run&view=stage`);
  await page.getByRole('region', { name: 'Agent run console' }).waitFor();
  const top = await page.locator('[data-stage-component="agent-run"]').evaluate((el) => el.scrollTop);
  record('run:initial-scroll', top === 0, `Run console opens at scroll position ${top}`);

  for (const [id, key, expected] of [
    ['integration-flow', 'ArrowRight', 'Linear'],
    ['layer-stack', 'ArrowDown', 'Grounded in context'],
    ['inspect-composer', 'ArrowDown', 'Toolbar row'],
  ]) {
    await route(id, 'illustrations');
    const plate = page.locator(`[data-library-item="${id}"]`);
    await plate.press(key);
    const label = await plate.getAttribute('aria-label');
    record(`${id}:keyboard`, label.includes(expected), label);
  }

  await route('audio-track-chip');
  const audio = page.locator('.track-panel audio');
  const wave = page.getByRole('slider', { name: 'Audio beat timeline' });
  await page.getByRole('button', { name: 'Mute audio track' }).click();
  await page.getByRole('button', { name: 'Play soundtrack preview' }).click();
  await page.waitForFunction(() => {
    const player = document.querySelector('.track-panel audio');
    return !player.paused && player.currentTime > 2.3 && player.readyState >= 2;
  }, undefined, { timeout: 5000 });
  await page.getByRole('button', { name: 'Pause soundtrack preview' }).click();
  const waveform = await wave.boundingBox();
  const midY = waveform.y + waveform.height / 2;
  await page.mouse.move(waveform.x + 25, midY);
  await page.mouse.down();
  await page.mouse.move(waveform.x + waveform.width / 2, midY, { steps: 6 });
  await page.mouse.up();
  const position = await audio.evaluate(el => el.paused && el.muted ? el.currentTime : -1);
  record('audio:transport', Math.abs(position - 3) < 0.05, `Native playback muted and paused, scrubbed to ${position}s`);

  const file = page.locator('.track-panel input[type="file"]');
  await file.setInputFiles({ name: 'broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('invalid') });
  await page.locator('.track-panel [role="alert"]').waitFor();
  const previous = await audio.getAttribute('src');
  await file.setInputFiles(path.join(ROOT, 'src/assets/sub-pulse.mp3'));
  await page.getByText('sub-pulse.mp3', { exact: true }).waitFor();
  const replaced = await audio.evaluate(el => el.src.startsWith('blob:') && el.paused);
  record('audio:replacement', previous.includes('sub-pulse') && replaced &&
    await wave.getAttribute('aria-valuenow') === '0' && !(await page.locator('.track-panel').innerText()).includes('BPM'),
    'Invalid file preserved the track. Valid replacement reset playback and removed stale metadata.');

  await route('stage-capsule');
  const toolbar = page.locator('.stage-capsule');
  await toolbar.getByRole('button', { name: 'Expand stage canvas' }).click();
  const expanded = await page.locator('main.canvas-field').boundingBox();
  await page.keyboard.press('Escape');
  await page.locator('.stage-topbar').waitFor();
  const restoredStage = await page.locator('main.canvas-field').boundingBox();
  const mediaControls = await toolbar.locator('[data-capsule-item="transport"], [data-capsule-item^="ratio-"]').count();
  record('capsule:expand', expanded.width === 1440 && expanded.width > restoredStage.width && !mediaControls,
    `Stage width ${restoredStage.width} → ${expanded.width}, standalone media controls=${mediaControls}`);

  await route('precision-slider');
  const duration = page.getByRole('slider', { name: 'Duration' });
  const dotLayer = duration.locator('.precision-dots');
  const texture = await dotLayer.evaluate(el => getComputedStyle(el).maskImage);
  const rail = await duration.boundingBox();
  const y = rail.y + rail.height / 2;
  await page.mouse.move(rail.x + rail.width * 0.31, y);
  await page.mouse.down();
  await page.mouse.move(rail.x + rail.width * 0.765, y, { steps: 10 });
  const aligned = await duration.evaluate(async el => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const fill = el.querySelector('.precision-fill').getBoundingClientRect();
    const pin = el.querySelector('.precision-needle').getBoundingClientRect();
    return Math.abs(fill.right - pin.left - pin.width / 2) < 1;
  });
  const movingTexture = await dotLayer.evaluate(el => getComputedStyle(el).maskImage);
  record('slider:grain', texture.includes('radial-gradient') && movingTexture === texture,
    'The rail keeps a registered dot pattern while dragging');
  await page.mouse.up();
  const dragged = await duration.getAttribute('aria-valuenow');
  await duration.press('r');
  const reset = await duration.getAttribute('aria-valuenow');
  record('slider:tracking', aligned && dragged === '12' && reset === '6',
    `Pin follows fill=${aligned}, drag=${dragged}, reset=${reset}`);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.precision-rail[data-static]').waitFor({ timeout: 5000 });
  await duration.press('End');
  const still = await duration.evaluate(el =>
    !el.querySelector('.precision-wake') &&
    !el.getAnimations({ subtree: true }).some(effect => effect.animationName === 'dot-sweep') &&
    el.querySelector('.precision-fill').offsetWidth === el.clientWidth);
  record('slider:reduced-motion', still, 'No sweep or trail, immediate full fill on End');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('.precision-wake').waitFor({ timeout: 5000 });

  await route('switch-field');
  const daylight = page.getByRole('switch', { name: 'Dark mode', exact: true });
  const switchFrame = () => daylight.locator('canvas').evaluate(canvas => canvas.toDataURL());
  const night = await switchFrame();
  const track = await daylight.boundingBox();
  const right = track.x + track.width - track.height / 2;
  const centerY = track.y + track.height / 2;
  const travel = track.width - track.height;
  await page.mouse.move(right, centerY);
  await page.mouse.down();
  await page.mouse.move(right - travel * 0.6, centerY, { steps: 4 });
  const halfway = await switchFrame();
  const pending = await daylight.isChecked() && await page.locator('html').getAttribute('data-theme') === 'dark';
  await page.mouse.move(right - travel, centerY, { steps: 3 });
  await page.mouse.up();
  const sun = await switchFrame();
  record('switch-field:drag', pending && night !== halfway && halfway !== sun && sun !== night &&
    !await daylight.isChecked() && await page.evaluate(() =>
      document.documentElement.dataset.theme === 'light' && localStorage.getItem('eazy-ui.theme') === 'light'),
    'The landscape tracks the pointer, committing the theme only on release');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await daylight.press('Space');
  const keyboardNight = await switchFrame();
  await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
  record('switch-field:reduced-motion', keyboardNight === night && !await daylight.isChecked() && await switchFrame() === sun,
    'The keyboard and toolbar switch share a single preference and skip interpolation in reduced motion');
  await daylight.press('Space');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  await route('usage-meter');
  const dial = page.locator('.usage-dial');
  await page.getByRole('radio', { name: 'Last month', exact: true }).click();
  const settled = await dial.locator('.usage-sweep').evaluate(el => {
    const effects = el.getAnimations({ subtree: true }).filter(effect => effect instanceof CSSAnimation);
    if (!effects.length || effects.some(effect => effect.effect.getComputedTiming().endTime > 700)) return false;
    for (const effect of effects) {
      effect.pause();
      effect.currentTime = effect.effect.getTiming().duration / 2;
    }
    const mid = getComputedStyle(el).maskImage;
    for (const effect of effects) effect.finish();
    return mid.includes('radial-gradient') && getComputedStyle(el).maskImage === 'none' &&
      getComputedStyle(el, '::after').opacity === '0';
  });
  const monthly = await dial.locator('strong').textContent();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('radio', { name: '7 days', exact: true }).click();
  const immediate = await dial.locator('.usage-sweep').evaluate(el =>
    getComputedStyle(el).maskImage === 'none' && el.getAnimations({ subtree: true }).length === 0);
  record('usage-meter:reveal', settled && immediate && monthly === '69%' && await dial.locator('strong').textContent() === '19%',
    'Changing period redraws the arc within 700ms, clears the dots and skips the reveal in reduced motion');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  await route('context-window');
  const cells = page.locator('.context-cells');
  const fieldAligned = await cells.evaluate(el => {
    // The entrance scales the painted mark without changing the grid track.
    const filled = el.querySelector('.context-cell');
    const empty = el.querySelector('.context-space:last-child');
    return filled.offsetHeight > 0 && filled.offsetHeight === empty.offsetHeight &&
      filled.offsetWidth === empty.offsetWidth;
  });
  record('context-window:spacing', fieldAligned, 'The last row stays full height even when all its cells are empty');

  await route('file-dropzone');
  const zone = page.locator('[data-stage-component="file-dropzone"]');
  await zone.locator('input[type="file"]').setInputFiles({
    name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('ok'),
  });
  const named = await zone.getByRole('button', { name: 'Replace note.txt 2 B', exact: true }).isVisible();
  await zone.getByRole('button', { name: 'Remove file' }).click();
  record('file-dropzone:label', named && await zone.locator('.drop-area').evaluate(el => el === document.activeElement),
    'Selected file name and size are announced, removing it restores focus to the picker');

  await route('dialog');
  const rename = page.locator('.dialog-trigger');
  const titleField = page.getByRole('textbox', { name: 'Project name' });
  await rename.press('Enter');
  const selected = await titleField.evaluate(el =>
    el === document.activeElement && el.selectionStart === 0 && el.selectionEnd === el.value.length);
  await titleField.fill('Discard me');
  await page.keyboard.press('Escape');
  await page.locator('.app-dialog').waitFor({ state: 'detached' });
  const returned = await rename.evaluate(el => el === document.activeElement);
  await rename.click();
  const original = await titleField.inputValue();
  await titleField.fill('Moonlight');
  await titleField.press('Enter');
  await page.locator('.app-dialog').waitFor({ state: 'detached' });
  record('dialog:rename', selected && returned && original === 'Glass studies' &&
    await rename.evaluate(el => el === document.activeElement && el.parentElement.innerText.includes('Moonlight')),
    'Select name on open, discard on Escape, save on Enter, return focus to trigger');

  await route('file-tree');
  const tree = page.getByRole('tree', { name: 'Project files' });
  await tree.getByRole('treeitem', { name: 'cover.css' }).press('ArrowDown');
  const readCode = () => page.locator('.code-block .code-source').evaluateAll(nodes => nodes.map(node => node.textContent).join('\n'));
  const originalCode = await readCode();
  await page.keyboard.press('Enter');
  const titleCode = await readCode();
  record('file-tree:inspect', originalCode.includes('.cover') && titleCode.includes('.title') &&
    await tree.getByRole('treeitem', { name: 'title.css', selected: true }).count() === 1,
    'Focus can move without opening another file. Enter opens the focused source');

  await route('code-block');
  const copyCode = page.getByRole('button', { name: 'Copy code' });
  const copyResult = page.locator('.code-block [role="status"]');
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
  });
  await copyCode.click();
  await copyResult.filter({ hasText: 'Copy failed' }).waitFor({ timeout: 3000 });
  await page.evaluate(() => { navigator.clipboard.writeText = async text => { window.codeText = text; }; });
  await copyCode.click();
  await copyResult.filter({ hasText: 'Copied' }).waitFor({ timeout: 3000 });
  await page.getByRole('button', { name: 'Expand code' }).click();
  const stageCode = await readCode();
  record('code-block:copy', await page.evaluate(() => window.codeText) === stageCode,
    'Denied writes are reported and retry preserves the exact source');
  await page.getByRole('button', { name: 'Collapse code' }).click();

  const collapsed = await page.locator('.code-block').evaluate(block => {
    const pre = block.querySelector('pre');
    const rows = [...block.querySelectorAll('.code-row')];
    const sources = [...block.querySelectorAll('.code-source')];
    const box = pre.getBoundingClientRect();
    const visible = sources.every(node => {
      const rect = node.getBoundingClientRect();
      return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1;
    });
    return {
      rows: rows.length,
      collapsed: pre.getAttribute('data-collapsed') === 'true',
      visible,
      last: sources.at(-1)?.textContent ?? '',
    };
  });
  const collapsedLines = await page.locator('.code-block .code-source').evaluateAll(nodes =>
    nodes.slice(9, 12).map(node => node.textContent));
  record('code-block:collapsed', collapsed.collapsed && collapsed.rows === 12 && collapsed.visible &&
    collapsedLines.length === 3 && collapsed.last.includes('var(--t-title)'),
    `Collapsed block shows ${collapsed.rows} complete lines, including 10-12`);

  await page.getByRole('button', { name: 'Show line numbers' }).click();
  const lineAlign = await page.locator('.code-block').evaluate(block => {
    const rows = [...block.querySelectorAll('.code-row')];
    const wrapped = rows[2]?.querySelector('.code-source');
    const lineHeight = wrapped ? parseFloat(getComputedStyle(wrapped).lineHeight) : 0;
    const wraps = Boolean(wrapped && wrapped.getBoundingClientRect().height > lineHeight + 1);
    const tops = rows.map(row => {
      const number = row.querySelector('.code-gutter');
      const source = row.querySelector('.code-source');
      return number && source ? Math.abs(number.getBoundingClientRect().top - source.getBoundingClientRect().top) : 99;
    });
    return { wraps, maxDrift: Math.max(...tops), numbered: rows.every(row => row.querySelector('.code-gutter')) };
  });
  record('code-block:line-align', lineAlign.wraps && lineAlign.numbered && lineAlign.maxDrift <= 1,
    `Wrapped line 3 stays paired with its number; max drift ${lineAlign.maxDrift.toFixed(2)}px`);

  await route('time-range');
  await page.getByLabel('Start time', { exact: true }).fill('23:30');
  await page.getByLabel('End time', { exact: true }).fill('00:15');
  record('time-range:overnight', await page.locator('[data-stage-component] output').textContent() === 'Next day · 45m',
    '23:30 to 00:15 is a 45 minute interval ending the next day');

  await route('multi-select');
  const filter = page.getByRole('searchbox', { name: 'Filter File types' });
  await filter.fill('cod');
  await filter.press('Tab');
  await page.keyboard.press('Space');
  await filter.fill('');
  record('multi-select:filter', await page.getByRole('checkbox', { checked: true }).count() === 3 &&
    await page.getByRole('checkbox', { name: 'Code' }).isChecked(), 'Filtering and toggling a match preserves previous selections');

  await route('password-field');
  const password = page.getByLabel('New password', { exact: true });
  await password.fill('draft');
  await page.getByRole('button', { name: 'Show password' }).click();
  const visible = await password.getAttribute('type') === 'text';
  await password.blur();
  record('password-field:mask', visible && await password.getAttribute('type') === 'password' && await password.inputValue() === 'draft',
    'Leaving the password input and button masks the same value');

  await route('rating');
  await page.getByRole('radio', { name: '4 stars' }).press('ArrowRight');
  record('rating:keys', await page.getByRole('radio', { name: '5 stars' }).isChecked(), 'Right selects the fifth star');

  const readGlyphs = (view = page) => view.locator('canvas.glyph-art, .ascii-image canvas').evaluate(async el => {
    await document.fonts.ready;
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const painted = () => el.getContext('2d').getImageData(0, 0, el.width, el.height).data.some((n, i) => i % 4 !== 3 && n !== 0);
    // IntersectionObserver can deliver the first visible frame after the route mounts.
    await frame();
    await frame();
    for (let i = 0; i < 30 && !painted(); i++) await frame();
    const before = el.toDataURL();
    for (let i = 0; i < 6; i++) await frame();
    const after = el.toDataURL();
    return { moving: before !== after, painted: painted(), after };
  });
  await page.goto(`${server.origin}/#view=library`);
  const orbCard = page.locator('[data-library-card="components/ascii-orb"]');
  await orbCard.scrollIntoViewIfNeeded();
  await orbCard.locator('canvas').waitFor();
  await page.waitForFunction(() => {
    const canvas = document.querySelector('[data-library-card="components/ascii-orb"] canvas');
    return canvas && canvas.width >= canvas.clientWidth &&
      canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((n, i) => i % 4 !== 3 && n !== 0);
  });
  const previewLive = await readGlyphs(orbCard);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const previewStill = await readGlyphs(orbCard);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const previewResumed = await readGlyphs(orbCard);
  record('library:orb-preview', previewLive.painted && previewLive.moving && previewStill.painted &&
    !previewStill.moving && previewResumed.painted && previewResumed.moving,
    'The catalog projection freezes and resumes without clearing its canvas or leaking an old frame');

  await route('ascii-orb');
  const animated = await readGlyphs();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const frozen = await readGlyphs();
  await page.getByRole('radio', { name: 'Listen', exact: true }).click();
  const listening = await readGlyphs();
  record('ascii-orb:motion', animated.painted && animated.moving && frozen.painted && !frozen.moving &&
    listening.painted && !listening.moving && frozen.after !== listening.after,
    'Live frames change, reduced motion holds a distinct still frame per state');

  await route('particle-text');
  const hello = await readGlyphs();
  await page.getByLabel('Particle text', { exact: true }).fill('你好');
  const characters = await readGlyphs();
  record('particle-text:edit', hello.painted && !hello.moving && characters.painted && !characters.moving &&
    hello.after !== characters.after, 'Editing Latin text into CJK updates the still frame');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  await route('ascii-image');
  const art = page.locator('.ascii-image pre');
  const lines = async () => (await art.textContent()).split('\n');
  const dense = await lines();
  const stillImage = await readGlyphs();
  const selection = await art.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const text = selection.toString();
    selection.removeAllRanges();
    return text;
  });
  await page.getByRole('radio', { name: '96', exact: true }).click();
  const compact = await lines();
  const nativeText = await art.evaluate(el => !el.parentElement.querySelector('canvas') &&
    getComputedStyle(el).color !== 'rgba(0, 0, 0, 0)');
  await page.getByRole('radio', { name: '256', exact: true }).click();
  const medium = await lines();
  const halftone = await readGlyphs();
  record('ascii-image:density', nativeText && compact.every(row => row.length === 96) &&
    medium.every(row => row.length === 256) && halftone.painted && !halftone.moving && halftone.after !== stillImage.after,
    'Compact text is visible, higher densities have distinct still previews');
  await page.getByRole('radio', { name: '512', exact: true }).click();
  const copyArt = page.getByRole('button', { name: 'Copy ASCII text' });
  const status = page.locator('[data-stage-component="ascii-image"] [role="status"]');
  await page.evaluate(() => {
    navigator.clipboard.writeText = async text => { window.copiedText = text; };
  });
  await copyArt.click();
  const exactCopy = await page.evaluate(() => window.copiedText) === dense.join('\n');
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
  });
  await copyArt.click();
  await status.filter({ hasText: 'Copy failed' }).waitFor({ state: 'attached', timeout: 3000 });
  record('ascii-image:text', dense.every(row => row.length === 512) &&
    stillImage.painted && !stillImage.moving && selection === dense.join('\n') &&
    dense.length > compact.length && dense.some(row => row.trim()) && exactCopy && await status.textContent() === 'Copy failed',
    `Columns ${dense[0].length} → ${compact[0].length} → ${medium[0].length} → ${dense[0].length}, exact copy=${exactCopy}, rejected write reported`);

  await route('image-palette');
  const swatches = page.getByRole('group', { name: 'Sampled colors' }).getByRole('button');
  await swatches.last().click();
  const colors = await swatches.evaluateAll(nodes => nodes.map(node => node.ariaLabel));
  record('image-palette:sample', new Set(colors).size === 5 &&
    (await page.locator('.palette-tool output').textContent()) === colors.at(-1),
    'The preview returns five distinct colors and selecting one updates the value');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${server.origin}/#component=squircle-reel-card&view=composed`);
  const timeline = page.getByRole('slider', { name: 'Timeline playhead' });
  const railSamples = () => timeline.locator('img').evaluateAll(async images => {
    await Promise.all(images.map(image => image.decode()));
    return {
      unique: new Set(images.map(image => image.src)).size,
      wide: images.every(image => image.naturalWidth > image.naturalHeight),
      tall: images.every(image => image.naturalWidth < image.naturalHeight),
    };
  });
  await timeline.waitFor();
  const wide = await railSamples();
  const reelFrame = async () => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return page.locator('.compose-editor canvas').first().evaluate(canvas => {
      const sample = document.createElement('canvas');
      sample.width = 48;
      sample.height = 27;
      const ctx = sample.getContext('2d');
      ctx.drawImage(canvas, 0, 0, sample.width, sample.height);
      return sample.toDataURL();
    });
  };
  await timeline.press('Home');
  const startFrame = await reelFrame();
  await timeline.press('Shift+ArrowRight');
  const nextFrame = await reelFrame();
  await timeline.press('Home');
  const rewindFrame = await reelFrame();
  record('compose:seek', startFrame !== nextFrame && startFrame === rewindFrame,
    'The paused projection follows the playhead and returns to the same pose on rewind');
  await page.locator('[data-seg-value="9:16"]').click();
  await page.getByRole('button', { name: 'Glass Card Launch, 9:16' }).waitFor();
  const tall = await railSamples();
  await timeline.hover();
  const portraitLoupe = await page.locator('.filmstrip-loupe-image').evaluate(async image => {
    await image.decode();
    return image.naturalHeight > image.naturalWidth && image.clientHeight > image.clientWidth &&
      Math.abs(image.clientWidth / image.clientHeight - image.naturalWidth / image.naturalHeight) < 0.02;
  });
  record('compose:portrait', wide.wide && tall.tall && wide.unique === 12 && tall.unique === 12 && portraitLoupe,
    'Twelve distinct samples follow the reel aspect ratio and the hover preview shows the full portrait');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  await route('flip-clock');
  const clock = page.getByRole('timer');
  const time = await clock.getAttribute('aria-label');
  await page.waitForFunction(previous => document.querySelector('.flip-clock')?.getAttribute('aria-label') !== previous,
    time, { timeout: 3500 });
  record('flip-clock:tick', /^\d{2}:\d{2}:\d{2}$/.test(time) && await clock.locator('.clock-land').count() > 0,
    'The accessible time updates and the new digit unfolds');

  await route('beat-grid');
  await page.locator('.beat-grid').getByRole('button', { name: 'Play' }).click();
  const playhead = page.locator('.beat-pad[data-playing]');
  await playhead.first().waitFor({ timeout: 5000 });
  const pad = await playhead.first().getAttribute('aria-label');
  await page.waitForFunction(name => {
    const active = document.querySelector('.beat-pad[data-playing]');
    return active && active.getAttribute('aria-label') !== name;
  }, pad, { timeout: 5000 });
  await page.locator('.beat-grid').getByRole('button', { name: 'Stop' }).click();
  record('beat-grid:transport', await playhead.count() === 0, 'Web Audio advances the playhead, stop clears it');

  await route('ai-answer');
  const citations = page.getByRole('button', { name: /^Preview source/ });
  await citations.first().press('ArrowRight');
  await page.keyboard.press('Enter');
  const excerpt = page.getByRole('region', { name: 'Source preview' });
  const secondCited = (await excerpt.textContent()).includes('API ref');
  await page.keyboard.press('Escape');
  record('answer:grouped-citations', secondCited && (await excerpt.textContent()).includes('Runbook'),
    'ArrowRight opens the second reference, Escape restores the first');

  await route('model-wheel', 'illustrations');
  const wheel = page.getByRole('slider', { name: 'Model wheel' });
  await wheel.press('End');
  const last = await wheel.getAttribute('aria-valuemax');
  const atEnd = (await wheel.getAttribute('aria-valuenow')) === last;
  await wheel.press('ArrowDown');
  const wrapped = (await wheel.getAttribute('aria-valuenow')) === '1';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const wheelValue = () => wheel.getAttribute('aria-valuenow');
  await wheel.getByText('Quill 2').click();
  const afterClick = await wheelValue();
  const box = await wheel.boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy - box.height * 0.13, { steps: 6 });
  await page.mouse.up();
  const afterDrag = await wheelValue();
  record('model-wheel:keyboard-click-drag',
    atEnd && wrapped && afterClick === '2' && afterDrag === '3',
    `End=${atEnd}, wrap=${wrapped}, click=${afterClick}, drag=${afterDrag}`,
  );

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await route('prompt-box');
  const dispatch = page.getByRole('button', { name: 'Dispatch prompt' });
  await dispatch.click();
  const validated = page.getByRole('button', { name: 'Prompt validated' });
  await validated.waitFor();
  const sentAppearance = await validated.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const icon = el.querySelector('svg[viewBox="0 0 18 18"]');
    const iconRect = icon?.getBoundingClientRect();
    return {
      primary: el.className.includes('primary-action'),
      bg: getComputedStyle(el).backgroundColor,
      dx: iconRect ? +((iconRect.left + iconRect.width / 2) - (rect.left + rect.width / 2)).toFixed(2) : 99,
      dy: iconRect ? +((iconRect.top + iconRect.height / 2) - (rect.top + rect.height / 2)).toFixed(2) : 99,
    };
  });
  record(
    'prompt-box:dispatch-sent-primary',
    sentAppearance.primary && Math.abs(sentAppearance.dx) <= 1 && Math.abs(sentAppearance.dy) <= 1,
    `Sent primary=${sentAppearance.primary}, bg=${sentAppearance.bg}, check offset ${sentAppearance.dx}/${sentAppearance.dy}px`,
  );
  await page.getByRole('button', { name: 'Dispatch prompt' }).waitFor();
  const returnOffsets = await page.evaluate(async () => {
    const samples = [];
    const started = performance.now();
    while (performance.now() - started < 520) {
      const button = document.querySelector('button[aria-label="Dispatch prompt"]');
      if (button) {
        const rect = button.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        for (const icon of button.querySelectorAll('svg')) {
          const iconRect = icon.getBoundingClientRect();
          if (iconRect.width < 14 || iconRect.width > 20) continue;
          let opacity = 1;
          let node = icon;
          while (node && node !== button) {
            opacity *= Number(getComputedStyle(node).opacity);
            node = node.parentElement;
          }
          if (opacity > 0.08) samples.push(+(iconRect.left + iconRect.width / 2 - cx).toFixed(2));
        }
      }
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return samples;
  });
  const maxReturnOffset = returnOffsets.reduce((max, offset) => Math.max(max, Math.abs(offset)), 0);
  record(
    'prompt-box:dispatch-return-center',
    returnOffsets.length > 8 && maxReturnOffset <= 1,
    `Return sampled ${returnOffsets.length} visible icon frames; max horizontal offset ${maxReturnOffset}px`,
  );

  await route('tactile-button');
  const preview = page.getByRole('button', { name: 'Preview', exact: true });
  const idlePreviewWidth = await preview.evaluate((el) => el.getBoundingClientRect().width);
  await preview.click();
  await page.waitForFunction(() => {
    const button = [...document.querySelectorAll('[data-stage-component="tactile-button"] button')]
      .find((el) => el.getAttribute('data-phase') === 'success' && (el.textContent || '').includes('Preview'));
    return Boolean(button);
  });
  const previewSuccess = await preview.evaluate((el) => {
    const visible = [...el.querySelectorAll('span')].find((node) => {
      const style = getComputedStyle(node);
      return style.visibility !== 'hidden' && Number(style.opacity) > 0.8 && (node.textContent || '').trim() === 'Preview' && node.childElementCount === 0;
    });
    return {
      width: el.getBoundingClientRect().width,
      phase: el.getAttribute('data-phase'),
      label: visible?.textContent?.trim() ?? '',
      clipped: visible ? visible.scrollWidth > visible.clientWidth + 1 : true,
    };
  });
  record(
    'tactile-button:preview-success-label',
    previewSuccess.phase === 'success'
      && previewSuccess.label === 'Preview'
      && !previewSuccess.clipped
      && Math.abs(previewSuccess.width - idlePreviewWidth) <= 1,
    `Preview success label "${previewSuccess.label}", clipped=${previewSuccess.clipped}, width ${idlePreviewWidth.toFixed(1)}→${previewSuccess.width.toFixed(1)}`,
  );

  const phone = await browser.newPage({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  phone.on('pageerror', (error) => errors.push(error.message));
  await phone.emulateMedia({ reducedMotion: 'reduce' });
  await phone.goto(`${server.origin}/#section=components&item=code-block&view=stage`);
  await phone.locator('[data-stage-component="code-block"]').waitFor();
  await phone.getByRole('button', { name: 'Show line numbers' }).click();
  const phoneAlign = await phone.locator('.code-block').evaluate(block => {
    const pre = block.querySelector('pre');
    const rows = [...block.querySelectorAll('.code-row')];
    const sources = [...block.querySelectorAll('.code-source')];
    const box = pre.getBoundingClientRect();
    const wrapped = rows[2]?.querySelector('.code-source');
    const lineHeight = wrapped ? parseFloat(getComputedStyle(wrapped).lineHeight) : 0;
    const wraps = Boolean(wrapped && wrapped.getBoundingClientRect().height > lineHeight + 1);
    const tops = rows.map(row => {
      const number = row.querySelector('.code-gutter');
      const source = row.querySelector('.code-source');
      return number && source ? Math.abs(number.getBoundingClientRect().top - source.getBoundingClientRect().top) : 99;
    });
    const visible = sources.every(node => {
      const rect = node.getBoundingClientRect();
      return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1;
    });
    return {
      wraps,
      numbered: rows.length === 12 && rows.every(row => row.querySelector('.code-gutter')),
      maxDrift: Math.max(...tops),
      visible,
    };
  });
  record('code-block:line-align-mobile', phoneAlign.wraps && phoneAlign.numbered && phoneAlign.maxDrift <= 1 && phoneAlign.visible,
    `Mobile wrap keeps line numbers aligned; max drift ${phoneAlign.maxDrift.toFixed(2)}px`);
  await phone.goto(`${server.origin}/#section=components&item=badge&view=stage`);
  const badges = phone.locator('[data-stage-component="badge"] .truncate').filter({ hasText: /^Running$/ });
  await badges.first().waitFor();
  await phone.evaluate(() => document.fonts.ready);
  const labels = await badges.all();
  let intact = 0;
  for (const label of labels) {
    const box = await label.boundingBox();
    const clip = { x: Math.floor(box.x - 1), y: Math.floor(box.y - 2), width: Math.ceil(box.width + 2), height: Math.ceil(box.height + 4) };
    const visible = await phone.screenshot({ clip });
    await label.evaluate(el => { el.style.overflow = 'visible'; });
    if (visible.equals(await phone.screenshot({ clip }))) intact++;
    await label.evaluate(el => { el.style.overflow = ''; });
  }
  record('badge:descenders', intact === labels.length && intact >= 2,
    `${intact}/${labels.length} labels match their unclipped rendering at 2x`);
  await phone.goto(`${server.origin}/#section=components&item=precision-slider&view=stage`);
  const touchRail = phone.getByRole('slider', { name: 'Duration' });
  const tickBox = await phone.getByRole('button', { name: '10s', exact: true }).boundingBox();
  await phone.touchscreen.tap(tickBox.x + tickBox.width / 2 + 19, tickBox.y - 5);
  const tickValue = await touchRail.getAttribute('aria-valuenow');
  const resetBox = await phone.getByRole('button', { name: 'Reset Duration' }).boundingBox();
  await phone.touchscreen.tap(resetBox.x - 6, resetBox.y - 6);
  record('slider:touch-areas', tickValue === '10' && await touchRail.getAttribute('aria-valuenow') === '6',
    'Tapped the edges of the tick and reset targets');
  await phone.goto(`${server.origin}/#section=components&item=blend-pad&view=stage`);
  const plane = await phone.locator('.control-plane').boundingBox();
  await phone.touchscreen.tap(plane.x + plane.width * 0.75, plane.y + plane.height * 0.4);
  const coords = await phone.locator('.control-plane input').evaluateAll(nodes => nodes.map(n => Number(n.value)));
  record('blend-pad:touch', Math.abs(coords[0] - 75) <= 1 && Math.abs(coords[1] - 60) <= 1,
    `Tap at 75% right, 40% down produced [${coords}]`);
  const touch = await phone.context().newCDPSession(phone);

  async function dragAcross(target, distance) {
    const rect = await target.boundingBox();
    const position = step => ({ x: rect.x + rect.width / 2 + distance * step, y: rect.y + rect.height / 2 });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [position(0)] });
    for (const step of [0.25, 0.5, 0.75, 1]) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [position(step)] });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  await phone.goto(`${server.origin}/#section=components&item=switch-field&view=stage`);
  const phoneSwitch = phone.getByRole('switch', { name: 'Dark mode', exact: true });
  await phoneSwitch.waitFor();
  const wasDark = await phoneSwitch.isChecked();
  const swipe = (wasDark ? -1 : 1) * 90;
  await dragAcross(phoneSwitch, swipe);
  const toggled = await phoneSwitch.isChecked() !== wasDark;
  await dragAcross(phoneSwitch, -swipe);
  record('switch-field:touch', toggled && await phoneSwitch.isChecked() === wasDark,
    'Two touch drags change the theme once each and restore the original state');

  await phone.goto(`${server.origin}/#section=components&item=split-pane&view=stage`);
  const divider = phone.getByRole('separator', { name: 'Title editor' });
  const pane = phone.locator('.split-pane');
  const initialHeight = await pane.evaluate(el => el.clientHeight);
  await dragAcross(divider, 64);
  const percent = Number(await divider.getAttribute('aria-valuenow'));
  await divider.press('End');
  const previewFits = await pane.locator('strong').evaluate(el =>
    el.scrollWidth <= el.clientWidth && el.offsetHeight <= 3 * parseFloat(getComputedStyle(el).lineHeight));
  await divider.press('Home');
  await phone.getByRole('textbox', { name: 'Title', exact: true }).fill('Fjord');
  record('split-pane:touch', previewFits && percent > 55 && await divider.getAttribute('aria-valuenow') === '20' &&
    await pane.locator('strong').textContent() === 'Fjord' && await pane.evaluate(el => el.clientHeight) === initialHeight,
    'Drag, End and Home resize the editor without shifting the panel. Edits reach the preview');
  const previewIdle = await readGlyphs(phone);
  await pane.getByRole('combobox', { name: 'Mode' }).selectOption('listening');
  const previewListen = await readGlyphs(phone);
  record('split-pane:preview', previewIdle.painted && previewListen.painted && !previewIdle.moving && !previewListen.moving &&
    previewIdle.after !== previewListen.after && await pane.getByRole('img', { name: 'Voice · listening' }).isVisible(),
    'Changing voice mode redraws the preview even with reduced motion at minimum editor width');

  await phone.goto(`${server.origin}/#section=components&item=image-cropper&view=stage`);
  await phone.locator('input[type="file"]').setInputFiles(path.join(ROOT, 'src/assets/gallery/eclipse.webp'));
  await phone.getByRole('img', { name: 'eclipse.webp' }).waitFor();
  const left = phone.getByLabel('Crop left');
  await phone.getByLabel('Zoom', { exact: true }).press('End');
  const startX = Number(await left.inputValue());
  await dragAcross(phone.locator('.crop-window'), 50);
  const saveButton = phone.getByRole('button', { name: 'Save PNG' });
  await saveButton.scrollIntoViewIfNeeded();
  await phone.waitForTimeout(360);
  const [download] = await Promise.all([
    phone.waitForEvent('download'),
    saveButton.tap(),
  ]);
  const png = fs.readFileSync(await download.path()).toString('base64');
  const sameCrop = await phone.locator('.crop-window img').evaluate(async (source, data) => {
    const output = new Image();
    output.src = 'data:image/png;base64,' + data;
    await output.decode();
    const size = Math.round(Math.min(source.naturalWidth, source.naturalHeight) / 4);
    if (output.naturalWidth !== size || output.naturalHeight !== size) return false;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const [x, y] = Array.from(document.querySelectorAll('.crop-window input'), el => el.valueAsNumber);
    ctx.drawImage(source, -x, -y);
    const expected = ctx.getImageData(0, 0, size, size).data;
    ctx.drawImage(output, 0, 0);
    return ctx.getImageData(0, 0, size, size).data.every((value, i) => value === expected[i]);
  }, png);
  record('image-cropper:png', Number(await left.inputValue()) < startX && sameCrop,
    'Replaced image, zoomed and dragged by touch. Every exported PNG pixel matches the source rectangle');

  const cropRetry = async (target, theme) => {
    await target.goto(`${server.origin}/#section=components&item=image-cropper&view=stage`);
    await target.locator('[data-stage-component="image-cropper"]').waitFor();
    await target.evaluate((nextTheme) => {
      document.documentElement.dataset.theme = nextTheme;
    }, theme);
    const image = target.locator('.crop-window img');
    await image.waitFor();
    await image.evaluate((img) => {
      img.src = 'data:image/png;base64,bm90LWFuLWltYWdl';
    });
    const retry = target.getByRole('button', { name: 'Retry' });
    await retry.waitFor();
    const geometry = await target.evaluate(() => {
      const viewport = document.querySelector('.crop-viewport');
      const button = document.querySelector('.crop-error button');
      const alert = document.querySelector('.crop-error');
      if (!(viewport instanceof HTMLElement) || !(button instanceof HTMLElement) || !(alert instanceof HTMLElement)) {
        return { inside: false, hittable: false, disabledAncestor: true, textVisible: false };
      }
      const view = viewport.getBoundingClientRect();
      const hit = button.getBoundingClientRect();
      const card = alert.getBoundingClientRect();
      const cx = hit.left + hit.width / 2;
      const cy = hit.top + hit.height / 2;
      const top = document.elementFromPoint(cx, cy);
      return {
        inside: hit.left >= view.left - 0.5 && hit.right <= view.right + 0.5 && hit.top >= view.top - 0.5 && hit.bottom <= view.bottom + 0.5
          && card.top >= view.top - 0.5 && card.bottom <= view.bottom + 0.5,
        hittable: Boolean(top && (top === button || button.contains(top))),
        disabledAncestor: Boolean(button.closest('[aria-disabled="true"]')),
        textVisible: card.height > 0 && alert.textContent?.includes('Image unavailable') === true
          && getComputedStyle(alert).overflow !== 'hidden',
      };
    });
    await retry.click();
    await target.getByLabel('Crop left').waitFor({ timeout: 5000 });
    return geometry.inside && geometry.hittable && !geometry.disabledAncestor && geometry.textVisible
      && await target.getByRole('button', { name: 'Retry' }).count() === 0;
  };
  const desktopRetryDark = await cropRetry(page, 'dark');
  const desktopRetryLight = await cropRetry(page, 'light');
  const mobileRetryDark = await cropRetry(phone, 'dark');
  const mobileRetryLight = await cropRetry(phone, 'light');
  record('image-cropper:retry', desktopRetryDark && desktopRetryLight && mobileRetryDark && mobileRetryLight,
    `Retry stayed inside the crop viewport and recovered after a broken image (desktop dark/light=${desktopRetryDark}/${desktopRetryLight}, mobile dark/light=${mobileRetryDark}/${mobileRetryLight})`);

  await phone.goto(`${server.origin}/#section=components&item=particle-text&view=stage`);
  const touchGlyphs = phone.locator('canvas.glyph-art');
  const held = await readGlyphs(phone);
  await touchGlyphs.tap();
  const unchanged = await readGlyphs(phone);
  await phone.emulateMedia({ reducedMotion: 'no-preference' });
  // Let the squares settle before testing the tap.
  await phone.waitForTimeout(1600);
  const resting = await readGlyphs(phone);
  await touchGlyphs.tap();
  const scattered = await readGlyphs(phone);
  record('particle-text:touch', held.painted && held.after === unchanged.after && !resting.moving && scattered.moving,
    'Reduced motion stays still, tapping settled text displaces nearby particles');

  for (const [id, selector] of [
    ['trend-chart', '[aria-roledescription="chart"]'],
    ['stat-card', '.stat-panel [role="group"]'],
    ['usage-meter', '.usage-panel [aria-label^="Daily"]'],
  ]) {
    await phone.goto(`${server.origin}/#section=components&item=${id}&view=stage`);
    const plot = phone.locator(selector);
    if (id === 'stat-card') {
      const fixedDots = await plot.locator('.stat-fill').evaluate(el =>
        el.tagName === 'svg' && getComputedStyle(el).maskImage.includes('radial-gradient'));
      record('stat-card:grain', fixedDots, 'The stipple masks the viewport, independent of the stretched data path');
    }
    const readout = () => plot.evaluate(el => document.getElementById(el.getAttribute('aria-describedby'))?.textContent);
    const before = await readout();
    await plot.press('Home');
    const first = await readout();
    await plot.blur();
    await plot.tap();
    await plot.tap({ position: { x: 3, y: 12 } });
    // Let the touch pointerleave render before sampling the retained value.
    await phone.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const tapped = await readout();
    await plot.blur();
    const restored = await readout();
    record(`${id}:touch-readout`, Boolean(first) && first !== before && tapped === first && restored === before,
      `Home="${first}", first tap="${tapped}", blur="${restored}"`);
  }
  await touch.detach();
  await phone.close();

  record(
    'browser:no-runtime-errors',
    errors.length === 0,
    errors.join(' | ') || `No console or page errors; ${ignoredResources.length} benign browser resource probe(s)`,
  );
  await context.close();
} finally {
  await browser.close();
  await server.close();
}

const failures = checks.filter((check) => !check.pass);
const outputDir = path.join(ROOT, 'artifacts', 'verify-interactions');
await fs.promises.mkdir(outputDir, { recursive: true });
await fs.promises.writeFile(
  path.join(outputDir, 'summary.json'),
  `${JSON.stringify({ checks, passed: checks.length - failures.length, failed: failures.length }, null, 2)}\n`,
);
console.log(`\nChecks: ${checks.length} total · ${checks.length - failures.length} passed · ${failures.length} failed`);
console.log(`Summary JSON: ${path.relative(ROOT, path.join(outputDir, 'summary.json'))}`);
if (failures.length > 0) process.exitCode = 1;
