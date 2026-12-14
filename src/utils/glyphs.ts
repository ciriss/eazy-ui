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

// Integrate coverage at 1/8-pixel offsets. Small moving marks keep their brightness between pixels.
function particleMasks(ink: CanvasRenderingContext2D, shape: ParticleShape, size: number, width: number) {
  const half = Math.ceil(size / 2) + 1;
  const cell = half * 2;
  const stride = width + 2 * cell;
  const length = cell * SUB;
  const count = shape === 'dash' ? SIZES * ANGLES : SIZES;
  ink.canvas.width = ink.canvas.height = length;
  const masks = Array.from({ length: count * SUB * SUB }, (): number[] => []);
  const pitch = length + 1;
  const sum = new Uint32Array(pitch * pitch);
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
      let alpha = 0;
      for (let x = 0; x < length; x++) {
        const right = x + 1, left = Math.max(0, right - SUB);
        alpha += pixels[(y * length + x) * 4 + 3];
        sum[row + right] = sum[row - pitch + right] + alpha;
        const value = sum[row + right] - sum[row + left] - sum[top + right] + sum[top + left];
        if (value <= SUB * SUB) continue;
        const slot = (g + 1) * SUB * SUB - 1 - (y % SUB) * SUB - x % SUB;
        masks[slot].push(Math.floor(y / SUB) * stride + Math.floor(x / SUB), value / (SUB * SUB));
      }
    }
  }
  return { masks, half, stride };
}

export function particleBrush(ctx: CanvasRenderingContext2D, diameter: number, scale: number,
  palette: readonly string[] = ['--accent-ink', '--viz-2', '--ink-1'], shape: ParticleShape = 'dot') {
  const { width, height } = ctx.canvas;
  const styles = getComputedStyle(ctx.canvas);
  const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const gradient = ink.createLinearGradient(0, 0, 256, 0);
  palette.forEach((name, i) => gradient.addColorStop(i / (palette.length - 1), styles.getPropertyValue(name).trim() || styles.color));
  ink.fillStyle = gradient;
  ink.fillRect(0, 0, 256, 1);
  const ramp = ink.getImageData(0, 0, 256, 1).data;
  const colors = new Uint32Array(ramp.buffer);
  const { masks, half, stride } = particleMasks(ink, shape, diameter * scale, width);
  // Pad both sides so particles can cross an edge without wrapping onto another row.
  const image = ctx.createImageData(stride, height + 4 * half);
  const pixels = new Uint32Array(image.data.buffer);
  const data = image.data;

  function stamp(x: number, y: number, size: number, tone: number, opacity: number, direction = 0) {
    if (opacity < 0.01) return;
    const u = Math.round((x * scale + half) * SUB), v = Math.round((y * scale + half) * SUB);
    const px = Math.floor(u / SUB), py = Math.floor(v / SUB);
    if (px < 0 || px > width + 2 * half || py < 0 || py > height + 2 * half) return;
    const angle = shape === 'dash' ? Math.round((1.5 + direction / Math.PI) * ANGLES) % ANGLES : 0;
    const variant = angle * SIZES + Math.round(Math.max(0, Math.min(1, size)) * (SIZES - 1));
    const mask = masks[(variant * SUB + v % SUB) * SUB + u % SUB];
    const start = py * stride + px;
    const index = Math.max(0, Math.min(255, Math.round(tone * 255)));
    const color = colors[index];
    // Resolve the color once per grain, including the channels needed for overlap.
    const red = ramp[index * 4], green = ramp[index * 4 + 1], blue = ramp[index * 4 + 2];
    for (let i = 0; i < mask.length; i += 2) {
      const p = (start + mask[i]) | 0;
      const offset = p << 2;
      const alpha = mask[i + 1] * opacity;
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
