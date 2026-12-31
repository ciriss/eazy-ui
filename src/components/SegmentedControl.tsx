import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion, useSpring } from 'motion/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import type { Option } from '../types/option';

export type SegmentedOption<T extends string | number = string> = Option<T>;

export interface SegmentedControlProps<T extends string | number = string> {
  options: Array<Option<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  mono?: boolean;
  fullWidth?: boolean;
}

const DRAG_THRESHOLD_PX = 3;

/**
 * Sunken mechanical selector with a spring-eased sliding thumb, click-safe
 * hold-and-drag segment scrubbing, velocity stretch and full roving arrow-key navigation.
 * Never scatters options into separate pills.
 */
export function SegmentedControl<T extends string | number = string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  mono = true,
  fullWidth = false,
}: SegmentedControlProps<T>) {
  const forcedState = useForcedState();
  const autoId = useId();
  const thumbId = `seg-thumb-${autoId}`;
  const reducedMotion = useStudioReducedMotion();
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  const [pressingActive, setPressingActive] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);

  const latestValueRef = useRef<T>(value);
  latestValueRef.current = value;

  const suppressClickRef = useRef(false);
  const decayTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    captured: boolean;
    lastX: number;
    lastTs: number;
  } | null>(null);

  const thumbScaleX = useSpring(1, { stiffness: 520, damping: 30, mass: 0.55 });
  const thumbScaleY = useSpring(1, { stiffness: 520, damping: 32, mass: 0.55 });

  const prevActiveIndexRef = useRef(activeIndex);

  useEffect(() => {
    return () => {
      if (decayTimerRef.current !== null) {
        window.clearTimeout(decayTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      prevActiveIndexRef.current = activeIndex;
      thumbScaleX.jump(1);
      thumbScaleY.jump(1);
      return;
    }

    const prev = prevActiveIndexRef.current;
    if (prev !== activeIndex) {
      prevActiveIndexRef.current = activeIndex;
      const stepSpan = Math.min(3, Math.abs(activeIndex - prev));
      const impulseX = Math.min(1.04, 1.016 + stepSpan * 0.008);
      thumbScaleX.jump(impulseX);
      thumbScaleY.jump(0.976);
      thumbScaleX.set(pressingActive ? 0.986 : 1);
      thumbScaleY.set(pressingActive ? 0.972 : 1);
    }
  }, [activeIndex, pressingActive, reducedMotion, thumbScaleX, thumbScaleY]);

  useEffect(() => {
    if (reducedMotion) {
      thumbScaleX.jump(1);
      thumbScaleY.jump(1);
      return;
    }
    if (pressingActive) {
      thumbScaleX.set(0.986);
      thumbScaleY.set(0.972);
    } else {
      thumbScaleX.set(1);
      thumbScaleY.set(1);
    }
  }, [pressingActive, reducedMotion, thumbScaleX, thumbScaleY]);

  const resolveEnabledIndexAtX = (clientX: number): number | null => {
    let bestIdx: number | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < options.length; i += 1) {
      if (options[i]?.disabled) continue;
      const btn = buttonRefs.current[i];
      if (!btn) continue;
      const rect = btn.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right) {
        return i;
      }
      const dist = clientX < rect.left ? rect.left - clientX : clientX - rect.right;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    return bestIdx;
  };

  const handleTrackPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      captured: false,
      lastX: e.clientX,
      lastTs: now,
    };

    const hitIdx = resolveEnabledIndexAtX(e.clientX);
    if (hitIdx === activeIndex && !options[activeIndex]?.disabled) {
      setPressingActive(true);
    }
  };

  const handleTrackPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || isDisabled || isLoading) return;

    const dxFromStart = e.clientX - drag.startX;
    if (!drag.captured) {
      if (Math.abs(dxFromStart) <= DRAG_THRESHOLD_PX) return;
      drag.captured = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setScrubbing(true);
      setPressingActive(true);
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = Math.max(4, now - drag.lastTs);
    const speed = Math.abs(e.clientX - drag.lastX) / dt;
    drag.lastX = e.clientX;
    drag.lastTs = now;

    if (!reducedMotion) {
      const stretch = Math.min(1.04, 1.006 + speed * 0.024);
      thumbScaleX.set(stretch);
      thumbScaleY.set(0.972);

      if (decayTimerRef.current !== null) {
        window.clearTimeout(decayTimerRef.current);
      }
      decayTimerRef.current = window.setTimeout(() => {
        if (dragRef.current?.captured) {
          thumbScaleX.set(0.988);
          thumbScaleY.set(0.974);
        }
        decayTimerRef.current = null;
      }, 90);
    }

    const hitIdx = resolveEnabledIndexAtX(e.clientX);
    if (hitIdx !== null) {
      const target = options[hitIdx];
      if (target && !target.disabled && target.value !== latestValueRef.current) {
        latestValueRef.current = target.value;
        onChange(target.value);
        buttonRefs.current[hitIdx]?.focus({ preventScroll: true });
      }
    }
  };

  const finishTrackPointer = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (decayTimerRef.current !== null) {
      window.clearTimeout(decayTimerRef.current);
      decayTimerRef.current = null;
    }

    if (drag && drag.pointerId === e.pointerId) {
      if (drag.captured) {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        suppressClickRef.current = true;
        requestAnimationFrame(() => {
          suppressClickRef.current = false;
        });
      }
      dragRef.current = null;
    }

    setScrubbing(false);
    setPressingActive(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (isDisabled || isLoading) return;
    const enabledIndices = options
      .map((opt, idx) => (opt.disabled ? -1 : idx))
      .filter((idx) => idx >= 0);
    if (enabledIndices.length === 0) return;

    const pos = enabledIndices.indexOf(index);
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = enabledIndices[(pos + 1) % enabledIndices.length];
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length];
    } else if (e.key === 'Home') {
      nextIdx = enabledIndices[0];
    } else if (e.key === 'End') {
      nextIdx = enabledIndices[enabledIndices.length - 1];
    }

    if (nextIdx !== null) {
      e.preventDefault();
      const target = options[nextIdx];
      if (target) {
        onChange(target.value);
        buttonRefs.current[nextIdx]?.focus();
      }
    }
  };

  if (isLoading) {
    return (
      <div
        role="radiogroup"
        aria-label={`${ariaLabel} loading`}
        aria-busy="true"
        className={`skeleton-sweep well inline-flex items-center gap-1 overflow-hidden rounded-[var(--r-sm)] p-[3px] ${
          size === 'sm' ? 'h-8' : 'h-9'
        } ${fullWidth ? 'w-full' : ''}`}
      >
        {options.map((opt) => (
          <span
            key={String(opt.value)}
            className={`h-full rounded-[var(--r-xs)] bg-[var(--bg-raised)]/70 ${
              fullWidth ? 'flex-1' : 'w-14'
            }`}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={isDisabled || undefined}
      data-state={forcedState}
      data-scrubbing={scrubbing || undefined}
      onPointerDown={handleTrackPointerDown}
      onPointerMove={handleTrackPointerMove}
      onPointerUp={finishTrackPointer}
      onPointerCancel={finishTrackPointer}
      onPointerLeave={() => {
        if (!dragRef.current?.captured) {
          dragRef.current = null;
          setPressingActive(false);
        }
      }}
      className={`well relative inline-flex touch-pan-y select-none items-center rounded-[var(--r-sm)] p-[3px] ${
        size === 'sm' ? 'h-8' : 'h-9'
      } ${fullWidth ? 'flex w-full' : ''} ${scrubbing ? 'cursor-grabbing' : ''} ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      }`}
    >
      {options.map((option, index) => {
        const isActive = option.value === value;
        const itemDisabled = isDisabled || Boolean(option.disabled);
        const showHoverPreview =
          simulateHover && !isActive && index === (activeIndex + 1) % options.length;
        const showFocusPreview = simulateFocus && isActive;
        const showActivePreview = simulateActive && isActive;

        return (
          <button
            key={String(option.value)}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            title={option.description}
            aria-checked={isActive}
            disabled={itemDisabled}
            tabIndex={isActive ? 0 : -1}
            data-forced-state={
              showFocusPreview ? 'focus-visible' : showActivePreview ? 'active' : undefined
            }
            onClick={() => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              if (!itemDisabled) {
                onChange(option.value);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={`tactile-press focus-ring relative inline-flex h-full items-center justify-center gap-1.5 rounded-[var(--r-xs)] border-0 bg-transparent font-medium whitespace-nowrap transition-colors duration-[var(--dur-fast)] disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)] ${
              size === 'sm' ? 'px-2.5 text-[length:var(--t-micro)]' : 'px-3 text-[length:var(--t-meta)]'
            } ${fullWidth ? 'min-w-0 flex-1' : ''} ${scrubbing ? '!cursor-grabbing' : ''} ${
              isActive
                ? 'text-[var(--ink-1)]'
                : showHoverPreview
                  ? 'bg-[var(--bg-surface)]/70 text-[var(--ink-2)]'
                  : 'text-[var(--ink-3)] hover:text-[var(--ink-1)]'
            }`}
            style={mono ? { fontFamily: 'var(--font-mono)' } : undefined}
          >
            {isActive && (
              <motion.span
                aria-hidden="true"
                layoutId={thumbId}
                className="pointer-events-none absolute inset-0"
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 480, damping: 36 }
                }
              >
                <motion.span
                  className="segment-thumb block h-full w-full rounded-[var(--r-xs)] bg-[var(--bg-raised)]"
                  style={{
                    scaleX: reducedMotion ? 1 : thumbScaleX,
                    scaleY: reducedMotion ? 1 : thumbScaleY,
                    boxShadow: 'var(--rim-full), var(--shadow-thumb)',
                  }}
                />
              </motion.span>
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5 truncate">
              {option.icon && <span className="inline-flex shrink-0">{option.icon}</span>}
              <span className="segment-label truncate">{option.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
