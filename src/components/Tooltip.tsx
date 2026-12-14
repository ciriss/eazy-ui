import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { SpinnerGap } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface TooltipProps {
  content: ReactNode;
  children: ReactElement<HTMLAttributes<HTMLElement>>;
  side?: 'top' | 'right' | 'bottom' | 'left';
  delayMs?: number;
}

type TooltipPosition = { left: number; top: number; side: 'top' | 'right' | 'bottom' | 'left' };

/** Portal tooltip with focus support, collision flipping, smooth motion and Escape dismissal. */
export function Tooltip({
  content,
  children,
  side = 'top',
  delayMs = 320,
}: TooltipProps) {
  const forcedState = useForcedState();
  const id = useId();
  const reducedMotion = useStudioReducedMotion();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const delayRef = useRef<number | null>(null);
  const closeRef = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [delayElapsed, setDelayElapsed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [position, setPosition] = useState<TooltipPosition>({ left: 0, top: 0, side });
  const forcedVisible = ['hover', 'focus-visible', 'active', 'loading'].includes(forcedState);
  const isDisabled = forcedState === 'disabled';
  const open = !isDisabled && !dismissed && (forcedVisible || focused || (hovered && delayElapsed));

  const cancelScheduledClose = () => {
    if (closeRef.current !== null) {
      window.clearTimeout(closeRef.current);
      closeRef.current = null;
    }
  };

  // Keep the surface open while the pointer crosses the trigger/tooltip gap.
  // WCAG 1.4.13 requires hoverable content, not a pointer-events-none bubble.
  const scheduleClose = () => {
    cancelScheduledClose();
    closeRef.current = window.setTimeout(() => {
      setHovered(false);
      setDelayElapsed(false);
      closeRef.current = null;
    }, 120);
  };

  useEffect(() => () => cancelScheduledClose(), []);

  useEffect(() => {
    if (!hovered || delayElapsed) return;
    delayRef.current = window.setTimeout(() => setDelayElapsed(true), Math.max(0, delayMs));
    return () => {
      if (delayRef.current !== null) window.clearTimeout(delayRef.current);
    };
  }, [hovered, delayElapsed, delayMs]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cancelScheduledClose();
        setDismissed(true);
        setHovered(false);
        setFocused(false);
        setDelayElapsed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      const tooltip = tooltipRef.current;
      if (!trigger || !tooltip) return;
      const width = tooltip.offsetWidth;
      const height = tooltip.offsetHeight;
      const gap = 10;
      let nextSide = side;
      if (side === 'top' && trigger.top - height - gap < 8) nextSide = 'bottom';
      if (side === 'bottom' && trigger.bottom + height + gap > window.innerHeight - 8) nextSide = 'top';
      if (side === 'left' && trigger.left - width - gap < 8) nextSide = 'right';
      if (side === 'right' && trigger.right + width + gap > window.innerWidth - 8) nextSide = 'left';

      let left = trigger.left + trigger.width / 2 - width / 2;
      let top = trigger.top + trigger.height / 2 - height / 2;
      if (nextSide === 'top') top = trigger.top - height - gap;
      if (nextSide === 'bottom') top = trigger.bottom + gap;
      if (nextSide === 'left') left = trigger.left - width - gap;
      if (nextSide === 'right') left = trigger.right + gap;
      setPosition({
        left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
        top: Math.max(8, Math.min(top, window.innerHeight - height - 8)),
        side: nextSide,
      });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, side, content]);

  const child = Children.only(children);
  const describedBy = open
    ? [child.props['aria-describedby'], id].filter(Boolean).join(' ')
    : child.props['aria-describedby'];

  const sideOffset = {
    top: { y: 4 },
    bottom: { y: -4 },
    left: { x: 4 },
    right: { x: -4 },
  }[position.side];

  return (
    <>
      <span
        ref={triggerRef}
        data-state={forcedState}
        className="inline-flex"
        onMouseEnter={() => {
          cancelScheduledClose();
          setDismissed(false);
          setHovered(true);
        }}
        onMouseLeave={scheduleClose}
        onFocusCapture={() => {
          setDismissed(false);
          setFocused(true);
        }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
        }}
      >
        {isValidElement(child) ? cloneElement(child, { 'aria-describedby': describedBy }) : child}
      </span>
      {typeof document !== 'undefined'
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <motion.div
                  ref={tooltipRef}
                  id={id}
                  role="tooltip"
                  aria-busy={forcedState === 'loading' || undefined}
                  data-side={position.side}
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, ...sideOffset }}
                  animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                  exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.98, transition: { duration: 0.1 } }}
                  transition={{ duration: reducedMotion ? 0 : 0.12, ease: [0.23, 1, 0.32, 1] }}
                  style={{ left: position.left, top: position.top }}
                  onMouseEnter={() => {
                    cancelScheduledClose();
                    setHovered(true);
                  }}
                  onMouseLeave={scheduleClose}
                  className="tooltip-surface pointer-events-auto fixed z-[100]"
                >
                  {forcedState === 'loading' ? (
                    <SpinnerGap size={12} className="shrink-0 animate-spin" aria-hidden="true" />
                  ) : null}
                  {content}
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}
