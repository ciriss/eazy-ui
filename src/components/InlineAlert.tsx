import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ForcedState, useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import {
  CheckCircle,
  Info,
  Warning,
  X,
  XCircle,
} from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { TactileButton } from './TactileButton';
import { PixelRing } from './Spinner';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

export interface InlineAlertProps {
  title: string;
  children?: ReactNode;
  tone?: 'info' | 'success' | 'warning' | 'danger';
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  durationMs?: number;
}

const TONE_STYLES: Record<AlertTone, { color: string; iconColor: string }> = {
  info: { color: 'var(--accent)', iconColor: 'var(--accent-ink)' },
  success: { color: 'var(--success)', iconColor: 'var(--success-ink)' },
  warning: { color: 'var(--warning)', iconColor: 'var(--warning-ink)' },
  danger: { color: 'var(--danger)', iconColor: 'var(--danger-ink)' },
};

export function InlineAlert({
  title,
  children,
  tone = 'info',
  actionLabel,
  onAction,
  onDismiss,
  durationMs,
}: InlineAlertProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const styles = TONE_STYLES[tone];
  const Icon = tone === 'success' ? CheckCircle : tone === 'warning' ? Warning : tone === 'danger' ? XCircle : Info;

  const hasTimer = typeof durationMs === 'number' && durationMs > 0 && Boolean(onDismiss);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number>(() => (hasTimer ? durationMs : 0));
  const firedRef = useRef(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    firedRef.current = false;
    setRemainingMs(hasTimer ? durationMs : 0);
  }, [durationMs, hasTimer]);

  const paused =
    hoverPaused ||
    focusPaused ||
    isDisabled ||
    isLoading ||
    forcedState === 'hover' ||
    forcedState === 'focus-visible';

  useEffect(() => {
    if (!hasTimer || paused) return undefined;
    const stepMs = 50;
    const id = window.setInterval(() => {
      setRemainingMs((prev) => Math.max(0, prev - stepMs));
    }, stepMs);
    return () => window.clearInterval(id);
  }, [hasTimer, paused]);

  useEffect(() => {
    if (hasTimer && !paused && remainingMs === 0 && !firedRef.current) {
      firedRef.current = true;
      onDismissRef.current?.();
    }
  }, [hasTimer, paused, remainingMs]);

  const progress = hasTimer && durationMs ? Math.max(0, Math.min(1, remainingMs / durationMs)) : 1;

  return (
    <motion.section
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      aria-busy={isLoading || undefined}
      data-state={forcedState}
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.99 }}
      transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.23, 1, 0.32, 1] }}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={() => setFocusPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocusPaused(false);
        }
      }}
      className={`relative w-full overflow-hidden rounded-[var(--r-md)] bg-[var(--bg-panel)] px-4 py-3.5 transition-[background-color,box-shadow,transform] duration-200 ease-out ${
        forcedState === 'hover' ? 'bg-[var(--bg-surface)]' : ''
      } ${forcedState === 'active' ? 'scale-[0.992]' : ''} ${isDisabled ? 'opacity-45' : ''}`}
      style={{ boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${styles.color} 32%, transparent), var(--shadow-1)` }}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-[var(--r-sm)] transition-colors duration-200"
          style={{ color: styles.iconColor, backgroundColor: `color-mix(in srgb, ${styles.color} 15%, transparent)` }} aria-hidden="true">
          {isLoading ? <PixelRing size={17} /> : <Icon size={18} weight="duotone" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-[length:var(--t-small)] font-semibold text-[var(--ink-1)]">{title}</h3>
          {children ? (
            <div className="mt-1 text-[length:var(--t-meta)] leading-[1.65] text-[var(--ink-3)]">
              {children}
            </div>
          ) : null}
          {actionLabel && onAction ? (
            <ForcedState state="default">
              <div className="-ml-2 mt-2 inline-flex">
                <TactileButton
                  variant="quiet"
                  size="sm"
                  onClick={onAction}
                  disabled={isDisabled || isLoading}
                >
                  {actionLabel}
                </TactileButton>
              </div>
            </ForcedState>
          ) : null}
        </div>
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            disabled={isDisabled || isLoading}
            data-forced-state={forcedState === 'focus-visible' ? 'focus-visible' : undefined}
            aria-label="Dismiss notification"
            className="btn-quiet focus-ring -mr-1 -mt-1 !h-7 !w-7 !shrink-0 !px-0 transition-transform duration-150 active:scale-90"
          >
            <X size={12} weight="bold" />
          </button>
        ) : null}
      </div>
      {hasTimer ? (
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--line-soft)]">
          <div
            className="phase-grain h-full origin-left"
            style={{
              backgroundColor: styles.color,
              transform: `scaleX(${progress.toFixed(4)})`,
              opacity: paused ? 0.55 : 0.9,
              transition: reducedMotion ? 'none' : 'opacity 140ms var(--ease-out)',
            }}
          />
        </div>
      ) : null}
    </motion.section>
  );
}
