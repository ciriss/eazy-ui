import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { useForcedState } from '../context/ForcedStateContext';

export type SkeletonTone = 'base' | 'raised';

const TONE_BACKGROUND: Record<SkeletonTone, string> = {
  base: 'color-mix(in srgb, var(--ink-3) 18%, var(--bg-panel))',
  raised: 'color-mix(in srgb, var(--ink-3) 10%, var(--bg-raised))',
};

const TONE_HOVER_BACKGROUND: Record<SkeletonTone, string> = {
  base: 'var(--bg-hover)',
  raised: 'var(--bg-raised)',
};

export interface SkeletonProps {
  /** px or any CSS length; never wider than its parent. */
  width?: number | string;
  /** The shape's own height, 12px by default. */
  height?: number | string;
  /** Corner radius; "50%" for an avatar, a var(--r-*) token for a surface. */
  radius?: number | string;
  /**
   * Puts the shape in a box as tall as the text line it replaces (true is one
   * line-height) and centers it there, so the row keeps its height.
   */
  line?: boolean | number | string;
}

function length(value: number | string | undefined, fallback: string): string {
  if (value === undefined) return fallback;
  return typeof value === 'number' ? `${value}px` : value;
}

/**
 * A gray shape in the exact size of the content it stands in for.
 *
 * Skeletons are decorative: the shapes are aria-hidden and the announcement
 * lives on SkeletonLoading, one status for the whole area. Shapes mounted together pulse in phase.
 *
 * States: hover brightens the fill; focus-visible draws the
 * shared ring; active presses the shape in; loading sets aria-busy; disabled
 * freezes the shape flat, without the pulse.
 */
export function Skeleton({
  width,
  height = 12,
  radius = 6,
  line,
}: SkeletonProps) {
  const forcedState = useForcedState();
  const tone: SkeletonTone = 'base';
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const isHovered = forcedState === 'hover';
  const isActive = forcedState === 'active';
  const isFocus = forcedState === 'focus-visible';
  const isLineBox = line !== undefined && line !== false;

  const shapeStyle: CSSProperties = {
    width: length(width, '100%'),
    height: length(height, '12px'),
    maxWidth: '100%',
    borderRadius: length(radius, 'var(--r-xs)'),
    backgroundColor: isDisabled
      ? 'var(--bg-sunken)'
      : isHovered || isActive
        ? TONE_HOVER_BACKGROUND[tone]
        : TONE_BACKGROUND[tone],
    transform: isActive ? 'scale(0.99)' : undefined,
    transition:
      'background-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out)',
    ...(isFocus
      ? {
          outline: '1.5px solid var(--focus-ring)',
          outlineOffset: 2,
          boxShadow: '0 0 0 2px var(--bg-stage), 0 0 0 3.5px var(--focus-ring-soft)',
        }
      : null),
  };

  const shapeClass = `block shrink-0 ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : 'skeleton-sweep'}`;
  const stateProps = {
    'data-state': forcedState,
    'data-forced-state': forcedState === 'default' ? undefined : forcedState,
    'aria-hidden': true as const,
    'aria-busy': isLoading || undefined,
    'aria-disabled': isDisabled || undefined,
  };

  if (!isLineBox) {
    return (
      <span
        {...stateProps}
        className={shapeClass}
        style={shapeStyle}
      />
    );
  }

  return (
    <span
      {...stateProps}
      className="flex w-full items-center"
      style={{ height: line === true ? '1lh' : length(line as number | string, '1lh') }}
    >
      <span className={shapeClass} style={shapeStyle} />
    </span>
  );
}

export interface SkeletonLoadingProps {
  /** What loads, for screen readers: for example Loading runs. */
  label?: string;
  children: ReactNode;
  /**
   * Delay in milliseconds before the shapes appear, so a fast load goes
   * straight to the data instead of flashing gray. Default 150.
   */
  delay?: number;
  /** The real layout's class, so the skeleton rows sit in the same grid. */
  className?: string;
}

/**
 * One status for a loading area and a short delay before the gray shapes
 * appear. Swap it for the real content when the data lands; the status and the
 * aria-busy go with it.
 *
 * States: focus-visible draws the shared ring around the region; active presses
 * it in; loading forces aria-busy; disabled stops announcing anything and drops
 * the region to 45% while leaving the shapes in place.
 */
export function SkeletonLoading({
  label = 'Loading',
  children,
  delay = 150,
  className = '',
}: SkeletonLoadingProps) {
  const forcedState = useForcedState();
  const [visible, setVisible] = useState(delay <= 0);

  useEffect(() => {
    if (delay <= 0) {
      setVisible(true);
      return;
    }
    setVisible(false);
    const timer = window.setTimeout(() => setVisible(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading' || forcedState === 'default';
  const isActive = forcedState === 'active';

  return (
    <div
      data-state={forcedState}
      data-forced-state={forcedState === 'default' ? undefined : forcedState}
      role="status"
      aria-live="polite"
      aria-label={label}
      aria-busy={isLoading && !isDisabled ? true : undefined}
      aria-disabled={isDisabled || undefined}
      className={`focus-ring transition-[opacity,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
        visible || isDisabled ? 'opacity-100' : 'opacity-0'
      } ${isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''} ${
        isActive ? 'scale-[0.995]' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}
