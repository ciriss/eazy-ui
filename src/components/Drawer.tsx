import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface DrawerProps {
  title: string;
  trigger: string;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  disabled?: boolean;
}

export function Drawer({ title, trigger, children, open, onOpenChange, disabled }: DrawerProps) {
  const id = useId();
  const forced = useForcedState();
  const off = disabled || forced === 'disabled' || (open !== undefined && !onOpenChange);
  const loading = forced === 'loading';
  const [local, setLocal] = useState(false);
  const visible = (open ?? local) && !off && !loading;
  const sheet = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  function change(next: boolean) {
    if (open === undefined) setLocal(next);
    onOpenChange?.(next);
  }

  useLayoutEffect(() => {
    const element = sheet.current;
    if (!element || !visible) return;
    const button = opener.current;
    element.showModal();
    return () => {
      if (element.open) element.close();
      if (document.activeElement === document.body) button?.focus({ preventScroll: true });
    };
  }, [visible]);

  return (
    <>
      <button
        type="button"
        ref={opener}
        aria-haspopup="dialog"
        aria-controls={visible ? id : undefined}
        aria-expanded={visible}
        className="btn focus-ring tactile-press dialog-trigger pointer-coarse:min-h-11"
        data-state={forced}
        data-forced-state={forced}
        disabled={off || loading}
        aria-disabled={off || undefined}
        aria-busy={loading || undefined}
        onClick={() => change(true)}
      >
        {loading ? <PixelRing size={14} /> : trigger}
      </button>
      {visible && (
        <dialog
          ref={sheet}
          id={id}
          className="drawer-sheet"
          aria-labelledby={id + '-title'}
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
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="relative z-[1]">{children}</div>
          </div>
        </dialog>
      )}
    </>
  );
}
