/** Advance from the nearest mark in the requested direction, even at a partial end step. */
export function advanceStep(value: number, base: number, step: number, count: number) {
  const index = Number(((value - base) / step).toFixed(8));
  const origin = count > 0 ? Math.floor(index) : Math.ceil(index);
  return Number((base + (origin + count) * step).toFixed(6));
}
