import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import type { InteractiveState } from '../types/studio';

interface ControlPlaneProps {
  axes: [string, string];
  point: [number, number];
  onChange: (point: [number, number]) => void;
  disabled: boolean;
  state: InteractiveState;
  children: ReactNode;
}

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/** Two native range semantics, one shared pointer surface. Y increases upwards. */
export function ControlPlane({ axes, point: [x, y], onChange, disabled, state, children }: ControlPlaneProps) {
  function commit(nx: number, ny: number) {
    const next: [number, number] = [clamp(nx), clamp(ny)];
    if (!disabled && (next[0] !== x || next[1] !== y)) onChange(next);
  }
  function locate(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    commit((event.clientX - rect.left) * 100 / rect.width, (rect.bottom - event.clientY) * 100 / rect.height);
  }
  function move(event: KeyboardEvent<HTMLInputElement>) {
    const step = event.shiftKey ? 10 : 1;
    switch (event.key) {
      case 'ArrowRight': commit(x + step, y); break;
      case 'ArrowLeft': commit(x - step, y); break;
      case 'ArrowDown': commit(x, y - step); break;
      case 'ArrowUp': commit(x, y + step); break;
      default: return;
    }
    event.preventDefault();
  }
  return (
    <div
      className="control-plane focus-ring"
      aria-disabled={disabled || undefined}
      data-forced-state={state === 'default' ? undefined : state}
      onPointerDown={(event) => {
        if (disabled || event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.querySelector('input')?.focus({ preventScroll: true });
        locate(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) locate(event);
      }}
    >
      {children}
      <span className="plane-pin" style={{ left: `${x}%`, top: `${100 - y}%` }} aria-hidden="true" />
      {axes.map((name, axis) => (
        <input
          key={axis}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
          type="range"
          min={0}
          max={100}
          aria-label={name}
          aria-orientation={axis ? 'vertical' : 'horizontal'}
          aria-valuetext={`${axis ? y : x}%`}
          value={axis ? y : x}
          disabled={disabled}
          onKeyDown={move}
          onChange={event => axis ? commit(x, event.target.valueAsNumber) : commit(event.target.valueAsNumber, y)}
        />
      ))}
    </div>
  );
}
