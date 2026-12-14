import { useState } from 'react';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import type { StageRendererMap, StageRendererProps } from './types';
import { StatCard } from '../../components/StatCard';
import { STAT_CARD_DEMO } from '../demo/statCard';
import { TrendChart } from '../../components/TrendChart';
import {
  UsageMeter,
  type UsageCategory,
  type UsageDay,
  type UsageLimit,
  type UsagePeriodOption,
} from '../../components/UsageMeter';
import { NotificationStack } from '../../components/NotificationStack';

type DataStatusId =
  'stat-card'
  |   'trend-chart'
  |   'usage-meter'
  |   'notification-stack';

function StatCardStage() {
  return (
    <div className="w-full max-w-[560px]">
      <StatCard {...STAT_CARD_DEMO} lowerIsBetter />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trend chart and usage meter                                        */
/* ------------------------------------------------------------------ */

const USAGE_PERIODS: UsagePeriodOption[] = [
  { id: 'month', label: 'This month' },
  { id: 'last', label: 'Last month' },
  { id: '7d', label: '7 days' },
];

const USAGE_LIMITS: UsageLimit[] = [
  { label: 'Seats', used: 8, total: 10 },
  { label: 'Storage', used: 3.2, total: 5, unit: 'GB', decimals: 1 },
  { label: 'Projects', used: 12, total: null },
];

const MONTH_LABELS = [
  'Feb 8',
  'Feb 9',
  'Feb 10',
  'Feb 11',
  'Feb 12',
  'Feb 13',
  'Feb 14',
  'Feb 15',
  'Feb 16',
  'Feb 17',
  'Feb 18',
  'Feb 19',
  'Feb 20',
  'Feb 21',
  'Feb 22',
  'Feb 23',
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
];

const LAST_LABELS = [
  'Jan 11',
  'Jan 12',
  'Jan 13',
  'Jan 14',
  'Jan 15',
  'Jan 16',
  'Jan 17',
  'Jan 18',
  'Jan 19',
  'Jan 20',
  'Jan 21',
  'Jan 22',
  'Jan 23',
  'Jan 24',
  'Jan 25',
  'Jan 26',
  'Jan 27',
  'Jan 28',
  'Jan 29',
  'Jan 30',
  'Jan 31',
  'Feb 1',
  'Feb 2',
  'Feb 3',
  'Feb 4',
  'Feb 5',
  'Feb 6',
  'Feb 7',
];

const WEEK_LABELS = ['Mar 1', 'Mar 2', 'Mar 3', 'Mar 4', 'Mar 5', 'Mar 6', 'Mar 7'];

interface UsageSnapshot {
  used: UsageCategory[];
  daily: UsageDay[];
}

function snapshot(labels: string[], values: number[]): UsageSnapshot {
  return {
    used: [],
    daily: labels.map((label, index) => ({ label, value: values[index] ?? null })),
  };
}

const USAGE_SNAPSHOTS: Record<string, UsageSnapshot> = {
  month: {
    ...snapshot(
      MONTH_LABELS,
      [226, 285, 256, 315, 338, 297, 342, 324, 370, 352, 307, 374, 390, 366, 317, 394, 420, 385, 434, 410, 448, 424, 466],
    ),
    used: [
      { label: 'Chat', value: 4_380 },
      { label: 'Search', value: 1_860 },
      { label: 'Images', value: 1_150 },
      { label: 'API', value: 850 },
    ],
  },
  last: {
    ...snapshot(
      LAST_LABELS,
      [154, 188, 170, 207, 225, 198, 235, 216, 245, 234, 205, 254, 267, 248, 218, 269, 286, 260, 295, 278, 308, 289, 319, 334, 300, 272, 243, 213],
    ),
    used: [
      { label: 'Chat', value: 3_640 },
      { label: 'Search', value: 1_520 },
      { label: 'Images', value: 940 },
      { label: 'API', value: 830 },
    ],
  },
  '7d': {
    ...snapshot(WEEK_LABELS, [210, 311, 259, 386, 333, 441]),
    used: [
      { label: 'Chat', value: 980 },
      { label: 'Search', value: 460 },
      { label: 'Images', value: 280 },
      { label: 'API', value: 220 },
    ],
  },
};

// Use the same completed days for the trend and the billing breakdown.
const completed = USAGE_SNAPSHOTS.month.daily.filter((day) => day.value !== null);
const TREND_DEMO = {
  labels: completed.map((day) => day.label),
  series: [
    { label: 'This month', values: completed.map((day) => day.value) },
    { label: 'Last month', values: USAGE_SNAPSHOTS.last.daily.slice(0, completed.length).map((day) => day.value), previous: true },
  ],
};

function TrendChartStage({ preview }: StageRendererProps) {
  return (
    <div className={preview ? 'w-full' : 'plot-stage w-full'}>
      <TrendChart {...TREND_DEMO} series={preview ? TREND_DEMO.series.slice(0, 1) : TREND_DEMO.series} height={preview ? 194 : 244} />
    </div>
  );
}

function UsageMeterStage({ preview }: StageRendererProps) {
  const [periodId, setPeriodId] = useState('month');
  const [planCredits, setPlanCredits] = useState(10_000);
  const snapshotForPeriod = USAGE_SNAPSHOTS[periodId] ?? USAGE_SNAPSHOTS.month;

  return (
    <div className="w-full max-w-[560px]">
      <UsageMeter
        title="Atelier"
        total={periodId === 'month' ? planCredits : 10_000}
        used={snapshotForPeriod.used}
        daily={preview ? undefined : snapshotForPeriod.daily}
        limits={preview ? undefined : USAGE_LIMITS}
        periods={preview ? undefined : USAGE_PERIODS}
        period={periodId}
        onPeriodChange={setPeriodId}
        onAction={!preview && periodId === 'month' && planCredits === 10_000 ? () => setPlanCredits(12_000) : undefined}
      />
      {!preview && periodId === 'month' && planCredits !== 10_000 && (
        <button type="button" onClick={() => setPlanCredits(10_000)} className="btn-quiet mt-3 ml-auto">
          <ArrowCounterClockwise size={13} aria-hidden="true" />
          Reset plan
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Notification stack                                                 */
/* ------------------------------------------------------------------ */

function NotificationStackStage({ preview }: StageRendererProps) {
  const [round, setRound] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  return (
    <div className="w-full max-w-[480px]">
      <NotificationStack key={round} onDismiss={() => setDismissed(true)} />
      {!preview && dismissed && (
        <button
          type="button"
          className="btn-quiet mt-4 ml-auto"
          onClick={() => {
            setRound(round + 1);
            setDismissed(false);
          }}
        >
          <ArrowCounterClockwise size={13} aria-hidden="true" />
          Restore notices
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stage map                                                          */
/* ------------------------------------------------------------------ */

/** Lazy route boundary used by PrimitiveStage. */
export function DataStatusPrimitiveStage({ id, ...props }: StageRendererProps & { id: string }) {
  const renderer = (DATA_STATUS_STAGES as Record<string, ((props: StageRendererProps) => React.ReactNode) | undefined>)[id];
  return <>{renderer?.(props)}</>;
}

export const DATA_STATUS_STAGES: StageRendererMap<DataStatusId> = {
  'stat-card': ({ }) => <StatCardStage />,
  'trend-chart': ({ ...props }) => <TrendChartStage {...props} />,
  'usage-meter': ({ ...props }) => <UsageMeterStage {...props} />,
  'notification-stack': ({ ...props }) => <NotificationStackStage {...props} />,
};
