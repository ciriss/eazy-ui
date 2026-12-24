import fs from 'node:fs';
import os from 'node:os';
import { chromium } from 'playwright-core';

export const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
  '/opt/homebrew/bin/chromium',
].filter(Boolean);

export const DEFAULT_CHROME_ARGS = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--autoplay-policy=no-user-gesture-required',
  '--mute-audio',
  '--force-color-profile=srgb',
];

export function resolveChromePath() {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {
      // candidate missing
    }
  }
  return null;
}

export function defaultConcurrency(max = 8) {
  const env = Number.parseInt(process.env.VERIFY_WORKERS ?? '', 10);
  if (Number.isFinite(env) && env >= 1) return Math.min(max, env);
  return Math.max(2, Math.min(max, os.cpus().length));
}

export async function launchChrome(args = DEFAULT_CHROME_ARGS) {
  const chromePath = resolveChromePath();
  if (!chromePath) {
    throw new Error(
      `No Chrome/Chromium executable found. Set CHROME_PATH or install one of: ${CHROME_CANDIDATES.join(', ')}`,
    );
  }
  const browser = await chromium.launch({ executablePath: chromePath, headless: true, args });
  return { browser, chromePath, chromeVersion: browser.version() };
}

/** Splits an array into at most `count` balanced contiguous chunks. */
export function chunkItems(items, count) {
  const buckets = Math.max(1, Math.min(count, items.length));
  const out = [];
  const base = Math.floor(items.length / buckets);
  const rem = items.length % buckets;
  let offset = 0;
  for (let i = 0; i < buckets; i++) {
    const size = base + (i < rem ? 1 : 0);
    out.push(items.slice(offset, offset + size));
    offset += size;
  }
  return out;
}
