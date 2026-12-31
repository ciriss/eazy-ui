import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PixelRing } from './Spinner';

export interface DrawerProps {
  title: string;
  trigger: string;
  children: ReactNode;
  description?: string;
  footer?: ReactNode;
  direction?: 'left' | 'right' | 'bottom';
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  disabled?: boolean;
}

export function Drawer({
  title,
  trigger,
  children,
  description,
  footer,
  direction = 'right',
  open,
  onOpenChange,
  disabled,
}: DrawerProps) {
  const id = useId();
  const forced = useForcedState();
  const reduced = useStudioReducedMotion();
  const off = disabled || forced === 'disabled' || (open !== undefined && !onOpenChange);
  const loading = forced === 'loading';
  const [local, setLocal] = useState(false);
  const requested = (open ?? local) && !off && !loading;
  const [mounted, setMounted] = useState(requested);
  const [exiting, setExiting] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const present = requested || mounted;
  const visible = present;

  function change(next: boolean) {
    if (open === undefined) setLocal(next);
    onOpenChange?.(next);
  }

  useLayoutEffect(() => {
    if (requested) {
      setMounted(true);
      setExiting(false);
      return;
    }
    if (!mounted) return;
    if (reduced) {
      setMounted(false);
      setExiting(false);
      return;
    }
    setExiting(true);
    const timer = window.setTimeout(() => {
      setMounted(false);
      setExiting(false);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [requested, mounted, reduced]);

  useLayoutEffect(() => {
    const element = sheet.current;
    if (!element || !present) return;
    const button = opener.current;
    if (!element.open) element.showModal();
    return () => {
      if (element.open) element.close();
      if (document.activeElement === document.body) button?.focus({ preventScroll: true });
    };
  }, [present]);

  return (
    <>
      <button
        type="button"
        ref={opener}
        aria-haspopup="dialog"
        aria-controls={visible ? id : undefined}
        aria-expanded={visible}
        className="btn focus-ring tactile-press dialog-trigger overlay-trigger pointer-coarse:min-h-11"
        data-state={forced}
        data-forced-state={forced}
        disabled={off || loading}
        aria-disabled={off || undefined}
        aria-busy={loading || undefined}
        onClick={() => change(true)}
      >
        {loading ? <PixelRing size={14} /> : null}
        {trigger}
      </button>
      {present && (
        <dialog
          ref={sheet}
          id={id}
          className="drawer-sheet"
          data-side={direction}
          data-exiting={exiting || undefined}
          aria-labelledby={id + '-title'}
          aria-describedby={description ? id + '-desc' : undefined}
          onCancel={event => { event.preventDefault(); change(false); }}
          onClose={event => { if (sheet.current === event.currentTarget && !event.currentTarget.open) change(false); }}
          onKeyDown={event => event.stopPropagation()}
          onClick={event => { if (event.target === event.currentTarget) change(false); }}
        >
          <div className="drawer-panel lattice-wash panel relative overflow-hidden p-5 sm:p-6">
            <div className="relative z-[1] mb-5 flex items-center justify-between gap-3">
              <h2 className="text-[length:var(--t-subtitle)] font-semibold tracking-tight [overflow-wrap:anywhere]" id={id + '-title'}>{title}</h2>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => change(false)}
                className="btn-quiet shrink-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                <X size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>
            {description ? (
              <p id={id + '-desc'} className="relative z-[1] mb-4 mt-0 text-[length:var(--t-small)] leading-5 text-[var(--ink-3)]">{description}</p>
            ) : null}
            <div className="drawer-scroll relative z-[1] min-h-0 flex-1">{children}</div>
            {footer ? <div className="drawer-footer relative z-[1]">{footer}</div> : null}
          </div>
        </dialog>
      )}
    </>
  );
}
