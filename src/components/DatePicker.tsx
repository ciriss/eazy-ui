import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface DatePickerProps {
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
}

const DAY = 86400000;
const iso = (day: number) => new Date(day).toISOString().slice(0, 10);
const today = () => {
  const local = new Date();
  return Date.UTC(local.getFullYear(), local.getMonth(), local.getDate());
};
function parse(date?: string | null) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  const time = Date.parse(date);
  return Number.isFinite(time) && iso(time) === date ? time : undefined;
}
function monthStart(day: number) {
  return new Date(day).setUTCDate(1);
}
function moveMonth(day: number, months: number) {
  const start = new Date(monthStart(day));
  start.setUTCMonth(start.getUTCMonth() + months);
  const target = new Date(start).setUTCDate(new Date(day).getUTCDate());
  const end = start.setUTCMonth(start.getUTCMonth() + 1) - DAY;
  return Math.min(end, target);
}
const weekday = (day: number) => (new Date(day).getUTCDay() + 6) % 7;
const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' });
const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function DatePicker({ value, defaultValue = null, onChange, min, max, disabled }: DatePickerProps) {
  const id = useId();
  const forced = useForcedState();
  const loading = forced === 'loading';
  const low = parse(min) ?? Date.parse('0001-01-01');
  const high = parse(max) ?? Date.parse('9999-12-31');
  const off = disabled || forced === 'disabled' || low > high || (value !== undefined && !onChange);
  const [local, setLocal] = useState(defaultValue);
  const selected = parse(value === undefined ? local : value);
  const now = today();
  const clamp = (n: number) => Math.max(low, Math.min(high, n));
  const [cursor, setCursor] = useState(() => selected ?? now);
  const current = clamp(cursor);
  const month = monthStart(current);
  const first = month - weekday(month) * DAY;
  const focusDay = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);

  useLayoutEffect(() => {
    if (value !== undefined && selected !== undefined) setCursor(selected);
  }, [value, selected]);

  useLayoutEffect(() => {
    if (pending.current) {
      focusDay.current?.focus({ preventScroll: true });
      pending.current = false;
    }
  }, [current]);

  function update(next: string | null) {
    if (off || loading) return;
    if (value === undefined) setLocal(next);
    onChange?.(next);
  }
  function focus(day: number) {
    const next = clamp(day);
    pending.current = next !== current;
    setCursor(next);
    if (next === current) focusDay.current?.focus({ preventScroll: true });
  }
  function choose(day: number) {
    if (day < low || day > high || loading || off) return;
    focus(day);
    update(iso(day));
  }
  function navigate(event: KeyboardEvent, day: number) {
    let next;
    switch (event.key) {
      case 'ArrowLeft': next = day - DAY; break;
      case 'ArrowRight': next = day + DAY; break;
      case 'ArrowUp': next = day - 7 * DAY; break;
      case 'ArrowDown': next = day + 7 * DAY; break;
      case 'PageUp': next = moveMonth(day, event.shiftKey ? -12 : -1); break;
      case 'PageDown': next = moveMonth(day, event.shiftKey ? 12 : 1); break;
      case 'Home': next = day - weekday(day) * DAY; break;
      case 'End': next = day + (6 - weekday(day)) * DAY; break;
      default: return;
    }
    event.preventDefault();
    focus(next);
  }

  return (
    <section className="panel control-group date-pick" aria-label="Date" data-state={forced}
      aria-disabled={off || undefined} aria-busy={loading || undefined}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 id={id} aria-live="polite" className="text-[length:var(--t-body)] font-semibold tracking-tight">{monthLabel.format(month)}</h3>
        <div className="-mr-1 flex">
          {[-1, 1].map(delta => (
            <button type="button" className="btn-quiet size-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              key={delta} aria-label={delta < 0 ? 'Previous month' : 'Next month'}
              disabled={off || loading || (delta < 0 ? month <= low : moveMonth(month, 1) > high)}
              onClick={() => setCursor(clamp(moveMonth(current, delta)))}>
              {delta < 0 ? <CaretLeft aria-hidden="true" size={16} /> : <CaretRight aria-hidden="true" size={16} />}
            </button>
          ))}
        </div>
      </div>
      <div role="grid" aria-labelledby={id} className="calendar-grid">
        <div role="row">
          {weekdays.map(name => <span role="columnheader" key={name}>{name}</span>)}
        </div>
        {Array.from({ length: 6 }, (_, week) => (
          <div role="row" key={week}>
            {weekdays.map((name, column) => {
              const day = first + (week * 7 + column) * DAY;
              const blocked = off || loading || day < low || day > high;
              return (
                <div role="gridcell" key={name} aria-selected={day === selected}>
                  <button type="button" aria-label={longDate.format(day)} disabled={blocked}
                    aria-current={day === now ? 'date' : undefined}
                    data-outside={monthStart(day) !== month || undefined}
                    data-endpoint={day === selected || undefined}
                    data-forced-state={day === current ? forced : undefined}
                    ref={day === current ? focusDay : undefined}
                    className="calendar-day focus-ring tactile-press" tabIndex={day === current ? 0 : -1}
                    onClick={() => choose(day)} onKeyDown={event => navigate(event, day)}>
                    {new Date(day).getUTCDate()}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex min-h-11 items-center justify-between gap-1 border-t border-[var(--line)] pt-3">
        <span className="text-[length:var(--t-meta)] text-[var(--ink-2)]" role="status">
          {selected === undefined ? 'No date' : shortDate.format(selected)}
        </span>
        {selected !== undefined && (
          <button type="button" className="btn-quiet -mr-1 shrink-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11" aria-label="Clear date" disabled={off || loading}
            onClick={() => { update(null); focusDay.current?.focus({ preventScroll: true }); }}>
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
