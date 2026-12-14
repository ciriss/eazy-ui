import { memo, useMemo } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useSceneCanvas, type CanvasScene } from '../layout/SceneCanvas';
import { grain } from '../utils/glyphs';

export interface HalftoneSkyProps {
  tone?: 'day' | 'twilight' | 'ink';
  /** Distance between ink dots in CSS pixels. */
  pitch?: number;
  paused?: boolean;
  /** Omit for decorative backgrounds. */
  label?: string;
}

function noise(x: number, y: number) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const a = x - x0, b = y - y0;
  const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  const k = x0 + y0 * 1031;
  return (grain(k) * (1 - u) + grain(k + 1) * u) * (1 - v)
    + (grain(k + 1031) * (1 - u) + grain(k + 1032) * u) * v - 0.5;
}

// Draw the light on successive banks of clouds. Each bank occludes the
// previous one, so the shaded base of one can sit in front of a bright rim.
function cloudMask(aspect: number) {
  const banks = [
    [[0.08, 0.56, 0.63], [0.19, 0.49, 0.35], [0.23, 0.66, 0.38],
      [0.78, 0.38, 0.43], [0.88, 0.5, 0.55], [0.96, 0.34, 0.45]],
    [[-0.01, 0.8, 0.67], [0.16, 0.85, 0.39], [0.26, 0.85, 0.3],
      [0.35, 0.72, 0.28], [0.42, 0.92, 0.31], [0.59, 0.89, 0.18],
      [0.69, 0.69, 0.43], [0.83, 0.83, 0.52], [1, 0.72, 0.43]],
    [[0.02, 1.18, 0.47], [0.27, 1.2, 0.32], [0.46, 1.19, 0.35],
      [0.62, 1.05, 0.17], [0.76, 1.15, 0.34], [0.93, 1.11, 0.51]],
  ].map((bank, plane) => {
    const billows: { x: number; y: number; r: number }[] = [];
    bank.forEach(([x, y, radius], i) => {
      const r = radius * Math.min(1, 0.49 + aspect * 0.13);
      billows.push({ x: x * aspect, y, r });
      for (let j = 0; j < 11; j++) {
        const k = plane * 709 + i * 31 + j;
        const t = (j + grain(k)) * Math.PI / 11;
        const size = r * (0.13 + 0.29 * grain(k + 16));
        const distance = r - size * 0.66;
        billows.push({ x: x * aspect + Math.cos(t) * distance, y: y - Math.sin(t) * distance, r: size });
      }
    });
    return billows;
  });
  const nearby: typeof banks = [[], [], []];
  // Cull by column before evaluating the fine grain.
  return (x: number) => {
    banks.forEach((bank, i) => {
      nearby[i] = bank.filter(b => Math.abs(b.x - x) <= b.r + 0.12);
    });
    return (y: number) => {
      const fine = noise(x * 63, y * 63);
      const n = noise(9 * x, 9 * y) + noise(23 * x, 23 * y) * 0.48 + fine * 0.23;
      const v = y + n * 0.088 + 0.011 * noise(x * 112, y * 112);
      const u = x + noise(8 * y + 36, x * 8) * 0.082 + fine * 0.022;
      let light = 0;
      for (const layer of nearby) {
        let depth = -1;
        let shade = 0;
        for (const b of layer) {
          const dx = (u - b.x) / b.r, dy = (v - b.y) / b.r;
          const z = 1 - dx * dx - dy * dy;
          if (z <= 0 || z * b.r <= depth) continue;
          depth = z * b.r;
          shade = 0.335 - 0.4 * dy - 0.14 * dx + 0.32 * (1 - z) - depth * 0.47;
        }
        if (depth > 0) light = shade + n * 0.29 + fine * 0.16;
      }
      return Math.min(1, Math.max(0, light));
    };
  };
}

function skyScene(pitch: number): CanvasScene {
  return ({ width, height, brush }) => {
    const sample = cloudMask(width / height);
    const step = Math.max(pitch, Math.sqrt(width * height / 110000)) / Math.SQRT2;
    const { stamp, flush } = brush(2 * step, ['--sky-paper', '--sky-paper']);
    const dots: number[] = [];
    for (let column = 0; column * step <= width + step; column++) {
      const x = step * column;
      const at = sample(x / height);
      for (let y = column % 2 * step; y <= height + step; y += 2 * step) {
        const value = at(y / height);
        if (value > 0.045) dots.push(x, y, value);
      }
    }
    return () => {
      for (let i = 0; i < dots.length; i += 3) stamp(dots[i], dots[i + 1], dots[i + 2], 0, 1);
      flush();
      return false;
    };
  };
}

export const HalftoneSky = memo(function HalftoneSky({ tone = 'day', pitch = 2.8, paused, label }: HalftoneSkyProps) {
  const state = useForcedState();
  const still = useStudioReducedMotion() || paused || state === 'loading' || state === 'disabled';
  const scene = useMemo(() => skyScene(Number.isFinite(pitch) ? Math.min(9, Math.max(1.5, pitch)) : 2.8), [pitch]);
  const ref = useSceneCanvas(scene, true);
  return (
    <div className="halftone-sky" data-state={state} data-tone={tone}
      data-still={still || undefined} aria-busy={state === 'loading' || undefined}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label || undefined}>
      <canvas ref={ref} />
    </div>
  );
});
