import { INK } from './optics';

const { night, marine, lapis, cobalt, azure, frost, snow } = INK;
const spectrum = [night + '00', marine + 'bc', lapis, cobalt, azure, frost, snow];
const levels = 1024;

// Collect light before mapping it to ink. A sample keeps the same energy as it
// crosses a pixel boundary. Compressed threads become a continuous surface.
export function particleSurface(ctx: CanvasRenderingContext2D, colors: readonly string[] = spectrum) {
  const { width, height } = ctx.canvas;
  const frame = ctx.createImageData(width, height);
  const rgba = new Uint32Array(frame.data.buffer);
  const light = new Float32Array(rgba.length);
  const swatch = document.createElement('canvas');
  swatch.width = levels;
  swatch.height = 1;
  const ink = swatch.getContext('2d')!;
  const palette = ink.createLinearGradient(0.5, 0, levels - 0.5, 0);
  colors.forEach((color, i) => palette.addColorStop(i / (colors.length - 1), color));
  ink.fillStyle = palette;
  ink.fillRect(0, 0, levels, 1);
  const lookup = new Uint32Array(ink.getImageData(0, 0, levels, 1).data.buffer);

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
    const gain = (levels - 1) * exposure;
    for (let i = 0; i < rgba.length; i++) {
      rgba[i] = lookup[Math.min(levels - 1, light[i] * gain / (0.6 + exposure * 0.88 * light[i])) | 0];
    }
    light.fill(0);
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
