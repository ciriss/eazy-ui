import { grain } from '../utils/glyphs';
import { useForcedState } from '../context/ForcedStateContext';
import { SceneCanvas, type CanvasScene } from '../layout/SceneCanvas';

export interface AsciiWaveProps {
  label?: string;
  paused?: boolean;
}

const wave: CanvasScene = ({ width, height, brush }) => {
  const group = 5;
  const columns = group * Math.min(123, Math.max(81, Math.round(width / 6.58)));
  const rows = Math.round(columns * 0.324);
  const step = width / columns;
  const { stamp, flush } = brush(2.07 * step, ['--ink-2', '--accent-ink', '--viz-2', '--ink-1'], 'dash');
  const radius = height * 0.41;
  const depths = Array.from({ length: rows }, (_, j) => {
    const z = (j + grain(j) * 0.74) / rows;
    const edge = Math.sin(z * Math.PI);
    return { z, edge, fine: 0.17 + 0.25 * grain(j + 952) + 1.13 * Math.cos(22 * z) ** 8 };
  });

  return ({ time, focus }) => {
    const t = time * 0.51;
    for (let j = 0; j < rows; j++) {
      const { z, edge, fine } = depths[j];
      const drift = (t * (0.069 + z * 0.042) * columns + grain(j) * group) % columns;
      const shift = drift - drift % group;
      const center = 0.504 + 0.092 * Math.sin(t) + 0.165 * (z - 0.5) + 0.094 * Math.sin(z * 5.8 - t * 1.1 + 1) + 0.014 * Math.sin(z * 16.4 + t);
      const swell = Math.sin(z * 8.5 - t * 1.7);
      const heightGain = 0.075 + 0.118 * edge - 0.019 * swell;
      const curl = 0.023 + 0.064 * edge - 0.019 * swell;
      const tilt = 0.033 + 0.102 * edge - 0.02 * swell;
      const shade = Math.cos(z * 14 + t * 0.9);
      const wind = 0.13 + 0.048 * shade;
      const flight = t * (0.93 + 0.45 * z);
      let x0 = 0, y0 = 0, light0 = 0, crest0 = 0;
      // Interpolate each group along the local tangent so the marks follow breaking crests.
      for (let i = 0; i <= columns; i += group) {
        const u = (i + drift % group) * 1.48 / columns - 0.24;
        const angle = (u - center) * 9.09;
        const c = Math.cos(angle), s = Math.sin(angle);
        const x1 = width * (u - curl * s + tilt * c);
        const ripple = 0.054 * Math.sin(16.1 * u + z * 13.9 - t) + 0.054 * Math.sin(z * 7.9 - t * 1.6 + u * 4.1);
        const ridge = c + 0.123 * (c * c - s * s + 0.48 * c * s);
        const y1 = height * (0.324 + z * 0.392 - heightGain * ridge + ripple);
        const crest1 = Math.max(0, c) ** 3;
        const light1 = 0.437 + 0.316 * c - 0.196 * s + 0.165 * shade - ripple * 2.35;
        if (i > 0) {
          const direction = Math.atan2(y1 - y0, x1 - x0);
          const first = (i - group + columns - shift) % columns;
          for (let k = 0; k < group; k++) {
            const index = (first + k) * rows + j;
            const f = (k + grain(index + 5989) * 1.19 - 0.095) / group;
            const x = x0 + (x1 - x0) * f;
            if (x < -radius * 0.48 || x > width + radius * 0.12) continue;
            const y = y0 + (y1 - y0) * f;
            const dx = (x - focus.x) / radius, dy = (y - focus.y) / radius;
            const wake = focus.strength && Math.max(0, 1 - dx * dx - dy * dy) ** 2 * focus.strength;
            // A few grains break free at a crest. Zero lift and velocity at
            // both ends of the flight keep the repeating trajectories seamless.
            const seed = grain(index + 591);
            let spray = 0, age = 0;
            if (seed > 0.84) {
              age = (flight + grain(index + 8216)) % 1;
              const lift = 4 * age * (1 - age);
              spray = (seed - 0.84) * 6.25 * lift * lift * (crest0 + (crest1 - crest0) * f + wake);
            }
            const light = light0 + (light1 - light0) * f + wake;
            const scatter = (grain(index + 5431) - 0.5) * step * (1.5 + 2.1 * spray);
            stamp(x + dx * wake * radius * 0.32 + spray * height * wind * (0.22 + age) + scatter * 0.49,
              y - wake * radius * (0.48 - dx * 0.46) + scatter - spray * Math.min(height * 0.113, y * 0.88),
              0.16 + grain(index) * 0.84, 0.17 + 0.77 * light, edge * fine * (0.7 + 0.76 * light - 0.49 * spray),
              direction + wake * 0.56 + spray * (age - 0.5) * 2);
          }
        }
        x0 = x1;
        y0 = y1;
        light0 = light1;
        crest0 = crest1;
      }
    }
    flush();
    return true;
  };
};

export function AsciiWave({ label = 'Waves of flowing particles', paused }: AsciiWaveProps) {
  const forced = useForcedState();
  return <SceneCanvas data-state={forced} paused={paused || forced === 'disabled' || forced === 'loading'}
    scene={wave} label={label} className="aspect-[16/10] bg-[var(--bg-stage)]" />;
}
