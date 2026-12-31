import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { CaretDown, Check, DotsThree, Warning, X } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { computeAnchorTransformOrigin, usePointerMovedGuard } from '../hooks/useTactilePhysics';

import { TactileButton } from './TactileButton';
import { Kbd } from './SwitchField';

export interface PopoverItem {
  id: string;
  label: string;
  hint?: string;
  shortcut?: string;
  icon?: ReactNode;
  selected?: boolean;
  danger?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
}

export interface ActionPopoverProps {
  triggerLabel: string;
  triggerIcon?: ReactNode;
  iconOnly?: boolean;
  items: PopoverItem[];
  onSelect: (item: PopoverItem) => void;
}

interface MenuCoords {
  left: number;
  top: number;
  placement: 'top' | 'bottom';
  transformOrigin: string;
}

const GAP = 6;
const PAD = 10;
const TYPEAHEAD_RESET_MS = 450;

function PopoverSurface({
  id,
  anchorRef,
  align,
  items,
  onSelect,
  onClose,
}: {
  id: string;
  anchorRef: React.RefObject<HTMLElement | null>;
  align: 'start' | 'end';
  items: PopoverItem[];
  onSelect: (item: PopoverItem) => void;
  onClose: () => void;
}) {
  const highlightId = useId();
  const reducedMotion = useStudioReducedMotion();
  const isPresent = useIsPresent();
  const shouldAcceptPointerMove = usePointerMovedGuard(2);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const typeaheadRef = useRef<{ query: string; timer: number | null }>({
    query: '',
    timer: null,
  });

  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [focusIdx, setFocusIdx] = useState(() => {
    const selected = items.findIndex((item) => item.selected && !item.disabled);
    if (selected >= 0) return selected;
    return Math.max(0, items.findIndex((item) => !item.disabled));
  });

  useEffect(() => {
    return () => {
      if (typeaheadRef.current.timer !== null) {
        window.clearTimeout(typeaheadRef.current.timer);
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (!isPresent) return;

    const place = () => {
      const anchor = anchorRef.current;
      const menu = menuRef.current;
      if (!anchor || !menu) return;

      const rect = anchor.getBoundingClientRect();
      const menuW = menu.offsetWidth;
      const menuH = menu.offsetHeight;

      const rawLeft = align === 'end' ? rect.right - menuW : rect.left;
      const maxLeft = Math.max(PAD, window.innerWidth - menuW - PAD);
      const left = Math.max(PAD, Math.min(rawLeft, maxLeft));

      const spaceBelow = window.innerHeight - rect.bottom - PAD;
      const spaceAbove = rect.top - PAD;
      const placeBelow = spaceBelow >= menuH + GAP || spaceBelow >= spaceAbove;

      const maxTop = Math.max(PAD, window.innerHeight - menuH - PAD);
      const top = placeBelow
        ? Math.max(PAD, Math.min(rect.bottom + GAP, maxTop))
        : Math.max(PAD, Math.min(rect.top - GAP - menuH, maxTop));

      setCoords({
        left,
        top,
        placement: placeBelow ? 'bottom' : 'top',
        transformOrigin: computeAnchorTransformOrigin(rect, left, top),
      });
    };

    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, { capture: true, passive: true });
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, { capture: true });
    };
  }, [anchorRef, align, isPresent]);

  useEffect(() => {
    if (!isPresent) return;
    const raf = requestAnimationFrame(() => itemRefs.current[focusIdx]?.focus());
    return () => cancelAnimationFrame(raf);
  }, [focusIdx, isPresent]);

  useEffect(() => {
    if (!isPresent) return;
    const onDown = (e: MouseEvent) => {
      if (!(e.target instanceof Node)) return;
      if (menuRef.current?.contains(e.target) || anchorRef.current?.contains(e.target)) return;
      onCloseRef.current();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        anchorRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [anchorRef, isPresent]);

  const handleMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      onClose();
      anchorRef.current?.focus();
      return;
    }
    const enabled = items
      .map((item, idx) => (item.disabled ? -1 : idx))
      .filter((idx) => idx >= 0);
    if (enabled.length === 0) return;

    const currentPos = Math.max(0, enabled.indexOf(focusIdx));
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusIdx(enabled[(currentPos + 1) % enabled.length]);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusIdx(enabled[(currentPos - 1 + enabled.length) % enabled.length]);
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      setFocusIdx(enabled[0]);
      return;
    }
    if (e.key === 'End') {
      e.preventDefault();
      setFocusIdx(enabled[enabled.length - 1]);
      return;
    }

    // Printable first-letter / prefix typeahead jump (leaves Space untouched when idle so buttons activate)
    if (
      e.key.length === 1 &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      (e.key !== ' ' || typeaheadRef.current.query.length > 0)
    ) {
      if (typeaheadRef.current.timer !== null) {
        window.clearTimeout(typeaheadRef.current.timer);
      }

      const nextQuery = `${typeaheadRef.current.query}${e.key.toLowerCase()}`;
      typeaheadRef.current.query = nextQuery;
      typeaheadRef.current.timer = window.setTimeout(() => {
        typeaheadRef.current.query = '';
        typeaheadRef.current.timer = null;
      }, TYPEAHEAD_RESET_MS);

      const isRepeatedSingleChar =
        nextQuery.length > 1 && nextQuery.split('').every((ch) => ch === nextQuery[0]);
      const prefix = isRepeatedSingleChar ? nextQuery[0] : nextQuery;
      const startOffset = nextQuery.length === 1 || isRepeatedSingleChar ? 1 : 0;

      for (let step = 0; step < enabled.length; step += 1) {
        const candidateIdx = enabled[(currentPos + startOffset + step) % enabled.length];
        const label = items[candidateIdx]?.label.trim().toLowerCase() ?? '';
        if (label.startsWith(prefix)) {
          e.preventDefault();
          setFocusIdx(candidateIdx);
          return;
        }
      }
    }
  };

  const estimatedFlipTop = (() => {
    if (coords) return coords.placement === 'top';
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect || typeof window === 'undefined') return false;
    return window.innerHeight - rect.bottom < 180 && rect.top > window.innerHeight - rect.bottom;
  })();

  return (
    <motion.div
      ref={menuRef}
      id={id}
      role="menu"
      onKeyDown={handleMenuKeyDown}
      initial={
        reducedMotion
          ? { opacity: 1 }
          : { opacity: 0, scale: 0.95, y: estimatedFlipTop ? 4 : -4 }
      }
      animate={{
        opacity: 1,
        scale: 1,
        y: 0,
        transition: { duration: reducedMotion ? 0 : 0.2, ease: [0.23, 1, 0.32, 1] },
      }}
      exit={
        reducedMotion
          ? { opacity: 0, transition: { duration: 0 } }
          : {
              opacity: 0,
              scale: 0.96,
              y: estimatedFlipTop ? 3 : -3,
              transition: { duration: 0.14, ease: [0.23, 1, 0.32, 1] },
            }
      }
      className="panel fixed z-[70] min-w-[216px] rounded-[var(--r-md)] p-1.5"
      style={
        coords
          ? {
              left: coords.left,
              top: coords.top,
              transformOrigin: coords.transformOrigin,
              pointerEvents: isPresent ? 'auto' : 'none',
            }
          : {
              left: 0,
              top: 0,
              visibility: 'hidden',
              pointerEvents: 'none',
            }
      }
    >
      {items.map((item, idx) => {
        const isHighlighted = idx === focusIdx && !item.disabled;

        return (
          <div key={item.id}>
            {item.dividerBefore && <div className="my-1 h-px bg-[var(--line)]" role="separator" />}
            <button
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              tabIndex={isHighlighted ? 0 : -1}
              onMouseMove={(e) => {
                if (!item.disabled && shouldAcceptPointerMove(e) && focusIdx !== idx) {
                  setFocusIdx(idx);
                }
              }}
              onClick={() => {
                if (item.disabled) return;
                onSelect(item);
                onClose();
                anchorRef.current?.focus();
              }}
              className={`tactile-press focus-ring relative flex w-full items-center justify-between gap-3 rounded-[var(--r-sm)] px-3 py-2.5 text-left text-[length:var(--t-small)] transition-colors disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)] ${
                item.danger
                  ? isHighlighted
                    ? 'text-[var(--danger-surface-ink)]'
                    : 'text-[var(--danger-ink)]'
                  : isHighlighted || item.selected
                    ? 'text-[var(--ink-1)]'
                    : 'text-[var(--ink-2)]'
              } ${!isHighlighted && item.selected ? 'bg-[var(--bg-surface)]' : ''}`}
            >
              {isHighlighted && (
                <motion.span
                  aria-hidden="true"
                  layoutId={`popover-highlight-${highlightId}`}
                  className={`pointer-events-none absolute inset-0 rounded-[var(--r-sm)] ${
                    item.danger
                      ? 'bg-[color-mix(in_oklab,var(--danger-surface)_85%,var(--bg-panel))]'
                      : 'bg-[var(--accent-tint)]'
                  }`}
                  style={{
                    boxShadow: item.danger
                      ? 'inset 0 1px 0 color-mix(in srgb, var(--danger-ink) 10%, transparent)'
                      : 'var(--rim-top)',
                  }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 520, damping: 38 }
                  }
                />
              )}

              <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                {item.icon && (
                  <span className={`inline-flex shrink-0 ${!item.danger && (isHighlighted || item.selected) ? 'text-[var(--accent-ink)]' : ''}`}>{item.icon}</span>
                )}
                <span className="min-w-0">
                  <span className="block truncate">{item.label}</span>
                  {Boolean(item.hint?.trim()) && (
                    <span className="mt-0.5 block truncate text-[length:var(--t-micro)] text-[var(--ink-4)]">
                      {item.hint}
                    </span>
                  )}
                </span>
              </span>

              <span className="relative z-10 flex shrink-0 items-center gap-1.5">
                {Boolean(item.shortcut?.trim()) && <Kbd>{item.shortcut}</Kbd>}
                {item.selected && <Check size={12} weight="bold" className="text-[var(--accent)]" />}
              </span>
            </button>
          </div>
        );
      })}
    </motion.div>
  );
}

/**
 * Portal-rendered anchored action popover with trigger-center spatial unfolding,
 * automatic viewport flip, shared sliding highlight, pointer-move guard,
 * first-letter typeahead and Escape focus restoration.
 */
export function ActionPopover({
  triggerLabel,
  triggerIcon,
  iconOnly = false,
  items,
  onSelect,
}: ActionPopoverProps) {
  const forcedState = useForcedState();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const [open, setOpen] = useState(false);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';

  useEffect(() => {
    if (isDisabled || isLoading) setOpen(false);
  }, [isDisabled, isLoading]);

  return (
    <div className="inline-flex" data-state={forcedState}>
      <TactileButton
        ref={triggerRef}
        variant={iconOnly ? 'quiet' : 'secondary'}
        size={iconOnly ? 'sm' : 'md'}
        iconOnly={iconOnly}
        aria-label={iconOnly ? triggerLabel : undefined}
        loading={isLoading}
        disabled={isDisabled}
        leadingIcon={triggerIcon ?? (iconOnly && <DotsThree size={18} weight="bold" />)}
        trailingIcon={!iconOnly && (
          <CaretDown
            size={12}
            weight="bold"
            className={`text-[var(--ink-3)] transition-transform duration-[var(--dur-fast)] ${open ? 'rotate-180' : ''}`}
          />
        )}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
      >
        {iconOnly ? null : triggerLabel}
      </TactileButton>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && !isDisabled && !isLoading && (
              <PopoverSurface
                id={menuId}
                anchorRef={triggerRef}
                align="start"
                items={items}
                onSelect={onSelect}
                onClose={() => setOpen(false)}
              />
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'neutral' | 'danger';
  loading?: boolean;
}

const FOCUSABLE_SELECTOR =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * Focused confirmation dialog with Tab/Shift+Tab focus trapping, safe-button initial focus,
 * keyboard Escape dismissal, focus return and hardware elevation stack.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'neutral',
  loading = false,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descId = useId();
  const reducedMotion = useStudioReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const loadingRef = useRef(loading);
  loadingRef.current = loading;

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      cancelRef.current?.focus();

      const overlay = overlayRef.current;
      const background = Array.from(document.body.children).filter(
        (element): element is HTMLElement =>
          element instanceof HTMLElement && element !== overlay && !overlay?.contains(element),
      );
      const savedBackground = background.map((element) => ({
        element,
        inert: element.hasAttribute('inert'),
        ariaHidden: element.getAttribute('aria-hidden'),
      }));
      for (const entry of savedBackground) {
        entry.element.setAttribute('inert', '');
        entry.element.setAttribute('aria-hidden', 'true');
      }
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const onKey = (e: globalThis.KeyboardEvent) => {
        if (e.key === 'Escape') {
          if (!loadingRef.current) {
            e.preventDefault();
            onCloseRef.current();
          }
          return;
        }

        if (e.key === 'Tab') {
          const container = dialogRef.current;
          if (!container) return;

          const focusables = Array.from(
            container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
          ).filter((el) => el.getClientRects().length > 0);

          if (focusables.length === 0) {
            e.preventDefault();
            return;
          }

          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          const active = document.activeElement as HTMLElement | null;
          const inside = active !== null && container.contains(active);

          if (e.shiftKey) {
            if (!inside || active === first) {
              e.preventDefault();
              last.focus();
            }
          } else if (!inside || active === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      document.addEventListener('keydown', onKey);
      return () => {
        document.removeEventListener('keydown', onKey);
        document.body.style.overflow = previousOverflow;
        for (const entry of savedBackground) {
          if (entry.inert) entry.element.setAttribute('inert', '');
          else entry.element.removeAttribute('inert');
          if (entry.ariaHidden === null) entry.element.removeAttribute('aria-hidden');
          else entry.element.setAttribute('aria-hidden', entry.ariaHidden);
        }
        if (wasOpenRef.current) {
          wasOpenRef.current = false;
          const previous = previousFocusRef.current;
          if (previous && document.contains(previous)) previous.focus();
        }
      };
    }

    return undefined;
  }, [open]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div ref={overlayRef} className="fixed inset-0 z-[75] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.14 }}
            onClick={() => !loading && onClose()}
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[6px]"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description?.trim() ? descId : undefined}
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 6 }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
              transition: { duration: reducedMotion ? 0 : 0.22, ease: [0.23, 1, 0.32, 1] },
            }}
            exit={
              reducedMotion
                ? { opacity: 0, transition: { duration: 0 } }
                : {
                    opacity: 0,
                    scale: 0.97,
                    y: 4,
                    transition: { duration: 0.16, ease: [0.23, 1, 0.32, 1] },
                  }
            }
            className="panel relative z-10 w-full max-w-[420px] rounded-[var(--r-lg)]"
          >
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`flex size-10 shrink-0 items-center justify-center rounded-[var(--r-md)] ${
                      tone === 'danger'
                        ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                        : 'bg-[var(--accent-tint)] text-[var(--accent-ink)]'
                    }`}
                  >
                    <Warning size={22} weight="duotone" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id={titleId}
                      className="text-[length:var(--t-subtitle)] font-semibold tracking-tight text-[var(--ink-1)]"
                    >
                      {title}
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={onClose}
                  aria-label="Close"
                  className="btn-quiet focus-ring !h-7 !w-7 !px-0"
                >
                  <X size={14} weight="bold" />
                </button>
              </div>

              {Boolean(description?.trim()) && (
                <p
                  id={descId}
                  className="mt-3.5 text-[length:var(--t-small)] leading-[1.6] text-[var(--ink-3)]"
                >
                  {description}
                </p>
              )}

              <div className="mt-5 flex items-center justify-end gap-2 border-t border-[var(--line)] pt-4">
                <TactileButton ref={cancelRef} variant="quiet" disabled={loading} onClick={onClose}>
                  {cancelLabel}
                </TactileButton>
                <TactileButton
                  variant={tone === 'danger' ? 'danger' : 'primary'}
                  loading={loading}
                  onClick={onConfirm}
                >
                  {confirmLabel}
                </TactileButton>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
