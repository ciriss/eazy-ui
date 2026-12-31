import type { ReactNode } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  tone?: 'neutral' | 'warning' | 'danger';
}

const TONE_ICON_CLASS = {
  neutral: 'text-[var(--accent-ink)]',
  warning: 'text-[var(--warning-ink)]',
  danger: 'text-[var(--danger-ink)]',
} as const;

const TONE_BORDER_CLASS = {
  neutral: 'border-[var(--line-strong)]',
  warning: 'border-[color:color-mix(in_srgb,var(--warning)_45%,transparent)]',
  danger: 'border-[color:color-mix(in_srgb,var(--danger)_45%,transparent)]',
} as const;

export function EmptyState({ title, description, icon, action, tone = 'neutral' }: EmptyStateProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = forced === 'disabled';

  return (
    <div
      role={tone === 'neutral' ? 'status' : 'alert'}
      data-state={forced}
      data-forced-state={forced === 'default' ? undefined : forced}
      aria-busy={loading || undefined}
      aria-disabled={off || undefined}
      className={`lattice-wash machined-sheen relative flex min-w-0 flex-col items-center gap-2 overflow-hidden rounded-[var(--r-lg)] border bg-[var(--bg-panel)] px-6 py-10 text-center shadow-[var(--rim-full),var(--shadow-1)] ${TONE_BORDER_CLASS[tone]} ${
        forced === 'hover' ? 'bg-[var(--bg-hover)]' : ''
      } ${forced === 'active' ? 'scale-[0.992]' : ''} ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`}
    >
      {loading ? (
        <span className="relative z-[1] mb-2 grid size-11 place-items-center">
          <PixelRing size={18} />
        </span>
      ) : icon ? (
        <span
          aria-hidden="true"
          className={`relative z-[1] mb-2 grid size-11 place-items-center rounded-[var(--r-md)] bg-[color-mix(in_srgb,currentColor_10%,transparent)] shadow-[var(--rim-sunken)] ${TONE_ICON_CLASS[tone]}`}
        >
          {icon}
        </span>
      ) : null}
      <p className="relative z-[1] m-0 text-[length:var(--t-subtitle)] font-semibold leading-6 tracking-tight text-[var(--ink-1)]">{title}</p>
      {description ? (
        <p className="relative z-[1] m-0 max-w-[40ch] text-[length:var(--t-small)] leading-5 text-[var(--ink-3)]">{description}</p>
      ) : null}
      {action && !loading && !off ? <div className="relative z-[1] mt-2">{action}</div> : null}
    </div>
  );
}
