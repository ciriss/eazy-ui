import { describe, expect, it } from 'vitest';
import { getPaginationItems } from '../../src/components/Pagination';

describe('getPaginationItems', () => {
  it('clamps degenerate totals and pages to a single page', () => {
    expect(getPaginationItems(1, 0)).toEqual([1]);
    expect(getPaginationItems(-4, -9)).toEqual([1]);
    expect(getPaginationItems(1, 1)).toEqual([1]);
  });

  it('returns every page when the total fits without ellipsis', () => {
    expect(getPaginationItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(getPaginationItems(4, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('floors fractional totals and pages', () => {
    expect(getPaginationItems(2.9, 4.8)).toEqual([1, 2, 3, 4]);
    expect(getPaginationItems(0, 10.9)).toEqual(expect.arrayContaining([1]));
  });

  it('clamps an out-of-range page into [1, total]', () => {
    expect(getPaginationItems(0, 20)).toEqual([1, 2, 'ellipsis', 20]);
    expect(getPaginationItems(99, 20)).toEqual([1, 'ellipsis', 19, 20]);
  });

  it('collapses long ranges around the current page with ellipsis', () => {
    expect(getPaginationItems(10, 20)).toEqual([1, 'ellipsis', 9, 10, 11, 'ellipsis', 20]);
    expect(getPaginationItems(5, 20)).toEqual([1, 'ellipsis', 4, 5, 6, 'ellipsis', 20]);
  });

  it('never duplicates first/last when the window touches an edge', () => {
    expect(getPaginationItems(2, 20)).toEqual([1, 2, 3, 'ellipsis', 20]);
    expect(getPaginationItems(19, 20)).toEqual([1, 'ellipsis', 18, 19, 20]);
  });

  it('is monotonic and always starts at 1 and ends at the last page', () => {
    for (let page = 1; page <= 30; page += 1) {
      const items = getPaginationItems(page, 30);
      expect(items[0]).toBe(1);
      expect(items.at(-1)).toBe(30);
      const numbers = items.filter((item): item is number => item !== 'ellipsis');
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
      expect(new Set(numbers).size).toBe(numbers.length);
      // Current page is always rendered in the compact window.
      expect(numbers).toContain(page);
    }
  });
});
