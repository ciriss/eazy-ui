import { useState } from 'react';
import { CaretRight, ShieldWarning, WarningCircle } from '@phosphor-icons/react';
import { StatCard, type StatCardRange } from '../components/StatCard';
import { TrendChart, type TrendSeries } from '../components/TrendChart';
import { SegmentedControl } from '../components/SegmentedControl';
import { Badge } from '../components/Badge';
import { ProgressBar } from '../components/Progress';

/**
 * KpiBoard — the top row of a workspace dashboard.
 *
 * Three instrument cards, one shared window switch that moves every number at
 * once, one trend chart that can be read as a line, an area or bars, and a
 * compact focus card for the two things that need a person. The section sits on
 * a twelve column grid.
 */

type PeriodId = '7d' | '30d' | '90d';

const PERIODS: Array<{ id: PeriodId; label: string; days: number }> = [
  { id: '7d', label: '7d', days: 7 },
  { id: '30d', label: '30d', days: 30 },
  { id: '90d', label: '90d', days: 90 },
];

/** Demo anchor fixed to a date, so labels never depend on the visitor clock. */
const ANCHOR_UTC = Date.UTC(2026, 2, 8);
const DAY_MS = 86_400_000;
const DAY_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const INTEGER_FORMAT = new Intl.NumberFormat('en-US');

function dayLabels(count: number): string[] {
  const labels: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    labels.push(DAY_FORMAT.format(new Date(ANCHOR_UTC - offset * DAY_MS)));
  }
  return labels;
}

interface SeriesOptions {
  seed: number;
  length: number;
  base: number;
  /** Total drift across the window. */
  drift: number;
  /** Half amplitude of the day-to-day movement. */
  jitter: number;
  min: number;
  max: number;
  decimals?: number;
}

/** A deterministic wandering series: the same shape on every render. */
function makeSeries({ seed, length, base, drift, jitter, min, max, decimals = 0 }: SeriesOptions): number[] {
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

interface StatDefinition {
  key: string;
  label: string;
  unit: string;
  lowerIsBetter: boolean;
  source: string;
  format?: (value: number) => string;
  options: Omit<SeriesOptions, 'length'>;
}

const STAT_DEFINITIONS: StatDefinition[] = [
  {
    key: 'runs',
    label: 'Runs per day',
    unit: 'runs',
    lowerIsBetter: false,
    source: 'Run ledger',
    options: { seed: 41, base: 168, drift: 26, jitter: 14, min: 118, max: 238 },
  },
  {
    key: 'latency',
    label: 'Median run time',
    unit: 'ms',
    lowerIsBetter: true,
    source: 'Trace spans',
    format: (value) => INTEGER_FORMAT.format(Math.round(value)),
    options: { seed: 97, base: 452, drift: -58, jitter: 34, min: 338, max: 524 },
  },
  {
    key: 'cost',
    label: 'Cost per run',
    unit: '',
    lowerIsBetter: true,
    source: 'Billing export',
    format: (value) => `$${value.toFixed(2)}`,
    options: { seed: 233, base: 0.38, drift: -0.06, jitter: 0.05, min: 0.24, max: 0.52, decimals: 2 },
  },
];

function rangesFor(definition: StatDefinition): StatCardRange[] {
  return PERIODS.map((period, index) => {
    const series = makeSeries({
      ...definition.options,
      seed: definition.options.seed + index * 137,
      length: period.days,
    });
    return {
      id: period.id,
      label: period.label,
      value: series[series.length - 1],
      series,
      points: dayLabels(period.days),
    };
  });
}

const STAT_RANGES: Record<string, StatCardRange[]> = Object.fromEntries(
  STAT_DEFINITIONS.map((definition) => [definition.key, rangesFor(definition)]),
);

function trendFor(periodIndex: number, days: number): { labels: string[]; series: TrendSeries[] } {
  const current = STAT_RANGES.runs[periodIndex].series;
  const previous = makeSeries({
    seed: 907 + periodIndex * 71,
    length: days,
    base: 158,
    drift: 10,
    jitter: 14,
    min: 106,
    max: 218,
  });
  return {
    labels: dayLabels(days),
    series: [
      { label: 'This window', values: current },
      { label: 'Previous window', previous: true, values: previous },
    ],
  };
}

const TRENDS = PERIODS.map((period, index) => ({
  period: period.id,
  ...trendFor(index, period.days),
}));

interface FocusRow {
  id: string;
  title: string;
  meta: string;
  badge: string;
  tone: 'warning' | 'danger';
  detail: string;
}

const FOCUS_ROWS: FocusRow[] = [
  {
    id: 'approval',
    title: 'Send the October update',
    meta: 'gmail.send',
    badge: 'High risk',
    tone: 'warning',
    detail: '42 recipients in the EU customer segment.',
  },
  {
    id: 'failure',
    title: 'Nightly eval sweep',
    meta: 'atlas-ops · 4m ago',
    badge: 'Failed',
    tone: 'danger',
    detail: 'The third suite hit a rate limit. The first two passed.',
  },
];

function FocusCard() {
  const [openId, setOpenId] = useState<string | null>('approval');
  return (
    <aside
      aria-label="Needs attention"
      className="panel col-span-12 flex min-w-0 flex-col rounded-[var(--r-lg)] p-4 sm:p-5 xl:col-span-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[length:var(--t-body)] font-semibold tracking-tight text-[var(--ink-1)]">Needs attention</span>
        <Badge tone="warning" dot>
          2 open
        </Badge>
      </div>

      <ul className="m-0 mt-2 flex min-w-0 list-none flex-col p-0">
        {FOCUS_ROWS.map((row) => {
          const open = openId === row.id;
          const Icon = row.id === 'approval' ? ShieldWarning : WarningCircle;
          return (
            <li key={row.id} className="border-t border-[var(--line)] first:border-t-0">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : row.id)}
                className="tactile-press focus-ring group flex w-full items-start gap-2 rounded-[6px] py-3 text-left"
              >
                <span
                  aria-hidden="true"
                  className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-[var(--bg-raised)] text-[var(--ink-2)] shadow-[var(--rim-top)]"
                >
                  <Icon size={11} weight="bold" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                    {row.title}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
                    {row.meta}
                  </span>
                </span>
                <Badge tone={row.tone}>{row.badge}</Badge>
                <CaretRight
                  size={10}
                  weight="bold"
                  aria-hidden="true"
                  className={`mt-1 shrink-0 text-[var(--ink-4)] transition-transform duration-150 ease-[var(--ease-out)] ${
                    open ? 'rotate-90' : ''
                  }`}
                />
              </button>
              {open ? (
                <p className="m-0 pb-3 pl-7 text-[length:var(--t-meta)] leading-[1.6] text-[var(--ink-3)]">
                  {row.detail}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="mt-auto border-t border-[var(--line)] pt-3">
        <ProgressBar
          value={8_200}
          max={10_000}
          label="Plan credits"
          description="8,200 of 10,000 this month"
        />
      </div>
    </aside>
  );
}

export function KpiBoard({ className = '' }: { className?: string }) {
  const [period, setPeriod] = useState<PeriodId>('7d');
  const activeIndex = PERIODS.findIndex((entry) => entry.id === period);
  const trend = TRENDS[Math.max(0, activeIndex)];

  return (
    <section
      data-library-item="kpi-board"
      aria-label="KPI board"
      className={`workspace-page ${className}`}
    >
      <header className="workspace-header">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2>
              Workspace overview
            </h2>
            <span className="font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
              4 agents
            </span>
          </div>

        </div>

        <div className="flex items-center gap-2">
          <SegmentedControl<PeriodId>
            ariaLabel="KPI window"
            mono={false}
            size="sm"
            value={period}
            onChange={setPeriod}
            options={PERIODS.map((entry) => ({ value: entry.id, label: entry.label }))}
          />
        </div>
      </header>

      <div className="flex flex-col gap-4">
        <div className="metric-strip">
          {STAT_DEFINITIONS.map((definition) => (
            <div key={definition.key}>
              <StatCard
                label={definition.label}
                unit={definition.unit}
                ranges={STAT_RANGES[definition.key]}
                range={period}
                lowerIsBetter={definition.lowerIsBetter}
                format={definition.format}
                source={definition.source}
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 xl:col-span-8">
            <TrendChart
              label="Runs per day"
              labels={trend.labels}
              series={trend.series}
              format={(value) => INTEGER_FORMAT.format(Math.round(value))}
              height={204}
              defaultVariant="area"
            />
          </div>

          <FocusCard />
        </div>
      </div>
    </section>
  );
}
