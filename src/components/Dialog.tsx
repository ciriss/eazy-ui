import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PixelRing } from './Spinner';

export interface DialogProps {
  title: string;
  trigger: string;
  children: ReactNode;
  description?: string;
  footer?: ReactNode;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  disabled?: boolean;
}

/** The browser owns modal focus containment and inert background content. */
export function Dialog({ title, trigger, children, description, footer, open, onOpenChange, disabled }: DialogProps) {
  const id = useId();
  const forced = useForcedState();
  const reduced = useStudioReducedMotion();
  const off = disabled || forced === 'disabled' || (open !== undefined && !onOpenChange);
  const loading = forced === 'loading';
  const [local, setLocal] = useState(false);
  const requested = (open ?? local) && !off && !loading;
  const [mounted, setMounted] = useState(requested);
  const [exiting, setExiting] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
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
    const element = modal.current;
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
      <button type="button" ref={opener} aria-haspopup="dialog" aria-controls={visible ? id : undefined} aria-expanded={visible}
        className="btn focus-ring tactile-press dialog-trigger overlay-trigger pointer-coarse:min-h-11"
        data-state={forced} data-forced-state={forced}
        disabled={off || loading} aria-disabled={off || undefined} aria-busy={loading || undefined} onClick={() => change(true)}>
        {loading ? <PixelRing size={14} /> : null}
        {trigger}
      </button>
      {present && (
        <dialog ref={modal} id={id} className="app-dialog" data-exiting={exiting || undefined}
          aria-labelledby={id + '-title'}
          aria-describedby={description ? id + '-desc' : undefined}
          onCancel={e => { e.preventDefault(); change(false); }}
          onClose={e => { if (modal.current === e.currentTarget && !e.currentTarget.open) change(false); }}
          onKeyDown={e => e.stopPropagation()}
          onClick={e => { if (e.target === e.currentTarget) change(false); }}>
          <div className="dialog-frame panel rounded-[inherit] p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-[length:var(--t-subtitle)] font-semibold tracking-tight [overflow-wrap:anywhere]" id={id + '-title'}>{title}</h2>
              <button type="button" aria-label="Close dialog" onClick={() => change(false)}
                className="btn-quiet shrink-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11">
                <X size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>
            {description ? (
              <p id={id + '-desc'} className="mb-4 mt-0 text-[length:var(--t-small)] leading-5 text-[var(--ink-3)]">{description}</p>
            ) : null}
            <div className="dialog-scroll">{children}</div>
            {footer ? <div className="dialog-footer">{footer}</div> : null}
          </div>
        </dialog>
      )}
    </>
  );
}
