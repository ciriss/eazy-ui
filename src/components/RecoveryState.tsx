import { useState } from 'react';
import { ForcedState, useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import {
  CaretDown,
  FilmSlate,
  ShieldWarning,
  Warning,
  WifiSlash,
} from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

import { TactileButton } from './TactileButton';

export type RecoveryTone = 'empty' | 'render-failed' | 'qa-blocked' | 'offline';

export interface RecoveryStateProps {
  tone?: RecoveryTone;
  title?: string;
  description?: string;
  diagnosticCode?: string;
  diagnosticDetail?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  className?: string;
}

const TONE_DEFAULTS: Record<
  RecoveryTone,
  {
    title: string;
    description: string;
    primary: string;
    secondary: string;
  }
> = {
  empty: {
    title: 'No video yet',
    description: 'Describe what you want to make to start.',
    primary: 'Try example',
    secondary: 'Search',
  },
  'render-failed': {
    title: 'Render interrupted',
    description: 'Progress was saved. Resume to finish exporting.',
    primary: 'Resume',
    secondary: 'Revert',
  },
  'qa-blocked': {
    title: 'Caption clipped',
    description: 'Bottom text overlaps the 9:16 caption zone.',
    primary: 'Auto-fix margin',
    secondary: 'View frames',
  },
  offline: {
    title: 'Offline',
    description: 'Edits are saved locally until you reconnect.',
    primary: 'Reconnect',
    secondary: 'Dismiss',
  },
};

const TONE_ICONS = {
  empty: FilmSlate,
  offline: WifiSlash,
  'qa-blocked': ShieldWarning,
  'render-failed': Warning,
};

export function RecoveryState({
  tone = 'qa-blocked',
  title,
  description,
  diagnosticCode,
  diagnosticDetail,
  primaryLabel,
  secondaryLabel,
  onPrimaryAction,
  onSecondaryAction,
  className = '',
}: RecoveryStateProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [traceOpen, setTraceOpen] = useState(false);

  const preset = TONE_DEFAULTS[tone];
  const ToneIcon = TONE_ICONS[tone];
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled,
  });

  const hasCode = Boolean(diagnosticCode);
  const hasDetail = Boolean(diagnosticDetail);

  return (
    <div
      role={tone === 'empty' ? 'region' : 'alert'}
      data-state={forcedState}
      className={`panel w-full max-w-[520px] rounded-[var(--r-lg)] transition-opacity ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      } ${className}`}
    >
      <div
        ref={rimRef}
        {...rimProps}
        className="lattice-wash machined-sheen overflow-hidden rounded-[inherit] p-5 transition-colors duration-[var(--dur-fast)]"
        style={simulateHover ? { backgroundColor: 'var(--bg-raised)' } : undefined}
      >
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            data-tone={tone}
            className="recovery-icon relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-[var(--r-md)]"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={tone}
                initial={reducedMotion ? false : { opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { duration: 0.15, ease: [0.23, 1, 0.32, 1] }
                }
                className="inline-flex items-center justify-center"
              >
                <ToneIcon size={24} weight="duotone" />
              </motion.span>
            </AnimatePresence>
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[length:var(--t-subtitle)] font-semibold tracking-tight text-[var(--ink-1)]">
                {title ?? preset.title}
              </h3>
              {hasCode && (
                <span
                  className="status-label text-[length:var(--t-micro)] text-[var(--ink-4)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={diagnosticCode}
                      initial={reducedMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { duration: 0.075, ease: [0.23, 1, 0.32, 1] }
                      }
                      className="inline-block"
                    >
                      {diagnosticCode}
                    </motion.span>
                  </AnimatePresence>
                </span>
              )}
            </div>

            <p className="mt-1.5 text-[length:var(--t-small)] leading-[1.55] text-[var(--ink-3)]">
              {description ?? preset.description}
            </p>

            {onPrimaryAction || onSecondaryAction ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <ForcedState state="default">
                {onPrimaryAction ? (
                  <TactileButton
                    variant="primary"
                    size="sm"
                    loading={isLoading}
                    disabled={isDisabled}
                    onClick={onPrimaryAction}
                  >
                    {primaryLabel ?? preset.primary}
                  </TactileButton>
                ) : null}

                {onSecondaryAction ? (
                  <TactileButton
                    variant="secondary"
                    size="sm"
                    disabled={isDisabled || isLoading}
                    onClick={onSecondaryAction}
                  >
                    {secondaryLabel ?? preset.secondary}
                  </TactileButton>
                ) : null}
                </ForcedState>
              </div>
            ) : null}
          </div>
        </div>

        {/* Collapsible diagnostic line (shown only when caller passes diagnosticDetail) */}
        {hasDetail && (
          <div className="mt-4 border-t border-[var(--line)] pt-2.5">
            <button
              type="button"
              disabled={isDisabled}
              aria-expanded={traceOpen}
              onClick={() => setTraceOpen((prev) => !prev)}
              className="tactile-press focus-ring inline-flex min-h-7 items-center gap-1.5 rounded-[5px] py-0.5 text-[length:var(--t-micro)] text-[var(--ink-4)] transition-colors hover:text-[var(--ink-2)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <motion.span
                aria-hidden="true"
                animate={{ rotate: traceOpen ? 180 : 0 }}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { duration: 0.2, ease: [0.23, 1, 0.32, 1] }
                }
                className="inline-flex items-center justify-center"
              >
                <CaretDown size={10} weight="bold" />
              </motion.span>
              <span>{traceOpen ? 'Hide details' : 'Show details'}</span>
            </button>

            <AnimatePresence initial={false}>
              {traceOpen && (
                <motion.div
                  key="diagnostic-trace"
                  initial={reducedMotion ? false : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { duration: 0.24, ease: [0.23, 1, 0.32, 1] }
                  }
                  className="overflow-hidden"
                >
                  <div className="pt-2">
                    <pre
                      className="well m-0 overflow-x-auto rounded-[var(--r-sm)] px-3 py-2 text-[length:var(--t-micro)] leading-[1.55] text-[var(--ink-3)]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      <code>{diagnosticDetail}</code>
                    </pre>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
