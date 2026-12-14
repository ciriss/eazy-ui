import { describe, expect, it } from 'vitest';
import { formatTimecode } from '../../src/components/FilmstripScrubber';

describe('formatTimecode', () => {
  it('renders mm:ss.tenths with a zero-padded minute', () => {
    expect(formatTimecode(0)).toBe('00:00.0');
    expect(formatTimecode(100)).toBe('00:00.1');
    expect(formatTimecode(3900)).toBe('00:03.9');
    expect(formatTimecode(60_000)).toBe('01:00.0');
    expect(formatTimecode(3_599_000)).toBe('59:59.0');
  });

  it('rounds to the nearest tenth, not truncates', () => {
    expect(formatTimecode(149)).toBe('00:00.1');
    expect(formatTimecode(150)).toBe('00:00.2');
    expect(formatTimecode(2949)).toBe('00:02.9');
    expect(formatTimecode(2950)).toBe('00:03.0');
  });

  it('carries tenths over into minutes', () => {
    expect(formatTimecode(59_950)).toBe('01:00.0');
    expect(formatTimecode(60_050)).toBe('01:00.1');
  });

  it('clamps negative values to zero', () => {
    expect(formatTimecode(-1)).toBe('00:00.0');
    expect(formatTimecode(-60_000)).toBe('00:00.0');
  });

  it('always matches the mm:ss.t tenths shape', () => {
    for (const ms of [0, 7, 99, 100, 999, 1_234, 12_345, 599_999, 3_599_999]) {
      expect(formatTimecode(ms)).toMatch(/^\d{2,}:\d{2}\.\d$/);
    }
  });
});
