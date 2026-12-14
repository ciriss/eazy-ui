import type { ReactNode } from 'react';
import { useForcedState } from '../context/ForcedStateContext';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
export type BadgeSize = 'sm' | 'md';

interface ToneStyle {
  background: string;
  hoverBackground: string;
  color: string;
  border: string;
}

/**
 * Soft tints only. The label uses each signal's ink token, the fill uses the
 * matching soft token, and the hairline edge mixes the tone paint, so a badge
 * reads as one object in both themes.
 */
const TONE_STYLES: Record<BadgeTone, ToneStyle> = {
  neutral: {
    background: 'var(--bg-raised)',
    hoverBackground: 'var(--bg-hover)',
    color: 'var(--ink-2)',
    border: 'var(--line-strong)',
  },
  accent: {
    background: 'var(--accent-tint)',
    hoverBackground: 'color-mix(in srgb, var(--accent) 24%, transparent)',
    color: 'var(--accent-ink)',
    border: 'color-mix(in srgb, var(--accent) 34%, transparent)',
  },
  success: {
    background: 'var(--success-soft)',
    hoverBackground: 'color-mix(in srgb, var(--success) 24%, transparent)',
    color: 'var(--success-ink)',
    border: 'color-mix(in srgb, var(--success) 32%, transparent)',
  },
  warning: {
    background: 'var(--warning-soft)',
    hoverBackground: 'color-mix(in srgb, var(--warning) 24%, transparent)',
    color: 'var(--warning-ink)',
    border: 'color-mix(in srgb, var(--warning) 32%, transparent)',
  },
  danger: {
    background: 'var(--danger-soft)',
    hoverBackground: 'color-mix(in srgb, var(--danger) 24%, transparent)',
    color: 'var(--danger-ink)',
    border: 'color-mix(in srgb, var(--danger) 34%, transparent)',
  },
};

const SIZE_CLASS: Record<BadgeSize, string> = {
  sm: 'min-h-5 gap-1.5 px-2 text-[length:var(--t-micro)]',
  md: 'min-h-[22px] gap-1.5 px-2.5 text-[length:var(--t-meta)]',
};

const STACKED_SIZE_CLASS: Record<BadgeSize, string> = {
  sm: 'gap-0.5 px-2 py-1 text-[length:var(--t-micro)]',
  md: 'gap-0.5 px-2.5 py-1 text-[length:var(--t-meta)]',
};

export interface BadgeProps {
  /** The status word: one or two words. Omit when the badge is a bare count. */
  children?: ReactNode;
  /** Soft signal tint. Neutral for a kind or a stage, not a live status. */
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
  size?: 'sm' | 'md';
  /** A leading dot in the tone's ink, hidden from screen readers. */
  dot?: boolean;
  /** The dot becomes a four-cell activity indicator. Implies dot. */
  live?: boolean;
  /** A small node before the label, already painted in the tone's ink. */
  icon?: ReactNode;
  /** Makes the badge a count; above max it renders as max+. */
  count?: number;
  /** Highest count before the plus form, 99 by default. */
  max?: number;
  /** Optional second line: a quiet mono detail under the status word. */
  detail?: ReactNode;
  'aria-label'?: string;
}

/**
 * A status label that carries the tone: soft fill, hairline edge, an optional
 * live dot and an optional second mono line for the detail a run needs.
 *
 * A badge is passive. Only the Studio inspector previews a host's interaction states.
 */
export function Badge({
  children,
  tone = 'neutral',
  size = 'sm',
  dot = false,
  live = false,
  icon,
  count,
  max = 99,
  detail,
  'aria-label': ariaLabel,
}: BadgeProps) {
  const forcedState = useForcedState();
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const isHovered = forcedState === 'hover';
  const isStacked = detail !== undefined && detail !== null;

  const style = TONE_STYLES[tone];
  const showDot = (dot || live) && !isLoading;
  const displayCount =
    count === undefined
      ? null
      : count > max
        ? `${max}+`
        : Math.max(0, Math.round(count)).toLocaleString();

  const label = children ?? displayCount;
  if (label === null || label === undefined || label === '') return null;

  const leading =
    isLoading ? (
      <span
        aria-hidden="true"
        className="h-[7px] w-[7px] shrink-0 animate-spin rounded-full border border-current border-t-transparent opacity-80"
        style={{ animationDuration: '900ms' }}
      />
    ) : showDot ? (
      <span aria-hidden="true" className={live ? 'live-mark' : 'size-1.5 shrink-0 rounded-full bg-current'} />
    ) : icon ? (
      <span aria-hidden="true" className="flex shrink-0 items-center">
        {icon}
      </span>
    ) : null;

  return (
    <span
      data-state={forcedState}
      data-forced-state={forcedState === 'default' ? undefined : forcedState}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      aria-label={ariaLabel}
      className={`focus-ring inline-flex max-w-full align-middle leading-[1.45] ${forcedState === 'active' ? 'tactile-press' : ''} ${
        isStacked
          ? `flex-col items-start rounded-[var(--r-sm)] ${STACKED_SIZE_CLASS[size]}`
          : `${SIZE_CLASS[size]} items-center ${count !== undefined && children == null ? 'justify-center rounded-full' : 'rounded-[var(--r-xs)]'}`
      } ${isDisabled ? 'pointer-events-none opacity-45' : ''}`}
      style={{
        color: style.color,
        backgroundColor: isHovered ? style.hoverBackground : style.background,
        boxShadow: isHovered
          ? `inset 0 0 0 1px ${style.border}, 0 1px 2px -1px color-mix(in srgb, var(--shadow-color) 45%, transparent)`
          : `inset 0 0 0 1px ${style.border}`,
      }}
    >
      {isStacked ? (
        <>
          <span className="flex min-w-0 max-w-full items-center gap-1.5">
            {leading}
            <span className="truncate font-medium tracking-[-0.01em] tabular-nums">{label}</span>
          </span>
          <span
            className="max-w-full truncate text-[length:var(--t-micro)] leading-[1.35] tracking-tight text-current"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {detail}
          </span>
        </>
      ) : (
        <>
          {leading}
          <span className="truncate font-medium tracking-[-0.01em] tabular-nums">{label}</span>
        </>
      )}
    </span>
  );
}
