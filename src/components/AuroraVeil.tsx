import { INK, ramp } from '../artwork/optics';
import { particleSurface } from '../artwork/particles';
import { grain } from '../utils/glyphs';
import { useForcedState } from '../context/ForcedStateContext';
import { SceneCanvas, type CanvasScene } from '../layout/SceneCanvas';

export interface AuroraVeilProps {
  label?: string;
  paused?: boolean;
}

const aurora: CanvasScene = ({ ctx, width, height }) => {
  const { width: w, height: h } = ctx.canvas;
  const { cos, sin, PI } = Math;
  const { point, paint } = particleSurface(ctx);
  const sky = ramp(ctx, 0.13 * w, 0.16 * h, 0.82 * w, 1.18 * h, [INK.night, INK.shadow, INK.marine, INK.lapis]);
  const ribs = 14;
  const strands = Math.max(11, Math.round(h / 30));
  const rows = ribs * strands;
  const segments = 112;
  const samples = Math.max(7, Math.round(w / 84));

  // Lay out the longitudinal warp once per frame. The previous thread at
  // each station gives us the local projected area as the fabric twists.
  const warp = Array.from({ length: segments + 1 }, (_, i) => ({
    u: i * 1.54 / segments - 0.27, a: 0, b: 0, angle: 0, twist: 0,
    x: 0, y: 0, lastX: 0, lastY: 0,
  }));
  return ({ time, focus }) => {
    const t = time * 0.93 + 1.91;
    const px = focus.x / width, py = focus.y / height;
    for (const knot of warp) {
      const u = knot.u;
      const a = knot.a = u * 6.18 - t + 0.17 * sin(t * 0.63);
      const b = knot.b = u * 9.5 + t * 0.72;
      knot.angle = 1.25 * sin(a * 0.82 + 0.62) + 0.43 * cos(b + 0.23) + 0.68;
      knot.twist = 0.57 + 0.22 * cos(b);
      knot.x = u - 0.073 * cos(a) + 0.019 * cos(b);
      knot.y = 0.68 - 0.368 * u + 0.196 * sin(a + 0.42) + 0.043 * cos(b);
    }

    for (let j = -1; j <= rows; j++) {
      const v = 2 * j / rows - 1;
      const seam = j % strands === 0;
      const pleat = (j % strands) / strands;
      const ripple = 0.006 * sin(pleat * PI);
      const gloss = seam ? 1.92 : 0.26 + 0.61 * pleat;
      const spread = h * (seam ? 0.01 : 0.096);
      const shift = grain(j) - 0.5;
      let x0 = 0, y0 = 0, light0 = 0, scatter0 = 0;
      for (let i = 0; i <= segments; i++) {
        const knot = warp[i];
        const { a, b } = knot;
        const fold = knot.angle + v * knot.twist + ripple;
        const x = knot.x + 0.126 * v * cos(fold);
        const y = knot.y + 0.349 * v * sin(fold) + ripple;
        const pull = Math.max(0, 1 - ((x - px) * 2.45) ** 2) ** 2 * focus.strength;
        const facing = 0.5 + 0.5 * cos(2 * fold - a * 0.46 + 0.15);
        const open = 0.5 + 0.5 * sin(a * 1.27 + 4.7 * v - t * 0.48 + 1.16 * sin(b - 2.3 * v) + 0.42 * sin(7 * v + a));
        const loose = open * open * (0.65 + 0.29 * facing + 0.06 * cos(13 * v));
        const scatter = loose + (1 - loose) * pull * Math.max(0, 1 - 4 * (y - py) ** 2) * 0.86;
        const reflection = (0.36 + 0.64 * facing + 0.48 * facing * facing * facing) * gloss;
        const x1 = x * w, y1 = (y + (py - y) * pull * 0.52) * h;
        const area = Math.abs((x1 - x0) * (y1 - knot.lastY) - (y1 - y0) * (x1 - knot.lastX)) / samples;
        const light = reflection * (1 - scatter * 0.43) * (0.028 + 0.96 * Math.min(1.44, area));
        knot.lastX = x1;
        knot.lastY = y1;
        if (i > 0 && j >= 0) {
          // Seed in thread space. The same specks separate and settle back
          // into the weave, even when the pointer bends a fold.
          for (let k = 0; k < samples; k++) {
            const id = (j * segments + i) * samples + k;
            const f = (k + 0.5 + shift * 0.61) / samples;
            const size = scatter0 + (scatter - scatter0) * f;
            const drift = size * size * spread;
            point(x0 + f * (x1 - x0) + (grain(id) - 0.5) * drift,
              y0 + f * (y1 - y0) + (grain(id + 55109) - 0.5) * drift,
              (light0 + f * (light - light0)) * (1 + (0.145 + 1.42 * size) * (grain(id + 2827) - 0.5)));
          }
        }
        x0 = x1;
        y0 = y1;
        scatter0 = scatter;
        light0 = light;
      }
    }
    paint(sky, 1.04);
    return true;
  };
};

export function AuroraVeil({ label = 'Folds of a blue aurora', paused }: AuroraVeilProps) {
  const forced = useForcedState();
  return <SceneCanvas data-state={forced} paused={paused || forced === 'disabled' || forced === 'loading'}
    className="aspect-[16/10] bg-[var(--sky-night)]" maxWidth={1350} scene={aurora} label={label} />;
}
