import { useEffect, useRef, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import { CaretDown, Check, ArrowCounterClockwise } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { DEFAULT_THINKING_STEPS, type ThinkingStepItem } from '../data/primitives';
import { useMachinedRim } from '../hooks/useTactilePhysics';

import { PixelLoader } from './PixelLoader';

export interface ThinkingTraceProps {
  steps?: ThinkingStepItem[];
  grid?: 3 | 4;
  pattern?: 'spiral' | 'wave' | 'scan';
  defaultExpanded?: boolean;
  isStreaming?: boolean;
  className?: string;
}

function fmt(ms: number): string {
  const clamped = Math.max(0, ms);
  return `${(clamped / 1000).toFixed(1)}s`;
}

/** Marks the current step. */
function PulseDot({ running, size = 7 }: { running: boolean; size?: number }) {
  const reducedMotion = useStudioReducedMotion();
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <span
        className="absolute inset-0 rounded-full"
        style={{
          background: running ? 'var(--accent)' : 'var(--ink-4)',
          transition: 'background-color 240ms var(--ease-out)',
        }}
      />
      {running && !reducedMotion && (
        <>
          <motion.span
            className="absolute rounded-full border border-[var(--accent)]"
            animate={{ scale: [1, 2.6], opacity: [0.55, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            style={{ inset: 0 }}
          />
          <motion.span
            className="absolute rounded-full border border-[var(--accent)]"
            animate={{ scale: [1, 2.6], opacity: [0.4, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut', delay: 0.8 }}
            style={{ inset: 0 }}
          />
        </>
      )}
    </span>
  );
}

export function ThinkingTrace({
  steps = DEFAULT_THINKING_STEPS,
  grid = 3,
  pattern = 'spiral',
  defaultExpanded = true,
  isStreaming = true,
  className = '',
}: ThinkingTraceProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [seed, setSeed] = useState(0);
  const [headerFocusVisible, setHeaderFocusVisible] = useState(false);
  const rafRef = useRef<number | null>(null);

  const total = steps.reduce((acc, s) => acc + s.durationMs, 0);
  const warmStart = Math.min(total * 0.6, (steps[0]?.durationMs ?? 0) + (steps[1]?.durationMs ?? 0) + 380);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const forceHover = forcedState === 'hover';
  const forceFocus = forcedState === 'focus-visible';
  const forceActive = forcedState === 'active';

  const headerRim = useMachinedRim<HTMLButtonElement>({
    disabled: isDisabled,
  });

  const [elapsed, setElapsed] = useState(isStreaming ? warmStart : total);

  useEffect(() => {
    setExpanded(defaultExpanded);
  }, [defaultExpanded]);

  useEffect(() => {
    if (isDisabled) return;
    const shouldRun = isStreaming || isLoading;

    if (!shouldRun || total <= 0) {
      setElapsed(total);
      return;
    }
    if (reducedMotion) {
      setElapsed(warmStart);
      return;
    }

    const offset = seed > 0 ? 0 : warmStart;
    setElapsed(offset);
    const start = performance.now() - offset;

    const tick = (now: number) => {
      const next = now - start;
      if (next >= total) {
        if (isLoading) {
          setElapsed(next % total);
          rafRef.current = requestAnimationFrame(tick);
        } else {
          setElapsed(total);
        }
        return;
      }
      setElapsed(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isStreaming, isLoading, isDisabled, reducedMotion, seed, total, warmStart]);

  const derived = (() => {
    let cursor = 0;
    return steps.map((step) => {
      const start = cursor;
      const end = cursor + step.durationMs;
      cursor = end;
      if (elapsed >= end) return { ...step, live: 'done' as const, took: step.durationMs };
      if (elapsed >= start) return { ...step, live: 'running' as const, took: Math.max(10, elapsed - start) };
      return { ...step, live: 'pending' as const, took: 0 };
    });
  })();

  const current = derived.find((s) => s.live === 'running');
  const running = Boolean(current) && !isDisabled;
  const showHeaderFocusRing = forceFocus || headerFocusVisible;

  return (
    <div
      data-state={forcedState}
      className={`w-full ${isDisabled ? 'pointer-events-none opacity-40' : ''} ${className}`}
    >
      <div
        className="panel overflow-hidden rounded-[var(--r-xl)] transition-shadow duration-150"
        style={
          showHeaderFocusRing
            ? {
                boxShadow:
                  'var(--rim-full), var(--shadow-2), 0 0 0 2px var(--bg-stage), 0 0 0 3.5px color-mix(in srgb, var(--focus-ink) 75%, transparent)',
              }
            : forceHover
              ? { boxShadow: 'var(--rim-full), var(--shadow-3)' }
              : undefined
        }
      >
        {/* Header: pixel wavefront indicator, single title, elapsed time, caret. */}
        <button
          ref={headerRim.ref}
          {...headerRim.rimProps}
          type="button"
          disabled={isDisabled}
          aria-expanded={expanded}
          data-forced-state={
            forceFocus ? 'focus-visible' : forceActive ? 'active' : forceHover ? 'hover' : undefined
          }
          onFocus={(e) => {
            setHeaderFocusVisible(e.currentTarget.matches(':focus-visible'));
          }}
          onBlur={() => setHeaderFocusVisible(false)}
          onClick={() => setExpanded((p) => !p)}
          className={`machined-sheen tactile-press flex w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors duration-150 ${
            forceActive
              ? 'bg-[var(--bg-raised)]/65'
              : forceHover
                ? 'bg-[var(--bg-raised)]/45'
                : 'hover:bg-[var(--bg-raised)]/40'
          }`}
        >
          <span className="item-emblem">
            <PixelLoader
              grid={grid}
              pattern={pattern}
              active={running}
              pixelSize={grid === 4 ? 2.5 : 3}
              gap={2}
              decorative
            />
          </span>

          <span
            className={`min-w-0 flex-1 truncate text-[length:var(--t-body)] font-medium tracking-[-0.008em] ${
              running ? 'text-[var(--ink-1)]' : 'text-[var(--ink-2)]'
            }`}
          >
            {current ? current.label : 'Done'}
          </span>

          <span className="flex shrink-0 items-center gap-2.5">
            <span
              aria-label={`Elapsed ${fmt(elapsed)}`}
              className="min-w-[40px] text-right text-[length:var(--t-small)] tabular-nums text-[var(--ink-2)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {fmt(elapsed)}
            </span>
            <motion.span
              aria-hidden="true"
              animate={{ rotate: expanded ? 180 : 0 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="text-[var(--ink-4)]"
            >
              <CaretDown size={13} weight="bold" />
            </motion.span>
          </span>
        </button>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={reducedMotion ? false : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
              className="overflow-hidden"
            >
              <ol className="border-t border-[var(--line-soft)] px-5 py-2">
                {derived.map((step, index) => {
                  const isLast = index === derived.length - 1;
                  const hasDetail = Boolean(step.detail?.trim());
                  const stepProgress =
                    step.live === 'done'
                      ? 1
                      : step.live === 'running'
                        ? Math.min(1, Math.max(0.08, step.took / Math.max(1, step.durationMs)))
                        : 0;
                  return (
                    <li key={step.id} className="relative flex gap-3 py-2.5">
                      {/* Spine */}
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-[4px] left-[9px] top-[35px] w-px overflow-hidden bg-[var(--line-soft)]"
                        >
                          <motion.span
                            className="block h-full w-full origin-top"
                            initial={false}
                            animate={{ scaleY: stepProgress }}
                            transition={
                              reducedMotion
                                ? { duration: 0 }
                                : step.live === 'done'
                                  ? { type: 'spring', stiffness: 420, damping: 32 }
                                  : { duration: 0.08, ease: 'linear' }
                            }
                            style={{
                              background:
                                step.live === 'running' ? 'var(--accent)' : 'var(--line-strong)',
                            }}
                          />
                        </span>
                      )}

                      <span data-status={step.live} className="trace-step relative flex size-5 shrink-0 items-center justify-center rounded-full">
                        <AnimatePresence mode="wait" initial={false}>
                          {step.live === 'done' ? (
                            <motion.span
                              key="done"
                              initial={reducedMotion ? false : { scale: 0.45, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={reducedMotion ? { opacity: 0 } : { scale: 0.65, opacity: 0 }}
                              transition={
                                reducedMotion
                                  ? { duration: 0 }
                                  : { type: 'spring', stiffness: 520, damping: 24 }
                              }
                              className="inline-flex items-center justify-center"
                            >
                              <Check size={12} weight="bold" />
                            </motion.span>
                          ) : step.live === 'running' ? (
                            <motion.span
                              key="running"
                              initial={reducedMotion ? false : { scale: 0.6, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={reducedMotion ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
                              transition={
                                reducedMotion
                                  ? { duration: 0 }
                                  : { type: 'spring', stiffness: 460, damping: 28 }
                              }
                              className="inline-flex items-center justify-center"
                            >
                              <PulseDot running size={7} />
                            </motion.span>
                          ) : (
                            <motion.span
                              key="pending"
                              initial={false}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: reducedMotion ? 0 : 0.12 }}
                              className="block h-[7px] w-[7px] rounded-full border border-[var(--line-strong)]"
                            />
                          )}
                        </AnimatePresence>
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span
                            className={`text-[length:var(--t-small)] [overflow-wrap:anywhere] ${
                              step.live === 'running'
                                ? 'font-medium text-[var(--ink-1)]'
                                : step.live === 'done'
                                  ? 'text-[var(--ink-2)]'
                                  : 'text-[var(--ink-4)]'
                            }`}
                          >
                            {step.label}
                          </span>
                          <span
                            className="shrink-0 text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {step.live === 'pending' ? '—' : fmt(step.took)}
                          </span>
                        </span>
                        {hasDetail && (
                          <span
                            className="mt-0.5 block text-[length:var(--t-meta)] text-[var(--ink-3)] [overflow-wrap:anywhere]"
                          >
                            {step.detail}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>

              {isStreaming && total > 0 && !running && !reducedMotion && !isDisabled && !isLoading && (
                <div className="flex items-center justify-end border-t border-[var(--line-soft)] px-5 py-2">
                  <button
                    type="button"
                    disabled={isDisabled}
                    onClick={() => setSeed((p) => p + 1)}
                    className="btn-quiet !h-7 !px-2 !text-[length:var(--t-micro)]"
                  >
                    <ArrowCounterClockwise size={11} />
                    Replay
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
