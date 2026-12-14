import { useForcedState } from '../context/ForcedStateContext';
import { ThinkingLoader } from './ThinkingLoader';

export type SpinnerTone = 'current' | 'muted' | 'accent';

const RADIUS = 10;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const TONE_COLOR: Record<SpinnerTone, string | undefined> = {
  current: undefined,
  muted: 'var(--ink-3)',
  accent: 'var(--accent)',
};

const TONE_HOVER_COLOR: Record<SpinnerTone, string | undefined> = {
  current: undefined,
  muted: 'var(--ink-2)',
  accent: 'var(--accent-ink)',
};

export interface SpinnerProps {
  /** Width and height in pixels. */
  size?: number;
  /**
   * Announced as a status when present. Leave it out when the text next to the
   * spinner already says what runs: the arc is then hidden from screen readers.
   */
  label?: string;
  /** Drawn in the surrounding text color by default. */
  tone?: 'current' | 'muted' | 'accent';
  /** Phase labels for an inline thinking-progress indicator. */
  phases?: string[];
  /** Settled state (boolean or custom completion label) when phases are supplied. */
  done?: boolean | string;
  /** Chip framing when rendering phased thinking progress. */
  variant?: 'plain' | 'pill';
}

/**
 * A small turning arc for work that runs right now: a faint ring in the text
 * color, an arc in the same ink, any size.
 *
 * States: hover firms the ink; focus-visible draws the shared ring; active
 * presses the mark down; loading turns faster and keeps aria-busy; disabled
 * stops the turn and drops the mark to 40% without announcing anything.
 */
export function Spinner({
  size = 14,
  label,
  tone = 'current',
  phases,
  done,
  variant = 'pill',
}: SpinnerProps) {
  const forcedState = useForcedState();

  if (phases !== undefined || done !== undefined) {
    return (
      <ThinkingLoader
        phases={phases}
        done={Boolean(done)}
        doneLabel={typeof done === 'string' ? done : undefined}
        variant={variant}
        size={size <= 14 ? 'sm' : 'md'}
      />
    );
  }

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const isHovered = forcedState === 'hover';
  // strokeWidth is the ring thickness in pixels; convert it to viewBox units so
  // a 12px mark and a 32px mark read with the same weight.
  const strokePx = Math.max(1.5, size * 0.075);
  const stroke = (strokePx * 24) / size;
  const arc = CIRCUMFERENCE * (isLoading ? 0.48 : 0.35);
  const turnDuration = isLoading ? 620 : 750;
  const color = isHovered ? TONE_HOVER_COLOR[tone] : TONE_COLOR[tone];

  const ring = (
    <span
      aria-hidden="true"
      className="relative inline-flex shrink-0 items-center justify-center align-middle"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        focusable="false"
        className={`block ${isDisabled ? '' : 'animate-spin'}`}
        style={{ animationDuration: `${turnDuration}ms`, animationTimingFunction: 'linear' }}
      >
        <circle
          cx="12"
          cy="12"
          r={RADIUS}
          stroke="currentColor"
          strokeOpacity={0.13}
          strokeWidth={stroke}
        />
        <circle
          cx="12"
          cy="12"
          r={RADIUS}
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${arc} ${CIRCUMFERENCE - arc}`}
          transform="rotate(-90 12 12)"
        />
        <circle
          cx="12"
          cy="12"
          r={RADIUS}
          stroke="currentColor"
          strokeOpacity={0.52}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE * 0.08} ${CIRCUMFERENCE * 0.92}`}
          transform="rotate(-150 12 12)"
        />
      </svg>
    </span>
  );

  return (
    <span
      data-state={forcedState}
      data-forced-state={forcedState === 'default' ? undefined : forcedState}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      className={`focus-ring inline-flex items-center align-middle transition-[color,opacity,transform] duration-[160ms] ease-[var(--ease-out)] ${
        forcedState === 'active' && !isDisabled ? 'scale-90' : ''
      } ${isDisabled ? 'opacity-40' : ''}`}
      style={color ? { color } : undefined}
    >
      {ring}
    </span>
  );
}
