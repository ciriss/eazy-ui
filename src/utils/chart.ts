import type { PointerEvent } from 'react';

// A horizontal touch drag has no native click to focus the plot for dismissal on blur.
export function focusTouchPlot({ pointerType, currentTarget }: PointerEvent<HTMLElement>) {
  if (pointerType === 'touch') currentTarget.focus({ preventScroll: true });
}

interface PlotPoint {
  x: number;
  y: number;
}

// Adjacent slopes share a tangent only while the data moves in the same direction.
// This keeps local extrema on the samples and leaves missing intervals empty.
export function chartPaths(points: Array<PlotPoint | null>, baseline: number) {
  let line = '';
  let area = '';
  let segment = '';
  let startX = 0;
  let slope = 0;
  const len = points.length;
  for (let index = 0; index < len; index++) {
    const point = points[index];
    if (!point) continue;
    const prev = index > 0 ? points[index - 1] : null;
    const next = index + 1 < len ? points[index + 1] : null;
    const rise = prev ? point.y - prev.y : 0;
    const run = next ? next.y - point.y : 0;
    const tangent = !prev ? run : !next ? rise : rise * run > 0 ? (2 * rise * run) / (rise + run) : 0;
    if (prev) {
      const dx = (point.x - prev.x) / 3;
      segment += `C${prev.x + dx} ${prev.y + slope / 3} ${point.x - dx} ${point.y - tangent / 3} ${point.x} ${point.y}`;
    } else {
      startX = point.x;
      segment = `M${point.x} ${point.y}`;
    }
    slope = tangent;
    if (!next) {
      line += prev ? segment : `${segment}h0`;
      if (prev) area += `${segment}V${baseline}H${startX}Z`;
    }
  }
  return { line, area };
}
