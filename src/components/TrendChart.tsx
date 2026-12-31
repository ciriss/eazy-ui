import {
  useId,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ArrowCounterClockwise, ChartBar, ChartLine, ChartLineUp, EyeSlash } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { chartPaths, focusTouchPlot } from '../utils/chart';
import { SegmentedControl } from './SegmentedControl';
import { useForcedState } from '../context/ForcedStateContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

export type TrendVariant = 'line' | 'area' | 'bar';

export interface TrendSeries {
  label: string;
  /** One entry per label; `null` leaves a gap in the drawing. */
  values: Array<number | null>;
  /** Draw as the faint dashed reference: the period before this one. */
  previous?: boolean;
}

export interface TrendChartProps {
  /** Accessible name of the chart and its caption, for example `Credits per day`. */
  label?: string;
  /** One label per point; first, middle and last are shown on the axis. */
  labels: string[];
  series: TrendSeries[];
  /** Controlled drawing. */
  variant?: 'line' | 'area' | 'bar';
  defaultVariant?: 'line' | 'area' | 'bar';
  onVariantChange?: (variant: 'line' | 'area' | 'bar') => void;
  /** Formats tooltip, axis and summary values. */
  format?: (value: number) => string;
  /** Height of the plot box in pixels. */
  height?: number;
}

const NUMBER_FORMAT = new Intl.NumberFormat('en-US');

const VARIANTS = [
  { value: 'line', label: 'Line', icon: <ChartLine size={15} aria-hidden="true" /> },
  { value: 'area', label: 'Area', icon: <ChartLineUp size={15} weight="fill" aria-hidden="true" /> },
  { value: 'bar', label: 'Bars', icon: <ChartBar size={15} weight="fill" aria-hidden="true" /> },
] satisfies Array<{ value: TrendVariant; label: string; icon: React.ReactNode }>;

function compactNumber(value: number): string {
  if (Math.abs(value) >= 1_000) {
    const thousands = value / 1_000;
    return `${thousands.toFixed(Math.abs(thousands) >= 10 ? 0 : 1)}k`;
  }
  return NUMBER_FORMAT.format(value);
}

function niceCeiling(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = magnitude / 2;
  if (!Number.isFinite(step) || step <= 0) return value;
  const ceiling = Math.ceil(value / step) * step;
  return Number.isFinite(ceiling) && ceiling >= value ? ceiling : value;
}

const SERIES_COLORS = ['var(--accent)', 'var(--viz-2)', 'var(--viz-3)', 'var(--viz-4)', 'var(--viz-1)'];

function colorForSeries(index: number, series: TrendSeries): string {
  return series.previous ? 'var(--ink-4)' : SERIES_COLORS[index % SERIES_COLORS.length];
}

export function TrendChart({
  label = 'Credits per day',
  labels,
  series,
  variant,
  defaultVariant = 'area',
  onVariantChange,
  format,
  height = 168,
}: TrendChartProps) {
  const forcedState = useForcedState();
  const titleId = useId();
  const readoutId = useId();
  const reducedMotion = useStudioReducedMotion();
  const [replay, setReplay] = useState(0);

  const [internalVariant, setInternalVariant] = useState<TrendVariant>(defaultVariant);
  const [showPrevious, setShowPrevious] = useState(true);
  const [index, setIndex] = useState<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const activeVariant = variant ?? internalVariant;
  const isLoading = forcedState === 'loading';
  const isDisabled = forcedState === 'disabled';
  const busy = isLoading || isDisabled;
  const interactiveState =
    forcedState !== 'default'
      ? forcedState
      : dragging
        ? 'active'
        : hovered
          ? 'hover'
          : 'default';

  const { ref: surfaceRef, getRimProps } = useMachinedRim<HTMLElement>({ disabled: busy });

  const pointCount = labels.length;
  const comparisons = series.filter((entry) =>
    entry.previous && entry.values.some((value, i) => i < pointCount && value != null),
  );
  const canCompare = comparisons.length > 0 && series.some((entry) => !entry.previous);
  const visibleSeries = series.filter((entry) => !entry.previous || !canCompare || showPrevious);

  // Keep the domain stable while the comparison is toggled.
  const allValues = series.flatMap((entry) =>
    entry.values.slice(0, pointCount).filter((value): value is number => value !== null),
  );
  const min = allValues.reduce((lo, value) => Math.min(lo, value), 0);
  const max = allValues.reduce((hi, value) => Math.max(hi, value), 0);
  const bottom = min < 0 ? -niceCeiling(-min) : 0;
  const top = max === 0 && min < 0 ? 0 : niceCeiling(max);
  const plotHeight = Math.max(120, height);
  const toY = (value: number) => 100 * (top - value) / (top - bottom);
  const baseline = toY(0);
  const bars = activeVariant === 'bar';
  const toX = (point: number) => {
    if (pointCount <= 1) return 50;
    return bars ? (point + 0.5) * 100 / pointCount : point * 100 / (pointCount - 1);
  };

  const pinnedIndex =
    forcedState === 'hover'
      ? pointCount - 1
      : forcedState === 'active'
        ? Math.floor((pointCount - 1) / 2)
        : null;
  const selected = index ?? pinnedIndex;
  const activeIndex = busy || !pointCount || selected === null ? null : Math.min(selected, pointCount - 1);

  const formatValue = (value: number | null | undefined) =>
    typeof value === 'number' ? (format ? format(value) : compactNumber(value)) : '—';

  const activeLabel = activeIndex === null ? null : labels[activeIndex];

  const selectVariant = (next: TrendVariant) => {
    if (busy) return;
    if (variant === undefined) setInternalVariant(next);
    onVariantChange?.(next);
  };

  const setIndexFromClientX = (clientX: number, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    if (pointCount) setIndex(bars ? Math.min(pointCount - 1, Math.floor(ratio * pointCount)) : Math.round(ratio * (pointCount - 1)));
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (busy) return;
    setIndexFromClientX(event.clientX, event.currentTarget);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (busy) return;
    setDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setIndexFromClientX(event.clientX, event.currentTarget);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (busy || !pointCount) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      setIndex((previous) => {
        const anchor = previous ?? (event.key === 'ArrowRight' ? -1 : pointCount);
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        return Math.max(0, Math.min(pointCount - 1, anchor + delta));
      });
    } else if (event.key === 'Home') {
      event.preventDefault();
      setIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setIndex(pointCount - 1);
    } else if (event.key === 'Escape') {
      setIndex(null);
    }
  };

  const axisTicks = [top, bottom < 0 && top > 0 ? 0 : (top + bottom) / 2, bottom];
  const primary = series.find((entry) => !entry.previous) ?? series[0];
  const primaryValues = primary?.values.slice(0, pointCount) ?? [];
  const primaryTotal = primaryValues.reduce<number>(
    (total, value) => total + (typeof value === 'number' ? value : 0),
    0,
  );

  const readoutSentence =
    activeIndex === null || activeLabel === null
      ? ''
      : `${activeLabel}: ${visibleSeries
          .map((entry) => `${entry.label} ${formatValue(entry.values[activeIndex])}`)
          .join(', ')}`;

  const hasData = primaryValues.some((value) => value != null);
  const summary = hasData
    ? `${label}, ${pointCount} points from ${labels[0]} to ${labels[pointCount - 1]}. This period totals ${formatValue(primaryTotal)}.`
    : `${label}. No data for this period.`;

  let lastPoint = primaryValues.length - 1;
  while (lastPoint >= 0 && primaryValues[lastPoint] == null) lastPoint--;
  const xTicks = pointCount <= 2 ? labels.map((_, i) => i) : [0, Math.floor((pointCount - 1) / 2), pointCount - 1];

  const rootClassName = [
    'trend-panel machined-sheen panel relative w-full select-none rounded-[var(--r-lg)] p-4 sm:p-6',
    'transition-[background-color,box-shadow,transform,opacity] duration-[var(--dur-base)] ease-[var(--ease-out)]',
    interactiveState === 'hover'
      ? 'ring-1 ring-[var(--line-strong)]'
      : '',
    forcedState === 'active' ? 'scale-[0.997]' : '',
    isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section
      ref={surfaceRef}
      aria-labelledby={titleId}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      data-state={interactiveState}
      data-static={busy || reducedMotion || undefined}
      data-forced-state={forcedState === 'default' ? undefined : forcedState}
      style={
        forcedState === 'focus-visible'
          ? { outline: '1.5px solid var(--focus-ring)', outlineOffset: '2px' }
          : undefined
      }
      {...getRimProps({
        onPointerEnter: () => setHovered(true),
        onPointerLeave: () => {
          setHovered(false);
          setDragging(false);
        },
      })}
      className={rootClassName}
    >
      <div className="trend-header">
        <div className="min-w-0">
          <h3 id={titleId} className="text-[length:var(--t-small)] font-medium text-[var(--ink-3)]">
            {label}
          </h3>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[length:var(--t-title)] font-semibold leading-tight tracking-[-0.045em]">
              {isLoading || !hasData ? '—' : format ? format(primaryTotal) : NUMBER_FORMAT.format(primaryTotal)}
            </span>
            <span className="trend-caption text-[length:var(--t-meta)] text-[var(--ink-4)]">total</span>
          </div>
        </div>
        {hasData && (
          <div className="trend-controls flex items-center gap-2">
            {!reducedMotion && (
              <button type="button" className="btn-quiet !size-8 !px-0" aria-label="Replay chart animation" title="Replay" disabled={busy} onClick={() => setReplay((n) => n + 1)}>
                <ArrowCounterClockwise size={16} aria-hidden="true" />
              </button>
            )}
            <SegmentedControl<TrendVariant>
              ariaLabel="Drawing"
              options={VARIANTS}
              value={activeVariant}
              onChange={selectVariant}
              mono={false}
            />
          </div>
        )}
      </div>
      {isLoading ? (
        <div className="skeleton-sweep mt-6 rounded-[var(--r-sm)] bg-[var(--bg-track)]" aria-hidden="true" style={{ height: `var(--plot-height, ${plotHeight}px)` }} />
      ) : (
        <>
          <div className="plot-body mt-6 flex gap-3">
            <div className="relative w-8 shrink-0" aria-hidden="true">
              {axisTicks.map((tick) => (
                <span key={tick} className="plot-tick absolute right-0 -translate-y-1/2" style={{ top: `${toY(tick)}%` }}>
                  {formatValue(tick)}
                </span>
              ))}
            </div>
            <div
              role="group"
              aria-label={label}
              aria-roledescription="chart"
              aria-describedby={readoutId}
              tabIndex={isDisabled ? -1 : 0}
              onKeyDown={handleKeyDown}
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerDown}
              onPointerUp={(event) => { setDragging(false); focusTouchPlot(event); }}
              onPointerCancel={() => { setDragging(false); setIndex(null); }}
              onPointerLeave={({ pointerType }) => {
                if (pointerType !== 'touch') setIndex(null);
              }}
              onFocus={() => {
                if (!busy && index === null && pointCount) setIndex(pointCount - 1);
              }}
              onBlur={() => setIndex(null)}
              className="focus-ring relative min-w-0 flex-1 touch-pan-y touch-pinch-zoom cursor-crosshair rounded-[var(--r-xs)]"
              style={{ height: `var(--plot-height, ${plotHeight}px)` }}
            >
              {axisTicks.map((tick) => (
                <span key={tick} className="absolute inset-x-0 border-t border-dashed border-[var(--line)]" style={{ top: `${toY(tick)}%` }} />
              ))}
              <div
                key={`${activeVariant}-${labels[0]}-${pointCount}-${replay}`}
                data-drawing={activeVariant}
                className="plot-drawing absolute inset-0"
                aria-hidden="true"
              >
                {bars ? labels.map((_, point) => (
                  <div key={point} className="plot-slot">
                    {visibleSeries.map((entry) => {
                      const value = entry.values[point];
                      if (value == null) return null;
                      return (
                        <span
                          key={entry.label}
                          className="plot-bar"
                          data-negative={value < 0 || undefined}
                          style={{
                            height: `${Math.abs(baseline - toY(value))}%`,
                            bottom: `${100 - Math.max(toY(value), baseline)}%`,
                            backgroundColor: colorForSeries(series.indexOf(entry), entry),
                            opacity: activeIndex !== null && activeIndex !== point ? 0.32 : entry.previous ? 0.42 : 1,
                            animationDelay: `${point * 340 / pointCount}ms`,
                          }}
                        />
                      );
                    })}
                  </div>
                )) : visibleSeries.map((entry) => {
                  const n = series.indexOf(entry);
                  const color = colorForSeries(n, entry);
                  const clip = `${readoutId}-clip-${n}`;
                  const paths = chartPaths(labels.map((_, point) => {
                    const value = entry.values[point];
                    return value == null ? null : { x: toX(point), y: toY(value) };
                  }), baseline);
                  return (
                    <div className="plot-series absolute inset-0" key={entry.label}>
                      {!entry.previous && activeVariant === 'area' && (
                        <div className="plot-ink absolute inset-0" style={{ clipPath: `url(#${clip})`, color }}>
                          <span className="plot-fill" />
                          {entry === primary && <span className="plot-flare" />}
                        </div>
                      )}
                      <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                        <defs>
                          <clipPath id={clip} clipPathUnits="objectBoundingBox">
                            <path d={paths.area} transform="scale(0.01)" />
                          </clipPath>
                        </defs>
                        <path
                          d={paths.line}
                          stroke={color}
                          strokeWidth={entry.previous ? 1.4 : 2}
                          strokeDasharray={entry.previous ? '4 5' : undefined}
                          strokeOpacity={entry.previous ? 0.7 : 1}
                          strokeLinecap="round"
                          vectorEffect="non-scaling-stroke"
                          fill="none"
                        />
                      </svg>
                      {entry === primary && !reducedMotion && !busy && (
                        <span className="plot-glint absolute inset-0">
                          <svg className="h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                            <linearGradient id={`${clip}-light`} gradientUnits="userSpaceOnUse" x1="0" x2="100">
                              <stop stopColor="var(--accent)" />
                              <stop offset=".2" stopColor="var(--media-ice)" />
                              <stop offset=".44" stopColor="var(--media-rose)" />
                              <stop offset=".63" stopColor="var(--accent-on-media)" />
                              <stop offset=".86" stopColor="var(--viz-4)" />
                              <stop offset=".95" stopColor="var(--ink-on-accent)" />
                              <stop offset="1" stopColor="var(--viz-2)" />
                            </linearGradient>
                            <path d={paths.line} fill="none" stroke={`url(#${clip}-light)`}
                              strokeWidth={10} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                          </svg>
                        </span>
                      )}
                    </div>
                  );
                })}
                {!bars && activeIndex === null && lastPoint >= 0 && primary && visibleSeries.includes(primary) && (
                  <span
                    className="plot-endpoint"
                    style={{
                      left: `${toX(lastPoint)}%`,
                      top: `${toY(primaryValues[lastPoint]!)}%`,
                      color: colorForSeries(series.indexOf(primary), primary),
                    }}
                  />
                )}
              </div>

              {activeIndex !== null && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 border-l border-dashed border-[var(--ink-4)]"
                    style={{ left: `${toX(activeIndex)}%` }}
                  />
                  {!bars && visibleSeries.map((entry) => {
                    const value = entry.values[activeIndex];
                    return value == null ? null : (
                      <span key={entry.label} aria-hidden="true" className="plot-endpoint"
                        style={{ left: `${toX(activeIndex)}%`, top: `${toY(value)}%`, color: colorForSeries(series.indexOf(entry), entry) }}
                      />
                    );
                  })}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1 z-10 w-[156px] max-w-full rounded-[var(--r-sm)] bg-[var(--bg-raised)] px-3 py-2.5 text-[length:var(--t-meta)] shadow-[var(--rim-full),var(--shadow-popover)]"
                    style={{ left: `clamp(0px, ${toX(activeIndex)}% - 78px, 100% - 156px)` }}
                  >
                    <span className="mb-1 block font-medium text-[var(--ink-2)]">{activeLabel}</span>
                    {visibleSeries.map((entry) => (
                      <span key={entry.label} className="flex items-center gap-2">
                        <span className="grain-dot size-2" style={{ backgroundColor: colorForSeries(series.indexOf(entry), entry) }} />
                        <span className="truncate text-[var(--ink-3)]">{entry.label}</span>
                        <span className="ml-auto font-medium">{formatValue(entry.values[activeIndex])}</span>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className={`plot-tick mt-3 flex pl-11 ${pointCount === 1 ? 'justify-center' : 'justify-between'}`}>
            {xTicks.map((point) => <span key={point}>{labels[point]}</span>)}
          </div>
        </>
      )}

      {hasData && (
        <div className="plot-legend mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--line)] pt-3 text-[length:var(--t-meta)] text-[var(--ink-3)]">
          {series.filter((entry) => !entry.previous).map((entry) => (
            <span key={entry.label} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="grain-dot size-2" style={{ backgroundColor: colorForSeries(series.indexOf(entry), entry) }} />
              {entry.label}
            </span>
          ))}
          {canCompare && (
            <button
              type="button"
              aria-pressed={showPrevious}
              disabled={busy}
              data-forced-state={forcedState === 'focus-visible' ? 'focus-visible' : undefined}
              onClick={() => setShowPrevious((previous) => !previous)}
              className="focus-ring inline-flex min-h-7 items-center gap-2 rounded-[var(--r-xs)] px-1 hover:text-[var(--ink-1)] aria-[pressed=false]:text-[var(--ink-4)] disabled:opacity-[var(--opacity-disabled)]"
            >
              {showPrevious
                ? <span aria-hidden="true" className="w-4 border-t-2 border-dashed border-current" />
                : <EyeSlash size={16} aria-hidden="true" />}
              {comparisons.length === 1 ? comparisons[0].label : 'Last period'}
            </button>
          )}
        </div>
      )}
      <span id={readoutId} role="status" aria-live="polite" className="sr-only">
        {readoutSentence}
      </span>
      <span className="sr-only">{summary}</span>
    </section>
  );
}
