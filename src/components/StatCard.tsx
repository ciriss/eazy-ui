import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { chartPaths, focusTouchPlot } from '../utils/chart';
import { useForcedState } from '../context/ForcedStateContext';
import { ArrowDownRight, ArrowUpRight, Minus } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

/**
 * StatCard — one number, how it moved, and the daily trace behind it.
 *
 * A caption, a tabular
 * number that rolls when the window changes, one delta signal and a hand-drawn
 * sparkline with a pointer/keyboard readout. The indigo accent appears
 * only as the trace: the latest point and the crosshair.
 */

export interface StatCardRange {
  id: string;
  /** Short label for the range switch, for example `7d`. */
  label: string;
  /** Large value shown for the range; rolls when the range changes. */
  value: number;
  /** Per-step values, oldest to newest. */
  series: number[];
  /** Per-step labels for the readout and the axis ends, oldest to newest. */
  points?: string[];
  /** Same measure over the previous period. When present, the delta compares
      `value` against it instead of the first point of the series. */
  previous?: number;
  /** Caption next to the delta when `previous` is set, for example `vs last month`. */
  comparison?: string;
}

export interface StatCardProps {
  /** What the number is, for example `First-token latency`. */
  label: string;
  /** Unit shown after the number, for example `ms`. */
  unit?: string;
  ranges: StatCardRange[];
  /** Controlled range id. */
  range?: string;
  onRangeChange?: (id: string) => void;
  /** When true a fall is good news (latency, error rate). */
  lowerIsBetter?: boolean;
  /** Formats the large value and the readout; defaults to a grouped integer. */
  format?: (value: number) => string;
  /** Quiet provenance line in the card foot. */
  source?: string;
}

const NUMBER_FORMAT = new Intl.NumberFormat('en-US');

function percentChange(series: number[]): number {
  const first = series[0];
  const last = series[series.length - 1];
  if (!Number.isFinite(first) || !first || !Number.isFinite(last)) return 0;
  return Number((((last - first) / Math.abs(first)) * 100).toFixed(1));
}

/** Drawing box of the sparkline. */
const SPARK_HEIGHT = 64;
const SPARK_PAD = 4;

function sparkGeometry(series: number[]) {
  if (series.length === 0) {
    return { min: 0, max: 0, coords: [] as Array<{ x: number; y: number }>, line: '', area: '' };
  }
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const coords = series.map((value, index) => ({
    x: series.length === 1 ? 50 : (index / (series.length - 1)) * 100,
    y: SPARK_PAD + (1 - (value - min) / span) * (SPARK_HEIGHT - SPARK_PAD * 2),
  }));
  return { min, max, coords, ...chartPaths(coords, SPARK_HEIGHT) };
}

/** Rolls toward `target` in 240ms with the shared easing curve. */
function useRollingNumber(target: number, animate: boolean): number {
  const [display, setDisplay] = useState(animate ? 0 : target);
  const fromRef = useRef(animate ? 0 : target);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!animate) {
      fromRef.current = target;
      setDisplay(target);
      return undefined;
    }
    const from = fromRef.current;
    const delta = target - from;
    if (Math.abs(delta) < 0.5) {
      fromRef.current = target;
      setDisplay(target);
      return undefined;
    }
    const startedAt = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / 240);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(from + delta * eased);
      if (progress < 1) {
        frameRef.current = window.requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };
    frameRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      fromRef.current = target;
    };
  }, [animate, target]);

  return display;
}

interface RangeSwitchProps {
  options: Array<{ id: string; label: string }>;
  value: string;
  disabled: boolean;
  onChange: (id: string) => void;
}

function RangeSwitch({ options, value, disabled, onChange }: RangeSwitchProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const checkedIndex = Math.max(
    0,
    options.findIndex((option) => option.id === value),
  );

  const move = (delta: number) => {
    if (disabled || options.length === 0) return;
    const nextIndex = (checkedIndex + delta + options.length) % options.length;
    onChange(options[nextIndex].id);
    buttonRefs.current[nextIndex]?.focus();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      buttonRefs.current[0]?.focus();
      onChange(options[0].id);
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = options.length - 1;
      buttonRefs.current[last]?.focus();
      onChange(options[last].id);
    }
  };

  return (
    <div className="seg shrink-0" role="radiogroup" aria-label="Window" onKeyDown={onKeyDown}>
      {options.map((option, index) => {
        const checked = option.id === value;
        return (
          <button
            key={option.id}
            ref={(element) => {
              buttonRefs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.id)}
            className={`seg-item focus-ring ${
              checked
                ? 'bg-[var(--bg-raised)] text-[var(--ink-1)] shadow-[var(--rim-top),var(--shadow-thumb)]'
                : ''
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function StatCard({
  label,
  unit = '',
  ranges,
  range,
  onRangeChange,
  lowerIsBetter = true,
  format,
  source,
}: StatCardProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const titleId = useId();
  const readoutId = useId();
  const gradientId = `stat-spark-${readoutId.replace(/:/g, '')}`;

  const [internalRange, setInternalRange] = useState(ranges[0]?.id ?? '7d');
  const [activePoint, setActivePoint] = useState<number | null>(null);
  const [hovered, setHovered] = useState(false);

  const activeId = range ?? internalRange;
  const activeRange = ranges.find((candidate) => candidate.id === activeId) ?? ranges[0];
  const series = activeRange?.series ?? [];
  const points = activeRange?.points ?? [];
  const geometry = sparkGeometry(series);

  const isLoading = forcedState === 'loading';
  const isDisabled = forcedState === 'disabled';
  const busy = isLoading || isDisabled;
  const interactiveState = forcedState !== 'default' ? forcedState : hovered ? 'hover' : 'default';

  const rollingValue = useRollingNumber(activeRange?.value ?? 0, !reducedMotion && !busy);
  const { ref: surfaceRef, getRimProps } = useMachinedRim<HTMLElement>({ disabled: busy });

  const pinnedPoint = forcedState === 'hover' || forcedState === 'active' ? series.length - 1 : null;
  const readoutIndex = busy ? null : (activePoint ?? pinnedPoint);
  const readoutPoint = readoutIndex === null ? undefined : series[readoutIndex];
  const readoutLabel = readoutIndex === null ? undefined : points[readoutIndex];

  const formatValue = (value: number) =>
    format ? format(value) : NUMBER_FORMAT.format(Math.round(value));

  const change = activeRange
    ? activeRange.previous !== undefined && activeRange.previous > 0
      ? Number((((activeRange.value - activeRange.previous) / activeRange.previous) * 100).toFixed(1))
      : percentChange(activeRange.series)
    : 0;
  const improving = lowerIsBetter ? change <= 0 : change >= 0;
  const flat = change === 0;
  const DeltaIcon = flat ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  const deltaTone = busy
    ? 'var(--ink-4)'
    : flat
      ? 'var(--ink-3)'
      : improving
        ? 'var(--success-ink)'
        : 'var(--danger-ink)';

  const selectRange = (id: string) => {
    if (busy) return;
    setActivePoint(null);
    if (range === undefined) setInternalRange(id);
    onRangeChange?.(id);
  };

  const handleChartKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (busy || series.length === 0) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      setActivePoint((previous) => {
        const anchor = previous ?? (event.key === 'ArrowRight' ? -1 : series.length);
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        return Math.max(0, Math.min(series.length - 1, anchor + delta));
      });
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActivePoint(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActivePoint(series.length - 1);
    } else if (event.key === 'Escape') {
      setActivePoint(null);
    }
  };

  const handleChartPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (busy || series.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    setActivePoint(Math.round(ratio * (series.length - 1)));
  };

  const readoutText =
    readoutPoint !== undefined && readoutLabel
      ? `${readoutLabel} · ${formatValue(readoutPoint)}${unit ? ` ${unit}` : ''}`
      : `${formatValue(geometry.min)}–${formatValue(geometry.max)}${unit ? ` ${unit}` : ''}`;

  const rootClassName = [
    'stat-panel machined-sheen panel relative w-full select-none rounded-[var(--r-lg)] p-4 sm:p-5',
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
      aria-describedby={readoutId}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      data-state={interactiveState}
      data-forced-state={forcedState === 'default' ? undefined : forcedState}
      style={
        forcedState === 'focus-visible'
          ? { outline: '1.5px solid var(--focus-ring)', outlineOffset: '2px' }
          : undefined
      }
      {...getRimProps({
        onPointerEnter: () => setHovered(true),
        onPointerLeave: ({ pointerType }) => {
          setHovered(false);
          if (pointerType !== 'touch' && forcedState === 'default') setActivePoint(null);
        },
      })}
      className={rootClassName}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          id={titleId}
          className="min-w-0 pt-1 text-[length:var(--t-small)] font-medium text-[var(--ink-3)]"
        >
          {label}
        </span>
        {ranges.length > 1 && (range === undefined || Boolean(onRangeChange)) ? (
          <RangeSwitch
            options={ranges.map((candidate) => ({ id: candidate.id, label: candidate.label }))}
            value={activeId}
            disabled={busy}
            onChange={selectRange}
          />
        ) : null}
      </div>

      {isLoading ? (
        <div className="mt-5 flex flex-col gap-3" aria-hidden="true">
          <span className="skeleton-sweep block h-[34px] w-[142px] rounded-[var(--r-xs)] bg-[var(--bg-track)]" />
          <span className="skeleton-sweep block h-[14px] w-[196px] rounded-[4px] bg-[var(--bg-track)]" />
        </div>
      ) : (
        <>
          <div className="stat-value mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="text-[length:var(--t-display)] font-semibold leading-none tracking-[-0.045em] tabular-nums text-[var(--ink-1)]">
              {formatValue(rollingValue)}
            </span>
            <span className="font-mono text-[length:var(--t-small)] leading-none text-[var(--ink-3)]">
              {unit}
            </span>
          </div>

          {series.length > 1 ? (
            <div className="stat-delta mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span
                className="inline-flex items-center gap-1 rounded-[var(--r-xs)] bg-[color-mix(in_srgb,currentColor_10%,transparent)] px-2 py-0.5 text-[length:var(--t-meta)] font-medium tabular-nums"
                style={{ color: deltaTone }}
              >
                <DeltaIcon size={12} weight="bold" aria-hidden="true" />
                {Math.abs(change).toFixed(1)}%
              </span>
              {activeRange?.previous !== undefined ? (
                <span className="text-[length:var(--t-meta)] text-[var(--ink-4)]">
                  {activeRange.comparison ?? 'vs prior period'}
                </span>
              ) : points.length > 1 ? (
                <span className="text-[length:var(--t-meta)] text-[var(--ink-4)]">
                  {`${points[0]} – ${points[points.length - 1]}`}
                </span>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      <div className="stat-spark mt-4">
        <div className="stat-range flex items-baseline justify-between gap-4" data-inspecting={readoutIndex !== null || undefined}>
          <span className="text-[length:var(--t-meta)] font-medium text-[var(--ink-4)]">
            Range
          </span>
          <span
            id={readoutId}
            aria-live="polite"
            className="min-w-0 truncate font-mono text-[length:var(--t-micro)] tabular-nums text-[var(--ink-2)]"
          >
            {isLoading ? 'Loading' : readoutText}
          </span>
        </div>

        {isLoading ? (
          <div
            aria-hidden="true"
            className="skeleton-sweep mt-3 h-16 rounded-[var(--r-xs)] bg-[var(--bg-track)] opacity-70"
          />
        ) : (
          <>
            <div
              role="group"
              aria-label={`${label} trend`}
              aria-describedby={readoutId}
              tabIndex={isDisabled ? -1 : 0}
              onKeyDown={handleChartKeyDown}
              onPointerMove={handleChartPointer}
              onPointerDown={handleChartPointer}
              onPointerUp={focusTouchPlot}
              onPointerCancel={() => setActivePoint(null)}
              onFocus={() => {
                if (!busy && activePoint === null) setActivePoint(series.length - 1);
              }}
              onBlur={() => {
                if (forcedState === 'default') setActivePoint(null);
              }}
              className="focus-ring relative mt-2 h-16 touch-pan-y touch-pinch-zoom cursor-crosshair rounded-[var(--r-xs)]"
            >
              <svg
                aria-hidden="true"
                key={`fill-${activeId}`} className="plot-series stat-fill absolute inset-0 h-full w-full"
                viewBox={`0 0 100 ${SPARK_HEIGHT}`}
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--spark-color,var(--viz-5))" stopOpacity="0.64" />
                    <stop offset="100%" stopColor="var(--spark-color,var(--accent))" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={geometry.area} fill={`url(#${gradientId})`} />
              </svg>
              <svg
                aria-hidden="true"
                key={activeId} className="plot-series block h-full w-full overflow-visible"
                viewBox={`0 0 100 ${SPARK_HEIGHT}`}
                preserveAspectRatio="none"
              >
                <line
                  x1="0"
                  x2="100"
                  y1={SPARK_HEIGHT - 0.5}
                  y2={SPARK_HEIGHT - 0.5}
                  stroke="var(--line-strong)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
                {readoutIndex !== null && geometry.coords[readoutIndex] ? (
                  <line
                    x1={geometry.coords[readoutIndex].x}
                    x2={geometry.coords[readoutIndex].x}
                    y1="0"
                    y2={SPARK_HEIGHT}
                    stroke="var(--accent)"
                    strokeOpacity="0.72"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null}
                <path
                  d={geometry.line}
                  fill="none"
                  stroke="var(--spark-color,var(--viz-5))"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              {geometry.coords.length > 0 ? (
                <span
                  aria-hidden="true"
                  className="plot-endpoint text-[var(--spark-color,var(--viz-5))]"
                  style={{
                    left: `${geometry.coords[geometry.coords.length - 1].x}%`,
                    top: `${(geometry.coords[geometry.coords.length - 1].y / SPARK_HEIGHT) * 100}%`,
                  }}
                />
              ) : null}
              {readoutIndex !== null && geometry.coords[readoutIndex] ? (
                <span
                  aria-hidden="true"
                  className="grain-dot pointer-events-none absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 bg-[var(--bg-panel)]"
                  style={{
                    left: `${geometry.coords[readoutIndex].x}%`,
                    top: `${(geometry.coords[readoutIndex].y / SPARK_HEIGHT) * 100}%`,
                    boxShadow: '0 0 0 1.5px var(--accent)',
                  }}
                />
              ) : null}
            </div>

            {points.length > 1 ? (
              <div className="stat-bounds mt-1.5 flex items-center justify-between gap-3 font-mono text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]">
                <span>{points[0]}</span>
                <span>{points[points.length - 1]}</span>
              </div>
            ) : null}
          </>
        )}
      </div>

      {source ? (
        <div className="stat-source mt-4 border-t border-[var(--line)] pt-3 text-[length:var(--t-meta)] text-[var(--ink-4)]">
          {source}
        </div>
      ) : null}
    </section>
  );
}
