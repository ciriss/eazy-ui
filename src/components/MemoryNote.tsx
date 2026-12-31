import { PushPin, X } from '@phosphor-icons/react';
import { useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface MemoryNoteProps {
  title: string;
  body: string;
  source: string;
  pinned?: boolean;
  onPin?: () => void;
  onDismiss?: () => void;
  disabled?: boolean;
}

const CLAMP_AT = 140;

export function MemoryNote({ title, body, source, pinned = false, onPin, onDismiss, disabled }: MemoryNoteProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled';
  const [expanded, setExpanded] = useState(false);
  const long = body.length > CLAMP_AT;
  const visible = !long || expanded ? body : `${body.slice(0, CLAMP_AT).trimEnd()}…`;

  return (
    <article
      className={`memory-note tactile-press lattice-wash relative w-full overflow-hidden rounded-[var(--r-lg)] border border-[var(--line)] bg-[var(--bg-panel)] p-4 ${off ? 'opacity-[var(--opacity-disabled)]' : ''} ${
        forced === 'hover' ? 'bg-[var(--bg-hover)]' : ''
      }`}
      data-state={forced}
      data-forced-state={forced === 'default' ? undefined : forced}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <div className="relative z-[1] mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="m-0 text-[length:var(--t-small)] font-semibold tracking-tight text-[var(--ink-1)]">{title}</h3>
          <p className="mb-0 mt-1 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">{source}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          {loading ? <PixelRing size={14} /> : null}
          {onPin ? (
            <button
              type="button"
              aria-pressed={pinned}
              aria-label={pinned ? 'Unpin memory' : 'Pin memory'}
              disabled={off || loading}
              data-forced-state={forced === 'default' ? undefined : forced}
              className="btn-quiet focus-ring tactile-press size-8 px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              onClick={onPin}
            >
              <PushPin size={14} weight={pinned ? 'fill' : 'regular'} aria-hidden="true" />
            </button>
          ) : null}
          {onDismiss ? (
            <button
              type="button"
              aria-label="Dismiss memory"
              disabled={off || loading}
              className="btn-quiet focus-ring tactile-press size-8 px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              onClick={onDismiss}
            >
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
      <p className="relative z-[1] m-0 text-[length:var(--t-small)] leading-6 text-[var(--ink-2)]">{visible}</p>
      {long ? (
        <button
          type="button"
          disabled={off || loading}
          className="btn-quiet focus-ring tactile-press relative z-[1] mt-2 min-h-8 px-0 text-[length:var(--t-meta)] pointer-coarse:min-h-11"
          onClick={() => setExpanded(value => !value)}
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      ) : null}
    </article>
  );
}
