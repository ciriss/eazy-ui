import { useCallback } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { SceneCanvas, type CanvasScene } from '../layout/SceneCanvas';
import { drawWord, grain } from '../utils/glyphs';
import { INK, ramp } from '../artwork/optics';
import { particleSurface } from '../artwork/particles';

export interface LensTextProps {
  text: string;
  paused?: boolean;
}

// Eccentric rings converge at the focal plane. Type and ink share the same
// print, so the lens can resolve its individual dots along with the letters.
function printLens(ink: CanvasRenderingContext2D, width: number, height: number, text: string) {
  const { night, marine, shadow, lapis, snow, azure } = INK;
  const { point, paint } = particleSurface(ink,
    [marine + '00', INK.cobalt + '59', INK.cobalt, azure, INK.frost, snow]);
  const { sin, cos, PI } = Math;
  const rings = Math.min(87, Math.max(42, Math.round(height * 0.18)));
  const count = Math.ceil(width * 2.26);
  for (let j = 0; j < rings; j++) {
    const t = j / rings;
    const r = (0.408 + t * 0.737) * height;
    const arc = 0.58 - 0.29 * t;
    const ca = cos(arc), sa = sin(arc);
    const rim = (1 - (j % 5) / 5) ** 2;
    const power = sin((0.23 + t * 0.77) * PI) * (0.25 + 0.88 * rim);
    for (let i = 0; i < count; i++) {
      const a = i * 2 * PI / count;
      const beam = 0.5 + 0.5 * cos(a * 2 + t * 6.63 + 1.2);
      const id = i * rings + j;
      const blur = beam * beam * height * 0.054;
      const x = r * 0.79 * cos(a);
      const y = r * 1.34 * sin(a);
      const shine = sin(a * 2 + t * 3.45 - 1.58);
      point(width * 0.5 + x * ca + y * sa + blur * (grain(id) - 0.5),
        height * 0.5 - x * sa + y * ca + blur * (grain(id + 5631) - 0.5),
        power * (0.058 + 0.54 * shine ** 4) * (0.63 + 0.74 * grain(id + 313)));
    }
  }
  paint(ramp(ink, 0.13 * width, height, 0.84 * width, -0.16 * height, [night, shadow, marine, lapis]), 1.28);
  const type = document.createElement('canvas');
  type.width = width;
  type.height = height;
  const letter = type.getContext('2d')!;
  letter.fillStyle = snow;
  drawWord(letter, text, width * 0.78, height * 0.37);
  letter.globalCompositeOperation = 'source-atop';
  letter.fillStyle = azure;
  const step = Math.max(2.15, width / 206);
  letter.beginPath();
  for (let j = 0; j < height * 0.45 / step; j++) {
    const y = height * 0.28 + j * step;
    for (let i = 0; i < width / step; i++) {
      const x = (i + (j % 2) * 0.5) * step;
      const radius = Math.hypot((x / width - 0.585) * 1.6, y / height - 0.28);
      const r = step * 0.359 * (0.5 - 0.5 * sin(18.6 * radius)) ** 3;
      if (r < 0.19) continue;
      letter.moveTo(x + r, y);
      letter.arc(x, y, r, 0, 2 * PI);
    }
  }
  letter.fill();
  ink.drawImage(type, 0, 0);
}

export function LensText({ text, paused }: LensTextProps) {
  const scene = useCallback<CanvasScene>(({ ctx, width, height, scale, color }) => {
    const source = document.createElement('canvas');
    const w = source.width = ctx.canvas.width;
    const h = source.height = ctx.canvas.height;
    const ink = source.getContext('2d')!;
    printLens(ink, w, h, text.trim());
    const pixels = ink.getImageData(0, 0, w, h).data;
    const r = Math.max(1, Math.round(h * 0.247));
    const radius = r / scale;
    const disc = ctx.createImageData(2 * r, 2 * r);
    // Precompute the ray offsets once. Chromatic separation increases at the rim.
    const offsets = new Int32Array(disc.data.length);
    const fx = new Uint8Array(disc.data.length);
    const fy = new Uint8Array(disc.data.length);
    for (let y = -r, i = 0; y < r; y++) {
      for (let x = -r; x < r; x++, i += 4) {
        const d = (x * x + y * y) / (r * r);
        for (let c = 0; c < 3; c++) {
          const k = d >= 1 ? 1 : 0.75 + d ** 3 * 0.25 + (c - 1) * d ** 2 * 0.013;
          const px = Math.floor(x * k), py = Math.floor(y * k);
          offsets[i + c] = (py * w + px) * 4 + c;
          fx[i + c] = Math.round((x * k - px) * 255);
          fy[i + c] = Math.round((y * k - py) * 255);
        }
        disc.data[i + 3] = 255;
      }
    }

    return ({ time, focus }) => {
      const t = time * 0.72;
      const coordinate = (idle: number, pointer: number, size: number) =>
        Math.round(Math.max(r * 1.04 + 1, Math.min(size - r * 1.04 - 1, idle * size + (pointer * scale - idle * size) * focus.strength)));
      const cx = coordinate(0.5 + 0.21 * Math.sin(t + 0.39), focus.x, w);
      const cy = coordinate(0.5 - 0.078 * Math.cos(t * 1.42), focus.y, h);
      const center = (cy * w + cx) * 4;
      // Bilinear sampling keeps small letter edges smooth as the lens crosses them.
      for (let i = 0; i < offsets.length; i++) {
        if (i % 4 === 3) continue;
        const p = center + offsets[i], q = p + w * 4;
        const top = pixels[p] + (pixels[p + 4] - pixels[p]) * fx[i] / 255;
        const bottom = pixels[q] + (pixels[q + 4] - pixels[q]) * fx[i] / 255;
        disc.data[i] = top + (bottom - top) * fy[i] / 255;
      }
      ctx.drawImage(source, 0, 0, width, height);
      ctx.putImageData(disc, cx - r, cy - r);

      ctx.translate(cx / scale, cy / scale);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      const bevel = ctx.createRadialGradient(0, 0, radius * 0.56, 0, 0, radius);
      bevel.addColorStop(0, 'transparent');
      bevel.addColorStop(0.64, INK.cobalt + '39');
      bevel.addColorStop(0.875, INK.marine + '82');
      bevel.addColorStop(1, INK.frost);
      ctx.fillStyle = bevel;
      ctx.fill();
      ctx.rotate(-0.56 + 0.4 * (cx / w - 0.5));
      const reflection = ctx.createLinearGradient(0, -radius, 0, radius);
      reflection.addColorStop(0, color('--ink-on-media'));
      reflection.addColorStop(0.15, INK.frost);
      reflection.addColorStop(0.26, 'transparent');
      reflection.addColorStop(0.84, 'transparent');
      reflection.addColorStop(1, INK.azure);
      ctx.strokeStyle = ctx.fillStyle = reflection;
      ctx.globalAlpha = 0.27;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = Math.max(0.9, radius * 0.011);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.953, 3.81, 5.25);
      ctx.globalAlpha = 0.62;
      ctx.stroke();
      return true;
    };
  }, [text]);
  const forced = useForcedState();
  return <SceneCanvas data-state={forced} paused={paused || forced === 'disabled' || forced === 'loading'}
    maxWidth={1680} scene={scene} label={text.trim() || 'Empty text'} />;
}
