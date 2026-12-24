import { INK } from './optics';

const { night, marine, lapis, cobalt, azure, frost, snow } = INK;
const spectrum = [night + '00', marine + 'bc', lapis, cobalt, azure, frost, snow];
const levels = 1024;
const lookupCache = new Map<string, Uint32Array>();

function buildLookup(colors: readonly string[]): Uint32Array {
  const key = colors.join('|');
  const cached = lookupCache.get(key);
  if (cached) return cached;
  const swatch = document.createElement('canvas');
  swatch.width = levels;
  swatch.height = 1;
  const ink = swatch.getContext('2d')!;
  const palette = ink.createLinearGradient(0.5, 0, levels - 0.5, 0);
  const denom = Math.max(1, colors.length - 1);
  colors.forEach((color, i) => palette.addColorStop(i / denom, color));
  ink.fillStyle = palette;
  ink.fillRect(0, 0, levels, 1);
  const lookup = new Uint32Array(ink.getImageData(0, 0, levels, 1).data.buffer);
  if (lookupCache.size >= 32) lookupCache.clear();
  lookupCache.set(key, lookup);
  return lookup;
}

// Collect light before mapping it to ink. A sample keeps the same energy as it
// crosses a pixel boundary. Compressed threads become a continuous surface.
export function particleSurface(ctx: CanvasRenderingContext2D, colors: readonly string[] = spectrum) {
  const { width, height } = ctx.canvas;
  const frame = ctx.createImageData(width, height);
  const rgba = new Uint32Array(frame.data.buffer);
  const light = new Float32Array(rgba.length);
  const lookup = buildLookup(colors.length ? colors : spectrum);
  const maxIndex = levels - 1;
  const zeroPixel = lookup[0];

  function point(x: number, y: number, energy: number) {
    if (x < 0 || y < 0 || x >= width - 1 || y >= height - 1) return;
    const px = x | 0, py = y | 0;
    const i = py * width + px;
    const u = x - px, v = y - py;
    const lower = energy * v, upper = energy - lower;
    light[i] += upper * (1 - u);
    light[i + 1] += upper * u;
    light[i + width] += lower * (1 - u);
    light[i + width + 1] += lower * u;
  }

  // Composite a ground-glass sample over an earlier, more distant surface.
  function deposit(x: number, y: number, energy: number) {
    if (x < 0 || y < 0 || x >= width - 1 || y >= height - 1) return;
    const px = x | 0, py = y | 0;
    const i = py * width + px;
    const u = x - px, v = y - py;
    light[i] += (energy - light[i]) * (1 - u) * (1 - v);
    light[i + 1] += (energy - light[i + 1]) * u * (1 - v);
    light[i + width] += (energy - light[i + width]) * (1 - u) * v;
    light[i + width + 1] += (energy - light[i + width + 1]) * u * v;
  }

  function paint(background?: CanvasGradient | string, exposure = 1) {
    const gain = maxIndex * exposure;
    const k = exposure * 0.88;
    for (let i = 0, len = rgba.length; i < len; i++) {
      const e = light[i];
      if (e <= 0) {
        rgba[i] = zeroPixel;
      } else {
        const idx = ((e * gain) / (0.6 + k * e)) | 0;
        rgba[i] = lookup[idx < maxIndex ? idx : maxIndex];
        light[i] = 0;
      }
    }
    ctx.putImageData(frame, 0, 0);
    if (!background) return;
    ctx.save();
    ctx.resetTransform();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  return { point, deposit, paint };
}
