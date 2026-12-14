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
  const safeMax = max > 0 ? max : 100;
  return Math.max(0, Math.min(100, (value / safeMax) * 100));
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
  const safeMax = max > 0 ? max : 100;
  const percentage = normalize(value, safeMax);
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
      className={`w-full ${isDisabled ? 'opacity-45' : ''}`}
    >
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <span className="text-[length:var(--t-small)] font-medium text-[var(--ink-2)] transition-colors duration-200">{label}</span>
        {!isIndeterminate ? (
          <span className="font-medium tabular-nums text-[length:var(--t-meta)] text-[var(--ink-2)] transition-colors duration-200">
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
        aria-valuenow={isIndeterminate ? undefined : Math.min(safeMax, Math.max(0, value))}
        aria-busy={isIndeterminate || undefined}
        className={`well relative h-2 overflow-hidden rounded-full transition-[transform,box-shadow] duration-200 ease-out ${
          forcedState === 'hover'
            ? 'shadow-[var(--rim-sunken),0_0_0_1px_var(--line-strong)]'
            : forcedState === 'focus-visible'
              ? 'shadow-[var(--rim-sunken),0_0_0_2px_var(--bg-stage),0_0_0_3px_color-mix(in_srgb,var(--focus-ink)_65%,transparent)]'
              : ''
        } ${forcedState === 'active' ? 'scale-y-110' : ''}`}
      >
        {isIndeterminate ? (
          <div
            className="progress-indeterminate progress-value relative h-full overflow-hidden rounded-full"
            style={{ backgroundColor: color }}
          />
        ) : (
          <motion.div
            className="progress-value relative h-full overflow-hidden rounded-full"
            initial={false}
            animate={{ width: `${percentage}%` }}
            transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 410, damping: 34 }}
            style={{ backgroundColor: color }}
          />
        )}
      </div>
      {description ? (
        <p className="mt-2 text-[length:var(--t-meta)] text-[var(--ink-3)] transition-colors duration-200">{description}</p>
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
  const safeMax = max > 0 ? max : 100;
  const percentage = normalize(value, safeMax);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - percentage / 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={isIndeterminate ? undefined : 0}
      aria-valuemax={isIndeterminate ? undefined : safeMax}
      aria-valuenow={isIndeterminate ? undefined : Math.min(safeMax, Math.max(0, value))}
      aria-busy={isIndeterminate || undefined}
      data-state={forcedState}
      className={`relative inline-flex items-center justify-center transition-[transform] duration-200 ease-out ${forcedState === 'disabled' ? 'opacity-45' : ''} ${forcedState === 'active' ? 'scale-105' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={isIndeterminate ? 'animate-spin' : '-rotate-90'}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-track)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          initial={false}
          animate={{ strokeDashoffset: isIndeterminate ? 0 : targetOffset }}
          transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 410, damping: 34 }}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={TONE_COLORS[tone]}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={isIndeterminate ? `${circumference * 0.28} ${circumference * 0.72}` : circumference}
          className="transition-[stroke] duration-200"
        />
      </svg>
      {!isIndeterminate ? (
        <span className="absolute font-semibold tabular-nums text-[length:var(--t-meta)] text-[var(--ink-1)] transition-colors duration-200">
          {Math.round(percentage)}
        </span>
      ) : null}
    </div>
  );
}
