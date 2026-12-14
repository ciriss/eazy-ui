import type { StatCardProps, StatCardRange } from '../../components/StatCard';

/** Demo anchor, fixed so labels never depend on the visitor's clock. */
const ANCHOR_UTC = Date.UTC(2026, 2, 4);
const DAY_MS = 86_400_000;
const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function pointLabels(length: number): string[] {
  const labels: string[] = [];
  for (let offset = length - 1; offset >= 0; offset -= 1) {
    labels.push(DATE_FORMAT.format(new Date(ANCHOR_UTC - offset * DAY_MS)));
  }
  return labels;
}

/**
 * A deterministic wandering series: plausible day-to-day movement without a
 * random seed that would read differently between renders.
 */
function buildSeries(seed: number, length: number, base: number): number[] {
  let state = seed;
  const next = () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
  let value = base;
  const series: number[] = [];
  for (let index = 0; index < length; index += 1) {
    value += (next() - 0.48) * 15;
    value = Math.max(338, Math.min(524, value));
    series.push(Math.round(value));
  }
  return series;
}


const RANGE_SEEDS = [
  { id: '7d', label: '7d', length: 7, seed: 41, base: 430 },
  { id: '30d', label: '30d', length: 30, seed: 97, base: 419 },
  { id: '90d', label: '90d', length: 90, seed: 233, base: 452 },
] as const;

const RANGES: StatCardRange[] = RANGE_SEEDS.map((definition) => {
  const series = buildSeries(definition.seed, definition.length, definition.base);
  return {
    id: definition.id,
    label: definition.label,
    value: series[series.length - 1],
    series,
    points: pointLabels(series.length),
  };
});

export const STAT_CARD_DEMO: Pick<StatCardProps, 'label' | 'unit' | 'source' | 'ranges'> = {
  label: 'First-token latency',
  unit: 'ms',
  source: 'Gateway logs',
  ranges: RANGES,
};
