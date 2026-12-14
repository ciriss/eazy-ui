import { useLayoutEffect, useRef } from 'react';
import { grain } from '../utils/glyphs';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

// Thresholds stay on the glass while the disk crosses the horizon.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function landscape(canvas: HTMLCanvasElement) {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const style = getComputedStyle(canvas);
  const inks = ['--day-sky', '--sky-blue', '--media-ice', '--sky-paper', '--sky-night', '--night-sky', '--night-sea', '--day-sea'];
  // Resolve the token colors once. A frame is a single upload, including during drags.
  inks.forEach((name, x) => {
    ctx.fillStyle = style.getPropertyValue(name).trim();
    ctx.fillRect(x, 0, 1, 1);
  });
  const palette = new Uint32Array(ctx.getImageData(0, 0, inks.length, 1).data.buffer);
  const frame = ctx.createImageData(width, height);
  const pixels = new Uint32Array(frame.data.buffer);
  const radius = height * 0.39;
  // Stars belong to the sky. A passing edge cannot reseed them.
  const stars = new Uint8Array(width * height);
  for (let i = width; i < width * height * 0.6; i++) {
    const seed = grain(i + 823);
    if (seed < 0.0025) stars[i] = 3;
    if (seed < 0.00034) {
      stars[i - 1] = stars[i + 1] = stars[i - width] = stars[i + width] = 2;
    }
  }

  return (position: number, sky: number, ripple: number) => {
    const cx = height / 2 + (width - height) * position;
    const edge = (width + height * 1.4) * sky - height * 0.7;
    const wave = 1 + 1.94 * ripple;
    const strength = ripple * (1 - ripple) * 2.4;
    const cut = 2.12 - 1.71 * position;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const dx = (x + 0.5 - cx) / radius;
      const ridge = 0.62 + 0.07 * Math.sin(u * 7) + 0.048 * Math.sin(u * 14 + 1);
      const lip = 0.85 - 0.09 * u + 0.054 * Math.cos(u * 9);
      for (let y = 0; y < height; y++) {
        const index = y * width + x;
        const t = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        const v = (y + 0.5) / height;
        const dy = (y + 0.5 - height / 2) / radius;
        const d = dx * dx + dy * dy;
        const night = (edge - x) / height + 0.5 + (v - 0.5) * 0.26 > t;
        const rim = (1.86 - d) * 0.64;
        let ink = night ? 4 : 0;
        if (night) {
          if (t < Math.max(rim, (v - 0.18) * 0.53)) ink = 5;
          if (stars[index] && v < ridge) ink = stars[index];
        } else {
          if (t < v * 1.8) ink = 1;
          if (t < rim) ink = 2;
        }
        if (v > ridge + (t - 0.5) * 0.15) ink = night ? 5 : 7;
        if (v > lip + (t - 0.5) * 0.076) ink = night ? 6 : 4;
        // A single expanding ring changes the coverage of the same pixels.
        if (strength && t < strength - Math.abs(d - wave) * 0.85) ink = night ? 2 : 3;
        if (d < 0.86 + t * 0.22) {
          const shadow = (dx - cut) ** 2 + (dy + 0.33) ** 2;
          ink = shadow < 0.87 + (1 - t) * 0.22 ? 6 : 3;
        }
        pixels[index] = palette[ink];
      }
    }
    ctx.putImageData(frame, 0, 0);
  };
}

function ease(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function Daylight({ value, dragging }: { value: number; dragging: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const paint = useRef<ReturnType<typeof landscape>>(undefined);
  const current = useRef({ position: value, sky: value });
  const reduced = useStudioReducedMotion();

  useLayoutEffect(() => {
    if (ref.current) paint.current = landscape(ref.current);
  }, []);

  useLayoutEffect(() => {
    const { position, sky } = current.current;
    const immediate = dragging || reduced || (position === value && sky === value);
    const start = performance.now();
    let frame = 0;
    function draw(now: number) {
      // The disk leads the horizon. Direct manipulation always has priority.
      const ms = immediate ? 400 : now - start;
      const next = current.current;
      next.position = position + (value - position) * ease(ms / 260);
      next.sky = sky + (value - sky) * ease((ms - 38) / 322);
      paint.current?.(next.position, next.sky, ease((ms - 170) / 230));
      if (ms < 400) frame = requestAnimationFrame(draw);
    }
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [value, dragging, reduced]);

  return <canvas aria-hidden="true" ref={ref} className="daylight" width={252} height={112} />;
}
