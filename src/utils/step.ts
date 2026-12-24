/** Advance from the nearest mark in the requested direction, even at a partial end step. */
export function advanceStep(value: number, base: number, step: number, count: number): number {
  if (
    !Number.isFinite(value) ||
    !Number.isFinite(base) ||
    !Number.isFinite(step) ||
    step <= 0 ||
    !Number.isFinite(count) ||
    count === 0
  ) {
    return value;
  }
  const rawIndex = (value - base) / step;
  const snapped = Math.round(rawIndex);
  const index = Math.abs(rawIndex - snapped) < 1e-8 ? snapped : rawIndex;
  const origin = count > 0 ? Math.floor(index) : Math.ceil(index);
  const raw = base + (origin + count) * step;
  const decimals = Math.max(6, Math.min(12, Math.ceil(-Math.log10(step)) + 2));
  return Number(raw.toFixed(decimals));
}
