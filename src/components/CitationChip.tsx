import { ArrowSquareOut } from '@phosphor-icons/react';
import { useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface CitationChipProps {
  index: number;
  title: string;
  source: string;
  snippet: string;
  href?: string;
  disabled?: boolean;
}

export function CitationChip({ index, title, source, snippet, href, disabled }: CitationChipProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled';
  const [open, setOpen] = useState(false);
  const expanded = open || forced === 'active';

  return (
    <div
      className={`w-full min-w-0 ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`}
      data-state={forced}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <button
        type="button"
        disabled={off || loading}
        aria-expanded={expanded}
        data-forced-state={forced === 'default' ? undefined : forced}
        className="citation-chip focus-ring tactile-press flex w-full items-center gap-2 px-2.5 text-left"
        onClick={() => setOpen(value => !value)}
      >
        <span className="grain-dot grid size-5 shrink-0 place-items-center bg-[var(--bg-sunken)] font-mono text-[length:var(--t-micro)] text-[var(--ink-2)]">
          {loading ? <PixelRing size={10} /> : index}
        </span>
        <span className="min-w-0 flex-1 truncate text-[length:var(--t-small)] text-[var(--ink-1)]">{title}</span>
        <span className="shrink-0 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">{source}</span>
      </button>
      {expanded && !loading ? (
        <div className="lattice-wash relative mt-2 overflow-hidden rounded-[var(--r-sm)] bg-[var(--bg-sunken)] px-3 py-2 text-[length:var(--t-meta)] leading-5 text-[var(--ink-2)]">
          <p className="relative z-[1] m-0">{snippet}</p>
          {href ? (
            <a
              href={href}
              className="focus-ring relative z-[1] mt-2 inline-flex min-h-6 items-center gap-1 text-[length:var(--t-meta)] text-[var(--accent-ink)]"
            >
              Open {source}
              <ArrowSquareOut size={12} weight="bold" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
