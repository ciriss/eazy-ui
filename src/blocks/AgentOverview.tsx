import { useState } from 'react';
import { CalendarBlank } from '@phosphor-icons/react';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { SegmentedControl } from '../components/SegmentedControl';
import { StatCard, type StatCardRange } from '../components/StatCard';
import { TrendChart, type TrendSeries } from '../components/TrendChart';
import { UsageMeter, type UsageDay, type UsageLimit, type UsageCategory } from '../components/UsageMeter';

/**
 * AgentOverview — one agent read as an operations page.
 *
 * The header identifies the agent and its window; three instrument cards carry
 * run time, spend and success rate on that shared window; the trend chart and
 * the plan meter sit beside each other; the schedule strip lists the next runs.
 */

type PeriodId = '7d' | '30d' | '90d';

const PERIODS: Array<{ id: PeriodId; label: string; days: number }> = [
  { id: '7d', label: '7d', days: 7 },
  { id: '30d', label: '30d', days: 30 },
  { id: '90d', label: '90d', days: 90 },
];

const AGENT = { id: 'atlas', name: 'Atlas', model: 'Sonnet 4.5', fleet: 3 };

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
  drift: number;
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
    key: 'runtime',
    label: 'p95 run time',
    unit: 's',
    lowerIsBetter: true,
    source: 'Trace spans',
    format: (value) => value.toFixed(1),
    options: { seed: 53, base: 41.6, drift: -4.8, jitter: 2.6, min: 27, max: 56, decimals: 1 },
  },
  {
    key: 'cost',
    label: 'Cost per run',
    unit: '',
    lowerIsBetter: true,
    source: 'Billing export',
    format: (value) => `$${value.toFixed(2)}`,
    options: { seed: 149, base: 0.29, drift: -0.04, jitter: 0.03, min: 0.18, max: 0.44, decimals: 2 },
  },
  {
    key: 'success',
    label: 'Success rate',
    unit: '%',
    lowerIsBetter: false,
    source: 'Run ledger',
    format: (value) => value.toFixed(1),
    options: { seed: 269, base: 96.8, drift: 1.4, jitter: 1.1, min: 92.4, max: 99.6, decimals: 1 },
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
  const current = makeSeries({
    seed: 503 + periodIndex * 47,
    length: days,
    base: 46,
    drift: 6,
    jitter: 7,
    min: 24,
    max: 74,
  });
  const previous = makeSeries({
    seed: 811 + periodIndex * 61,
    length: days,
    base: 42,
    drift: 3,
    jitter: 6,
    min: 22,
    max: 66,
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

const PLAN_TOTAL = 50_000;
const PLAN_USED: UsageCategory[] = [
  { label: 'Model calls', value: 28_600 },
  { label: 'Tool calls', value: 12_600 },
];
const PLAN_LIMITS: UsageLimit[] = [
  { label: 'Daily cap', used: 8_200, total: 12_000, unit: 'credits' },
  { label: 'Seats', used: 4, total: 6 },
];
const PLAN_DAILY_LABELS = [
  'Feb 24',
  'Feb 25',
  'Feb 26',
  'Feb 27',
  'Feb 28',
  'Mar 1',
  'Mar 2',
  'Mar 3',
  'Mar 4',
  'Mar 5',
  'Mar 6',
  'Mar 7',
  'Mar 8',
];
const PLAN_DAILY: UsageDay[] = makeSeries({
  seed: 419,
  length: PLAN_DAILY_LABELS.length,
  base: 2_650,
  drift: 300,
  jitter: 260,
  min: 1_400,
  max: 4_100,
}).map((value, index) => ({
  label: PLAN_DAILY_LABELS[index],
  value: index >= PLAN_DAILY_LABELS.length - 2 ? null : value,
}));

interface UpcomingRun {
  id: string;
  when: string;
  title: string;
  meta: string;
  status: string;
}

const UPCOMING: UpcomingRun[] = [
  {
    id: 'run-eval',
    when: 'Today 14:00',
    title: 'Nightly eval sweep',
    meta: 'nightly · 4 suites · eu-west-1',
    status: 'Queued',
  },
  {
    id: 'run-index',
    when: 'Today 16:30',
    title: 'Refresh refund index',
    meta: 'one-off · handbook sources',
    status: 'Queued',
  },
  {
    id: 'run-digest',
    when: 'Mon 09:00',
    title: 'Board digest',
    meta: 'daily · 1 run · us-east-1',
    status: 'Scheduled',
  },
];

function SchedulePanel() {
  return (
    <div
      aria-label="Upcoming runs"
      role="group"
      className="flex min-w-0 flex-col rounded-[var(--r-lg)] bg-[var(--bg-panel)] p-4 shadow-[var(--rim-full),var(--shadow-1)]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="field-label inline-flex items-center gap-1.5">
          <CalendarBlank size={11} weight="bold" aria-hidden="true" />
          Upcoming
        </span>
      </div>

      <ul className="m-0 mt-1 flex min-w-0 list-none flex-col p-0">
        {UPCOMING.map((run) => (
          <li key={run.id} className="flex items-center gap-3 border-t border-[var(--line)] py-2.5 first:border-t-0">
            <span className="shrink-0 font-mono text-[length:var(--t-micro)] tabular-nums text-[var(--ink-3)]">
              {run.when}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[length:var(--t-meta)] text-[var(--ink-2)]">{run.title}</p>
              <p className="text-[length:var(--t-micro)] text-[var(--ink-4)]">{run.meta}</p>
            </div>
            <Badge tone="neutral" size="sm">{run.status}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AgentOverview({ className = '' }: { className?: string }) {
  const [period, setPeriod] = useState<PeriodId>('7d');
  const activeIndex = Math.max(0, PERIODS.findIndex((entry) => entry.id === period));
  const trend = TRENDS[activeIndex];

  return (
    <section
      data-library-item="agent-overview"
      aria-label="Agent overview"
      className={`workspace-page ${className}`}
    >
      <header className="workspace-header">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar kind="agent" name={AGENT.name} seed={AGENT.id} size={40} working />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2>
                {AGENT.name}
              </h2>
              <span className="font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
                {AGENT.model} · fleet {AGENT.fleet}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="success" dot live>
            Running
          </Badge>
          <SegmentedControl<PeriodId>
            ariaLabel="Agent window"
            mono={false}
            size="sm"
            value={period}
            onChange={setPeriod}
            options={PERIODS.map((entry) => ({ value: entry.id, label: entry.label }))}
          />
        </div>
      </header>

      <div className="grid grid-cols-12 gap-4">
        <div className="metric-strip col-span-12">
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

        <div className="col-span-12 flex min-w-0 flex-col gap-4 xl:col-span-8">
          <TrendChart
            label="Runs per day"
            labels={trend.labels}
            series={trend.series}
            format={(value) => INTEGER_FORMAT.format(Math.round(value))}
            height={188}
            defaultVariant="line"
          />
          <SchedulePanel />
        </div>

        <div className="col-span-12 flex min-w-0 flex-col gap-3 xl:col-span-4">
          <UsageMeter
            title="Atlas workspace"
            plan="Studio plan"
            total={PLAN_TOTAL}
            used={PLAN_USED}
            limits={PLAN_LIMITS}
            daily={PLAN_DAILY}
            resetLabel="9d left"
            warnAt={0.8}
            unit="credits"
          />
        </div>

      </div>
    </section>
  );
}
