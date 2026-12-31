import { useCallback, useRef } from 'react';
import { drawWord, grain } from '../utils/glyphs';
import { useForcedState } from '../context/ForcedStateContext';
import { SceneCanvas, type CanvasScene } from '../layout/SceneCanvas';

export interface ParticleTextProps {
  text: string;
  paused?: boolean;
}

interface Particle {
  column: { start: number; count: number };
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  seed: number;
  light: number;
  phase: number;
  lift: number;
  drift: number;
  size: number;
}

function sampleWord(text: string, width: number, height: number, step: number) {
  const mask = document.createElement('canvas');
  const w = mask.width = Math.round(width / step);
  const h = mask.height = Math.max(1, Math.round(height / step));
  const ctx = mask.getContext('2d')!;
  const inkHeight = step * drawWord(ctx, text, w * 0.86, h * 0.74, 760);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const points = [];
  for (let x = 0; x < w; x++) {
    const column: Particle['column'] = { start: points.length, count: 0 };
    for (let y = 0; y < h; y++) {
      const coverage = pixels[(y * w + x) * 4 + 3] / 255;
      if (coverage > 0) {
        points.push({ x: (x + 0.5) * step, y: (y + 0.5) * step, coverage, column });
        column.count++;
      }
    }
  }
  return { targets: points, inkHeight };
}

export function ParticleText({ text, paused = false }: ParticleTextProps) {
  const cloud = useRef<{ text: string; points: Particle[] }>({ text, points: [] });
  const createScene = useCallback<CanvasScene>(({ width, height, brush }) => {
    const columns = Math.max(512, Math.min(884, Math.round(width * 1.38)), Math.min(1024, text.length * 86));
    const step = width / columns;
    const { stamp, flush } = brush(step * 1.21, ['--ink-4', '--ink-3', '--ink-2', '--ink-1'], 'square');
    const { targets, inkHeight } = sampleWord(text.trim(), width, height, step);
    const left = targets.at(0)?.x ?? 0;
    const span = Math.max(1, (targets.at(-1)?.x ?? width) - left);
    const previous = cloud.current.text === text ? [] : cloud.current.points;
    const points = targets.map(({ x, y, coverage, column }, i) => {
      const seed = grain(i);
      // Match the horizontal share of ink, then the vertical rank within the
      // stroke. A tall column should not wrap into the top of the next one.
      const share = (column.start + grain(i + 4129) * column.count) / targets.length;
      const origin = previous[Math.floor(share * previous.length)]?.column;
      const row = (i - column.start + seed) / column.count;
      const source = origin && previous[origin.start + Math.floor(row * origin.count)];
      const impulse = (grain(i + 935) - 0.5) * 24;
      const u = (x - left) / span;
      const v = (y - height * 0.5) / inkHeight;
      const bend = v + 0.2 * Math.sin(6.1 * u - 1.3);
      const phase = source ? 0 : 0.319 + u * 0.275 + 0.063 * bend + 0.049 * seed;
      const strand = 0.5 + 0.5 * Math.cos(22.7 * bend + 3.9 * u);
      const release = grain(i + 10239) ** 8 * u ** 3;
      const wind = release * Math.min(inkHeight * (0.32 + 0.19 * strand), width * 0.066, y * 1.3, (height - y) * 2.7);
      const tint = Math.cos(5.1 * bend - 3.4 * u);
      const light = 0.94 + 0.2 * tint - u * u * 0.465 - release * 1.21;
      const size = (0.63 + 0.34 * seed + 0.042 * tint - 0.11 * u * strand - 0.28 * release) * coverage;
      const tx = x + (grain(i + 714) - 0.5) * step * 0.16 + wind;
      const ty = y + (grain(i + 2424) - 0.5) * step * 0.16
        - wind * (0.18 + 0.27 * Math.sin(6.2 * bend) - 0.23 * Math.cos(27 * v - 4.1 * u));
      return {
        x: source?.x ?? tx, y: source?.y ?? ty,
        vx: source ? (tx - source.x) * impulse + (seed - 0.5) * width * 0.52 : 0,
        vy: source ? (ty - source.y) * impulse + Math.sin(seed * Math.PI * 2) * height * 1.32 : 0,
        // Neighbours travel together in fine, lightly scattered strands.
        drift: Math.min(width - tx, inkHeight * (0.067 + 0.16 * (1 + tint) + 0.035 * strand + seed * 0.12)),
        lift: (height / 2 - ty) * 0.47 + inkHeight * (0.14 * Math.sin(6 * u + 1.7 * bend) + 0.2 * (seed - 0.5)),
        tx, ty, seed, phase, light, size, column,
      };
    });
    cloud.current = { text, points };
    const radius = Math.max(32, height * 0.39);

    return ({ time, dt, pointer, still }) => {
      let moving = false;
      // Exact critically damped return, including after a missed frame.
      const speed = 26;
      const drag = Math.exp(-speed * dt);
      for (const point of points) {
        const { tx, ty, seed, phase, light } = point;
        const dx = pointer ? tx - pointer.x : 0;
        const dy = pointer ? ty - pointer.y : 0;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const push = pointer ? Math.max(0, 1 - distance / radius) ** 2 * (0.65 + seed) : 0;
        const offset = radius * push / Math.max(distance, 1);
        const x = tx + (dx * 0.76 - dy * 0.62) * offset;
        const y = ty + (dy * 0.76 + dx * 0.62) * offset;
        if (still || (Math.abs(x - point.x) + Math.abs(y - point.y) < 0.08 && Math.abs(point.vx) + Math.abs(point.vy) < 0.8)) {
          point.x = x;
          point.y = y;
          point.vx = point.vy = 0;
        } else {
          const sx = point.vx + speed * (point.x - x);
          const sy = point.vy + speed * (point.y - y);
          point.x = x + (point.x - x + sx * dt) * drag;
          point.y = y + (point.y - y + sy * dt) * drag;
          point.vx = (point.vx - speed * sx * dt) * drag;
          point.vy = (point.vy - speed * sy * dt) * drag;
          moving = true;
        }
        const t = still ? 0 : Math.max(0, Math.min(1, (phase - time) / 0.35));
        const trail = t * t * (3 - 2 * t);
        if (trail) moving = true;
        stamp(point.x + point.drift * trail, point.y + point.lift * trail,
          point.size * (1 - 0.28 * trail), light + seed * 0.052 + push,
          0.92 + 0.2 * light + 0.15 * seed - trail * (0.52 + seed * 0.36));
      }
      flush();
      return moving;
    };
  }, [text]);
  const forced = useForcedState();
  return <SceneCanvas data-state={forced} paused={paused || forced === 'disabled' || forced === 'loading'}
    scene={createScene} label={text.trim() || 'Empty text'} className="particle-text tactile-press aspect-[3]" />;
}
