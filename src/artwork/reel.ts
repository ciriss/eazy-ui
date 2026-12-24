import type { ReelPreset } from '../data/primitives';
import { grain } from '../utils/glyphs';
import { GRAPHITE, ramp } from './optics';
import { particleSurface } from './particles';

export type ReelScene = ReelPreset['proceduralScene'];
const { night, shadow, marine, lapis, cobalt, azure, frost, snow } = GRAPHITE;
const REEL_INK = [night + '00', marine + 'bc', lapis, cobalt, azure, frost, snow];
const { sin, cos, PI } = Math;

interface Projection {
  unit: number;
  portrait: number;
  cx: number;
  cy: number;
  deposit: ReturnType<typeof particleSurface>['deposit'];
  point: ReturnType<typeof particleSurface>['point'];
}

function crystal({ unit, portrait, cx, cy, point }: Projection) {
  // Three ruled faces share the edges of a turning triangular section.
  const ribs = 17;
  const steps = Math.max(7, Math.round(unit / 20));
  const slices = ribs * steps;
  const samples = Math.ceil(unit * 0.484);
  return (a: number) => {
    const tilt = 0.37 + 0.22 * cos(a);
    const yaw = 1.235 - portrait * 1.058 + 0.075 * sin(a);
    const c = cos(yaw), s = sin(yaw), ct = cos(tilt), st = sin(tilt);
    for (let j = 0; j <= slices; j++) {
      const t = j / slices, v = 2 * t - 1;
      const twist = 1.06 * v + 0.123 * cos(v * 4 - a) + a + 0.83;
      const radius = 0.231 + 0.043 * cos(4.5 * v - a) + 0.018 * v * v;
      const y = v * (0.475 + portrait * 0.065);
      const u = (j % steps) / steps;
      const lip = j % steps === 0;
      const edge = lip ? 1.71 : 0.148 + u * u * 0.59;
      for (let side = 0; side < 3; side++) {
        const angle = twist + side * 2 * PI / 3;
        const x0 = radius * cos(angle);
        const z0 = radius * sin(angle);
        const x1 = radius * cos(angle + 2 * PI / 3);
        const z1 = radius * sin(angle + 2 * PI / 3);
        const incidence = 0.5 + 0.5 * sin(angle + PI / 3);
        const beam = 0.5 + 0.5 * cos(8.5 * t - a * 2 + side * 2.67);
        const shine = (0.082 + 1.076 * incidence * incidence) * (0.59 + 0.524 * beam) * edge;
        for (let i = 0; i < samples; i++) {
          const id = (j * 3 + side) * samples + i;
          const f = i / samples;
          const x = x0 + (x1 - x0) * f;
          const z = z0 + (z1 - z0) * f;
          const dy = y * ct - z * st;
          const scale = unit / (1 - 0.16 * (z * ct + y * st));
          const open = Math.max(0, 1 - Math.abs(beam - f) * 2.98);
          const scatter = open * open * (lip ? 0.021 : 0.145);
          const light = (shine * (0.42 + 0.92 * f) + (i === 0 ? 1.1 : 0)) * (0.9 + grain(id + 6371) * 0.2);
          point(cx + scale * (x * c - dy * s + (grain(id) - 0.5) * scatter),
            cy - 0.012 * unit + scale * (x * s + dy * c + (grain(id + 3703) - 0.5) * scatter), light);
        }
      }
    }
  };
}

function rings({ unit, portrait, cx, cy, point }: Projection) {
  // Each band has its own orbital plane. Grains travel around it in a
  // helical path, spreading in the radial and depth directions together.
  const count = Math.ceil(unit * 2.84);
  const step = Math.max(4, Math.ceil(unit * 0.021));
  return (a: number) => {
    for (let k = 0; k < 2; k++) {
      const tilt = k ? 0.953 + 0.24 * sin(a + 0.18) : 0.596 + 0.19 * cos(a);
      const yaw = k ? 0.99 + 0.42 * cos(a) : -0.531 - 0.435 * sin(a + 0.6);
      const c = cos(yaw), s = sin(yaw), ct = cos(tilt), st = sin(tilt);
      const threads = k ? 4 * step : 8 * step;
      const direction = k ? -1 : 1;
      for (let i = 0; i < count; i++) {
        const u = 2 * PI * i / count;
        const angle = u + direction * a;
        const x = cos(angle), y = sin(angle);
        const fold = 0.816 * sin(2 * u + direction * a + k * 2.8) + 0.24;
        const ca = cos(fold), sa = sin(fold);
        const light = (0.46 + 0.42 * cos(angle + a - k)) * (0.78 + 0.22 * y);
        const swell = 0.5 + 0.5 * sin(u * 3 - a);
        const flare = 0.5 + 0.5 * cos(u * 2 - a + k);
        const orbit = k ? 0.36 : 0.293;
        for (let j = 0; j <= threads; j++) {
          const v = j / threads;
          const seed = j * count + i + k * 133;
          const r = (v - 0.5) * (k ? 0.092 : 0.211);
          const loose = Math.max(0, 1 - 2.82 * Math.abs(v - flare));
          const spread = loose * loose * (0.019 + swell * 0.121);
          const rho = orbit + r * ca + (grain(seed) - 0.5) * spread;
          const z = r * sa + (grain(seed + 66373) - 0.5) * spread;
          const py = y * rho * ct - z * st;
          const dx = x * rho * c - py * s, dy = x * rho * s + py * c;
          const rim = j % step === 0 ? 1 : 0;
          const fiber = 0.22 + 0.34 * v + 0.98 * rim + 0.122 * (j % step) / step;
          const energy = fiber * (0.13 + light) * (0.899 + 0.202 * grain(seed + 311));
          point(cx + unit * dx * (1.235 - 0.23 * portrait), cy + unit * dy * (1 + portrait * 0.27), energy);
        }
      }
    }
  };
}

function monolith({ unit, portrait, cx, cy, deposit }: Projection) {
  const floors = 9;
  const samples = Math.ceil(unit * 0.563);
  const rows = Math.max(4, Math.ceil(unit * 0.057));
  return (a: number) => {
    const tilt = 0.381 + 0.071 * sin(a);
    const ct = cos(tilt), st = sin(tilt);
    // Lay down the far floors first. A solid slab hides the floor below,
    // but remains porous where the travelling cut breaks it into cells.
    for (let k = floors - 1; k >= 0; k--) {
      const t = k / (floors - 1);
      const phase = a - t * 5.32;
      const yaw = 0.464 + a + 0.34 * sin(phase);
      const y = (t - 0.5) * (0.54 + 0.058 * sin(a) + 0.401 * portrait) - 0.039 * cos(phase);
      const radius = 0.228 + 0.026 * cos(phase + 2.45);
      const dx = 0.061 * sin(phase + 1.65);
      for (let side = 0; side < 4; side++) {
        const angle = yaw + side * PI / 2;
        const c = cos(angle), s = sin(angle);
        const facing = 0.5 + 0.5 * s;
        const beam = 0.5 + 0.5 * cos(phase - angle * 2);
        for (let i = 0; i < samples; i++) {
          const u = 2 * i / samples - 1;
          const x = c - u * s;
          const z = s + u * c;
          const opening = Math.max(0, 1 - 2.1 * Math.abs(u - cos(phase + side * 0.8)));
          const power = (0.21 + 0.75 * facing * facing + 0.37 * beam) * (0.67 + 0.25 * u);
          for (let j = 0; j <= rows; j++) {
            const v = j / rows;
            const id = ((k * 4 + side) * samples + i) * (rows + 1) + j;
            const r = radius * (1 - 0.53 * v);
            const scatter = opening * opening * (0.119 - 0.093 * v);
            const py = y + (grain(id) - 0.5) * scatter;
            const px = dx + x * r + (grain(id + 10101) - 0.5) * scatter;
            const shade = j === 0 ? 4.13 : j === rows ? 3.18 : 0.49 + 1.16 * v;
            deposit(cx + unit * px * (1.22 - portrait * 0.26), cy + unit * (py * ct - z * r * st), shade * power);
          }
        }
      }
    }
  };
}

// A playhead value completely determines a pose, from a thumbnail to the
// full-size projection. There is no simulation history to lose when scrubbing.
export function reelPainter(ctx: CanvasRenderingContext2D, scene: ReelScene) {
  const { width, height } = ctx.canvas;
  const unit = Math.min(width, height);
  const portrait = Math.min(1, Math.max(0, (height / width - 0.76) / 0.96));
  const prism = scene === 'obsidian-prism';
  const orbit = scene === 'orbital-rings';
  const backdrop = prism ? ramp(ctx, width * 0.16, height * 0.15, width, height, [night, shadow, marine, lapis])
    : orbit ? ramp(ctx, width * 0.5, height, width * 0.36, 0, [night, shadow, marine])
    : ramp(ctx, width * 0.21, height * 0.75, width, 0, [night, shadow, marine, cobalt]);
  const { point, deposit, paint } = particleSurface(ctx, REEL_INK);
  const draw = (prism ? crystal : orbit ? rings : monolith)({ unit, portrait, cx: width / 2, cy: height / 2, point, deposit });

  return (progress: number) => {
    draw((progress % 1) * 2 * PI);
    paint(backdrop);
  };
}
