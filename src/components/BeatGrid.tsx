import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Play, Stop } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { percussion } from '../utils/percussion';

/** Zero-based step numbers for kick, snare, hi-hat and tom. */
export type BeatPattern = [number[], number[], number[], number[]];

export interface BeatGridProps {
  value?: BeatPattern;
  defaultValue?: BeatPattern;
  onChange?: (next: BeatPattern) => void;
  tempo?: number;
  disabled?: boolean;
}

const tracks = ['Kick', 'Snare', 'Hat', 'Tom'];
const steps = 8;

export function BeatGrid({ value, defaultValue = [[], [], [], []], onChange, tempo = 108, disabled }: BeatGridProps) {
  const forced = useForcedState();
  const off = disabled || forced === 'disabled';
  const loading = forced === 'loading';
  const blocked = Boolean(loading || off);
  const [pattern, setPattern] = useState(defaultValue);
  const current = value ?? pattern;
  const bpm = Number.isFinite(tempo) ? Math.min(240, Math.max(40, Math.round(tempo))) : 108;
  const [playing, setPlaying] = useState(false);
  const [head, setHead] = useState(-1);
  const [error, setError] = useState(false);
  const [roving, setRoving] = useState(0);
  const pads = useRef<Array<HTMLButtonElement | null>>([]);
  const session = useRef<AudioContext | null>(null);
  const score = useRef({ current, bpm });
  useLayoutEffect(() => { score.current = { current, bpm }; }, [current, bpm]);

  function stop() {
    const ctx = session.current;
    session.current = null;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
    setPlaying(false);
    setHead(-1);
  }
  async function toggle() {
    if (session.current) return stop();
    setError(false);
    let ctx: AudioContext | undefined;
    try {
      ctx = new AudioContext();
      session.current = ctx;
      await ctx.resume();
      if (session.current === ctx) setPlaying(true);
    } catch {
      if (ctx && session.current !== ctx) return;
      stop();
      setError(true);
    }
  }

  useEffect(() => {
    if (blocked) stop();
  }, [blocked]);

  useEffect(() => {
    function hide() { if (document.hidden) stop(); }
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      const ctx = session.current;
      session.current = null;
      if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const ctx = session.current;
    if (!playing || !ctx) return;
    const play = percussion(ctx);
    let beat = 0;
    let next = ctx.currentTime + 0.02;
    let highlight = 0;
    // Schedule sound on the audio clock. The UI timer never sets the rhythm.
    function schedule() {
      if (!ctx || ctx !== session.current) return;
      const now = ctx.currentTime;
      if (next < now) next = now;
      if (next - now > 0.075) return;
      const step = beat++ % steps;
      score.current.current.forEach((row, i) => { if (row.includes(step)) play(i, next); });
      highlight = window.setTimeout(() => { if (session.current === ctx) setHead(step); }, (next - now) * 1000);
      next += 30 / score.current.bpm;
    }
    schedule();
    const timer = window.setInterval(schedule, 25);
    return () => { window.clearInterval(timer); window.clearTimeout(highlight); };
  }, [playing]);

  function edit(row: number, step: number) {
    const next: BeatPattern = [...current];
    const items = next[row];
    next[row] = items.includes(step) ? items.filter(n => n !== step) : [...items, step].sort((a, b) => a - b);
    if (!value) setPattern(next);
    onChange?.(next);
  }
  function navigate(event: KeyboardEvent, index: number) {
    const row = Math.floor(index / steps), col = index % steps;
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = row * steps + (col + 1) % steps; break;
      case 'ArrowLeft': next = row * steps + (col + steps - 1) % steps; break;
      case 'ArrowDown': next = (index + steps) % (steps * tracks.length); break;
      case 'ArrowUp': next = (index + steps * (tracks.length - 1)) % (steps * tracks.length); break;
      case 'Home': next = row * steps; break;
      case 'End': next = (row + 1) * steps - 1; break;
      default: return;
    }
    event.preventDefault();
    pads.current[next]?.focus();
  }

  return (
    <section className="control-group beat-grid" aria-label="Drum sequencer" aria-disabled={off || undefined}
      aria-busy={loading || undefined} data-state={forced}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <button type="button" className="btn tactile-press focus-ring min-w-24 pointer-coarse:min-h-11"
          onClick={toggle} disabled={blocked} data-forced-state={forced}>
          {playing ? <Stop weight="fill" aria-hidden="true" /> : <Play weight="fill" aria-hidden="true" />}
          {playing ? 'Stop' : 'Play'}
        </button>
        <span className="font-mono tabular-nums text-[var(--ink-2)]">{bpm} <span className="text-[var(--ink-4)]">BPM</span></span>
      </div>
      <div className="beat-track mb-2" aria-hidden="true">
        <span />
        {Array.from({ length: steps }, (_, j) => <i key={j} className={j === head ? 'lit' : ''} />)}
      </div>
      {tracks.map((name, i) => (
        <div key={name} className="beat-track">
          <span>{name}</span>
          {Array.from({ length: steps }, (_, j) => {
            const index = i * steps + j;
            return (
              <button type="button" key={j} ref={node => { pads.current[index] = node; }}
                className="beat-pad focus-ring tactile-press"
                tabIndex={index === roving ? 0 : -1}
                aria-label={`${name} ${j + 1}`}
                aria-pressed={current[i].includes(j)}
                data-forced-state={index === 0 ? forced : undefined}
                data-playing={j === head || undefined}
                disabled={blocked || Boolean(value && !onChange)}
                onClick={() => edit(i, j)} onKeyDown={event => navigate(event, index)}
                onFocus={() => setRoving(index)}
              />
            );
          })}
        </div>
      ))}
      {error && <p role="alert" className="mt-3 text-[var(--danger-ink)]">Audio unavailable. Check playback permissions.</p>}
    </section>
  );
}
