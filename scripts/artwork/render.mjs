// Run from the repository root with node scripts/artwork/render.mjs [print names].
// The studio ships the resulting WebPs. No canvas mount or Chrome dependency at runtime.
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { build } from 'vite';

const prints = {
  'gallery/blue-hour': [648, 864], 'gallery/ember': [648, 864],
  'gallery/afterglow': [648, 864], 'gallery/fjord': [648, 864], 'gallery/eclipse': [648, 864],
  'cut': [1680, 1440], 'focus': [1200, 1000], 'spectrum': [1296, 720],
  'viewfinder': [1280, 720], 'draft': [1152, 648], 'draft-tall': [432, 768], 'studio': [1320, 792],
  'nocturne': [1320, 832], 'saturn': [1536, 960], 'pulse': [240, 240],
  'export': [192, 192], 'project': [192, 192], 'prism': [288, 288], 'monolith': [288, 288], 'caustic': [288, 288],
  'stamp': [432, 432], 'probe': [192, 192], 'folio': [192, 192], 'facet': [192, 192],
  'summit': [192, 192], 'spire': [192, 192],
};
const destination = process.env.ARTWORK_DIR || 'src/assets';
const requested = process.argv.slice(2);
// Bundle the print workshop in memory, sharing the same ink definitions as the UI.
const [bundle] = await build({
  configFile: false, logLevel: 'error',
  build: {
    target: 'esnext', minify: false, write: false,
    lib: { entry: 'scripts/artwork/prints.mjs', name: 'workshop', formats: ['iife'] },
  },
});
const executablePath = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));
const browser = await chromium.launch({ executablePath, args: ['--force-color-profile=srgb', '--disable-gpu'] });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.output[0].code });
  for (const id of requested.length ? requested : Object.keys(prints)) {
    if (!Object.hasOwn(prints, id)) throw Error('Unknown print ' + id);
    const [width, height] = prints[id];
    const files = await page.evaluate(size => window.workshop.draw(size), { name: id.split('/').at(-1), width, height });
    for (const { suffix, url, w, h } of files) {
      if (!url.startsWith('data:image/webp;')) throw Error('WebP export failed');
      const data = Buffer.from(url.split(',')[1], 'base64');
      const file = destination + '/' + id + suffix + '.webp';
      await mkdir(file.slice(0, file.lastIndexOf('/')), { recursive: true });
      await writeFile(file, data);
      console.log(id + suffix, w, h, data.length);
    }
  }
} finally {
  await browser.close();
}
