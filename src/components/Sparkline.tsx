import { useId, useState, type KeyboardEvent } from 'react';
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
  const off = disabled || forced === 'disabled' || values.length === 0 || (value !== undefined && !onChange);
  const [local, setLocal] = useState(Math.max(0, values.length - 1));
  const index = Math.max(0, Math.min(values.length - 1, value ?? local));
  const current = values[index];

  function choose(next: number) {
    if (off || loading) return;
    if (value === undefined) setLocal(next);
    onChange?.(next);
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
      className={`panel w-full rounded-[var(--r-lg)] p-4 ${off ? 'opacity-45' : ''}`}
      data-state={forced}
      aria-label={label}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 id={id} className="m-0 text-[length:var(--t-small)] font-semibold tracking-tight text-[var(--ink-1)]">{label}</h3>
        {loading ? <PixelRing size={14} /> : (
          <output className="font-mono text-[length:var(--t-meta)] tabular-nums text-[var(--ink-2)]">
            {labels?.[index] ? `${labels[index]} · ` : ''}{current ?? '—'}
          </output>
        )}
      </div>
      <div
        role="slider"
        tabIndex={off || loading ? -1 : 0}
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, values.length - 1)}
        aria-valuenow={index}
        aria-valuetext={`${labels?.[index] ?? `Point ${index + 1}`}: ${current ?? 0}`}
        aria-disabled={off || loading || undefined}
        data-forced-state={forced === 'default' ? undefined : forced}
        className={`spark-hit focus-ring rounded-[var(--r-sm)] outline-none ${forced === 'active' ? 'scale-[0.992] bg-[var(--bg-hover)]' : ''}`}
        onKeyDown={onKeyDown}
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
              onClick={() => choose(pointIndex)}
            />
          );
        })}
      </div>
    </section>
  );
}
