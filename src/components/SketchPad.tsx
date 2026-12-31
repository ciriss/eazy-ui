import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowBendUpLeft, Trash } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface SketchPadProps {
  label: string;
  value?: readonly string[];
  defaultValue?: readonly string[];
  onChange?: (paths: string[]) => void;
  disabled?: boolean;
}

type Point = [number, number];
const clamp = (x: number, max: number) => Math.round(Math.max(0, Math.min(max, x)));
const start = ([x, y]: Point) => `M${x} ${y}l0.1 0`;
const line = ([x, y]: Point) => `L${x} ${y}`;

export function SketchPad({ label, value, defaultValue = [], onChange, disabled }: SketchPadProps) {
  const state = useForcedState();
  const busy = state === 'loading';
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const [own, setOwn] = useState(defaultValue);
  const paths = value ?? own;
  const [stroke, setStroke] = useState('');
  const [cursor, setCursor] = useState<Point>([300, 150]);
  const pointer = useRef<number | null>(null);
  const pad = useRef<HTMLDivElement>(null);

  function commit(next: string[]) {
    setStroke('');
    if (busy || off) return;
    if (value === undefined) setOwn(next);
    onChange?.(next);
  }
  function position(e: PointerEvent<HTMLDivElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    return [clamp((e.clientX - rect.left) / rect.width * 600, 600), clamp((e.clientY - rect.top) / rect.height * 300, 300)];
  }
  function key(e: KeyboardEvent) {
    if (off || busy || pointer.current !== null) return;
    const [x, y] = cursor, n = e.shiftKey ? 30 : 6;
    if (e.key.startsWith('Arrow')) {
      const point: Point = [clamp(x + (e.key === 'ArrowLeft' ? -n : e.key === 'ArrowRight' ? n : 0), 600),
        clamp(y + (e.key === 'ArrowUp' ? -n : e.key === 'ArrowDown' ? n : 0), 300)];
      setCursor(point);
      if (stroke) setStroke(s => s + line(point));
    } else if (e.key === ' ' || e.key === 'Enter') {
      if (stroke) commit([...paths, stroke]);
      else setStroke(start(cursor));
    } else if (e.key === 'Escape' && stroke) setStroke('');
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') commit(paths.slice(0, -1));
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  return (
    <div className="control-group sketch-pad" data-state={state} aria-disabled={off || undefined} aria-busy={busy || undefined}>
      <div className="mb-2 flex items-center gap-1">
        <span className="field-label mr-auto">{label}</span>
        <button type="button" className="btn-quiet focus-ring tactile-press" aria-label="Undo stroke" disabled={busy || off || !paths.length}
          data-forced-state={state === 'default' ? undefined : state}
          onClick={() => { commit(paths.slice(0, -1)); pad.current?.focus(); }}><ArrowBendUpLeft size={16} aria-hidden="true" /></button>
        <button type="button" className="btn-quiet focus-ring tactile-press" aria-label="Clear drawing" disabled={busy || off || !paths.length}
          onClick={() => { commit([]); pad.current?.focus(); }}><Trash size={16} aria-hidden="true" /></button>
      </div>
      <div ref={pad} className="sketch-surface field-well focus-ring" aria-label={label} role="group"
        data-forced-state={state} aria-disabled={off || busy || undefined}
        aria-description="Move with arrows. Press Space to start or finish a stroke, Escape to cancel."
        tabIndex={off || busy ? -1 : 0} onKeyDown={key} onBlur={() => { if (pointer.current === null) setStroke(''); }}
        onPointerDown={e => {
          if (busy || off || !e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointer.current = e.pointerId;
          setStroke(start(position(e)));
        }}
        onPointerMove={e => {
          if (pointer.current === e.pointerId && !busy && !off) {
            const point = position(e);
            setStroke(s => s + line(point));
          }
        }}
        onPointerUp={e => {
          if (pointer.current !== e.pointerId) return;
          pointer.current = null;
          if (stroke) commit([...paths, stroke + line(position(e))]);
        }}
        onLostPointerCapture={() => { pointer.current = null; setStroke(''); }}>
        <svg viewBox="0 0 600 300" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            {paths.map((d, i) => <path key={i} d={d} />)}
            {stroke && <path d={stroke} />}
          </g>
          <rect className="sketch-pen" x={cursor[0] - 5} y={cursor[1] - 5} width="10" height="10" rx="2" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}
