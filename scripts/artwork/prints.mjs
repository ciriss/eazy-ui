import { GRAPHITE, INK, ramp } from '../../src/artwork/optics.ts';
import { gallery } from './gallery.mjs';
import { media } from './media.mjs';
import { miniatures } from './miniatures.mjs';

const { night, marine, lapis, cobalt, azure, frost, snow } = INK;
const spectrum = [night, marine, lapis, cobalt, azure, frost, snow];
const graphite = [GRAPHITE.night, GRAPHITE.marine, GRAPHITE.lapis, GRAPHITE.cobalt, GRAPHITE.azure, GRAPHITE.frost, GRAPHITE.snow];
const QUIET = new Set(['cut', 'focus', 'saturn']);

// Offline pigment, in a 1,000-unit-wide frame. Wet samples cover earlier
// samples in draw order. A glancing surface can therefore both cast a
// shadow and open into pores that reveal what is behind it.
function material(ctx, scale, colors = spectrum) {
  const { width, height } = ctx.canvas;
  const frame = ctx.getImageData(0, 0, width, height);
  const buffer = frame.data;
  const tile = document.createElement('canvas');
  tile.width = 512;
  tile.height = 1;
  const brush = tile.getContext('2d');
  brush.fillStyle = ramp(brush, 0, 0, 511, 0, colors);
  brush.fillRect(0, 0, 512, 1);
  const ink = brush.getImageData(0, 0, 512, 1).data;

  function mix(index, color, amount) {
    buffer[index] += (ink[color] - buffer[index]) * amount;
    buffer[index + 1] += (ink[color + 1] - buffer[index + 1]) * amount;
    buffer[index + 2] += (ink[color + 2] - buffer[index + 2]) * amount;
  }

  function mark(x, y, tone, opacity = 1, diameter = 1.45) {
    const px = x * scale, py = y * scale;
    const r = diameter * scale * 0.5;
    const x0 = Math.max(0, Math.floor(px - r)), x1 = Math.min(width, Math.ceil(px + r));
    const y0 = Math.max(0, Math.floor(py - r)), y1 = Math.min(height, Math.ceil(py + r));
    const color = Math.round(Math.max(0, Math.min(1, tone)) * 511) * 4;
    for (let b = y0; b < y1; b++) {
      const dy = (py - b - 0.5) ** 2;
      for (let a = x0; a < x1; a++) {
        const d = Math.sqrt((px - a - 0.5) ** 2 + dy);
        const coverage = Math.min(1, 0.5 + r - d);
        if (coverage > 0) mix((b * width + a) * 4, color, coverage * opacity);
      }
    }
  }

  return { mark, finish: () => ctx.putImageData(frame, 0, 0) };
}

export function draw({ name, width, height }) {
  const canvas = document.createElement('canvas');
  const ratio = width < 500 ? 3 : width < 950 ? 2 : 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  const h = 1000 * height / width;
  const scale = canvas.width / 1000;
  ctx.scale(scale, scale);
  function base(x, y, x2, y2, colors) {
    ctx.fillStyle = ramp(ctx, x, y, x2, y2, colors);
    ctx.fillRect(0, 0, 1000, h);
  }
  function field(drawMarks, colors) {
    const { mark, finish } = material(ctx, scale, colors ?? (QUIET.has(name) ? graphite : spectrum));
    drawMarks(mark);
    finish();
  }
  let seed = 843556;
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }

  const design = gallery[name] ?? media[name] ?? miniatures[name];
  design({ ctx, h, base, field, random });

  const print = document.createElement('canvas');
  print.width = width;
  print.height = height;
  const output = print.getContext('2d', { alpha: false, willReadFrequently: true });
  output.imageSmoothingQuality = 'high';
  output.drawImage(canvas, 0, 0, width, height);
  const image = output.getImageData(0, 0, width, height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = 5 * (random() + random() - 1);
    data[i] += noise;
    data[i + 1] += noise;
    data[i + 2] += noise;
  }
  output.putImageData(image, 0, 0);
  function encode(source, suffix = '') {
    return { suffix, url: source.toDataURL('image/webp', source.width <= 360 ? 0.862 : 0.885),
      w: source.width, h: source.height };
  }
  const files = [encode(print)];
  // The two crop previews can be only 32 CSS pixels across in the catalog.
  // Prefilter one copy, keeping its aspect and optical centre unchanged.
  if (name === 'focus') {
    const small = document.createElement('canvas');
    small.width = 156;
    small.height = 130;
    const lens = small.getContext('2d');
    lens.imageSmoothingQuality = 'high';
    lens.drawImage(print, 0, 0, small.width, small.height);
    files.push(encode(small, '-small'));
  }
  return files;
}
