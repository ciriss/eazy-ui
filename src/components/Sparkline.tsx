import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PixelRing } from './Spinner';

export interface SparklineProps {
  label: string;
  values: readonly number[];
  labels?: readonly string[];
  value?: number;
  onChange?: (index: number) => void;
  disabled?: boolean;
}

function pathOf(values: readonly number[]) {
  if (values.length === 0) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values.map((value, index) => {
    const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
    const y = 8 + (1 - (value - min) / span) * 56;
    return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(' ');
}

function pointOf(values: readonly number[], index: number) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
  const y = 8 + (1 - (values[index] - min) / span) * 56;
  return { x, y };
}

export function Sparkline({ label, values, labels, value, onChange, disabled }: SparklineProps) {
  const id = useId();
  const forced = useForcedState();
  const reduced = useStudioReducedMotion();
  const loading = forced === 'loading';
  const empty = values.length === 0;
  const locked = disabled || forced === 'disabled';
  const readOnly = !locked && !empty && value !== undefined && !onChange;
  const interactive = !locked && !loading && !empty && !readOnly;
  const [local, setLocal] = useState(Math.max(0, values.length - 1));
  const [preview, setPreview] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const index = Math.max(0, Math.min(Math.max(values.length - 1, 0), preview ?? value ?? local));
  const current = values[index];
  const mode = locked ? 'disabled' : empty ? 'empty' : readOnly ? 'readonly' : 'live';

  function choose(next: number) {
    if (!interactive) return;
    if (value === undefined) setLocal(next);
    onChange?.(next);
  }

  function indexFromPointer(event: PointerEvent<HTMLDivElement>) {
    const rect = plot.current?.getBoundingClientRect();
    if (!rect || values.length === 0) return 0;
    if (values.length === 1) return 0;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    return Math.round(ratio * (values.length - 1));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1
      : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1
      : event.key === 'Home' ? -index
      : event.key === 'End' ? values.length - 1 - index
      : 0;
    if (!delta && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    choose(Math.max(0, Math.min(values.length - 1, index + delta)));
  }

  return (
    <section
      className={`sparkline panel w-full rounded-[var(--r-lg)] p-4 ${locked ? 'opacity-[var(--opacity-disabled)]' : ''}`}
      data-state={forced}
      data-mode={mode}
      aria-label={label}
      aria-disabled={locked || undefined}
      aria-busy={loading || undefined}
    >
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 id={id} className="m-0 text-[length:var(--t-small)] font-semibold tracking-tight text-[var(--ink-1)]">{label}</h3>
        {loading ? <PixelRing size={14} /> : (
          <output className="font-mono text-[length:var(--t-meta)] tabular-nums text-[var(--ink-2)]">
            {empty ? 'No samples' : `${labels?.[index] ? `${labels[index]} · ` : ''}${current ?? '—'}`}
          </output>
        )}
      </div>
      <div
        ref={plot}
        role="slider"
        tabIndex={interactive ? 0 : -1}
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, values.length - 1)}
        aria-valuenow={empty ? 0 : index}
        aria-valuetext={empty ? 'No samples' : `${labels?.[index] ?? `Point ${index + 1}`}: ${current ?? 0}`}
        aria-disabled={!interactive || undefined}
        data-forced-state={forced === 'default' ? undefined : forced}
        className={`spark-hit focus-ring tactile-press rounded-[var(--r-sm)] outline-none ${forced === 'active' ? 'bg-[var(--bg-hover)]' : ''}`}
        onKeyDown={onKeyDown}
        onPointerMove={event => {
          if (!interactive) return;
          setPreview(indexFromPointer(event));
        }}
        onPointerLeave={() => setPreview(null)}
        onPointerDown={event => {
          if (!interactive) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const next = indexFromPointer(event);
          setPreview(next);
          choose(next);
        }}
        onPointerUp={event => {
          if (!interactive) return;
          choose(indexFromPointer(event));
          setPreview(null);
        }}
      >
        <svg className="spark-plot" viewBox="0 0 100 72" preserveAspectRatio="none" role="img" aria-hidden="true">
          <path className="spark-line" d={pathOf(values)} vectorEffect="non-scaling-stroke" />
        </svg>
        {values.map((_, pointIndex) => {
          const point = pointOf(values, pointIndex);
          return (
            <span
              key={pointIndex}
              className="spark-dot"
              data-active={pointIndex === index || undefined}
              data-reveal={reduced || loading ? undefined : true}
              style={{
                left: `${point.x}%`,
                top: `${(point.y / 72) * 100}%`,
                animationDelay: reduced ? undefined : `${pointIndex * 28}ms`,
              }}
            />
          );
        })}
      </div>
    </section>
  );
}
