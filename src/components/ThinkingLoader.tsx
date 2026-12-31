import { useEffect, useRef, useState } from 'react';
import { PixelLoader } from './PixelLoader';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface ThinkingLoaderProps {
  /** Labels to walk through, one after another. Kept short: they sit on one line. */
  phases?: string[];
  /** Time per phase in ms when the phase is not controlled. */
  intervalMs?: number;
  /** Controlled index into phases; stops the timer. */
  phase?: number;
  /** Finished: the pixel indicator becomes a drawn check and the label settles. */
  done?: boolean;
  /** Label once done. A function receives the seconds since the loader started. */
  doneLabel?: string | ((seconds: number) => string);
  /** `md` is the inline chip; `sm` fits inside a chat row or beside a button. */
  size?: 'sm' | 'md';
  /** `plain` drops the chip surface and keeps only the spinner and the label. */
  variant?: 'pill' | 'plain';
  /** Fires when the visible phase changes. */
  onPhaseChange?: (index: number) => void;
  className?: string;
}

export const DEFAULT_THINKING_PHASES = [
  'Reading the request',
  'Searching the docs',
  'Reading 3 sources',
  'Writing the answer',
] as const;

function tookLabel(seconds: number): string {
  const safe = Math.max(1, Math.round(seconds));
  if (safe < 60) return `Thought for ${safe}s`;
  const minutes = Math.floor(safe / 60);
  return `Thought for ${minutes}m ${safe % 60}s`;
}

function resolveDoneLabel(
  doneLabel: string | ((seconds: number) => string),
  seconds: number,
): string {
  return typeof doneLabel === 'function' ? doneLabel(seconds) : doneLabel;
}

/** The settled mark: a hairline check that draws once. */
function DrawnCheck({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4 shrink-0">
      <motion.path
        d="M3.4 8.15 6.35 11.05 12.6 4.7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0.35 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
      />
    </svg>
  );
}

export function ThinkingLoader({
  phases = [...DEFAULT_THINKING_PHASES],
  intervalMs = 2100,
  phase,
  done = false,
  doneLabel = tookLabel,
  size = 'md',
  variant = 'pill',
  onPhaseChange,
  className = '',
}: ThinkingLoaderProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const startedAt = useRef<number>(Date.now());
  const [step, setStep] = useState(0);
  const [seconds, setSeconds] = useState(1);

  const isDisabled = forcedState === 'disabled';
  const isBusyForced = forcedState === 'loading';
  const forceHover = forcedState === 'hover';
  const forceFocus = forcedState === 'focus-visible';
  const forceActive = forcedState === 'active';

  const safePhases = phases.length > 0 ? phases : ['Thinking'];
  const controlled = phase !== undefined && Number.isFinite(phase);
  const activeIndex = controlled
    ? Math.min(Math.max(Math.floor(phase), 0), safePhases.length - 1)
    : Math.min(step, safePhases.length - 1);

  const settled = done && !isBusyForced;
  const rolling = !settled && !isDisabled;

  // Restart the clock whenever the loader begins a new run.
  useEffect(() => {
    if (!done) {
      startedAt.current = Date.now();
      setStep(0);
      setSeconds(1);
    }
  }, [done]);

  // Stop the clock at completion.
  useEffect(() => {
    if (!settled) return;
    setSeconds(Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
  }, [settled]);

  // Phase timer — paused when controlled, settled or disabled.
  useEffect(() => {
    if (controlled || settled || isDisabled || step >= safePhases.length - 1) return;
    const id = window.setTimeout(() => setStep(step + 1), Math.max(400, intervalMs));
    return () => window.clearTimeout(id);
  }, [controlled, settled, isDisabled, safePhases.length, intervalMs, step]);

  useEffect(() => {
    onPhaseChange?.(activeIndex);
  }, [activeIndex, onPhaseChange]);

  // A disabled loader reads as paused; a working one keeps its phase label.
  const phaseLabel = isDisabled ? 'Paused' : safePhases[activeIndex];
  const doneText = resolveDoneLabel(doneLabel, seconds);
  const label = settled ? doneText : phaseLabel;
  const canAdvance = !settled && !controlled && safePhases.length > 1;
  const Trigger = canAdvance ? 'button' : 'span';

  const isPlain = variant === 'plain';
  const sizeClasses = isPlain
    ? size === 'sm'
      ? 'h-6 gap-2 text-[length:var(--t-meta)]'
      : 'h-7 gap-2.5 text-[length:var(--t-small)]'
    : size === 'sm'
      ? 'h-8 gap-2 px-2.5 text-[length:var(--t-meta)]'
      : 'h-10 gap-3 px-3.5 text-[length:var(--t-small)]';

  const labelWidth = size === 'sm' ? 'w-[126px]' : 'w-[150px]';

  return (
    <div
      data-state={forcedState}
      aria-busy={!settled || isBusyForced || undefined}
      aria-disabled={isDisabled || undefined}
      className={`inline-flex max-w-full flex-col gap-2 ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''} ${className}`}
    >
      <Trigger
        type={canAdvance ? 'button' : undefined}
        disabled={canAdvance ? isDisabled : undefined}
        data-forced-state={
          forceFocus
            ? 'focus-visible'
            : forceActive
              ? 'active'
              : forceHover
                ? 'hover'
                : undefined
        }
        onClick={canAdvance ? () => setStep((activeIndex + 1) % safePhases.length) : undefined}
        aria-label={canAdvance ? `${label}. Thinking, phase ${activeIndex + 1} of ${safePhases.length}. Activate to advance.` : undefined}
        className={`${canAdvance ? 'focus-ring tactile-press machined-sheen' : ''} relative inline-flex min-h-7 max-w-full items-center overflow-hidden text-left transition-[background-color,box-shadow,color] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
          isPlain
            ? 'rounded-[var(--r-xs)] bg-transparent text-[var(--ink-2)]'
            : forceHover
              ? 'rounded-[var(--r-md)] bg-[var(--bg-hover)] text-[var(--ink-1)] shadow-[var(--rim-full),var(--shadow-2)]'
              : 'rounded-[var(--r-md)] bg-[var(--bg-panel)] text-[var(--ink-2)] shadow-[var(--rim-full),var(--shadow-1)]'
        } ${sizeClasses}`}
      >
        <span
          className={`relative flex shrink-0 items-center justify-center ${
            settled ? 'text-[var(--success-ink)]' : 'text-[var(--accent-ink)]'
          }`}
        >
          <AnimatePresence initial={false} mode="wait">
            {settled ? (
              <motion.span
                key="check"
                initial={reducedMotion ? false : { scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={
                  reducedMotion ? { duration: 0 } : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }
                }
                className="flex items-center justify-center"
              >
                <DrawnCheck reducedMotion={reducedMotion} />
              </motion.span>
            ) : (
              <motion.span
                key="pixels"
                initial={reducedMotion ? false : { scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.7, opacity: 0 }}
                transition={
                  reducedMotion ? { duration: 0 } : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }
                }
                className="flex items-center justify-center"
              >
                <PixelLoader decorative active={rolling} pattern="wave" pixelSize={size === 'sm' ? 3 : 4} gap={1} />
              </motion.span>
            )}
          </AnimatePresence>
        </span>

        <span className={`relative min-w-0 overflow-hidden ${labelWidth}`}>
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={label}
              initial={reducedMotion ? false : { y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { y: -10, opacity: 0 }}
              transition={
                reducedMotion ? { duration: 0 } : { duration: 0.19, ease: [0.23, 1, 0.32, 1] }
              }
              className={`block truncate ${
                isBusyForced ? 'text-[var(--ink-1)]' : 'text-[var(--ink-2)]'
              }`}
            >
              {label}
            </motion.span>
          </AnimatePresence>
        </span>
      </Trigger>

      {!isPlain && !settled && safePhases.length > 1 && (
        <div className="flex w-full items-center gap-2.5 px-0.5">
          <div
            role="presentation"
            className="flex h-1 flex-1 items-stretch gap-1 overflow-hidden rounded-[2px]"
          >
            {isBusyForced ? (
              <span className="relative block h-full w-full overflow-hidden rounded-[2px] bg-[var(--bg-track)]">
                <span className="progress-indeterminate absolute inset-y-0 w-1/2 rounded-[2px] bg-[var(--accent)]" />
              </span>
            ) : (
              safePhases.map((phaseName, index) => {
                const reached = settled || index <= activeIndex;
                const current = !settled && index === activeIndex;
                return (
                  <span
                    key={`${phaseName}-${index}`}
                    className={`h-full flex-1 rounded-[2px] transition-colors duration-[var(--dur-base)] ease-[var(--ease-out)] ${
                      current
                        ? 'phase-grain bg-[var(--accent)]'
                        : reached
                          ? 'phase-grain bg-[var(--accent)] opacity-50'
                          : 'bg-[var(--bg-track)]'
                    }`}
                  />
                );
              })
            )}
          </div>
        </div>
      )}

      <span className="sr-only" aria-live="polite">
        {settled ? label : `Phase ${activeIndex + 1} of ${safePhases.length}: ${phaseLabel}`}
      </span>
    </div>
  );
}

ThinkingLoader.displayName = 'ThinkingLoader';
