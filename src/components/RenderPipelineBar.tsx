import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import { ArrowCounterClockwise, Check, Pause, Play, WarningCircle } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

export interface PipelineStage {
  id: string;
  label: string;
  detail: string;
  /** Target completion percentage (0..100) where this stage ends. */
  endPct: number;
}

export const DEFAULT_PIPELINE_STAGES: PipelineStage[] = [
  { id: 'plan', label: 'Script', detail: 'Planning scenes…', endPct: 22 },
  { id: 'media', label: 'Visuals', detail: 'Generating visuals…', endPct: 54 },
  { id: 'qa', label: 'Check', detail: 'Checking layout…', endPct: 78 },
  { id: 'master', label: 'Render', detail: 'Rendering video…', endPct: 100 },
];

export interface RenderPipelineBarProps {
  stages?: PipelineStage[];
  /** Controlled progress 0..100; omit to run the built-in live studio simulation. */
  progressPct?: number;
  status?: 'running' | 'ready' | 'failed';
  elapsedSec?: number;
  reassuranceHint?: string;
  onReplay?: () => void;
  className?: string;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

/**
 * Monotonic multi-stage render telemetry bar pairing stage checkpoints,
 * tabular elapsed clock and non-blocking navigation reassurance.
 */
export function RenderPipelineBar({
  stages = DEFAULT_PIPELINE_STAGES,
  progressPct,
  status,
  elapsedSec,
  reassuranceHint = '',
  onReplay,
  className = '',
}: RenderPipelineBarProps) {
  const forcedState = useForcedState();
  const uid = useId();
  const reducedMotion = useStudioReducedMotion();
  const [simPct, setSimPct] = useState(64);
  const [simElapsed, setSimElapsed] = useState(11.4);
  const [simPaused, setSimPaused] = useState(false);
  const rafRef = useRef<number | null>(null);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled,
  });

  const controlled = progressPct !== undefined;
  const pct = Math.min(100, Math.max(0, controlled ? progressPct : simPct));
  const clockSec = elapsedSec ?? simElapsed;
  const resolvedStatus =
    status ?? (isLoading ? 'running' : pct >= 100 ? 'ready' : 'running');

  useEffect(() => {
    if (controlled || isDisabled || simPaused || reducedMotion) return;
    if (!isLoading && simPct >= 100) return;

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      setSimElapsed((prev) => prev + dt);
      setSimPct((prev) => {
        const next = prev + dt * 6.4;
        if (next >= 100) {
          return isLoading ? 12 : 100;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [controlled, isDisabled, simPaused, reducedMotion, isLoading, simPct >= 100]);

  const activeStageIndex = (() => {
    if (resolvedStatus === 'ready') return stages.length - 1;
    const found = stages.findIndex((stage) => pct < stage.endPct);
    return found === -1 ? stages.length - 1 : found;
  })();

  const activeStage = stages[activeStageIndex];
  const isRunning = resolvedStatus === 'running' && !simPaused && !isDisabled;

  const handleReplay = () => {
    if (isDisabled) return;
    if (onReplay) {
      onReplay();
      return;
    }
    setSimPct(8);
    setSimElapsed(0.4);
    setSimPaused(false);
  };

  const handleRootKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === ' ') {
      if (e.target !== e.currentTarget) return;
      e.preventDefault();
      if (!controlled) {
        setSimPaused((prev) => !prev);
      }
      return;
    }

    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      handleReplay();
    }
  };

  return (
    <div
      ref={rimRef}
      {...rimProps}
      role="region"
      aria-label="Render progress"
      tabIndex={isDisabled ? -1 : 0}
      onKeyDown={handleRootKeyDown}
      data-state={forcedState}
      data-forced-state={simulateFocus ? 'focus-visible' : undefined}
      className={`machined-sheen focus-ring panel w-full max-w-[640px] overflow-hidden rounded-[var(--r-lg)] transition-opacity ${
        isDisabled ? 'pointer-events-none opacity-40' : ''
      } ${className}`}
      style={
        simulateHover
          ? { boxShadow: 'var(--rim-full), var(--shadow-3)' }
          : simulateActive
            ? { background: 'var(--bg-surface)', boxShadow: 'var(--rim-full), var(--shadow-1)' }
            : undefined
      }
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3.5 pb-3 sm:flex-nowrap">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {resolvedStatus === 'failed' ? (
            <WarningCircle size={15} weight="bold" className="shrink-0 text-[var(--danger-ink)]" />
          ) : resolvedStatus === 'ready' ? (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success-ink)]">
              <Check size={10} weight="bold" />
            </span>
          ) : (
            <span aria-hidden="true" className={isRunning ? 'live-mark text-[var(--accent-ink)]' : 'size-2 rounded-full bg-[var(--ink-4)]'} />
          )}

          <div className="min-w-0">
            <p className="text-[length:var(--t-body)] font-semibold tracking-tight text-[var(--ink-1)] [overflow-wrap:anywhere]">
              {resolvedStatus === 'ready'
                ? 'Ready'
                : resolvedStatus === 'failed'
                  ? `Stopped at ${activeStage?.label ?? 'Render'}`
                  : activeStage?.detail ?? 'Rendering video…'}
            </p>
            {reassuranceHint ? (
              <p className="truncate text-[length:var(--t-micro)] text-[var(--ink-4)]">
                {reassuranceHint}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className="well inline-flex items-center gap-1.5 rounded-[var(--r-xs)] px-2 py-1 text-[length:var(--t-micro)] tabular-nums text-[var(--ink-2)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span>{Math.round(pct)}%</span>
            <span className="text-[var(--ink-4)]">·</span>
            <span className="text-[var(--ink-3)]">{formatClock(clockSec)}</span>
          </span>

          {!controlled && (
            <div className="inline-flex items-center gap-0.5">
              <button
                type="button"
                disabled={isDisabled}
                onClick={() => setSimPaused((prev) => !prev)}
                aria-label={simPaused ? 'Resume pipeline preview' : 'Pause pipeline preview'}
                data-forced-state={simulateActive ? 'active' : undefined}
                className="tactile-press focus-ring btn-quiet !h-7 !w-7 !px-0"
              >
                {simPaused ? <Play size={11} weight="fill" /> : <Pause size={11} weight="fill" />}
              </button>
              <button
                type="button"
                disabled={isDisabled}
                onClick={handleReplay}
                aria-label="Replay pipeline sequence"
                className="tactile-press focus-ring btn-quiet !h-7 !w-7 !px-0"
              >
                <ArrowCounterClockwise size={11} weight="bold" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Continuous progress bar */}
      <div className="px-4">
        <div
          role="progressbar"
          aria-label="Render pipeline progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
          className="well relative h-3 w-full overflow-hidden rounded-full"
        >
          <div
            className={`progress-value relative h-full overflow-hidden rounded-full ${isLoading ? 'skeleton-sweep' : ''}`}
            style={{
              width: `${pct.toFixed(2)}%`,
              background:
                resolvedStatus === 'failed'
                  ? 'var(--danger)'
                  : resolvedStatus === 'ready'
                    ? 'var(--success)'
                    : 'linear-gradient(90deg, var(--accent), var(--viz-5) 58%, var(--viz-2))',
              transition: reducedMotion ? 'none' : 'width 160ms linear',
            }}
          />
        </div>
      </div>

      {/* Hairline-divided 4-stage checkpoint strip */}
      <ol className="m-2 mt-4 grid grid-cols-2 gap-1 sm:grid-cols-4">
        {stages.map((stage, idx) => {
          const prevEnd = idx === 0 ? 0 : stages[idx - 1].endPct;
          const stageState =
            resolvedStatus === 'ready' || pct >= stage.endPct
              ? 'done'
              : idx === activeStageIndex && pct >= prevEnd
                ? 'active'
                : 'pending';

          return (
            <li
              key={stage.id}
              className="relative flex items-center gap-2 px-2.5 py-2.5"
            >
              {stageState === 'active' && (
                <motion.span
                  aria-hidden="true"
                  layoutId={`pipeline-active-stage-${uid}`}
                  className="pointer-events-none absolute inset-0 rounded-[var(--r-sm)] bg-[var(--accent-tint)]"
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 440, damping: 36 }
                  }
                />
              )}

              <span className="relative z-10 flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`grid size-5 shrink-0 place-items-center rounded-full text-[length:var(--t-micro)] tabular-nums ${
                    stageState === 'active'
                      ? 'bg-[var(--accent)] text-[var(--ink-on-accent)]'
                      : stageState === 'done'
                        ? 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                        : 'bg-[var(--bg-track)] text-[var(--ink-3)]'
                  }`}
                >
                  {stageState === 'done' ? <Check size={12} weight="bold" /> : idx + 1}
                </span>
                <span
                  className={`truncate text-[length:var(--t-meta)] ${
                    stageState === 'active'
                      ? 'font-medium text-[var(--ink-1)]'
                      : stageState === 'done'
                        ? 'text-[var(--ink-2)]'
                        : 'text-[var(--ink-4)]'
                  }`}
                >
                  {stage.label}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
