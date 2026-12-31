import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { advanceStep } from '../utils/step';
import { useForcedState } from '../context/ForcedStateContext';
import { animate, motion, useMotionValue, useSpring, useTransform, useVelocity, type MotionStyle } from 'motion/react';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { computeMagneticDetent, computeRubberBand } from '../hooks/useTactilePhysics';

export interface PrecisionSliderProps {
  label: string;
  min: number;
  max: number;
  step?: number;
  value?: number;
  defaultValue?: number;
  unit?: string;
  decimals?: number;
  ticks?: Array<{ value: number; label?: string }>;
  onChange?: (value: number) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function roundToStep(v: number, min: number, step: number): number {
  const steps = Math.round((v - min) / step);
  return Number((min + steps * step).toFixed(6));
}

export function PrecisionSlider({
  label,
  min,
  max,
  step: increment = 1,
  value,
  defaultValue = min,
  unit = '',
  decimals,
  ticks = [],
  onChange,
}: PrecisionSliderProps) {
  const forcedState = useForcedState();
  const sliderId = useId();
  const reducedMotion = useStudioReducedMotion();
  const step = Number.isFinite(increment) && increment > 0 ? increment : 1;
  const sliderRef = useRef<HTMLDivElement>(null);
  const dragRectRef = useRef<DOMRect | null>(null);

  const [internalValue, setInternalValue] = useState(() => clamp(defaultValue, min, max));
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const current = clamp(value ?? internalValue, min, max);
  const span = Math.max(1e-6, max - min);
  const snapTolerance = ticks.length > 0 ? span * 0.03 : 0;
  const ratio = (current - min) / span;
  const engaged = dragging || simulateActive;
  const highlighted = hovered || simulateHover || engaged;

  const tickValues = useMemo(() => ticks.map((tick) => tick.value), [ticks]);
  // A label at either endpoint uses its full width on the inside of the rail.
  const labelSpace = tickValues.slice(1).reduce((space, tick, i) => {
    const previous = tickValues[i];
    const widths = (previous === min ? 1 : 0.5) + (tick === max ? 1 : 0.5);
    return Math.min(space, (tick - previous) / widths);
  }, span);
  // Thin dense ranges by a whole number of steps. Every mark is a reachable value.
  const stride = step * Math.max(1, Math.ceil(span / step / 32));
  const minorCount = Math.max(0, Math.ceil(span / stride) - 1);

  const position = useMotionValue(ratio);
  const railStretch = useSpring(0, { stiffness: 500, damping: 30, mass: 0.6 });
  const velocity = useVelocity(position);
  const intensity = useTransform(velocity, (speed) => Math.min(1, Math.abs(speed) * 1.6));
  const energy = useSpring(intensity, { stiffness: 460, damping: 32, mass: 0.6 });
  const drift = useTransform(energy, [0, 1], [0, -9]);
  const fillWidth = useTransform(position, (r) => `${clamp(r, 0, 1) * 100}%`);

  useEffect(() => {
    if (reducedMotion) {
      position.jump(ratio);
      railStretch.jump(0);
    } else if (!dragging && position.get() !== ratio) {
      const travel = animate(position, ratio, { type: 'spring', stiffness: 550, damping: 34, mass: 0.6 });
      return () => travel.stop();
    }
  }, [ratio, dragging, reducedMotion, position, railStretch]);

  useEffect(() => {
    if (!isDisabled && !isLoading) return;
    dragRectRef.current = null;
    setDragging(false);
    setHovered(false);
    railStretch.jump(0);
  }, [isDisabled, isLoading, railStretch]);

  const precision = (n: number) => n.toFixed(6).replace(/0+$/, '').split('.')[1]?.length ?? 0;
  const autoDecimals = decimals ?? Math.max(precision(step), precision(min), precision(max), precision(current));
  const initial = clamp(defaultValue, min, max);

  const commit = (next: number) => {
    if (next === current) return;
    if (value === undefined) setInternalValue(next);
    onChange?.(next);
  };
  const stepTo = (target: number) => {
    const mark = roundToStep(target, min, step);
    commit(Math.abs(max - target) < Math.abs(mark - target) ? max : clamp(mark, min, max));
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = dragRectRef.current;
    if (!rect || !e.isPrimary || isDisabled || isLoading) return;
    const x = e.clientX - rect.left;
    const bounded = clamp(x, 0, rect.width);
    if (!reducedMotion) railStretch.set(computeRubberBand(x - bounded, 2.5));
    const raw = min + bounded / Math.max(1, rect.width) * span;
    const target = computeMagneticDetent(raw, tickValues, snapTolerance).value;
    if (!reducedMotion) position.set((target - min) / span);
    stepTo(target);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading || !e.isPrimary || e.button !== 0) return;
    position.stop();
    railStretch.jump(0);
    dragRectRef.current = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    handlePointerMove(e);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || !dragRectRef.current) return;
    dragRectRef.current = null;
    setDragging(false);
    railStretch.set(0);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading || e.ctrlKey || e.metaKey || e.altKey) return;
    const delta = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      commit(clamp(advanceStep(current, min, step, delta), min, max));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      commit(clamp(advanceStep(current, min, step, -delta), min, max));
    } else if (e.key === 'Home') {
      e.preventDefault();
      commit(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      commit(max);
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      commit(initial);
    }
  };

  const formatted = `${current.toFixed(clamp(autoDecimals, 0, 100))}${unit ? ` ${unit}` : ''}`;
  const isModified = current !== initial;

  return (
    <div
      data-state={forcedState}
      className={`panel w-full rounded-[var(--r-lg)] p-5 transition-opacity duration-[var(--dur-fast)] ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      }`}
    >
      {/* Header */}
      <div className="mb-3 flex min-h-6 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            id={sliderId}
            className="truncate text-[length:var(--t-small)] font-medium text-[var(--ink-1)]"
          >
            {label}
          </span>
          {isModified && !isLoading && (
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => {
                commit(initial);
                sliderRef.current?.focus({ preventScroll: true });
              }}
              aria-label={`Reset ${label}`}
              title="Reset"
              className="btn-quiet focus-ring relative !h-6 !w-6 !px-0 !text-[var(--ink-4)] pointer-coarse:after:absolute pointer-coarse:after:-inset-2.5"
            >
              <ArrowCounterClockwise size={11} />
            </button>
          )}
        </div>

        <span className="shrink-0 font-mono text-[length:var(--t-small)] font-medium tabular-nums text-[var(--accent-ink)]">
          {isLoading ? '—' : formatted}
        </span>
      </div>

      {/* Rail */}
      {isLoading ? (
        <div
          className="skeleton-sweep well h-11 w-full rounded-[var(--r-sm)]"
          aria-busy="true"
          aria-label="Loading"
        />
      ) : (
        <motion.div
          ref={sliderRef}
          role="slider"
          tabIndex={isDisabled ? -1 : 0}
          aria-labelledby={sliderId}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={current}
          aria-valuetext={formatted}
          aria-disabled={isDisabled}
          data-forced-state={simulateFocus ? 'focus-visible' : undefined}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={handlePointerUp}
          onPointerEnter={(event) => {
            if (event.pointerType === 'touch') return;
            setHovered(true);
            if (!reducedMotion) {
              for (const effect of event.currentTarget.getAnimations?.({ subtree: true }) ?? []) {
                if (effect instanceof CSSAnimation && effect.animationName === 'dot-sweep' && effect.playState === 'finished') effect.play();
              }
            }
          }}
          onPointerLeave={() => setHovered(false)}
          onDoubleClick={() => !isDisabled && commit(initial)}
          onKeyDown={handleKeyDown}
          style={{
            x: railStretch,
            '--tracking': fillWidth,
            '--position': reducedMotion ? `${ratio * 100}%` : 'var(--tracking)',
          } as MotionStyle}
          data-static={reducedMotion || isDisabled || undefined}
          data-engaged={engaged || undefined}
          data-highlight={highlighted || undefined}
          className="precision-rail focus-ring well relative h-11 cursor-ew-resize touch-pan-y touch-pinch-zoom select-none overflow-hidden rounded-[var(--r-sm)]"
        >
          <div className="precision-fill" aria-hidden="true">
            <span className="precision-dots" />
            {!reducedMotion && <motion.span className="precision-wake" style={{ opacity: energy, x: drift }} />}
          </div>
          <div className="precision-scale" aria-hidden="true">
            {Array.from({ length: minorCount }, (_, index) => {
              const offset = (index + 1) * stride;
              if (tickValues.some((tick) => Math.abs(tick - min - offset) < step / 2)) return null;
              return <i key={index} style={{ left: `${offset / span * 100}%` }} />;
            })}
            {tickValues.map((tick) => (
              <i key={`tick-${tick}`} className="precision-mark" style={{ left: `${(tick - min) / span * 100}%` }} />
            ))}
          </div>
          <span aria-hidden="true" className="precision-needle" />
        </motion.div>
      )}

      {/* Tick labels */}
      {ticks.length > 0 && (
        <div className="relative mt-2 h-6" style={{ '--tick-space': `${labelSpace / span * 100}%` } as CSSProperties}>
          {ticks.map((tick) => {
            const tickRatio = clamp((tick.value - min) / span, 0, 1);
            const active = Math.abs(current - tick.value) <= step * 0.5;
            const align =
              tickRatio === 0
                ? 'translate-x-0 text-left'
                : tickRatio === 1
                  ? '-translate-x-full text-right'
                  : '-translate-x-1/2';
            return (
              <button
                key={tick.value}
                type="button"
                disabled={isDisabled || isLoading}
                onClick={() => stepTo(tick.value)}
                className={`focus-ring absolute top-0 min-h-6 min-w-6 rounded-[4px] text-[length:var(--t-meta)] transition-colors after:absolute after:-inset-y-1 after:inset-x-0 pointer-coarse:min-w-[clamp(24px,var(--tick-space),44px)] pointer-coarse:after:-top-2 pointer-coarse:after:-bottom-3 ${align} ${
                  active ? 'font-medium text-[var(--accent-ink)]' : 'text-[var(--ink-4)] hover:text-[var(--ink-2)]'
                }`}
                style={{
                  left: `${(tickRatio * 100).toFixed(3)}%`,
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {tick.label?.trim() ? tick.label : `${tick.value}${unit}`}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
