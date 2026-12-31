import {
  useId,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { ArrowUpRight } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { SegmentedControl } from './SegmentedControl';
import { useMachinedRim } from '../hooks/useTactilePhysics';
import { focusTouchPlot } from '../utils/chart';

/**
 * UsageMeter — plan credits as a linked ring, stacked bar, daily trace and limits
 * in plain numbers.
 *
 * The stacked bar is a real stepper: hover a part (or arrow through it from the
 * keyboard) and the legend and readout follow. Everything below the bar is
 * measured against the same plan, so "82% used" is never a second opinion.
 */

export type UsageLevel = 'ok' | 'warn' | 'limit';

export interface UsageCategory {
  label: string;
  value: number;
  /** Optional series token override; defaults to the viz palette order. */
  color?: string;
}

export interface UsageLimit {
  label: string;
  used: number;
  /** Leave out (or null) for an unlimited limit. */
  total?: number | null;
  unit?: string;
  decimals?: number;
}

export interface UsageDay {
  label: string;
  /** Null marks a day still to come; it is drawn as a flat stub. */
  value: number | null;
}

export interface UsagePeriodOption {
  id: string;
  label: string;
}

export interface UsageMeterProps {
  /** Card title, usually the workspace name. */
  title?: string;
  /** Plan name shown in front of the reset line. */
  plan?: string;
  /** Credits included in the plan. */
  total: number;
  used: UsageCategory[];
  limits?: Array<{ label: string; used: number; total?: number | null; unit?: string; decimals?: number }>;
  daily?: Array<{ label: string; value: number | null }>;
  /** Show the selector when multiple periods have an onPeriodChange handler. */
  periods?: Array<{ id: string; label: string }>;
  /** Controlled period id. */
  period?: string;
  onPeriodChange?: (id: string) => void;
  /** Quiet reset line under the plan name. */
  resetLabel?: string;
  /** Share (0–1) from which the meter and copy warn. */
  warnAt?: number;
  unit?: string;
  onAction?: (level: 'ok' | 'warn' | 'limit') => void;
}

const NUMBER_FORMAT = new Intl.NumberFormat('en-US');
const VIZ_COLORS = [
  'var(--accent)',
  'var(--viz-4)',
  'var(--viz-1)',
  'var(--viz-2)',
  'var(--viz-3)',
];

function formatNumber(value: number): string {
  return NUMBER_FORMAT.format(Math.round(value));
}

function formatLimitValue(limit: UsageLimit, value: number): string {
  const decimals = limit.decimals ?? 0;
  return decimals > 0 ? value.toFixed(decimals) : formatNumber(value);
}

export function UsageMeter({
  title,
  plan,
  total,
  used,
  limits = [],
  daily = [],
  periods = [],
  period,
  onPeriodChange,
  resetLabel,
  warnAt = 0.8,
  unit = 'credits',
  onAction,
}: UsageMeterProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const titleId = useId();
  const readoutId = useId();
  const dayId = useId();

  const [internalPeriod, setInternalPeriod] = useState(periods[0]?.id ?? 'month');
  const [pinned, setPinned] = useState<number | null>(null);
  const [hoveredPart, setHoveredPart] = useState<number | null>(null);
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const [cardHovered, setCardHovered] = useState(false);

  const activePeriod = period ?? internalPeriod;
  const isLoading = forcedState === 'loading';
  const isDisabled = forcedState === 'disabled';
  const busy = isLoading || isDisabled;
  const interactiveState = forcedState !== 'default' ? forcedState : cardHovered ? 'hover' : 'default';

  const { ref: surfaceRef, getRimProps } = useMachinedRim<HTMLElement>({ disabled: busy });

  const usedTotal = used.reduce((sum, entry) => sum + entry.value, 0);
  // Scale the drawing to fit an overrun without inflating the plan allowance.
  const scaleTotal = Math.max(total, usedTotal) || 1;
  const ratio = total > 0 ? usedTotal / total : null;
  const percent = ratio === null ? '—' : `${Math.round(ratio * 100)}%`;
  const level: UsageLevel = usedTotal >= total ? 'limit' : (ratio ?? 0) >= warnAt ? 'warn' : 'ok';
  const remaining = Math.max(0, total - usedTotal);

  const activePartIndex =
    busy ? null : (hoveredPart ?? (forcedState === 'hover' ? 0 : null) ?? pinned);
  const activePart = activePartIndex === null ? undefined : used[activePartIndex];

  const share = (value: number) => usedTotal > 0 ? Math.round((value / usedTotal) * 100) : 0;
  let offset = 0;
  const segments = used.map((entry, index) => {
    const length = (entry.value / scaleTotal) * 100;
    const start = offset;
    offset += length;
    return { ...entry, length, start, color: entry.color ?? VIZ_COLORS[index % VIZ_COLORS.length] };
  });

  const selectPeriod = (id: string) => {
    if (busy) return;
    setPinned(null);
    setHoveredPart(null);
    setActiveDay(null);
    if (period === undefined) setInternalPeriod(id);
    onPeriodChange?.(id);
  };

  const handleBarKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (busy || used.length === 0) return;
    setHoveredPart(null);
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      setPinned((previous) => {
        const next = previous === null ? 0 : (previous + 1) % used.length;
        return next;
      });
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      setPinned((previous) => {
        const next = previous === null ? used.length - 1 : (previous - 1 + used.length) % used.length;
        return next;
      });
    } else if (event.key === 'Home') {
      event.preventDefault();
      setPinned(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setPinned(used.length - 1);
    } else if (event.key === 'Escape') {
      setPinned(null);
    }
  };

  const handleBarPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (busy || usedTotal <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const x = 100 * (event.clientX - rect.left) / rect.width;
    const part = segments.findIndex(({ start, length }) => length > 0 && x >= start && x <= start + length);
    const index = part === -1 ? null : part;
    setHoveredPart(index);
    if (event.type === 'pointerdown') setPinned(index);
  };

  const dailyValues = daily
    .map((day) => day.value)
    .filter((value): value is number => typeof value === 'number');
  const dailyMax = Math.max(1, ...dailyValues);
  const completedDays = dailyValues.length;
  const dailyTotal = dailyValues.reduce((sum, value) => sum + value, 0);

  const setDayFromClientX = (clientX: number, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || daily.length === 0) return;
    const ratioAtPointer = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setActiveDay(Math.min(daily.length - 1, Math.floor(ratioAtPointer * daily.length)));
  };

  const handleDailyKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (busy || daily.length === 0) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveDay((previous) =>
        previous === null ? 0 : Math.min(daily.length - 1, previous + 1),
      );
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveDay((previous) =>
        previous === null ? daily.length - 1 : Math.max(0, previous - 1),
      );
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveDay(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveDay(daily.length - 1);
    } else if (event.key === 'Escape') {
      setActiveDay(null);
    }
  };

  const activeReadout = activePart
    ? `${activePart.label} · ${formatNumber(activePart.value)} ${unit} · ${share(activePart.value)}%`
    : `${used.length} categories`;
  const focusedDay = activeDay === null ? undefined : daily[activeDay];
  const dayReadout = focusedDay
    ? `${focusedDay.label} · ${focusedDay.value === null ? 'not yet' : `${formatNumber(focusedDay.value)} ${unit}`}`
    : `${completedDays} days · ${formatNumber(dailyTotal)} ${unit}`;

  const meterPercentText =
    level === 'limit'
      ? usedTotal > total ? 'Over the plan limit' : 'At the plan limit'
      : level === 'warn'
        ? 'Near the plan limit'
        : 'Within the plan';

  const levelInk =
    level === 'limit' ? 'var(--danger)' : level === 'warn' ? 'var(--warning)' : 'var(--ink-3)';
  const rootClassName = [
    'usage-panel machined-sheen panel relative w-full select-none rounded-[var(--r-lg)] p-4 sm:p-6',
    'transition-[background-color,box-shadow,transform,opacity] duration-[var(--dur-base)] ease-[var(--ease-out)]',
    interactiveState === 'hover'
      ? 'bg-[var(--bg-surface)] shadow-[var(--rim-full),var(--shadow-2)]'
      : '',
    forcedState === 'active' ? 'scale-[0.997]' : '',
    isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const segmentTransition = reducedMotion
    ? ''
    : 'transition-[width,opacity] duration-[var(--dur-base)] ease-[var(--ease-out)]';

  return (
    <section
      ref={surfaceRef}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : `${unit} usage`}
      data-static={busy || reducedMotion || undefined}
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
        onPointerEnter: () => setCardHovered(true),
        onPointerLeave: () => {
          setCardHovered(false);
          setHoveredPart(null);
        },
      })}
      className={rootClassName}
    >
      <div className="usage-header flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3
            id={titleId}
            className="m-0 text-[length:var(--t-body)] font-medium leading-snug tracking-[-0.01em] text-[var(--ink-1)]"
          >
            {title}
          </h3>
          {plan || resetLabel ? (
            <p className="m-0 mt-0.5 font-mono text-[length:var(--t-micro)] tracking-[0.02em] text-[var(--ink-4)]">
              {plan}
              {plan && resetLabel ? <span aria-hidden="true"> · </span> : null}
              {resetLabel}
            </p>
          ) : null}
        </div>
        {periods.length > 1 && onPeriodChange ? (
          <div className="-m-1 max-w-full overflow-x-auto p-1">
            <SegmentedControl
              ariaLabel="Billing period"
              options={periods.map(({ id, label }) => ({ value: id, label }))}
              value={activePeriod}
              mono={false}
              size="sm"
              onChange={selectPeriod}
            />
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="mt-4 flex flex-col gap-3" aria-hidden="true">
          <span className="skeleton-sweep block h-[28px] w-[188px] rounded-[5px] bg-[var(--bg-track)]" />
          <span className="skeleton-sweep block h-[10px] w-full rounded-[3px] bg-[var(--bg-track)]" />
          <span className="skeleton-sweep block h-[30px] w-full rounded-[5px] bg-[var(--bg-track)]" />
        </div>
      ) : (
        <>
          <div className="usage-summary">
            <div className="usage-dial">
              <div key={activePeriod} className="usage-sweep" aria-hidden="true">
                <svg viewBox="0 0 100 100" fill="none" strokeWidth="17">
                  <circle cx="50" cy="50" r="41.5" stroke="var(--bg-track)" />
                  {segments.map(({ label, length, start, color }, index) => {
                    if (length <= 0) return null;
                    const gap = length === 100 ? 0 : Math.min(0.65, length / 4);
                    return (
                      <circle
                        key={label}
                        cx="50" cy="50" r="41.5" pathLength="100"
                        stroke={color}
                        strokeDasharray={`${length - gap} 100`}
                        strokeDashoffset={-start - gap / 2}
                        opacity={activePart && activePartIndex !== index ? 0.28 : 1}
                        onPointerDown={() => setPinned((previous) => previous === index ? null : index)}
                        onPointerEnter={() => setHoveredPart(index)}
                        onPointerLeave={() => setHoveredPart(null)}
                      />
                    );
                  })}
                </svg>
              </div>
              <strong>{activePart ? `${share(activePart.value)}%` : percent}</strong>
              <span>{activePart ? 'of usage' : 'used'}</span>
            </div>
            <div className="usage-legend">
              {segments.map(({ label, value, color }, index) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={pinned === index}
                  data-highlight={activePartIndex === index || undefined}
                  disabled={busy}
                  onClick={() => setPinned((previous) => previous === index ? null : index)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setPinned(null);
                      setHoveredPart(null);
                    }
                  }}
                  onPointerEnter={() => setHoveredPart(index)}
                  onPointerLeave={() => setHoveredPart(null)}
                  onFocus={() => setHoveredPart(index)}
                  onBlur={() => setHoveredPart(null)}
                  className="tactile-press focus-ring"
                >
                  <span className="grain-dot size-2" aria-hidden="true" style={{ backgroundColor: color }} />
                  <span className="truncate">{label}</span>{' '}
                  <span className="ml-auto font-medium tabular-nums text-[var(--ink-1)]">{formatNumber(value)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="usage-budget">
            <div className="flex flex-wrap items-baseline gap-x-1.5 text-[length:var(--t-meta)] text-[var(--ink-3)]">
              <span className="text-[length:var(--t-subtitle)] font-semibold tracking-[-0.035em] tabular-nums text-[var(--ink-1)]">
                {formatNumber(usedTotal)}
              </span>
              <span>of {formatNumber(total)} {unit}</span>
              <span id={readoutId} aria-live="polite" className={activePart ? 'usage-readout ml-auto tabular-nums' : 'sr-only'}>
                {activeReadout}
              </span>
            </div>
            <div className="relative">
              <div
                role="group"
                aria-label={`${unit} by category`}
                aria-describedby={readoutId}
                tabIndex={busy || used.length === 0 ? -1 : 0}
                onKeyDown={handleBarKeyDown}
                onPointerDown={handleBarPointer}
                onPointerMove={handleBarPointer}
                onPointerLeave={() => setHoveredPart(null)}
                onFocus={() => {
                  if (!busy && pinned === null && used.length) setPinned(0);
                }}
                onBlur={() => setPinned(null)}
                className="usage-track focus-ring flex w-full items-center rounded-[3px]"
              >
                {segments.map((entry, index) => {
                  const dimmed = activePartIndex !== null && activePartIndex !== index;
                  return (
                    <span
                      key={entry.label}
                      aria-hidden="true"
                      className={`fill-grain block h-2 ${segmentTransition}`}
                      style={{
                        width: `${entry.length}%`,
                        backgroundColor: entry.color,
                        opacity: dimmed ? 0.38 : 1,
                      }}
                    />
                  );
                })}
              </div>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1.5 h-3 w-px bg-[var(--ink-1)]"
                style={{ left: `${Math.min(100, Math.max(0, warnAt * total / scaleTotal * 100))}%` }}
              />
            </div>
          </div>

          {daily.length > 0 ? (
            <div className="mt-4 border-t border-[var(--line)] pt-3">
              <div className="mb-2 flex items-baseline justify-between gap-4">
                <span className="text-[length:var(--t-small)] font-medium text-[var(--ink-2)]">
                  Daily usage
                </span>
                <span id={dayId} aria-live="polite" className="min-w-0 truncate text-[length:var(--t-meta)] tabular-nums text-[var(--ink-2)]">
                  {dayReadout}
                </span>
              </div>

              <div
                role="group"
                aria-label={`Daily ${unit}`}
                aria-describedby={dayId}
                tabIndex={isDisabled ? -1 : 0}
                onKeyDown={handleDailyKeyDown}
                onPointerMove={(event) => setDayFromClientX(event.clientX, event.currentTarget)}
                onPointerDown={(event) => setDayFromClientX(event.clientX, event.currentTarget)}
                onPointerUp={focusTouchPlot}
                onPointerCancel={() => setActiveDay(null)}
                onPointerLeave={({ pointerType }) => {
                  if (pointerType !== 'touch' && forcedState === 'default') setActiveDay(null);
                }}
                onFocus={() => {
                  if (!busy && activeDay === null) setActiveDay(daily.length - 1);
                }}
                onBlur={() => {
                  if (forcedState === 'default') setActiveDay(null);
                }}
                className="focus-ring flex h-11 w-full touch-pan-y touch-pinch-zoom items-end gap-[2px] rounded-[5px]"
              >
                {daily.map((day, index) => {
                  const value = day.value;
                  const isFuture = value === null;
                  const isActive = activeDay === index;
                  const barHeight = value === null ? 2 : Math.max(4, (value / dailyMax) * 100);
                  return (
                    <span
                      key={`${day.label}-${index}`}
                      aria-hidden="true"
                      className={`min-w-0 flex-1 rounded-t-[3px] ${
                        reducedMotion
                          ? ''
                          : 'transition-[height,background-color] duration-[var(--dur-base)] ease-[var(--ease-out)]'
                      }`}
                      style={{
                        height: isFuture ? '2px' : `${barHeight}%`,
                        backgroundColor: isFuture
                          ? 'var(--line-strong)'
                          : isActive
                            ? 'var(--accent)'
                            : 'var(--viz-5)',
                        opacity: isFuture ? 1 : isActive ? 1 : 0.62,
                      }}
                    />
                  );
                })}
              </div>

              <div className="mt-1 flex justify-between text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)]">
                <span>{daily[0]?.label ?? ''}</span>
                <span>{daily[daily.length - 1]?.label ?? ''}</span>
              </div>
            </div>
          ) : null}

          {limits.length > 0 ? (
            <div className="mt-4 border-t border-[var(--line)] pt-3">
              <div className="mb-2 flex items-baseline justify-between gap-4">
                <span className="text-[length:var(--t-small)] font-medium text-[var(--ink-2)]">
                  Plan limits
                </span>
                <span className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)]">
                  {formatNumber(remaining)} {unit} left
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {limits.map((limit) => {
                  const unlimited = limit.total === null || limit.total === undefined;
                  const limitRatio = unlimited ? 0 : limit.used / Math.max(1, limit.total ?? 1);
                  const limitPercent = Math.min(100, Math.round(limitRatio * 100));
                  const tone =
                    limitRatio >= 1
                      ? 'var(--danger)'
                      : limitRatio >= warnAt
                        ? 'var(--warning)'
                        : 'var(--ink-2)';
                  return (
                    <div key={limit.label}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[length:var(--t-meta)] text-[var(--ink-3)]">
                          {limit.label}
                        </span>
                        <span className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-2)]">
                          {formatLimitValue(limit, limit.used)}
                          <span className="text-[var(--ink-4)]">
                            {' / '}
                            {unlimited ? '∞' : formatLimitValue(limit, limit.total ?? 0)}
                            {limit.unit ? ` ${limit.unit}` : ''}
                          </span>
                        </span>
                      </div>
                      <div
                        role="meter"
                        aria-label={limit.label}
                        aria-valuemin={0}
                        aria-valuemax={unlimited ? Math.max(1, limit.used) : limit.total ?? undefined}
                        aria-valuenow={Math.min(limit.used, limit.total ?? limit.used)}
                        aria-valuetext={
                          unlimited
                            ? `${formatLimitValue(limit, limit.used)}${limit.unit ? ` ${limit.unit}` : ''}, unlimited`
                            : `${formatLimitValue(limit, limit.used)} of ${formatLimitValue(limit, limit.total ?? 0)}${limit.unit ? ` ${limit.unit}` : ''}`
                        }
                        className="mt-1.5 h-1 w-full overflow-hidden rounded-[2px] bg-[var(--bg-track)]"
                      >
                        <span
                          className={`fill-grain block h-full rounded-[2px] ${segmentTransition}`}
                          style={{
                            width: unlimited ? '100%' : `${limitPercent}%`,
                            backgroundColor: unlimited ? 'transparent' : tone,
                            backgroundImage: unlimited
                              ? 'repeating-linear-gradient(90deg, var(--line-strong) 0 2px, transparent 2px 4px)'
                              : undefined,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </>
      )}

      <div className="usage-status mt-4 flex items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden="true"
            className="grain-dot inline-block h-[6px] w-[6px]"
            style={{ backgroundColor: levelInk }}
          />
          <span className="text-[length:var(--t-meta)] text-[var(--ink-3)]">
            {isLoading ? 'Reading usage' : meterPercentText}
          </span>
        </span>
        {onAction ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction(level)}
            className={`focus-ring tactile-press shrink-0 ${
              level === 'ok' ? 'btn-quiet !h-7 !rounded-[7px]' : 'btn !h-7 !gap-1.5 primary-action !rounded-[7px] !px-2.5'
            }`}
          >
            <span>{level === 'ok' ? 'Upgrade' : 'Add credits'}</span>
            {level !== 'ok' ? <ArrowUpRight size={12} weight="bold" aria-hidden="true" /> : null}
          </button>
        ) : null}
      </div>

      <span role="status" aria-live="polite" className="sr-only">
        {isLoading
          ? ''
          : `${formatNumber(usedTotal)} of ${formatNumber(total)} ${unit} used. ${meterPercentText}. ${formatNumber(remaining)} ${unit} left.`}
      </span>
    </section>
  );
}
