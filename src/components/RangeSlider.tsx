import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { advanceStep } from '../utils/step';
import { useForcedState } from '../context/ForcedStateContext';

export interface RangeSliderProps {
  label: string;
  min?: number;
  max?: number;
  step?: number;
  value?: [number, number];
  defaultValue?: [number, number];
  onChange?: (range: [number, number]) => void;
  format?: (value: number) => string;
  distribution?: number[];
  disabled?: boolean;
}

export function RangeSlider({
  label, min = 0, max = 100, step = 1, value, defaultValue = [min, max], onChange,
  format = String, distribution = [], disabled,
}: RangeSliderProps) {
  const state = useForcedState();
  const loading = state === 'loading';
  const off = disabled || state === 'disabled' || max <= min || (value !== undefined && !onChange);
  const [own, setOwn] = useState(defaultValue);
  const buttons = useRef<Array<HTMLDivElement | null>>([]);
  const drag = useRef<{ pointerId: number; index: number; overlapping: boolean } | null>(null);
  const span = Math.max(0, max - min);
  const increment = Number.isFinite(step) && step > 0 ? step : 1;

  function snap(n: number) {
    if (n >= max) return Math.max(min, max);
    const snapped = min + Math.round((n - min) / increment) * increment;
    return Math.max(min, Math.min(max, Number(snapped.toPrecision(12))));
  }
  const [lo, hi] = (value ?? own).map((n, i) => snap(Number.isFinite(n) ? n : i ? max : min)).sort((a, b) => a - b);
  const left = span ? 100 * (lo - min) / span : 0;
  const right = span ? 100 * (hi - min) / span : 0;

  function commit(index: number, raw: number) {
    if (loading || off) return;
    const next: [number, number] = index === 0 ? [Math.min(snap(raw), hi), hi] : [lo, Math.max(snap(raw), lo)];
    if (next[0] === lo && next[1] === hi) return;
    if (!value) setOwn(next);
    onChange?.(next);
  }
  function position(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return min + span * (event.clientX - rect.left) / Math.max(1, rect.width);
  }
  function start(event: PointerEvent<HTMLDivElement>) {
    if (off || loading || !event.isPrimary || event.button !== 0) return;
    const n = position(event);
    const index = n < (lo + hi) / 2 || lo === max ? 0 : 1;
    drag.current = { index, pointerId: event.pointerId, overlapping: lo === hi && snap(n) === lo };
    event.currentTarget.setPointerCapture(event.pointerId);
    buttons.current[index]?.focus({ preventScroll: true });
    commit(index, n);
  }
  function keyboard(event: KeyboardEvent, index: number, n: number) {
    const advance = (count: number) => advanceStep(n, min, increment, count);
    let next;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown': next = advance(-1); break;
      case 'ArrowRight':
      case 'ArrowUp': next = advance(1); break;
      case 'Home': next = min; break;
      case 'End': next = max; break;
      case 'PageUp': next = advance(10); break;
      case 'PageDown': next = advance(-10); break;
      default: return;
    }
    event.preventDefault();
    commit(index, next);
  }

  const peak = distribution.reduce((top, n) => Number.isFinite(n) ? Math.max(top, n) : top, 0);
  const bars = peak > 0 && (
    <svg aria-hidden="true" viewBox={`0 0 ${distribution.length} 100`} preserveAspectRatio="none" fill="currentColor">
      {distribution.map((n, i) => {
        const height = Number.isFinite(n) && n > 0 ? 100 * n / peak : 0;
        return <rect key={i} x={i + 0.1} y={100 - height} width={0.8} height={height} rx={0.14} ry={2} />;
      })}
    </svg>
  );
  return (
    <div role="group" aria-label={label} data-state={state} aria-disabled={off || undefined} aria-busy={loading || undefined}
      className={`control-group ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="field-label">{label}</span>
        <span className="font-mono tabular-nums text-[var(--ink-2)]">{format(lo)} – {format(hi)}</span>
      </div>
      <div className="range-track" onPointerDown={start}
        onPointerMove={event => {
          const handle = drag.current;
          if (!handle || handle.pointerId !== event.pointerId) return;
          const n = position(event);
          if (handle.overlapping && snap(n) !== lo) {
            handle.overlapping = false;
            handle.index = n < lo ? 0 : 1;
            buttons.current[handle.index]?.focus({ preventScroll: true });
          }
          commit(handle.index, n);
        }}
        onLostPointerCapture={() => { drag.current = null; }}>
        {bars && (
          <div className="range-histogram">
            {bars}
            <div style={{ clipPath: `inset(0 ${100 - right}% 0 ${left}%)` }}>{bars}</div>
          </div>
        )}
        <div className="range-line">
          <div className="fill-grain absolute inset-y-0 bg-[var(--accent)]" style={{ left: `${left}%`, right: `${100 - right}%` }} />
          {[lo, hi].map((n, i) => (
            <div key={i} ref={el => { buttons.current[i] = el; }}
              role="slider" aria-label={`${label} ${i ? 'maximum' : 'minimum'}`}
              aria-valuenow={n} aria-valuetext={format(n)} aria-valuemin={i ? lo : min} aria-valuemax={i ? max : hi}
              aria-disabled={off || loading || undefined} tabIndex={off || loading ? -1 : 0}
              onKeyDown={event => keyboard(event, i, n)}
              className="range-thumb" data-forced-state={i === 0 ? state : undefined}
              style={{ left: `${i === 0 ? left : right}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
