import { describe, expect, it } from 'vitest';
import { arb, forAll } from '../helpers/property';
import { fromHex, toHex } from '../../src/utils/color';
import { advanceStep } from '../../src/utils/step';
import { extractColors } from '../../src/utils/palette';
import { chartPaths } from '../../src/utils/chart';
import { grain } from '../../src/utils/glyphs';
import { threshold } from '../../src/artwork/optics';
import {
  formatClockSeconds,
  formatMinutesSeconds,
  formatTimecode,
  formatToolDuration,
} from '../../src/utils/format';
import {
  computeAnchorTransformOrigin,
  computeMagneticDetent,
  computeRubberBand,
} from '../../src/hooks/useTactilePhysics';
import { getPaginationItems } from '../../src/components/Pagination';
import { contrastRatio } from '../../scripts/checks/lib.mjs';

const HEX_RE = /^#[0-9A-F]{6}$/;

function parseCubicSegments(path: string): Array<[number, number, number, number, number, number, number, number]> {
  const segments: Array<[number, number, number, number, number, number, number, number]> = [];
  const tokenRe = /([MC])([^MCZvhH]+)/g;
  let cx = 0;
  let cy = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(path)) !== null) {
    const nums = match[2].trim().split(/[\s,]+/).map(Number);
    if (match[1] === 'M') {
      cx = nums[0];
      cy = nums[1];
    } else if (match[1] === 'C') {
      segments.push([cx, cy, nums[0], nums[1], nums[2], nums[3], nums[4], nums[5]]);
      cx = nums[4];
      cy = nums[5];
    }
  }
  return segments;
}

function evalCubic(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const inv = 1 - t;
  return inv * inv * inv * p0 + 3 * inv * inv * t * p1 + 3 * inv * t * t * p2 + t * t * t * p3;
}

describe('implicit invariants: formal proofs & counterexample locks', () => {
  describe('color.ts (HSB <-> #RRGGBB)', () => {
    it('always emits valid #RRGGBB even for negative hues, OOB channels, and non-finite inputs', () => {
      forAll(arb.tuple(arb.edgeNumber(), arb.edgeNumber(), arb.edgeNumber()), ([h, s, b]) => {
        expect(toHex([h, s, b])).toMatch(HEX_RE);
      }, { runs: 400 });
    });

    it('is periodic in hue modulo 360 (including negative hues)', () => {
      forAll(
        arb.tuple(arb.float(-1080, 1080), arb.float(0, 100), arb.float(0, 100), arb.integer(-3, 3)),
        ([h, s, b, turns]) => {
          expect(toHex([h, s, b])).toBe(toHex([h + turns * 360, s, b]));
        },
        { runs: 300 },
      );
      expect(toHex([-360, 100, 100])).toBe('#FF0000');
      expect(toHex([-300, 100, 100])).toBe('#FFFF00');
    });

    it('is an exact bijection toHex(fromHex(hex)) === hex across a 4,096-point RGB lattice and random 24-bit colors', () => {
      const hex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
      for (let r = 0; r < 256; r += 17) {
        for (let g = 0; g < 256; g += 17) {
          for (let b = 0; b < 256; b += 17) {
            const source = `#${hex(r)}${hex(g)}${hex(b)}`;
            const parsed = fromHex(source);
            expect(parsed).not.toBeNull();
            expect(toHex(parsed!)).toBe(source);
          }
        }
      }
      forAll(arb.tuple(arb.integer(0, 255), arb.integer(0, 255), arb.integer(0, 255)), ([r, g, b]) => {
        const source = `#${hex(r)}${hex(g)}${hex(b)}`;
        const parsed = fromHex(source);
        expect(parsed).not.toBeNull();
        expect(toHex(parsed!)).toBe(source);
      }, { runs: 500 });
    });

    it('preserves lastHue on achromatic colors and rejects malformed strings', () => {
      forAll(arb.tuple(arb.integer(0, 255), arb.float(0, 359.9)), ([v, lastHue]) => {
        const c = v.toString(16).padStart(2, '0');
        const hsb = fromHex(`#${c}${c}${c}`, lastHue);
        expect(hsb?.[0]).toBe(lastHue);
        expect(hsb?.[1]).toBe(0);
      }, { runs: 150 });
      expect(fromHex('#12345')).toBeNull();
      expect(fromHex('zzzzzz')).toBeNull();
    });
  });

  describe('step.ts (advanceStep)', () => {
    it('treats count === 0 as exact identity and guards non-positive/non-finite steps', () => {
      forAll(arb.tuple(arb.float(-1000, 1000), arb.float(-100, 100), arb.float(1e-7, 100)), ([v, base, step]) => {
        expect(advanceStep(v, base, step, 0)).toBe(v);
        expect(advanceStep(v, base, 0, 1)).toBe(v);
        expect(advanceStep(v, base, -step, 1)).toBe(v);
      }, { runs: 200 });
    });

    it('moves strictly in the requested direction across 7 orders of magnitude of step size', () => {
      forAll(
        arb.tuple(
          arb.integer(-7, 2),
          arb.integer(1, 9),
          arb.integer(-50, 50),
          arb.float(-0.99, 0.99),
          arb.constantFrom(-2, -1, 1, 2),
        ),
        ([exp, mantissa, k, frac, count]) => {
          const step = Number((mantissa * 10 ** exp).toPrecision(6));
          const base = Number((step * 0.5).toPrecision(6));
          const value = Number((base + (k + frac) * step).toPrecision(10));
          const next = advanceStep(value, base, step, count);
          expect(Number.isFinite(next)).toBe(true);
          if (count > 0) expect(next).toBeGreaterThan(value);
          else expect(next).toBeLessThan(value);
        },
        { runs: 300 },
      );
    });

    it('is reversible on grid marks (up then down returns to origin)', () => {
      forAll(
        arb.tuple(arb.constantFrom(0.01, 0.05, 0.1, 0.25, 1, 5), arb.integer(-20, 20), arb.integer(1, 5)),
        ([step, k, delta]) => {
          const base = 0.05;
          const start = Number((base + k * step).toFixed(6));
          const up = advanceStep(start, base, step, delta);
          const back = advanceStep(up, base, step, -delta);
          expect(back).toBeCloseTo(start, 6);
        },
        { runs: 200 },
      );
    });
  });

  describe('palette.ts (extractColors)', () => {
    it('enforces cardinality, valid unique hex colors, perceptual separation, and zero-alpha emptiness', () => {
      forAll(
        arb.tuple(
          arb.array(arb.integer(0, 255), { minLength: 4, maxLength: 64 }),
          arb.constantFrom(-3, 0, 1, 2, 5, 8, Number.NaN),
        ),
        ([bytes, limit]) => {
          const aligned = new Uint8ClampedArray(bytes.slice(0, bytes.length - (bytes.length % 4)));
          const colors = extractColors(aligned, limit);
          const maxAllowed = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;
          expect(colors.length).toBeLessThanOrEqual(maxAllowed);
          expect(new Set(colors).size).toBe(colors.length);
          for (const hex of colors) expect(hex).toMatch(HEX_RE);
        },
        { runs: 250 },
      );

      // Fully transparent images always return empty regardless of RGB payload.
      const clear = new Uint8ClampedArray(16 * 4);
      for (let i = 0; i < clear.length; i += 4) {
        clear[i] = 200;
        clear[i + 1] = 100;
        clear[i + 2] = 50;
        clear[i + 3] = 0;
      }
      expect(extractColors(clear, 5)).toEqual([]);
    });

    it('is invariant under uniform positive alpha scaling', () => {
      forAll(
        arb.tuple(arb.array(arb.integer(0, 255), { minLength: 40, maxLength: 120 }), arb.integer(1, 6)),
        ([bytes, limit]) => {
          const len = bytes.length - (bytes.length % 4);
          const a = new Uint8ClampedArray(len);
          const b = new Uint8ClampedArray(len);
          for (let i = 0; i < len; i += 4) {
            a[i] = b[i] = bytes[i];
            a[i + 1] = b[i + 1] = bytes[i + 1];
            a[i + 2] = b[i + 2] = bytes[i + 2];
            const alpha = (bytes[i + 3] % 80) + 1;
            a[i + 3] = alpha;
            b[i + 3] = alpha * 3;
          }
          expect(extractColors(a, limit)).toEqual(extractColors(b, limit));
        },
        { runs: 80 },
      );
    });
  });

  describe('chart.ts (chartPaths)', () => {
    it('provably never overshoots sample bounds and stays monotonic per segment across random curves with gaps', () => {
      forAll(
        arb.array(arb.tuple(arb.boolean(), arb.float(-500, 500)), { minLength: 1, maxLength: 24 }),
        (raw) => {
          const points = raw.map(([present, y], i) => (present ? { x: i * 10, y } : null));
          const { line, area } = chartPaths(points, 600);
          const segments = parseCubicSegments(line);

          // Count contiguous runs and verify exact subpath topology.
          let runs = 0;
          let multiRuns = 0;
          let cur = 0;
          for (const p of points) {
            if (p) cur++;
            else {
              if (cur > 0) runs++;
              if (cur >= 2) multiRuns++;
              cur = 0;
            }
          }
          if (cur > 0) runs++;
          if (cur >= 2) multiRuns++;
          expect((line.match(/M/g) ?? []).length).toBe(runs);
          expect((area.match(/Z/g) ?? []).length).toBe(multiRuns);

          // Verify monotonicity and exact bounding box on 20 samples per Bezier segment.
          for (const [x0, y0, c1x, c1y, c2x, c2y, x1, y1] of segments) {
            const lo = Math.min(y0, y1) - 1e-6;
            const hi = Math.max(y0, y1) + 1e-6;
            const dir = Math.sign(y1 - y0);
            let prevY = y0;
            let prevX = x0;
            for (let step = 1; step <= 20; step++) {
              const t = step / 20;
              const xt = evalCubic(x0, c1x, c2x, x1, t);
              const yt = evalCubic(y0, c1y, c2y, y1, t);
              expect(xt).toBeGreaterThanOrEqual(prevX - 1e-6);
              expect(yt).toBeGreaterThanOrEqual(lo);
              expect(yt).toBeLessThanOrEqual(hi);
              if (dir > 0) expect(yt).toBeGreaterThanOrEqual(prevY - 1e-6);
              if (dir < 0) expect(yt).toBeLessThanOrEqual(prevY + 1e-6);
              prevX = xt;
              prevY = yt;
            }
          }
        },
        { runs: 250 },
      );
    });

    it('documents the C1-slope counterexample under non-uniform x spacing while preserving no-overshoot', () => {
      const { line } = chartPaths(
        [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
          { x: 11, y: 2 },
        ],
        10,
      );
      const [s1, s2] = parseCubicSegments(line);
      const leftSlope = (s1[7] - s1[5]) / (s1[6] - s1[4]);
      const rightSlope = (s2[3] - s2[1]) / (s2[2] - s2[0]);
      // Harmonic tangent assumes uniform dx, so non-uniform x produces distinct dy/dx across x=1.
      expect(leftSlope).toBeCloseTo(1, 6);
      expect(rightSlope).toBeCloseTo(0.1, 6);
    });
  });

  describe('useTactilePhysics.ts (detent, rubber-band, anchor origin)', () => {
    it('computeMagneticDetent is globally monotonic, bounded toward target, and continuous across near-duplicate targets', () => {
      forAll(
        arb.tuple(
          arb.array(arb.float(-50, 50), { minLength: 1, maxLength: 6 }),
          arb.float(0.05, 10),
          arb.float(-60, 60),
          arb.float(0.001, 5),
        ),
        ([targets, tolerance, x1, dx]) => {
          const x2 = x1 + dx;
          const r1 = computeMagneticDetent(x1, targets, tolerance);
          const r2 = computeMagneticDetent(x2, targets, tolerance);
          expect(r1.value).toBeLessThanOrEqual(r2.value + 1e-9);
          if (r1.activeTarget !== null) {
            expect(Math.abs(r1.value - r1.activeTarget)).toBeLessThanOrEqual(
              Math.abs(x1 - r1.activeTarget) + 1e-9,
            );
          }
        },
        { runs: 400 },
      );

      // Previously discontinuous near-duplicate target counterexample: gap = 5e-10 <= 1e-9.
      const left = computeMagneticDetent(2.4e-10, [0, 5e-10], 1).value;
      const right = computeMagneticDetent(2.6e-10, [0, 5e-10], 1).value;
      expect(right - left).toBeLessThan(1e-10);
      expect(left).toBeLessThanOrEqual(right);
    });

    it('computeRubberBand is odd, monotonic, and never exceeds maxOffsetPx', () => {
      forAll(arb.tuple(arb.float(-1000, 1000), arb.float(0.1, 20)), ([delta, maxPx]) => {
        const pos = computeRubberBand(Math.abs(delta), maxPx);
        const neg = computeRubberBand(-Math.abs(delta), maxPx);
        expect(pos).toBeCloseTo(-neg, 12);
        expect(Math.abs(pos)).toBeLessThanOrEqual(maxPx);
        expect(computeRubberBand(Math.abs(delta) + 1, maxPx)).toBeGreaterThanOrEqual(pos);
      }, { runs: 300 });
    });

    it('computeAnchorTransformOrigin is translation-invariant', () => {
      forAll(
        arb.tuple(
          arb.float(-500, 500),
          arb.float(-500, 500),
          arb.float(1, 400),
          arb.float(1, 400),
          arb.float(-500, 500),
          arb.float(-500, 500),
          arb.float(-200, 200),
          arb.float(-200, 200),
        ),
        ([l, t, w, h, sl, st, dx, dy]) => {
          const a = { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h } as DOMRectReadOnly;
          const b = {
            left: l + dx,
            top: t + dy,
            width: w,
            height: h,
            right: l + dx + w,
            bottom: t + dy + h,
          } as DOMRectReadOnly;
          expect(computeAnchorTransformOrigin(a, sl, st)).toBe(
            computeAnchorTransformOrigin(b, sl + dx, st + dy),
          );
        },
        { runs: 200 },
      );
    });
  });

  describe('format.ts & Pagination.tsx (rollover & NaN/Infinity safety)', () => {
    it('formatters never emit 60 in the seconds column and survive all edge numbers', () => {
      forAll(arb.edgeNumber(), (value) => {
        const tc = formatTimecode(value);
        expect(tc).toMatch(/^\d{2,}:\d{2}\.\d$/);
        const tcSec = Number(tc.split(':')[1]);
        expect(tcSec).toBeLessThan(60);

        const clkFloor = formatClockSeconds(value, 'floor');
        const clkRound = formatClockSeconds(value, 'round');
        for (const clk of [clkFloor, clkRound]) {
          expect(clk).toMatch(/^\d+:\d{2}$/);
          expect(Number(clk.split(':')[1])).toBeLessThan(60);
        }

        const ms = formatMinutesSeconds(value);
        if (Number.isFinite(value)) {
          expect(ms).toMatch(/^(?:\d+s|\d+m [0-5]\ds)$/);
          if (ms.endsWith('s') && !ms.includes('m')) expect(Number.parseInt(ms, 10)).toBeLessThan(60);
        } else {
          expect(ms).toBe('—');
        }

        const tool = formatToolDuration(value);
        expect(tool).toMatch(/^(?:\d+(?:\.\d)?s|\d+m [0-5]\ds)$/);
        if (tool.endsWith('s') && !tool.includes('m') && !tool.includes('.')) {
          expect(Number.parseInt(tool, 10)).toBeLessThan(60);
        }
      }, { runs: 400 });

      // Explicit boundary regressions that previously emitted 00:60.0 / 1m 60s / 60s.
      expect(formatTimecode(59_960)).toBe('01:00.0');
      expect(formatMinutesSeconds(59.6)).toBe('1m 00s');
      expect(formatMinutesSeconds(119.6)).toBe('2m 00s');
      expect(formatMinutesSeconds(-5)).toBe('0s');
      expect(formatToolDuration(59_600)).toBe('1m 00s');
      expect(formatToolDuration(119_600)).toBe('2m 00s');
    });

    it('getPaginationItems satisfies full structural invariants for all edge inputs', () => {
      forAll(arb.tuple(arb.edgeNumber(), arb.edgeNumber()), ([rawPage, rawTotal]) => {
        const items = getPaginationItems(rawPage, rawTotal);
        const total = Number.isFinite(rawTotal) ? Math.max(1, Math.floor(rawTotal)) : 1;
        const current = Number.isFinite(rawPage) ? Math.max(1, Math.min(total, Math.floor(rawPage))) : 1;
        expect(items.length).toBeGreaterThanOrEqual(1);
        expect(items.length).toBeLessThanOrEqual(7);
        expect(items[0]).toBe(1);
        expect(items.at(-1)).toBe(total);
        const nums = items.filter((item): item is number => typeof item === 'number');
        expect(nums).toContain(current);
        expect(new Set(nums).size).toBe(nums.length);
        for (let i = 1; i < nums.length; i++) expect(nums[i]).toBeGreaterThan(nums[i - 1]);
        for (let i = 1; i < items.length; i++) {
          expect(!(items[i] === 'ellipsis' && items[i - 1] === 'ellipsis')).toBe(true);
        }
      }, { runs: 400 });
    });
  });

  describe('artwork optics, grain & WCAG contrastRatio', () => {
    it('Bayer 8x8 threshold is an exact bijection onto (0..63 + 0.5)/64 and periodic mod 8', () => {
      const seen = new Set<number>();
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const rank = Math.round(threshold(x, y) * 64 - 0.5);
          seen.add(rank);
        }
      }
      expect(seen.size).toBe(64);
      forAll(arb.tuple(arb.integer(0, 1000), arb.integer(0, 1000)), ([x, y]) => {
        expect(threshold(x, y)).toBe(threshold(x & 7, y & 7));
      }, { runs: 200 });
    });

    it('grain() stays strictly in [0, 1) for all integers and edge numbers', () => {
      forAll(arb.edgeNumber(), (n) => {
        const g = grain(n);
        expect(g).toBeGreaterThanOrEqual(0);
        expect(g).toBeLessThan(1);
      }, { runs: 300 });
    });

    it('contrastRatio composites foreground alpha monotonically over background (never ignores opacity)', () => {
      expect(contrastRatio('oklch(100% 0 0 / 0)', 'oklch(10% 0 0)')).toBeCloseTo(1, 6);
      expect(contrastRatio('oklch(100% 0 0 / 0.01)', 'oklch(10% 0 0)')!).toBeLessThan(1.1);
      forAll(arb.tuple(arb.float(0, 0.99), arb.float(0.01, 1)), ([a, b]) => {
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        const rLo = contrastRatio(`oklch(98% 0 0 / ${lo.toFixed(4)})`, 'oklch(14% 0 0)')!;
        const rHi = contrastRatio(`oklch(98% 0 0 / ${hi.toFixed(4)})`, 'oklch(14% 0 0)')!;
        expect(rLo).toBeGreaterThanOrEqual(1 - 1e-9);
        expect(rHi).toBeLessThanOrEqual(21 + 1e-9);
        expect(rHi).toBeGreaterThanOrEqual(rLo - 1e-6);
      }, { runs: 150 });
    });
  });
});
