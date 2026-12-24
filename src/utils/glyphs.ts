// Center the visible ink, including ascenders and descenders in mixed scripts.
export function drawWord(ctx: CanvasRenderingContext2D, text: string, width: number, height: number, weight = 880) {
  const font = getComputedStyle(document.documentElement).getPropertyValue('--font-sans');
  ctx.font = `${weight} 120px ${font.trim() || 'sans-serif'}`;
  ctx.letterSpacing = '-5px';
  const bounds = ctx.measureText(text);
  const ascent = bounds.actualBoundingBoxAscent;
  const descent = bounds.actualBoundingBoxDescent;
  const left = bounds.actualBoundingBoxLeft;
  const right = bounds.actualBoundingBoxRight;
  const size = Math.min(width / Math.max(1, left + right), height / Math.max(1, ascent + descent));
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  ctx.scale(size, size);
  ctx.fillText(text, (left - right) / 2, (ascent - descent) / 2);
  ctx.restore();
  return (ascent + descent) * size;
}

export type ParticleShape = 'dot' | 'dash' | 'square';
const SUB = 8;
const SIZES = 8;
const ANGLES = 16;

interface PackedMasks {
  starts: Int32Array;
  ends: Int32Array;
  deltas: Int32Array;
  alphas: Float32Array;
  half: number;
  stride: number;
}

const maskCache = new Map<string, PackedMasks>();

// Integrate coverage at 1/8-pixel offsets. Small moving marks keep their brightness between pixels.
function particleMasks(ink: CanvasRenderingContext2D, shape: ParticleShape, size: number, width: number): PackedMasks {
  const half = Math.ceil(size / 2) + 1;
  const cell = half * 2;
  const stride = width + 2 * cell;
  const cacheKey = `${shape}|${Math.round(size * 64)}|${stride}`;
  const cached = maskCache.get(cacheKey);
  if (cached) return cached;

  const length = cell * SUB;
  const count = shape === 'dash' ? SIZES * ANGLES : SIZES;
  ink.canvas.width = ink.canvas.height = length;
  const slotCount = count * SUB * SUB;
  const masks = Array.from({ length: slotCount }, (): number[] => []);
  const pitch = length + 1;
  const sum = new Uint32Array(pitch * pitch);
  const subArea = SUB * SUB;

  for (let g = 0; g < count; g++) {
    ink.clearRect(0, 0, length, length);
    const center = length / 2;
    const r = (0.32 + 0.68 * (g % SIZES) / (SIZES - 1)) * size * SUB / 2;
    if (shape === 'square') {
      ink.fillRect(center - r, center - r, r * 2, r * 2);
    } else {
      const angle = (Math.floor(g / SIZES) / ANGLES - 0.5) * Math.PI;
      ink.beginPath();
      ink.ellipse(center, center, r, shape === 'dash' ? r * 0.36 : r, angle, 0, 2 * Math.PI);
      ink.fill();
    }
    const pixels = ink.getImageData(0, 0, length, length).data;
    // A summed-area table gives all 64 subpixel placements in one pass.
    for (let y = 0; y < length; y++) {
      const row = (y + 1) * pitch;
      const top = Math.max(0, y + 1 - SUB) * pitch;
      const yRow = (y >> 3) * stride;
      const ySub = (y & 7) * SUB;
      let alpha = 0;
      for (let x = 0; x < length; x++) {
        const right = x + 1, left = Math.max(0, right - SUB);
        alpha += pixels[(y * length + x) * 4 + 3];
        sum[row + right] = sum[row - pitch + right] + alpha;
        const value = sum[row + right] - sum[row + left] - sum[top + right] + sum[top + left];
        if (value <= subArea) continue;
        const slot = (g + 1) * subArea - 1 - ySub - (x & 7);
        masks[slot].push(yRow + (x >> 3), value / subArea);
      }
    }
  }

  let totalEntries = 0;
  for (let i = 0; i < slotCount; i++) totalEntries += masks[i].length >> 1;
  const starts = new Int32Array(slotCount);
  const ends = new Int32Array(slotCount);
  const deltas = new Int32Array(totalEntries);
  const alphas = new Float32Array(totalEntries);
  let cursor = 0;
  for (let s = 0; s < slotCount; s++) {
    starts[s] = cursor;
    const list = masks[s];
    for (let j = 0; j < list.length; j += 2) {
      deltas[cursor] = list[j];
      alphas[cursor] = list[j + 1];
      cursor++;
    }
    ends[s] = cursor;
  }

  const packed: PackedMasks = { starts, ends, deltas, alphas, half, stride };
  if (maskCache.size >= 16) maskCache.clear();
  maskCache.set(cacheKey, packed);
  return packed;
}

export function particleBrush(ctx: CanvasRenderingContext2D, diameter: number, scale: number,
  palette: readonly string[] = ['--accent-ink', '--viz-2', '--ink-1'], shape: ParticleShape = 'dot') {
  const { width, height } = ctx.canvas;
  const styles = getComputedStyle(ctx.canvas);
  const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const gradient = ink.createLinearGradient(0, 0, 256, 0);
  const stops = palette.length ? palette : ['--ink-1'];
  const denom = Math.max(1, stops.length - 1);
  stops.forEach((name, i) => gradient.addColorStop(i / denom, styles.getPropertyValue(name).trim() || styles.color));
  ink.fillStyle = gradient;
  ink.fillRect(0, 0, 256, 1);
  const ramp = ink.getImageData(0, 0, 256, 1).data;
  const colors = new Uint32Array(ramp.buffer);
  const { starts, ends, deltas, alphas, half, stride } = particleMasks(ink, shape, diameter * scale, width);
  // Pad both sides so particles can cross an edge without wrapping onto another row.
  const image = ctx.createImageData(stride, height + 4 * half);
  const pixels = new Uint32Array(image.data.buffer);
  const data = image.data;
  const maxPx = width + 2 * half;
  const maxPy = height + 2 * half;
  const scaleSub = scale * SUB;
  const halfSub = half * SUB;

  function stamp(x: number, y: number, size: number, tone: number, opacity: number, direction = 0) {
    if (opacity < 0.01) return;
    const u = Math.round(x * scaleSub + halfSub);
    const v = Math.round(y * scaleSub + halfSub);
    const px = u >> 3;
    const py = v >> 3;
    if (px < 0 || px > maxPx || py < 0 || py > maxPy) return;
    const angle = shape === 'dash' ? Math.round((1.5 + direction / Math.PI) * ANGLES) % ANGLES : 0;
    const clampedSize = size <= 0 ? 0 : size >= 1 ? 1 : size;
    const variant = angle * SIZES + Math.round(clampedSize * (SIZES - 1));
    const slot = ((variant << 3) + (v & 7)) * SUB + (u & 7);
    const begin = starts[slot];
    const end = ends[slot];
    const start = py * stride + px;
    const index = tone <= 0 ? 0 : tone >= 1 ? 255 : Math.round(tone * 255);
    const color = colors[index];
    // Resolve the color once per grain, including the channels needed for overlap.
    const red = ramp[index << 2], green = ramp[(index << 2) + 1], blue = ramp[(index << 2) + 2];
    for (let i = begin; i < end; i++) {
      const p = start + deltas[i];
      const offset = p << 2;
      const alpha = alphas[i] * opacity;
      const previous = data[offset + 3];
      if (!previous) {
        pixels[p] = color;
      } else {
        // Blend partial footprints continuously as two grains cross a pixel.
        const weight = alpha / (previous + alpha);
        const r = data[offset], g = data[offset + 1], b = data[offset + 2];
        data[offset] = r + (red - r) * weight;
        data[offset + 1] = g + (green - g) * weight;
        data[offset + 2] = b + (blue - b) * weight;
      }
      data[offset + 3] = previous + alpha * (1 - previous / 255);
    }
  }

  return { stamp, flush() { ctx.putImageData(image, -2 * half, -2 * half); pixels.fill(0); } };
}

// Keep grain attached to a particle as it moves.
export function grain(index: number) {
  const x = Math.imul(index + 1, 0x9e3779b1);
  return (Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0) / 4294967296;
}
