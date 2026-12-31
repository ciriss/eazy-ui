import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PixelRing } from './Spinner';

export interface HeatmapCell {
  date: string;
  value: number;
}

export interface HeatmapProps {
  label: string;
  cells: readonly HeatmapCell[];
  value?: string;
  onChange?: (date: string) => void;
  disabled?: boolean;
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const LEVELS = [0, 1, 2, 3, 4] as const;
const longDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

function levelOf(value: number, max: number) {
  if (!Number.isFinite(value) || value <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((value / max) * 4)));
}

export function Heatmap({ label, cells, value, onChange, disabled }: HeatmapProps) {
  const forced = useForcedState();
  const reduced = useStudioReducedMotion();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const [local, setLocal] = useState(cells[0]?.date);
  const selected = value ?? local;
  const max = Math.max(0, ...cells.map(cell => (Number.isFinite(cell.value) ? cell.value : 0)));
  const columns = Math.max(1, Math.ceil(cells.length / 7));
  const active = cells.find(cell => cell.date === selected) ?? cells[0];
  const index = Math.max(0, cells.findIndex(cell => cell.date === selected));
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const board = useMemo(() => cells, [cells]);

  function choose(date: string) {
    if (off || loading) return;
    if (value === undefined) setLocal(date);
    onChange?.(date);
  }

  function moveTo(nextIndex: number) {
    const next = cells[nextIndex];
    if (!next) return;
    choose(next.date);
    refs.current[nextIndex]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const row = index % 7;
    let next = index;
    if (event.key === 'ArrowDown') next = row < 6 ? index + 1 : index;
    else if (event.key === 'ArrowUp') next = row > 0 ? index - 1 : index;
    else if (event.key === 'ArrowRight') next = index + 7;
    else if (event.key === 'ArrowLeft') next = index - 7;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = cells.length - 1;
    else return;
    event.preventDefault();
    if (next < 0 || next >= cells.length || next === index) return;
    moveTo(next);
  }

  return (
    <section
      className={`panel w-full rounded-[var(--r-lg)] p-4 ${off && (disabled || forced === 'disabled') ? 'opacity-[var(--opacity-disabled)]' : ''}`}
      data-state={forced}
      aria-label={label}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-[length:var(--t-small)] font-semibold tracking-tight text-[var(--ink-1)]">{label}</h3>
        {loading ? <PixelRing size={14} /> : (
          <output className="font-mono text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]">
            {active ? `${longDate.format(Date.parse(active.date))} · ${active.value}` : 'No days'}
          </output>
        )}
      </div>
      <div className="flex min-w-0 gap-2">
        <div className="heatmap-weekdays text-[length:var(--t-micro)] text-[var(--ink-4)]" aria-hidden="true">
          {WEEKDAYS.map(day => <span key={day}>{day}</span>)}
        </div>
        <div className="heatmap-scroll min-w-0 flex-1">
          <div
            role="grid"
            aria-label={label}
            className="heatmap-board"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(24px, 1fr))`, gridAutoFlow: 'column', gridTemplateRows: 'repeat(7, minmax(24px, 1fr))' }}
          >
            {board.map((cell, cellIndex) => {
              const level = levelOf(cell.value, max);
              const current = cell.date === selected;
              return (
                <button
                  key={cell.date}
                  ref={element => { refs.current[cellIndex] = element; }}
                  type="button"
                  role="gridcell"
                  aria-label={`${longDate.format(Date.parse(cell.date))}, ${cell.value}`}
                  aria-selected={current}
                  disabled={off || loading}
                  data-level={level}
                  data-active={current || undefined}
                  data-reveal={reduced || loading ? undefined : true}
                  data-forced-state={current ? forced : undefined}
                  className="heatmap-cell focus-ring tactile-press aspect-square w-full"
                  style={{ animationDelay: reduced ? undefined : `${(cellIndex % 7) * 18 + Math.floor(cellIndex / 7) * 12}ms` }}
                  tabIndex={current ? 0 : -1}
                  onClick={() => choose(cell.date)}
                  onKeyDown={onKeyDown}
                />
              );
            })}
          </div>
        </div>
      </div>
      <div className="heatmap-legend" aria-hidden="true">
        <span>Less</span>
        <span className="heatmap-legend-scale">
          {LEVELS.map(level => (
            <span key={level} className="heatmap-cell" data-level={level} />
          ))}
        </span>
        <span>More</span>
      </div>
    </section>
  );
}
