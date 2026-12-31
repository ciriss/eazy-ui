import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import {
  ArrowClockwise,
  ArrowsInSimple,
  ArrowsOutSimple,
  Check,
  Export,
  Pause,
  Play,
  Rows,
  SquaresFour,
  SquareSplitHorizontal,
} from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { mergeRefs, useMachinedRim } from '../hooks/useTactilePhysics';
import type { AspectRatioMode, StudioViewMode } from '../types/studio';
import { writeToClipboard } from '../utils/clipboard';

export interface StageCapsuleProps {
  isPlaying: boolean;
  onTogglePlay?: () => void;
  aspectRatio: AspectRatioMode;
  onAspectRatioChange?: (ratio: AspectRatioMode) => void;
  viewMode?: StudioViewMode;
  onViewModeChange?: (mode: StudioViewMode) => void;
  isExpandedStage?: boolean;
  onToggleExpandedStage?: () => void;
  onShare?: () => void;
  instanceId?: string;
  className?: string;
}

/** A segment background that slides between options instead of fading.
    Sits behind the label via an isolated stacking context on the button. */
function SlidingThumb({ id, scrubbing = false }: { id: string; scrubbing?: boolean }) {
  const reducedMotion = useStudioReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      layoutId={id}
      animate={
        reducedMotion
          ? { scaleX: 1, scaleY: 1 }
          : scrubbing
            ? { scaleX: 1.04, scaleY: 0.97 }
            : { scaleX: 1, scaleY: 1 }
      }
      className="absolute inset-0 rounded-[var(--r-md)] bg-[var(--bg-raised)]"
      style={{ boxShadow: 'var(--rim-top), 0 2px 6px color-mix(in srgb, var(--shadow-color) 50%, transparent)' }}
      transition={
        reducedMotion
          ? { duration: 0 }
          : {
              layout: { type: 'spring', stiffness: 460, damping: 36 },
              scaleX: { type: 'spring', stiffness: 500, damping: 32 },
              scaleY: { type: 'spring', stiffness: 500, damping: 32 },
            }
      }
    />
  );
}

/**
 * Enables >3px hold-and-drag scrubbing across a discrete segment button group
 * without ever swallowing standard <=3px clicks or keyboard activation.
 */
function useSegmentScrub<T extends string>(
  currentValue: T | undefined,
  onSelect: ((next: T) => void) | undefined,
  disabled: boolean,
) {
  const [isScrubbing, setIsScrubbing] = useState(false);
  const currentRef = useRef<T | undefined>(currentValue);
  currentRef.current = currentValue;

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    captured: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const selectAtClientX = (container: HTMLElement, clientX: number) => {
    if (!onSelect) return;
    const buttons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-seg-value]:not(:disabled)'),
    );
    if (buttons.length === 0) return;

    let chosen: HTMLButtonElement = buttons[0];
    let bestDist = Infinity;

    for (const btn of buttons) {
      const rect = btn.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right) {
        chosen = btn;
        bestDist = 0;
        break;
      }
      const center = (rect.left + rect.right) * 0.5;
      const dist = Math.abs(clientX - center);
      if (dist < bestDist) {
        bestDist = dist;
        chosen = btn;
      }
    }

    const nextVal = chosen.dataset.segValue as T | undefined;
    if (nextVal && nextVal !== currentRef.current) {
      currentRef.current = nextVal;
      onSelect(nextVal);
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || !onSelect) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClickRef.current = false;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      captured: false,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId || disabled || !onSelect) return;

    if (!drag.captured) {
      if (Math.abs(e.clientX - drag.startX) <= 3) return;
      drag.captured = true;
      suppressClickRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsScrubbing(true);
    }

    selectAtClientX(e.currentTarget, e.clientX);
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>, commitFinal: boolean) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;

    if (drag.captured) {
      if (commitFinal && !disabled) {
        selectAtClientX(e.currentTarget, e.clientX);
      }
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }

    dragRef.current = null;
    setIsScrubbing(false);
  };

  const onClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return {
    isScrubbing,
    groupScrubProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: ReactPointerEvent<HTMLDivElement>) => finishDrag(e, true),
      onPointerCancel: (e: ReactPointerEvent<HTMLDivElement>) => finishDrag(e, false),
      onClickCapture,
    },
  };
}

export function StageCapsule({
  isPlaying,
  onTogglePlay,
  aspectRatio,
  onAspectRatioChange,
  viewMode,
  onViewModeChange,
  isExpandedStage = false,
  onToggleExpandedStage,
  onShare,
  instanceId = 'primary',
  className = '',
}: StageCapsuleProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const toolbarRef = useRef<HTMLDivElement>(null);

  const [shareState, setShareState] = useState<'idle' | 'copied' | 'retry'>('idle');
  const shareLabel = shareState === 'copied' ? 'Copied' : shareState === 'retry' ? 'Copy link failed, try again' : 'Share link';
  const [activeItemId, setActiveItemId] = useState<string>('transport');

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled || isLoading,
  });

  const ratioScrub = useSegmentScrub<AspectRatioMode>(
    aspectRatio,
    onAspectRatioChange,
    isDisabled || isLoading,
  );
  const viewScrub = useSegmentScrub<StudioViewMode>(
    viewMode,
    onViewModeChange,
    isDisabled || isLoading || !viewMode || !onViewModeChange,
  );

  useEffect(() => {
    if (shareState !== 'copied') return;
    const timer = window.setTimeout(() => setShareState('idle'), 1600);
    return () => window.clearTimeout(timer);
  }, [shareState]);

  const availableItemIds: string[] = [
    ...(onTogglePlay ? ['transport'] : []),
    ...(onAspectRatioChange ? ['ratio-16:9', 'ratio-9:16'] : []),
    ...(viewMode && onViewModeChange ? ['view-stage', 'view-composed', 'view-spec'] : []),
    ...(onToggleExpandedStage ? ['expand'] : []),
    'share',
  ];
  const effectiveActiveId = availableItemIds.includes(activeItemId)
    ? activeItemId
    : availableItemIds[0];

  const handleToolbarKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    if (
      e.key !== 'ArrowRight' &&
      e.key !== 'ArrowLeft' &&
      e.key !== 'Home' &&
      e.key !== 'End'
    ) {
      return;
    }

    const items = Array.from(
      toolbarRef.current?.querySelectorAll<HTMLButtonElement>(
        '[data-capsule-item]:not(:disabled)',
      ) ?? [],
    );
    if (items.length === 0) return;

    let currentIdx = items.findIndex((el) => el === document.activeElement);
    if (currentIdx === -1) {
      currentIdx = items.findIndex((el) => el.dataset.capsuleItem === effectiveActiveId);
    }
    if (currentIdx === -1) currentIdx = 0;

    let nextIdx = currentIdx;
    if (e.key === 'ArrowRight') {
      nextIdx = (currentIdx + 1) % items.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (currentIdx - 1 + items.length) % items.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = items.length - 1;
    }

    e.preventDefault();
    const target = items[nextIdx];
    if (target?.dataset.capsuleItem) {
      setActiveItemId(target.dataset.capsuleItem);
    }
    target?.focus();
  };

  const handleShareClick = async () => {
    if (isDisabled || isLoading) return;
    setShareState('idle');
    if (onShare) {
      onShare();
      return;
    }
    try {
      await writeToClipboard(window.location.href);
      setShareState('copied');
    } catch {
      setShareState('retry');
    }
  };

  const itemTabIndex = (id: string) =>
    isDisabled ? -1 : effectiveActiveId === id ? 0 : -1;

  const divider = (
    <span className="mx-0.5 h-4 w-px shrink-0 bg-[var(--line)]" aria-hidden="true" />
  );

  if (isLoading) {
    return (
      <div
        role="toolbar"
        aria-label="Loading"
        aria-busy="true"
        className={`skeleton-sweep inline-flex h-11 items-center gap-3 overflow-hidden rounded-full bg-[var(--bg-panel)] px-4 shadow-[var(--rim-full),var(--shadow-2)] ${className}`}
      >
        <div className="h-5 w-9 rounded-[var(--r-md)] bg-[var(--bg-raised)]" />
        <div className="h-5 w-20 rounded-[var(--r-md)] bg-[var(--bg-raised)]" />
        <div className="h-5 w-12 rounded-[var(--r-md)] bg-[var(--bg-raised)]" />
      </div>
    );
  }

  return (
    <div
      ref={mergeRefs(toolbarRef, rimRef)}
      role="toolbar"
      aria-label="Stage precision controls"
      data-state={forcedState}
      onKeyDown={handleToolbarKeyDown}
      {...rimProps}
      className={`stage-capsule machined-sheen inline-flex h-12 max-w-full items-center gap-0.5 rounded-[var(--r-lg)] bg-[var(--bg-panel)]/95 p-1.5 shadow-[var(--rim-full),var(--shadow-2)] backdrop-blur-xl ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      } ${className}`}
    >
      {onTogglePlay && (
        <>
          <button
            type="button"
            data-capsule-item="transport"
            tabIndex={itemTabIndex('transport')}
            disabled={isDisabled}
            onFocus={() => setActiveItemId('transport')}
            onClick={onTogglePlay}
            aria-pressed={isPlaying}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            title={isPlaying ? 'Pause' : 'Play'}
            data-forced-state={
              simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
            }
            className={`tactile-press focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--r-md)] px-2.5 transition-[background-color,color,box-shadow] duration-[var(--dur-fast)] ${
              simulateHover
                ? 'bg-[var(--bg-raised)] text-[var(--ink-1)]'
                : isPlaying
                  ? 'bg-[var(--bg-raised)] text-[var(--ink-1)]'
                  : 'text-[var(--ink-2)] hover:bg-[var(--bg-raised)]/60 hover:text-[var(--ink-1)]'
            }`}
            style={{ boxShadow: isPlaying ? 'var(--rim-top), 0 2px 6px color-mix(in srgb, var(--shadow-color) 50%, transparent)' : 'none' }}
          >
            {isPlaying ? <Pause size={13} weight="fill" /> : <Play size={13} weight="fill" />}
          </button>

          {onAspectRatioChange && divider}
        </>
      )}

      {onAspectRatioChange && (
        <div
          role="group"
          aria-label="Viewport aspect ratio"
          {...ratioScrub.groupScrubProps}
          className={`relative inline-flex h-9 touch-none select-none items-center ${
            ratioScrub.isScrubbing ? 'cursor-grabbing' : ''
          }`}
        >
          {(['16:9', '9:16'] as const).map((ratio) => {
            const active = aspectRatio === ratio;
            const itemId = `ratio-${ratio}`;
            return (
              <button
                key={ratio}
                type="button"
                data-capsule-item={itemId}
                data-seg-value={ratio}
                tabIndex={itemTabIndex(itemId)}
                disabled={isDisabled}
                onFocus={() => setActiveItemId(itemId)}
                onClick={() => onAspectRatioChange(ratio)}
                aria-pressed={active}
                className={`tactile-press focus-ring relative inline-flex h-9 items-center justify-center rounded-[var(--r-md)] px-3 text-[length:var(--t-meta)] font-medium ${
                  active ? 'text-[var(--ink-1)]' : 'text-[var(--ink-4)] hover:text-[var(--ink-2)]'
                }`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {active && (
                  <SlidingThumb
                    id={`capsule-ratio-${instanceId}`}
                    scrubbing={ratioScrub.isScrubbing}
                  />
                )}
                <span className="relative z-10">{ratio}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* View mode */}
      {viewMode && onViewModeChange && (
        <>
          {(onAspectRatioChange || onTogglePlay) && divider}
          <div
            role="group"
            aria-label="Studio presentation mode"
            {...viewScrub.groupScrubProps}
            className={`relative inline-flex h-9 touch-none select-none items-center ${
              viewScrub.isScrubbing ? 'cursor-grabbing' : ''
            }`}
          >
            {(
              [
                { id: 'stage', label: 'Stage', Icon: SquareSplitHorizontal },
                { id: 'composed', label: 'Compose', Icon: SquaresFour },
                { id: 'spec', label: 'Spec', Icon: Rows },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = viewMode === id;
              const itemId = `view-${id}`;
              return (
                <button
                  key={id}
                  type="button"
                  data-capsule-item={itemId}
                  data-seg-value={id}
                  tabIndex={itemTabIndex(itemId)}
                  disabled={isDisabled}
                  onFocus={() => setActiveItemId(itemId)}
                  onClick={() => onViewModeChange(id)}
                  aria-pressed={active}
                  aria-label={label}
                  title={label}
                  className={`tactile-press focus-ring relative inline-flex h-9 items-center gap-1.5 rounded-[var(--r-md)] px-2.5 text-[length:var(--t-meta)] font-medium ${
                    active ? 'text-[var(--ink-1)]' : 'text-[var(--ink-4)] hover:text-[var(--ink-2)]'
                  }`}
                >
                  {active && (
                    <SlidingThumb
                      id={`capsule-view-${instanceId}`}
                      scrubbing={viewScrub.isScrubbing}
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Icon size={16} weight={active ? 'bold' : 'regular'} />
                    <span className="capsule-label hidden sm:inline">{label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {(onTogglePlay || onAspectRatioChange || (viewMode && onViewModeChange)) && divider}

      {/* Stage expand + share */}
      <div className="inline-flex items-center gap-0.5">
        {onToggleExpandedStage && (
          <button
            type="button"
            data-capsule-item="expand"
            tabIndex={itemTabIndex('expand')}
            disabled={isDisabled}
            onFocus={() => setActiveItemId('expand')}
            onClick={onToggleExpandedStage}
            aria-pressed={isExpandedStage}
            aria-label={isExpandedStage ? 'Exit expanded stage' : 'Expand stage canvas'}
            title={isExpandedStage ? 'Restore sidebar' : 'Expand stage'}
            className="tactile-press focus-ring inline-flex h-9 w-9 items-center justify-center rounded-[var(--r-md)] text-[var(--ink-3)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)]"
          >
            {isExpandedStage ? (
              <ArrowsInSimple size={14} />
            ) : (
              <ArrowsOutSimple size={14} />
            )}
          </button>
        )}

        <button
          type="button"
          data-capsule-item="share"
          data-feedback={shareState !== 'idle' || undefined}
          tabIndex={itemTabIndex('share')}
          disabled={isDisabled}
          onFocus={() => setActiveItemId('share')}
          onClick={() => void handleShareClick()}
          aria-label={shareLabel}
          title={shareLabel}
          className="tactile-press focus-ring inline-flex h-8 min-w-8 items-center justify-center rounded-full text-[length:var(--t-meta)] text-[var(--ink-3)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)] data-[feedback]:bg-[var(--bg-raised)]"
        >
          <motion.span
            key={shareState}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 440, damping: 34 }}
            className={`inline-flex h-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap ${shareState === 'idle' ? 'w-8' : 'share-result px-2.5'}`}
          >
            {shareState === 'idle' ? <Export size={14} /> : shareState === 'copied' ? (
              <><Check size={14} weight="bold" className="text-[var(--accent-ink)]" /><span>Copied</span></>
            ) : (
              <><ArrowClockwise size={14} className="text-[var(--danger-ink)]" /><span>Retry</span></>
            )}
          </motion.span>
        </button>
        <span className="sr-only" role="status">{shareState !== 'idle' ? shareLabel : ''}</span>
      </div>
    </div>
  );
}
