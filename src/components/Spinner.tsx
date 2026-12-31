import { useForcedState } from '../context/ForcedStateContext';
import { ThinkingLoader } from './ThinkingLoader';

export type SpinnerTone = 'current' | 'muted' | 'accent';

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

export interface PixelRingProps {
  /** Width and height in pixels. */
  size?: number;
  /** When false, the ring holds still. */
  spinning?: boolean;
  /** One turn in milliseconds. */
  durationMs?: number;
  className?: string;
}

/**
 * A ring of discrete grains. Opacity climbs around the circle so a turn reads
 * as a wavefront rather than a continuous arc.
 */
export function PixelRing({
  size = 14,
  spinning = true,
  durationMs = 750,
  className = '',
}: PixelRingProps) {
  const dots = size >= 22 ? 12 : 8;
  const grainPx = Math.max(1.7, Math.min(2.55, size * 0.155));
  const grain = (grainPx * 24) / size;
  const radius = 12 - grain / 2 - 0.7;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={`block ${spinning ? 'animate-spin' : ''} ${className}`.trim()}
      style={{ animationDuration: `${durationMs}ms`, animationTimingFunction: 'linear' }}
    >
      {Array.from({ length: dots }, (_, index) => {
        const t = index / dots;
        const angle = t * Math.PI * 2 - Math.PI / 2;
        const opacity = 0.28 + t * 0.72;
        const side = grain * (0.78 + t * 0.28);
        return (
          <rect
            key={index}
            x={12 + Math.cos(angle) * radius - side / 2}
            y={12 + Math.sin(angle) * radius - side / 2}
            width={side}
            height={side}
            rx={side * 0.28}
            fill="currentColor"
            opacity={opacity}
          />
        );
      })}
    </svg>
  );
}

export interface SpinnerProps {
  /** Width and height in pixels. */
  size?: number;
  /**
   * Announced as a status when present. Leave it out when the text next to the
   * spinner already says what runs: the mark is then hidden from screen readers.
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
 * A small turning ring of grains for work that runs right now.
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
  const turnDuration = isLoading ? 620 : 750;
  const color = isHovered ? TONE_HOVER_COLOR[tone] : TONE_COLOR[tone];

  return (
    <span
      data-state={forcedState}
      data-forced-state={forcedState === 'default' ? undefined : forcedState}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      className={`focus-ring inline-flex items-center align-middle transition-[color,opacity,transform] duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
        forcedState === 'active' && !isDisabled ? 'scale-90' : ''
      } ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''}`}
      style={color ? { color } : undefined}
    >
      <span
        aria-hidden="true"
        className="relative inline-flex shrink-0 items-center justify-center align-middle"
        style={{ width: size, height: size }}
      >
        <PixelRing size={size} spinning={!isDisabled} durationMs={turnDuration} />
      </span>
    </span>
  );
}
