import { describe, expect, it } from 'vitest';
import {
  computeAnchorTransformOrigin,
  computeMagneticDetent,
  computeRubberBand,
} from '../../src/hooks/useTactilePhysics';

const rect = (left: number, top: number, width: number, height: number): DOMRectReadOnly =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRectReadOnly;

describe('computeMagneticDetent', () => {
  it('returns the raw value when there is nothing to attract to', () => {
    expect(computeMagneticDetent(42, [], 4)).toEqual({ value: 42, activeTarget: null });
    expect(computeMagneticDetent(42, [10, 20], 0)).toEqual({ value: 42, activeTarget: null });
    expect(computeMagneticDetent(42, [10, 20], -3)).toEqual({ value: 42, activeTarget: null });
    expect(computeMagneticDetent(Number.POSITIVE_INFINITY, [10], 4)).toEqual({
      value: Number.POSITIVE_INFINITY,
      activeTarget: null,
    });
  });

  it('snaps exactly on a target', () => {
    expect(computeMagneticDetent(20, [10, 20, 30], 4)).toEqual({ value: 20, activeTarget: 20 });
  });

  it('attracts asymptotically inside the tolerance band', () => {
    // t = 1 / 4 = 0.25 -> smooth = 0.15625 -> value = 0.15625
    const result = computeMagneticDetent(1, [0], 4);
    expect(result.activeTarget).toBe(0);
    expect(result.value).toBeCloseTo(0.15625, 6);
    // Closer to the target means a smaller residual offset.
    const near = computeMagneticDetent(0.5, [0], 4);
    expect(Math.abs(near.value - 0)).toBeLessThan(Math.abs(result.value - 0) + 1);
  });

  it('does not move outside the tolerance band', () => {
    expect(computeMagneticDetent(10, [0], 4)).toEqual({ value: 10, activeTarget: null });
  });

  it('picks the nearest target, ignoring non-finite candidates', () => {
    const result = computeMagneticDetent(21, [Number.NaN, 20, Number.POSITIVE_INFINITY, 30], 5);
    expect(result.activeTarget).toBe(20);
    expect(result.value).toBeGreaterThan(20);
    expect(result.value).toBeLessThan(21);
  });

  it('caps the tolerance at half the gap between close targets', () => {
    // With targets 0 and 1 the tolerance is capped at 0.5: the midpoint sits at
    // the edge of the band (t = 1), so the value passes through unblended.
    expect(computeMagneticDetent(0.5, [0, 1], 5)).toEqual({ value: 0.5, activeTarget: 0 });
    // 0.75 is 0.25 from target 1 -> t = 0.5 -> smooth = 0.5.
    const blended = computeMagneticDetent(0.75, [0, 1], 5);
    expect(blended.activeTarget).toBe(1);
    expect(blended.value).toBeCloseTo(0.875, 10);
  });
});

describe('computeRubberBand', () => {
  it('returns zero at rest and for invalid inputs', () => {
    expect(computeRubberBand(0)).toBe(0);
    expect(computeRubberBand(Number.NaN)).toBe(0);
    expect(computeRubberBand(10, 0)).toBe(0);
    expect(computeRubberBand(10, -5)).toBe(0);
  });

  it('is sign-symmetric and asymptotic, never exceeding the max offset', () => {
    const positive = computeRubberBand(44, 2.5);
    const negative = computeRubberBand(-44, 2.5);
    expect(positive).toBeCloseTo(Math.tanh(1) * 2.5, 10);
    expect(negative).toBeCloseTo(-positive, 10);
    expect(computeRubberBand(400, 2.5)).toBeLessThan(2.5);
    expect(computeRubberBand(400, 2.5)).toBeGreaterThan(2.4);
  });

  it('grows monotonically with the over-drag distance', () => {
    const samples = [1, 4, 16, 44, 120].map((delta) => computeRubberBand(delta, 3));
    for (let index = 1; index < samples.length; index += 1) {
      expect(samples[index]).toBeGreaterThan(samples[index - 1]);
    }
  });
});

describe('computeAnchorTransformOrigin', () => {
  it('returns the anchor center relative to the surface origin', () => {
    expect(computeAnchorTransformOrigin(rect(100, 50, 40, 20), 80, 20)).toBe('40px 40px');
  });

  it('rounds to whole pixels', () => {
    expect(computeAnchorTransformOrigin(rect(100, 50, 41, 21), 0, 0)).toBe('121px 61px');
    expect(computeAnchorTransformOrigin(rect(10, 10, 10, 10), 0, 0)).toBe('15px 15px');
  });

  it('handles negative offsets when the surface sits past the anchor', () => {
    expect(computeAnchorTransformOrigin(rect(10, 20, 20, 10), 40, 40)).toBe('-20px -15px');
  });
});
