import { useMemo, useState } from 'react';
import { Cube, Wallet } from '@phosphor-icons/react';
import {
  StatCard,
  type StatCardRange,
} from '../components/StatCard';
import { TrendChart, type TrendSeries } from '../components/TrendChart';
import {
  UsageMeter,
  type UsageCategory,
  type UsageDay,
  type UsageLimit,
} from '../components/UsageMeter';
import { DataTable, type DataColumn } from '../components/DataTable';
import { SegmentedControl } from '../components/SegmentedControl';
import { ProgressBar } from '../components/Progress';

/**
 * UsageDashboard — model usage for one project.
 *
 * A single range state is the authority: the three stat cards, the daily trend,
 * the plan meter and the model breakdown all read the same slice. Credits are
 * the unit; spend and requests are the same slice counted a different way.
 */

/* ------------------------------------------------------------------ */
/* Fixture: deterministic daily series for three ranges                */
/* ------------------------------------------------------------------ */

type RangeId = '7d' | '30d' | '90d';

interface RangeDefinition {
  id: RangeId;
  label: string;
  days: number;
  seed: number;
  creditsPerDay: number;
  requestsPerDay: number;
}

const RANGE_DEFINITIONS: RangeDefinition[] = [
  { id: '7d', label: '7d', days: 7, seed: 41, creditsPerDay: 1_260, requestsPerDay: 184 },
  { id: '30d', label: '30d', days: 30, seed: 97, creditsPerDay: 1_245, requestsPerDay: 181 },
  { id: '90d', label: '90d', days: 90, seed: 233, creditsPerDay: 1_258, requestsPerDay: 187 },
];

const ANCHOR_UTC = Date.UTC(2026, 2, 4);
const DAY_MS = 86_400_000;
const DAY_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const NUMBER_FORMAT = new Intl.NumberFormat('en-US');

function dayLabels(length: number): string[] {
  const labels: string[] = [];
  for (let offset = length - 1; offset >= 0; offset -= 1) {
    labels.push(DAY_FORMAT.format(new Date(ANCHOR_UTC - offset * DAY_MS)));
  }
  return labels;
}

/** Deterministic wandering series: plausible day-to-day movement, same on every render. */
function wander(seed: number, length: number, base: number, spread: number, floor: number): number[] {
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0xffff_ffff;
  };
  let value = base;
  const series: number[] = [];
  for (let index = 0; index < length; index += 1) {
    value += (next() - 0.47) * spread;
    value = Math.max(floor, value);
    series.push(Math.round(value));
  }
  return series;
}

/** Rescale a random walk so its mean equals the intended daily figure. */
function normalizeToMean(series: number[], targetMean: number): number[] {
  const mean = series.reduce((total, value) => total + value, 0) / Math.max(1, series.length);
  if (!mean) return series;
  const factor = targetMean / mean;
  return series.map((value) => Math.max(1, Math.round(value * factor)));
}

interface RangeData {
  id: RangeId;
  label: string;
  days: number;
  points: string[];
  credits: number[];
  requests: number[];
  spend: number[];
  previousCredits: number[];
  used: UsageCategory[];
  daily: UsageDay[];
}

const RANGE_DATA: Record<RangeId, RangeData> = RANGE_DEFINITIONS.reduce(
  (collection, definition) => {
    const credits = normalizeToMean(
      wander(definition.seed, definition.days, definition.creditsPerDay, 90, 520),
      definition.creditsPerDay,
    );
    const requests = normalizeToMean(
      wander(definition.seed + 11, definition.days, definition.requestsPerDay, 12, 64),
      definition.requestsPerDay,
    );
    // Spend is billed from the same slice: one list price per credit, so the
    // spend card can never disagree with the credits card about the window.
    const spend = credits.map((value) => Number((value * 0.0047).toFixed(2)));
    const previousCredits = normalizeToMean(
      wander(definition.seed + 37, definition.days, definition.creditsPerDay * 0.88, 80, 460),
      definition.creditsPerDay * 0.88,
    );
    const totalCredits = credits.reduce((sum, value) => sum + value, 0);
    const shares: Array<[string, number]> = [
      ['Chat', 0.42],
      ['Search', 0.24],
      ['Images', 0.21],
      ['API', 0.13],
    ];
    const used: UsageCategory[] = shares.map(([label, share]) => ({
      label,
      value: Math.round(totalCredits * share),
    }));
    const labels = dayLabels(definition.days);
    const daily: UsageDay[] = credits.map((value, index) => ({
      label: labels[index],
      value,
    }));
    collection[definition.id] = {
      id: definition.id,
      label: definition.label,
      days: definition.days,
      points: labels,
      credits,
      requests,
      spend,
      previousCredits,
      used,
      daily,
    };
    return collection;
  },
  {} as Record<RangeId, RangeData>,
);

const RANGE_IDS: RangeId[] = ['7d', '30d', '90d'];

function sum(series: number[]): number {
  return series.reduce((total, value) => total + value, 0);
}

function formatNumber(value: number): string {
  return NUMBER_FORMAT.format(Math.round(value));
}

function formatUsd(value: number): string {
  return `$${NUMBER_FORMAT.format(Math.round(value))}`;
}

function creditsCardRanges(): StatCardRange[] {
  return RANGE_IDS.map((id) => {
    const data = RANGE_DATA[id];
    return { id, label: data.label, value: sum(data.credits), previous: sum(data.previousCredits), series: data.credits, points: data.points };
  });
}

function requestsCardRanges(): StatCardRange[] {
  return RANGE_IDS.map((id) => {
    const data = RANGE_DATA[id];
    return { id, label: data.label, value: sum(data.requests), series: data.requests, points: data.points };
  });
}

function spendCardRanges(): StatCardRange[] {
  return RANGE_IDS.map((id) => {
    const data = RANGE_DATA[id];
    return { id, label: data.label, value: sum(data.spend), series: data.spend, points: data.points };
  });
}

const USAGE_LIMITS: UsageLimit[] = [
  { label: 'Seats', used: 8, total: 10 },
  { label: 'Storage', used: 3.2, total: 5, unit: 'GB', decimals: 1 },
  { label: 'Projects', used: 12, total: null },
];

/** Plan credits included per day of the selected range. */
const PLAN_CREDITS_PER_DAY = 1_400;
const PLAN_PERIOD_CREDITS = 42_000;

interface ModelRow {
  id: string;
  name: string;
  role: string;
  credits: number;
  spend: number;
  share: number;
  latency: string;
}

const MODEL_SHARES: Array<{ id: string; name: string; role: string; share: number; latency: string }> = [
  { id: 'opus', name: 'Opus 4.5', role: 'Orchestration', share: 0.34, latency: '2.8s' },
  { id: 'sonnet', name: 'Sonnet 4.5', role: 'Drafting', share: 0.41, latency: '1.4s' },
  { id: 'haiku', name: 'Haiku 4.5', role: 'Extraction', share: 0.18, latency: '0.6s' },
  { id: 'embed', name: 'Embed 3', role: 'Retrieval', share: 0.07, latency: '0.2s' },
];

function modelRows(range: RangeId): ModelRow[] {
  const data = RANGE_DATA[range];
  const credits = sum(data.credits);
  const spend = sum(data.spend);
  return MODEL_SHARES.map((model) => ({
    id: model.id,
    name: model.name,
    role: model.role,
    credits: Math.round(credits * model.share),
    spend: Number((spend * model.share).toFixed(2)),
    share: model.share,
    latency: model.latency,
  }));
}

/* ------------------------------------------------------------------ */
/* Table cells                                                         */
/* ------------------------------------------------------------------ */

const MODEL_COLUMNS: Array<DataColumn<ModelRow>> = [
  {
    id: 'model',
    header: 'Model',
    sortValue: (row) => row.name,
    cell: (row) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-[var(--ink-1)]">{row.name}</span>
        <span className="truncate text-[length:var(--t-micro)] text-[var(--ink-4)]">{row.role}</span>
      </span>
    ),
  },
  {
    id: 'credits',
    header: 'Credits',
    align: 'right',
    sortValue: (row) => row.credits,
    cell: (row) => (
      <span className="font-mono tabular-nums text-[var(--ink-2)]" style={{ fontFamily: 'var(--font-mono)' }}>
        {formatNumber(row.credits)}
      </span>
    ),
  },
  {
    id: 'spend',
    header: 'Spend',
    align: 'right',
    sortValue: (row) => row.spend,
    cell: (row) => (
      <span className="font-mono tabular-nums text-[var(--ink-2)]" style={{ fontFamily: 'var(--font-mono)' }}>
        {formatUsd(row.spend)}
      </span>
    ),
  },
  {
    id: 'share',
    header: 'Share',
    align: 'right',
    sortValue: (row) => row.share,
    cell: (row) => (
      <span className="flex items-center justify-end gap-2">
        <span aria-hidden="true" className="hidden h-1 w-14 overflow-hidden rounded-[2px] bg-[var(--bg-track)] sm:block">
          <span
            className="fill-grain block h-full rounded-[2px] bg-[var(--accent)]"
            style={{ width: `${Math.round(row.share * 100)}%` }}
          />
        </span>
        <span className="w-9 text-right font-mono tabular-nums text-[var(--ink-2)]" style={{ fontFamily: 'var(--font-mono)' }}>
          {Math.round(row.share * 100)}%
        </span>
      </span>
    ),
  },
  {
    id: 'latency',
    header: 'p50',
    align: 'right',
    sortValue: (row) => Number.parseFloat(row.latency),
    cell: (row) => (
      <span className="font-mono tabular-nums text-[var(--ink-3)]" style={{ fontFamily: 'var(--font-mono)' }}>
        {row.latency}
      </span>
    ),
  },
];

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export function UsageDashboard({ className = '' }: { className?: string }) {
  const [range, setRange] = useState<RangeId>('30d');

  const data = RANGE_DATA[range];
  const creditsUsed = sum(data.credits);
  const spendUsed = sum(data.spend);
  const planTotal = PLAN_CREDITS_PER_DAY * data.days;
  const dailyPace = creditsUsed / data.days;
  const projectedMonth = Math.round(dailyPace * 30);
  const models = useMemo(() => modelRows(range), [range]);

  const trendSeries: TrendSeries[] = useMemo(
    () => [
      { label: 'This period', values: data.credits },
      { label: 'Previous period', previous: true, values: data.previousCredits },
    ],
    [data],
  );

  const cards = useMemo(
    () => ({ credits: creditsCardRanges(), requests: requestsCardRanges(), spend: spendCardRanges() }),
    [],
  );

  return (
    <section
      data-library-item="usage-dashboard"
      aria-label="Usage dashboard"
      className={`workspace-page ${className}`}
    >
      {/* ---- Header ---------------------------------------------------- */}
      <header className="workspace-header">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2>
              Usage
            </h2>
            <span
              className="font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              atelier-studio · team plan
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl<RangeId>
            ariaLabel="Usage range"
            mono={false}
            size="md"
            value={range}
            onChange={setRange}
            options={RANGE_IDS.map((id) => ({ value: id, label: RANGE_DATA[id].label }))}
          />
          <span className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]">{data.points[0]} – {data.points.at(-1)}</span>
        </div>
      </header>

      <div className="flex w-full flex-col gap-4">
        {/* ---- Stat row ------------------------------------------------ */}
        <div className="metric-strip">
          <StatCard
            label="Credits used"
            unit="credits"
            ranges={cards.credits}
            range={range}
            source={`${data.days} days · all models`}
          />
          <StatCard
            label="Requests"
            unit="requests"
            ranges={cards.requests}
            range={range}
            source={`${data.days} days · chat, search, images, api`}
          />
          <StatCard
            label="Spend"
            unit="USD"
            ranges={cards.spend}
            range={range}
            format={(value) => formatUsd(value)}
            source={`${data.days} days · billed at list price`}
          />
        </div>

        {/* ---- Trend + plan meter -------------------------------------- */}
        <div className="usage-overview">
          <div className="flex min-w-0 flex-col gap-4">
            <TrendChart
              label="Credits per day"
              labels={data.points}
              series={trendSeries}
              defaultVariant="area"
              height={218}
              format={(value) => formatNumber(value)}
            />

            {/* ---- Budget line --------------------------------------------- */}
            <div className="flex min-w-0 flex-col gap-2.5 rounded-[var(--r-md)] bg-[var(--bg-panel)] px-3.5 py-3 shadow-[var(--rim-full),var(--shadow-1)]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="field-label inline-flex items-center gap-1.5">
                  <Wallet size={12} weight="bold" aria-hidden="true" />
                  Budget
                </span>
                <span
                  className="font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {formatNumber(PLAN_PERIOD_CREDITS)} credits included per month
                </span>
              </div>

              <ProgressBar
                label="Projected month-end credits"
                description={`${formatNumber(projectedMonth)} at ${formatNumber(dailyPace)} credits/day`}
                value={projectedMonth}
                max={PLAN_PERIOD_CREDITS}
                tone={projectedMonth > PLAN_PERIOD_CREDITS ? 'danger' : 'neutral'}
              />

            </div>
          </div>

          <UsageMeter
            title="Plan usage"
            plan={`Team plan · ${data.days} days`}
            total={planTotal}
            used={data.used}
            daily={data.daily}
            limits={USAGE_LIMITS}
            resetLabel="resets Apr 1"
            unit="credits"
          />
        </div>

        {/* ---- Model breakdown ----------------------------------------- */}
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="field-label inline-flex items-center gap-1.5">
              <Cube size={12} weight="bold" aria-hidden="true" />
              Model breakdown
            </span>
            <span
              className="font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {models.length} models · {formatNumber(creditsUsed)} credits · {formatUsd(spendUsed)}
            </span>
          </div>
          <DataTable<ModelRow>
            data={models}
            columns={MODEL_COLUMNS}
            caption="Model usage for the selected range"
          />
        </div>
      </div>
    </section>
  );
}
