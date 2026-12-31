import { useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export type ProgressTone = 'neutral' | 'success' | 'danger';

export interface ProgressBarProps {
  value?: number;
  max?: number;
  label?: string;
  description?: string;
  indeterminate?: boolean;
  tone?: 'neutral' | 'success' | 'danger';
  variant?: 'bar' | 'circle';
  size?: number;
}

const TONE_COLORS: Record<ProgressTone, string> = {
  neutral: 'var(--viz-5)',
  success: 'var(--success-ink)',
  danger: 'var(--danger-ink)',
};

function normalize(value: number, max: number) {
  const safeValue = Number.isFinite(value) ? value : 0;
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  return Math.max(0, Math.min(100, (safeValue / safeMax) * 100));
}

export function ProgressBar({
  value = 0,
  max = 100,
  label = 'Progress',
  description,
  indeterminate = false,
  tone = 'neutral',
  variant = 'bar',
  size = 56,
}: ProgressBarProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const isIndeterminate = indeterminate || forcedState === 'loading';
  const isDisabled = forcedState === 'disabled';
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeValue = Number.isFinite(value) ? Math.min(safeMax, Math.max(0, value)) : 0;
  const percentage = normalize(safeValue, safeMax);
  const color = TONE_COLORS[tone];
  if (variant === 'circle') {
    return (
      <ProgressCircle
        value={value}
        max={max}
        label={label}
        indeterminate={indeterminate}
        tone={tone}
        size={size}
      />
    );
  }

  return (
    <div
      data-state={forcedState}
      className={`w-full ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''}`}
    >
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <span className="text-[length:var(--t-small)] font-medium text-[var(--ink-2)] transition-colors duration-[var(--dur-base)]">{label}</span>
        {!isIndeterminate ? (
          <span className="font-medium tabular-nums text-[length:var(--t-meta)] text-[var(--ink-2)] transition-colors duration-[var(--dur-base)]">
            {Math.round(percentage)}%
          </span>
        ) : null}
      </div>
      <div
        role="progressbar"
        data-forced-state={forcedState === 'default' ? undefined : forcedState}
        aria-label={label}
        aria-valuemin={isIndeterminate ? undefined : 0}
        aria-valuemax={isIndeterminate ? undefined : safeMax}
        aria-valuenow={isIndeterminate ? undefined : safeValue}
        aria-busy={isIndeterminate || undefined}
        className={`well relative h-2 overflow-hidden rounded-[3px] transition-[transform,box-shadow] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
          forcedState === 'hover'
            ? 'shadow-[var(--rim-sunken),0_0_0_1px_var(--line-strong)]'
            : forcedState === 'focus-visible'
              ? 'shadow-[var(--rim-sunken),0_0_0_2px_var(--bg-stage),0_0_0_3px_color-mix(in_srgb,var(--focus-ink)_65%,transparent)]'
              : ''
        } ${forcedState === 'active' ? 'scale-y-110' : ''}`}
      >
        {isIndeterminate ? (
          <div
            className="progress-indeterminate progress-value relative h-full overflow-hidden rounded-[3px]"
            style={{ backgroundColor: color }}
          />
        ) : (
          <motion.div
            className="progress-value relative h-full overflow-hidden rounded-[3px]"
            initial={false}
            animate={{ width: `${percentage}%` }}
            transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 410, damping: 34 }}
            style={{ backgroundColor: color }}
          />
        )}
      </div>
      {description ? (
        <p className="mt-2 text-[length:var(--t-meta)] text-[var(--ink-3)] transition-colors duration-[var(--dur-base)]">{description}</p>
      ) : null}
    </div>
  );
}

export interface ProgressCircleProps {
  value?: number;
  max?: number;
  label?: string;
  indeterminate?: boolean;
  tone?: ProgressTone;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function ProgressCircle({
  value = 0,
  max = 100,
  label = 'Progress',
  indeterminate = false,
  tone = 'neutral',
  size = 56,
  strokeWidth = 4,
  className = '',
}: ProgressCircleProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const isIndeterminate = indeterminate || forcedState === 'loading';
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeValue = Number.isFinite(value) ? Math.min(safeMax, Math.max(0, value)) : 0;
  const percentage = normalize(safeValue, safeMax);
  const ticks = size >= 48 ? 24 : 16;
  const grain = Math.max(2.4, strokeWidth * 0.78);
  const orbit = (size - grain) / 2 - 0.6;
  const filled = Math.round((percentage / 100) * ticks);
  const cx = size / 2;
  const cy = size / 2;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={isIndeterminate ? undefined : 0}
      aria-valuemax={isIndeterminate ? undefined : safeMax}
      aria-valuenow={isIndeterminate ? undefined : safeValue}
      aria-busy={isIndeterminate || undefined}
      data-state={forcedState}
      className={`relative inline-flex items-center justify-center transition-[transform] duration-[var(--dur-base)] ease-[var(--ease-out)] ${forcedState === 'disabled' ? 'opacity-[var(--opacity-disabled)]' : ''} ${forcedState === 'active' ? 'scale-105' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className={isIndeterminate && !reducedMotion ? 'animate-spin' : undefined}
      >
        {Array.from({ length: ticks }, (_, index) => {
          const t = index / ticks;
          const angle = t * Math.PI * 2 - Math.PI / 2;
          const lit = isIndeterminate || index < filled;
          const opacity = isIndeterminate ? 0.22 + t * 0.78 : lit ? 0.96 : 0.22;
          const side = isIndeterminate ? grain * (0.78 + t * 0.28) : grain;
          return (
            <rect
              key={index}
              x={cx + Math.cos(angle) * orbit - side / 2}
              y={cy + Math.sin(angle) * orbit - side / 2}
              width={side}
              height={side}
              rx={side * 0.28}
              fill={lit ? TONE_COLORS[tone] : 'var(--ink-4)'}
              opacity={opacity}
            />
          );
        })}
      </svg>
      {!isIndeterminate ? (
        <span className="absolute font-semibold tabular-nums text-[length:var(--t-meta)] text-[var(--ink-1)] transition-colors duration-[var(--dur-base)]">
          {Math.round(percentage)}
        </span>
      ) : null}
    </div>
  );
}
