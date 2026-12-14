import { useId, useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface TimeRangeProps {
  label: string;
  value?: [string, string];
  defaultValue?: [string, string];
  onChange?: (range: [string, string]) => void;
  disabled?: boolean;
}

const day = 24 * 60;
const percent = (minutes: number) => `${100 * minutes / day}%`;

function minutes(time: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

export function TimeRange({ label, value, defaultValue = ['', ''], onChange, disabled }: TimeRangeProps) {
  const state = useForcedState();
  const loading = state === 'loading';
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const id = useId();
  const [local, setLocal] = useState(defaultValue);
  const range = value ?? local;
  const [start, end] = range.map(minutes);
  const duration = (end - start + day) % day;
  const hours = Math.floor(duration / 60);
  const rest = duration % 60;

  function field(index: 0 | 1) {
    return (
      <input type="time" aria-label={index === 0 ? 'Start time' : 'End time'} data-forced-state={index === 0 ? state : undefined}
        className="field-well focus-ring h-11 w-full min-w-0 rounded-[var(--r-sm)] px-2 tabular-nums"
        value={range[index]} disabled={loading || off} onChange={event => {
          const next: [string, string] = [...range];
          next[index] = event.target.value;
          if (value === undefined) setLocal(next);
          onChange?.(next);
        }} />
    );
  }

  return (
    <div className="control-group" role="group" aria-labelledby={id} data-state={state}
      aria-busy={loading || undefined} aria-disabled={off || undefined}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="field-label wrap-anywhere" id={id}>{label}</span>
        <output className="text-[var(--ink-3)] tabular-nums">
          {Number.isFinite(duration) && [end < start && 'Next day ·', hours && `${hours}h`, (rest || !hours) && `${rest}m`].filter(Boolean).join(' ')}
        </output>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
        {field(0)}
        <ArrowRight size={15} aria-hidden="true" className="text-[var(--ink-4)]" />
        {field(1)}
      </div>
      <div className="time-ruler" aria-hidden="true">
        {Number.isFinite(duration) && (
          <>
            {duration > 0 && <span className="time-span" style={{ clipPath: `inset(0 ${percent(Math.max(0, day - start - duration))} 0 ${percent(start)})` }} />}
            {end > 0 && end < start && <span className="time-span" style={{ clipPath: `inset(0 ${percent(day - end)} 0 0)` }} />}
            <i className="time-marker" style={{ left: percent(start) }} />
            {duration > 0 && <i className="time-marker" style={{ left: percent(end || day) }} />}
          </>
        )}
      </div>
      <div className="time-hours" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </div>
  );
}
