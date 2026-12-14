import { describe, expect, it } from 'vitest';
import { chartPaths } from '../src/utils/chart';

describe('chart paths', () => {
  it('closes each span independently and preserves isolated samples', () => {
    const points = [3, 5, null, 2, null, 6, 3].map((y, x) => y === null ? null : { x, y });
    const { line, area } = chartPaths(points, 8);
    expect(line.match(/M/g)).toHaveLength(3);
    expect(line).toContain('M3 2h0');
    expect(area.match(/Z/g)).toHaveLength(2);
    expect(area).toContain('V8H0ZM5 6');
    expect(area).toMatch(/V8H5Z$/);
  });

  it('turns at the actual high point without interpolating above it', () => {
    const { line } = chartPaths([{ x: 0, y: 6 }, { x: 3, y: 0 }, { x: 6, y: 3 }], 8);
    expect(line).toBe('M0 6C1 4 2 0 3 0C4 0 5 2 6 3');
    expect(chartPaths([null, null], 8)).toEqual({ line: '', area: '' });
  });
});
