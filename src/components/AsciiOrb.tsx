import { useCallback, useLayoutEffect, useRef } from 'react';
import { grain } from '../utils/glyphs';
import { particleSurface } from '../artwork/particles';
import { useForcedState } from '../context/ForcedStateContext';
import { SceneCanvas, type CanvasScene } from '../layout/SceneCanvas';

export interface AsciiOrbProps {
  /** Use the spectrum for a compact voice preview. */
  variant?: 'orb' | 'spectrum';
  state?: 'idle' | 'listening' | 'thinking' | 'speaking';
  /** Normalized input envelope, when supplied by a voice session. */
  level?: number;
  paused?: boolean;
  label?: string;
}

const TAU = Math.PI * 2;
const SHAPES = {
  // Orbit radius, tube radius, depth, undulation, tilt, speed.
  idle:      [0.53, 0.418, 0.215, 0.088, 0.78, 0.44],
  listening: [0.7, 0.19, 0.11, 0.09, 0.24, 0.74],
  thinking:  [0.53, 0.23, 0.42, 0.22, 0.85, 1.08],
  speaking:  [0.52, 0.36, 0.18, 0.14, 1.22, 0.72],
};

export function AsciiOrb({ state = 'idle', variant = 'orb', level, paused = false, label }: AsciiOrbProps) {
  const target = useRef({ state, level });
  useLayoutEffect(() => { target.current = { state, level }; }, [state, level]);

  // Resizing a split pane rebuilds the projection, but the orbit should keep turning.
  const rotation = useRef(0.8);
  const createScene = useCallback<CanvasScene>(({ width, height, brush }) => {
    const radius = Math.min(width, height) * 0.44;
    const rings = Math.max(192, Math.min(600, Math.round(radius * 2.98)));
    const columns = Math.round(rings * 0.56);
    const { stamp, flush } = brush(3.65 * radius / rings, ['--ink-4', '--ink-3', '--ink-2', '--ink-1'], 'square');
    const secCosV = new Float32Array(columns);
    const secSinV = new Float32Array(columns);
    const secFiber = new Float32Array(columns);
    const secCos3V = new Float32Array(columns);
    const secSin3V = new Float32Array(columns);
    for (let j = 0; j < columns; j++) {
      const v = TAU * (j + grain(j) * 0.82) / columns;
      secCosV[j] = Math.cos(v);
      secSinV[j] = Math.sin(v);
      secFiber[j] = 0.3 + 0.31 * grain(j + 512) + 0.99 * (0.5 + 0.5 * Math.cos(9 * v + 1.63 * Math.sin(3 * v))) ** 4;
      secCos3V[j] = Math.cos(3 * v);
      secSin3V[j] = Math.sin(3 * v);
    }
    const total = rings * columns;
    const pSize = new Float32Array(total);
    const pScatter = new Float32Array(total);
    const pLooseSq = new Float32Array(total);
    const pDriftBase = new Float32Array(total);
    const invCols = 5.9 / columns;
    const invRings = 6.54 / rings;
    for (let index = 0; index < total; index++) {
      const seed = grain(index);
      pSize[index] = 0.213 + 0.61 * seed + 0.13 * seed * seed;
      pScatter[index] = (grain(index + 9419) - 0.5) * invCols;
      const loose = Math.max(0, (grain(index + 401) - 0.9) * 10);
      pLooseSq[index] = loose * loose;
      pDriftBase[index] = (grain(index + 3517) - 0.5) * invRings;
    }
    const shape = [...SHAPES[target.current.state]];
    let amplitude = 0;
    const invFocusR2 = 1 / (radius * radius * 0.26);
    const halfW = width * 0.5;
    const halfH = height * 0.5;

    return ({ dt, time, still, focus }) => {
      const voice = target.current;
      const goal = SHAPES[voice.state];
      const blend = still ? 1 : 1 - Math.exp(-dt * 9);
      for (let i = 0; i < shape.length; i++) shape[i] += (goal[i] - shape[i]) * blend;
      const [orbit, tube, depth, ripple, tilt, speed] = shape;
      const envelope = voice.level !== undefined && Number.isFinite(voice.level) ? voice.level : (voice.state === 'speaking' ? 0.5 + 0.3 * Math.sin(time * 9) + 0.2 * Math.sin(time * 14) : 0);
      amplitude += (Math.max(0, Math.min(1, envelope)) - amplitude) * (still ? 1 : 1 - Math.exp(-dt * 16));
      rotation.current = still ? 0.8 : rotation.current + dt * speed;
      const phase = rotation.current;
      const yaw = (focus.x / width - 0.5) * 1.5 * focus.strength + 0.08 * Math.sin(time * 0.85);
      const pitch = (0.5 - focus.y / height) * 1.15 * focus.strength + 0.075 * Math.sin(time * 1.2);
      const ca = Math.cos(tilt + pitch), sa = Math.sin(tilt + pitch);
      const cb = Math.cos(-0.49 + yaw), sb = Math.sin(-0.49 + yaw);
      const dustAmp = 0.39 + 0.28 * amplitude;
      const focusStrength = focus.strength;
      const focusX = focus.x;
      const focusY = focus.y;

      // Keep a grain attached to its stream as the voice changes the shape.
      for (let i = 0; i < rings; i++) {
        const u = i * TAU / rings + phase * 0.46;
        const x = Math.cos(u), y = Math.sin(u);
        const fold = u * 3 - phase * 1.9;
        const r = orbit + ripple * Math.sin(fold) + 0.075 * amplitude * Math.sin(8 * u + phase * 6);
        const z = depth * Math.cos(fold) + amplitude * 0.14 * Math.sin(7 * u - time * 8);
        const size = tube * (0.9 + 0.1 * Math.sin(2 * u + phase)) + 0.055 * amplitude;
        // The narrow fibres roll across the tube faster than the whole form turns.
        const twist = u - phase * 1.54 + 0.75 + 0.23 * Math.sin(fold);
        const c = Math.cos(twist), s = Math.sin(twist);
        const swell = Math.cos(fold - phase), lift = Math.sin(fold - phase);
        const ySa = y * sa;
        const lightSideCoeff = 0.6 * x + 0.36 * y;
        const rowOffset = i * columns;
        for (let j = 0; j < columns; j++) {
          const sx = secCosV[j], sy = secSinV[j];
          const index = rowOffset + j;
          const scatter = pScatter[index];
          const rx = c * sx - s * sy, ry = s * sx + c * sy;
          const side = rx - scatter * ry, up = ry + scatter * rx;
          const facing = side * ySa + up * ca;
          if (facing < -0.54) continue;
          const crest = 0.5 + 0.5 * (swell * secCos3V[j] - lift * secSin3V[j]);
          const dust = pLooseSq[index] * (0.2 + crest * 0.8);
          const shell = size * (0.919 + 0.147 * crest + dustAmp * dust);
          const drift = pDriftBase[index] - dust * 0.12;
          const distance = r + shell * side;
          const px = (x - y * drift) * distance, pz = z + shell * up;
          const path = (y + x * drift) * distance;
          const py = path * ca - pz * sa;
          const front = (path * sa + pz * ca + 1) * 0.5;
          // Compress only the outer spray so loud syllables stay inside the frame.
          const r2 = px * px + py * py;
          const scale = r2 > 0.95 ? radius * (1 - 0.22 * (r2 - 0.95)) : radius;
          const ax = halfW + scale * (px * cb - py * sb);
          const ay = halfH + scale * (py * cb + px * sb);
          let pull = 0;
          let dx = 0, dy = 0;
          if (focusStrength) {
            dx = ax - focusX;
            dy = ay - focusY;
            const d = 1 - (dx * dx + dy * dy) * invFocusR2;
            if (d > 0) pull = focusStrength * d * d;
          }
          const light = 0.5 + 0.5 * (up * 0.7 - side * lightSideCoeff);
          const absFacing = facing < 0 ? -facing : facing;
          const oneMinusF = 1 - absFacing;
          const rim = oneMinusF * oneMinusF * oneMinusF;
          const shadeRaw = 0.67 * light + 0.51 * front - 0.32 + 0.34 * pull;
          const shade = shadeRaw > 0 ? shadeRaw : 0;
          const f3 = (facing + 0.54) * 3;
          const fade = (f3 < 1 ? f3 : 1) * (1 - 0.43 * dust);
          const opacity = (0.18 + 0.97 * shade + rim * 0.38) * secFiber[j] * (0.78 + 0.52 * crest);
          stamp(ax - pull * (dx * 0.24 + dy * 0.22), ay - pull * (dy * 0.24 - dx * 0.22),
            pSize[index], 0.04 + 0.93 * shade + rim * 0.24, opacity * fade);
        }
      }
      flush();
      return true;
    };
  }, []);

  // Each line is a sample of the same signal at a slightly different depth.
  // Hold the dot pattern fixed to the line as its amplitude changes.
  const spectrum = useCallback<CanvasScene>(({ ctx, width, scale, color }) => {
    const { width: w, height: h } = ctx.canvas;
    const lines = Math.max(100, Math.min(346, Math.round(h * 0.63)));
    const group = 4;
    const columns = Math.ceil(w * 1.61 / group) * group;
    const { point, paint } = particleSurface(ctx, [
      'transparent', color('--ink-4'), color('--ink-3'), color('--ink-2'), color('--ink-1'),
    ]);
    let heightGain = 0;
    let pitch = 1;
    return ({ dt, time, still, focus }) => {
      const { state, level } = target.current;
      const follow = still || !time ? 1 : 1 - Math.exp(-dt * 11);
      const envelope = level !== undefined && Number.isFinite(level)
        ? Math.min(1, Math.max(0, level))
        : state === 'speaking' ? 0.64 + 0.33 * Math.sin(time * 9) : state === 'listening' ? 0.42 : 0.1;
      heightGain += (envelope - heightGain) * follow;
      pitch += ((state === 'thinking' ? 2.4 : state === 'listening' ? 1.5 : 1) - pitch) * follow;
      const t = rotation.current = still ? 0.8 : rotation.current + dt * (0.9 + pitch * 0.6);
      const turn = (focus.x / width - 0.5) * focus.strength;
      const section = Math.round(lines / 14);
      for (let j = 0; j < lines; j++) {
        const z = (j + grain(j) * 0.83) / lines;
        const bend = 0.43 * Math.cos(5.3 * z - t * 0.68) + turn * 0.7;
        const indexInSection = j % section;
        const weight = 0.095 + 0.246 * Math.sin(z * 14 - t) ** 4 + 0.78 * (1 - indexInSection / section) ** 3;
        // Keep the grains moving along the signal even during quiet passages.
        const drift = t * columns * (0.047 + z * 0.022) % columns;
        const slide = drift % group;
        const shift = drift - slide;
        let y0 = 0, light0 = 0, scatter0 = 0;
        for (let i = 0; i <= columns + group; i += group) {
          const u = (i - slide) * 2 / columns - 1;
          const phase = 5 * pitch * u + 2.6 * z + t;
          const peak = Math.sin(phase) * 0.56 + Math.sin(phase * 1.83 - z * 8 + bend) * 0.28;
          const offset = (z - 0.5) * 0.95 + (bend + peak) * (0.34 + heightGain * 0.34);
          const y1 = Math.sqrt(Math.max(0, 1 - u * u)) * Math.tanh(offset * 1.65);
          const beat = 0.5 + 0.5 * Math.sin(phase * 1.65 + z * 9.5 - bend);
          const scatter1 = beat * beat * (0.36 + heightGain * 0.55 + 0.4 * Math.abs(peak));
          const light1 = (0.62 + 0.46 * peak + z * 0.4) * (1.25 - scatter1 * 0.39);
          if (i > 0) {
            for (let k = 0; k < group; k++) {
              const index = j * columns + (i - group + k + shift) % columns;
              const f = (k + grain(index) * 0.85 + 0.075) / group;
              const x = (i - group - slide + group * f) / columns;
              const light = light0 + (light1 - light0) * f;
              const loose = scatter0 + (scatter1 - scatter0) * f;
              const y = y0 + (y1 - y0) * f;
              const spread = (grain(index + 763) - 0.5) * (0.38 * scale + loose * loose * h * 0.275);
              const fade = Math.max(0, Math.min(1, x * 14, (1 - x) * 14));
              const energy = weight * light * fade * (0.61 + 0.78 * grain(index + 1339));
              point(w * (0.04 + 0.92 * x), h * (0.5 + 0.46 * y) + spread, energy);
            }
          }
          scatter0 = scatter1;
          y0 = y1;
          light0 = light1;
        }
      }
      paint('--bg-sunken', 0.59 * w * h / (lines * columns));
      return true;
    };
  }, []);

  const forced = useForcedState();
  return <SceneCanvas data-state={forced} paused={paused || forced === 'disabled' || forced === 'loading'}
    reading={`${state}/${level}`} scene={variant === 'spectrum' ? spectrum : createScene}
    label={label ?? `Voice · ${state}`}
    className={variant === 'spectrum' ? 'ascii-orb voice-spectrum tactile-press aspect-square' : 'ascii-orb tactile-press aspect-square'} />;
}
