import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { ArrowCounterClockwise, ClockCounterClockwise, X } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

import { Kbd } from './SwitchField';

export interface UndoToastItem {
  id: string;
  label: string;
  detail?: string;
  durationMs?: number;
}

export interface UndoToastProps {
  item: UndoToastItem | null;
  onUndo: (item: UndoToastItem) => void;
  onDismiss: (item: UndoToastItem) => void;
  onExpire?: (item: UndoToastItem) => void;
  undoLabel?: string;
  /** Enables global ⌘Z / Ctrl+Z capture while visible. */
  enableShortcut?: boolean;
  className?: string;
}

const SWIPE_CAPTURE_THRESHOLD_PX = 4;
const SWIPE_DISMISS_THRESHOLD_PX = 72;

/**
 * Coyote Time optimistic undo capsule. Gives creators a calm grace window
 * before a destructive action commits, pausing the depleting hairline bar
 * whenever the pointer hovers, focus enters or the capsule is grabbed, and
 * supporting horizontal swipe-to-dismiss with spring recoil below 72px.
 */
export function UndoToast({
  item,
  onUndo,
  onDismiss,
  onExpire,
  undoLabel = 'Undo',
  enableShortcut = true,
  className = '',
}: UndoToastProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [grabbed, setGrabbed] = useState(false);
  const progress = useMotionValue(1);
  const swipeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    captured: boolean;
    dx: number;
  } | null>(null);

  const dragX = useMotionValue(0);
  const swipeOpacity = useTransform(dragX, [-170, 0, 170], [0.35, 1, 0.35]);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { ref: surfaceRef, getRimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled || isLoading,
  });

  const durationMs = item?.durationMs ?? 5000;
  const effectivePaused =
    hoverPaused || focusPaused || grabbed || simulateHover || isDisabled || isLoading;

  useEffect(() => {
    progress.jump(1);
    if (!item) setHoverPaused(false);
    setFocusPaused(false);
    setGrabbed(false);
    swipeRef.current = null;
    dragX.jump(0);
  }, [item?.id, item?.durationMs, dragX, progress]);

  useEffect(() => {
    if (reducedMotion) {
      swipeRef.current = null;
      setGrabbed(false);
      dragX.jump(0);
    }
  }, [reducedMotion, dragX]);

  useEffect(() => {
    if (!item || !onExpire || effectivePaused || progress.get() <= 0) return;
    let last = performance.now();
    const step = (now: number) => {
      // A background tab should not consume the whole undo window on the next frame.
      const dt = Math.min(80, Math.max(0, now - last));
      last = now;
      progress.set(Math.max(0, progress.get() - dt / Math.max(1, durationMs)));
      if (progress.get() === 0) onExpire(item);
      else frame = requestAnimationFrame(step);
    };
    let frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [item, durationMs, effectivePaused, onExpire, progress]);

  useEffect(() => {
    if (!item || !enableShortcut || isDisabled || isLoading) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.altKey || surfaceRef.current?.closest('[inert]')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const target = e.target as HTMLElement | null;
        const editing =
          !!target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
        if (editing) return;
        e.preventDefault();
        onUndo(item);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, enableShortcut, isDisabled, isLoading, onUndo, surfaceRef]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!item || reducedMotion || isDisabled || isLoading) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (
      e.target instanceof Element &&
      e.target.closest('button, a, input, [role="button"]')
    ) {
      return;
    }

    swipeRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      captured: false,
      dx: 0,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const st = swipeRef.current;
    if (!st || st.pointerId !== e.pointerId || reducedMotion || isDisabled || isLoading) {
      return;
    }

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;

    if (!st.captured) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 6) {
        swipeRef.current = null;
        return;
      }
      if (Math.abs(dx) <= SWIPE_CAPTURE_THRESHOLD_PX) {
        return;
      }
      st.captured = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setGrabbed(true);
    }

    st.dx = dx;
    dragX.set(dx);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const st = swipeRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    swipeRef.current = null;

    if (st.captured) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setGrabbed(false);

      if (item && !reducedMotion && Math.abs(st.dx) >= SWIPE_DISMISS_THRESHOLD_PX) {
        const dir = st.dx >= 0 ? 1 : -1;
        animate(dragX, dir * 190, {
          duration: 0.16,
          ease: [0.23, 1, 0.32, 1],
        });
        onDismiss(item);
        return;
      }

      if (reducedMotion) {
        dragX.jump(0);
      } else {
        animate(dragX, 0, {
          type: 'spring',
          stiffness: 520,
          damping: 34,
        });
      }
    }
  };

  const handlePointerCancel = (e: PointerEvent<HTMLDivElement>) => {
    const st = swipeRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    swipeRef.current = null;

    if (st.captured && e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setGrabbed(false);
    if (reducedMotion) {
      dragX.jump(0);
    } else {
      animate(dragX, 0, {
        type: 'spring',
        stiffness: 520,
        damping: 34,
      });
    }
  };

  return (
    <AnimatePresence mode="wait">
      {item && (
        <motion.div
          key={item.id}
          role="status"
          aria-live="polite"
          data-state={forcedState}
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
          transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.23, 1, 0.32, 1] }}
          onMouseEnter={() => setHoverPaused(true)}
          onMouseLeave={() => setHoverPaused(false)}
          onFocusCapture={() => setFocusPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setFocusPaused(false);
            }
          }}
          className={`w-full max-w-[440px] ${
            isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
          } ${className}`}
        >
          <motion.div
            ref={surfaceRef}
            style={{
              x: reducedMotion ? 0 : dragX,
              opacity: reducedMotion ? 1 : swipeOpacity,
            }}
            {...getRimProps({
              onPointerDown: handlePointerDown,
              onPointerMove: handlePointerMove,
              onPointerUp: handlePointerUp,
              onPointerCancel: handlePointerCancel,
            })}
            className={`panel machined-sheen relative w-full touch-pan-y select-none overflow-hidden rounded-[var(--r-md)] px-3 py-3 ${
              grabbed ? 'cursor-grabbing' : !reducedMotion && !isDisabled && !isLoading ? 'cursor-grab' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="item-emblem"
                >
                  <ClockCounterClockwise size={19} weight="duotone" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                    {item.label}
                  </p>
                  {Boolean(item.detail?.trim()) && (
                    <p className="mt-0.5 truncate text-[length:var(--t-micro)] text-[var(--ink-4)]">
                      {item.detail}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 pointer-coarse:gap-0.5">
                <button
                  type="button"
                  disabled={isDisabled || isLoading}
                  onClick={() => onUndo(item)}
                  data-forced-state={
                    simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
                  }
                  className={`tactile-press focus-ring inline-flex h-8 cursor-pointer items-center pointer-coarse:min-h-11 gap-1.5 rounded-[var(--r-sm)] px-2.5 text-[length:var(--t-meta)] font-medium transition-colors ${
                    simulateHover
                      ? 'bg-[var(--bg-hover)] text-[var(--ink-1)]'
                      : 'bg-[var(--bg-raised)] text-[var(--ink-1)] hover:bg-[var(--bg-hover)]'
                  }`}
                  style={{ boxShadow: 'var(--rim-full), var(--shadow-1)' }}
                >
                  <ArrowCounterClockwise size={12} weight="bold" />
                  <span>{undoLabel}</span>
                  {enableShortcut && <Kbd className="max-sm:!hidden">⌘Z</Kbd>}
                </button>

                <button
                  type="button"
                  disabled={isDisabled || isLoading}
                  onClick={() => onDismiss(item)}
                  aria-label="Dismiss"
                  className="btn-quiet focus-ring !h-8 !w-8 !px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                >
                  <X size={13} weight="bold" />
                </button>
              </div>
            </div>

            {(isLoading || onExpire) && (
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--line-soft)]"
              >
                {isLoading ? (
                  <div className="skeleton-sweep h-full w-full bg-[var(--bg-raised)]" />
                ) : (
                  <motion.div
                    className="phase-grain h-full origin-left bg-[var(--accent)]"
                    style={{
                      scaleX: progress,
                      opacity: effectivePaused ? 0.55 : 0.95,
                      transition: reducedMotion ? 'none' : 'opacity 140ms var(--ease-out)',
                    }}
                  />
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
