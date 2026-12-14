import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface DialogProps {
  title: string;
  trigger: string;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  disabled?: boolean;
}

/** The browser owns modal focus containment and inert background content. */
export function Dialog({ title, trigger, children, open, onOpenChange, disabled }: DialogProps) {
  const id = useId();
  const forced = useForcedState();
  const off = disabled || forced === 'disabled' || (open !== undefined && !onOpenChange);
  const loading = forced === 'loading';
  const [local, setLocal] = useState(false);
  const visible = (open ?? local) && !off && !loading;
  const modal = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  function change(next: boolean) {
    if (open === undefined) setLocal(next);
    onOpenChange?.(next);
  }
  useLayoutEffect(() => {
    const element = modal.current;
    if (!element || !visible) return;
    const button = opener.current;
    element.showModal();
    return () => {
      if (element.open) element.close();
      // React may detach the dialog before close() can restore focus.
      if (document.activeElement === document.body) button?.focus({ preventScroll: true });
    };
  }, [visible]);

  return (
    <>
      <button type="button" ref={opener} aria-haspopup="dialog" aria-controls={visible ? id : undefined} aria-expanded={visible}
        className="btn focus-ring tactile-press dialog-trigger pointer-coarse:min-h-11"
        data-state={forced} data-forced-state={forced}
        disabled={off || loading} aria-disabled={off || undefined} aria-busy={loading || undefined} onClick={() => change(true)}>
        {trigger}
      </button>
      {visible && (
        <dialog ref={modal} id={id} className="app-dialog" aria-labelledby={id + '-title'}
          onCancel={e => { e.preventDefault(); change(false); }}
          onClose={e => { if (modal.current === e.currentTarget && !e.currentTarget.open) change(false); }}
          onKeyDown={e => e.stopPropagation()}
          onClick={e => { if (e.target === e.currentTarget) change(false); }}>
          <div className="panel rounded-[inherit] p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-[length:var(--t-subtitle)] font-semibold tracking-tight [overflow-wrap:anywhere]" id={id + '-title'}>{title}</h2>
              <button type="button" aria-label="Close dialog" onClick={() => change(false)}
                className="btn-quiet shrink-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            {children}
          </div>
        </dialog>
      )}
    </>
  );
}
