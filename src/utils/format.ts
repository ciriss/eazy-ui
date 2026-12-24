const DAY_MS = 86_400_000;
const DAY_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** Format milliseconds as `MM:SS.t`, rounding to the nearest tenth with minute rollover. */
export function formatTimecode(ms: number): string {
  const safe = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalTenths = Math.round(safe / 100);
  const minutes = Math.floor(totalTenths / 600);
  const tenths = totalTenths % 600;
  return `${String(minutes).padStart(2, '0')}:${(tenths / 10).toFixed(1).padStart(4, '0')}`;
}

/** Format seconds as `M:SS`, never emitting 60 in the seconds column. */
export function formatClockSeconds(totalSeconds: number, mode: 'floor' | 'round' = 'floor'): string {
  const safe = Number.isFinite(totalSeconds)
    ? Math.max(0, mode === 'round' ? Math.round(totalSeconds) : Math.floor(totalSeconds))
    : 0;
  const minutes = Math.floor(safe / 60);
  return `${minutes}:${String(safe % 60).padStart(2, '0')}`;
}

/** Format seconds as `Xs` or `Xm YYs`, rolling 60s cleanly into the next minute. */
export function formatMinutesSeconds(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds)) return '—';
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}m ${String(rest).padStart(2, '0')}s`;
}

/** Format tool execution milliseconds with clean sub-second, second, and minute rollover. */
export function formatToolDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.0s';
  if (ms < 1000) return `${Math.max(0.1, Math.round(ms / 100) / 10).toFixed(1)}s`;
  if (ms < 10000) return `${(ms / 1000).toFixed(1)}s`;
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

/** Format UTC day labels offset backwards from an epoch timestamp. */
export function buildUtcDayLabels(anchorMs: number, count: number): string[] {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return Array.from({ length: safeCount }, (_, index) =>
    DAY_FORMAT.format(new Date(anchorMs - (safeCount - 1 - index) * DAY_MS)),
  );
}

export interface DeterministicSeriesOptions {
  seed: number;
  length: number;
  base: number;
  drift: number;
  jitter: number;
  min: number;
  max: number;
  decimals?: number;
}

/** Deterministic wandering series using a fixed LCG so demo plots never shift across renders. */
export function makeDeterministicSeries({
  seed,
  length,
  base,
  drift,
  jitter,
  min,
  max,
  decimals = 0,
}: DeterministicSeriesOptions): number[] {
  let state = seed >>> 0;
  const next = () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
  let value = base - drift * 0.5;
  const values: number[] = [];
  for (let index = 0; index < length; index += 1) {
    value += drift / Math.max(1, length - 1) + (next() - 0.5) * jitter * 2;
    value = Math.min(max, Math.max(min, value));
    values.push(Number(value.toFixed(decimals)));
  }
  return values;
}
