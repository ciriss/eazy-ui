import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useForcedState } from '../context/ForcedStateContext';

export interface SplitPaneProps {
  label: string;
  first: ReactNode;
  second: ReactNode;
  value?: number;
  defaultValue?: number;
  onChange?: (percent: number) => void;
  disabled?: boolean;
}

const clamp = (n: number) => Math.min(80, Math.max(20, Number.isFinite(n) ? Math.round(n) : 50));

export function SplitPane({ label, first, second, value, defaultValue = 50, onChange, disabled }: SplitPaneProps) {
  const state = useForcedState();
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const loading = state === 'loading';
  const id = useId();
  const [local, setLocal] = useState(defaultValue);
  const percent = clamp(value ?? local);
  const grab = useRef(0);

  function commit(n: number) {
    const next = clamp(n);
    if (off || loading || next === percent) return;
    if (value === undefined) setLocal(next);
    onChange?.(next);
  }

  function adjust(event: KeyboardEvent) {
    const step = event.shiftKey ? 10 : 1;
    switch (event.key) {
      case 'ArrowLeft': commit(percent - step); break;
      case 'ArrowRight': commit(percent + step); break;
      case 'Home': commit(20); break;
      case 'End': commit(80); break;
      default: return;
    }
    event.preventDefault();
  }

  return (
    <div className={`control-group split-pane ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`} data-state={state} aria-busy={loading || undefined}
      aria-disabled={off || undefined} style={{ gridTemplateColumns: `${percent}% minmax(0, 1fr)` }}>
      <div className="min-w-0 overflow-auto" id={id}>{first}</div>
      <div role="separator" aria-controls={id} aria-label={label} aria-orientation="vertical"
        aria-valuemin={20} aria-valuemax={80} aria-valuenow={percent} aria-valuetext={`${percent}%`}
        aria-disabled={off || loading || undefined} data-forced-state={state}
        className="split-handle" style={{ left: `${percent}%` }} tabIndex={off || loading ? -1 : 0}
        onKeyDown={adjust}
        onPointerDown={event => {
          if (off || loading || !event.isPrimary || event.button !== 0) return;
          const handle = event.currentTarget;
          const box = handle.getBoundingClientRect();
          grab.current = event.clientX - box.left - box.width / 2;
          handle.setPointerCapture(event.pointerId);
          handle.focus({ preventScroll: true });
        }}
        onPointerMove={event => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const box = event.currentTarget.parentElement!.getBoundingClientRect();
          if (box.width) commit(100 * (event.clientX - grab.current - box.left) / box.width);
        }} />
      <div className="min-w-0 overflow-auto">{second}</div>
    </div>
  );
}
