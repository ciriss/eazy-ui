import { useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface SuggestionItem {
  id: string;
  label: string;
}

export interface SuggestionRowProps {
  label: string;
  items: readonly SuggestionItem[];
  value?: string | null;
  defaultValue?: string | null;
  onSelect?: (id: string) => void;
  disabled?: boolean;
}

export function SuggestionRow({ label, items, value, defaultValue = null, onSelect, disabled }: SuggestionRowProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled';
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const [local, setLocal] = useState<string | null>(defaultValue);
  const chosen = value !== undefined ? value : local;

  function move(index: number, delta: number) {
    const next = Math.max(0, Math.min(items.length - 1, index + delta));
    refs.current[next]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      move(index, 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      move(index, -1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      refs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      refs.current[items.length - 1]?.focus();
    }
  }

  function choose(id: string) {
    if (off || loading) return;
    if (value === undefined) setLocal(id);
    onSelect?.(id);
  }

  return (
    <div
      className={`w-full ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`}
      data-state={forced}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <p className="mb-2 mt-0 text-[length:var(--t-meta)] text-[var(--ink-3)]">{label}</p>
      {loading ? (
        <PixelRing size={16} />
      ) : items.length === 0 ? (
        <p className="m-0 text-[length:var(--t-small)] text-[var(--ink-3)]">No suggestions</p>
      ) : (
        <ul aria-label={label} className="m-0 flex list-none flex-wrap gap-2 p-0">
          {items.map((item, index) => {
            const pressed = chosen === item.id || (forced === 'active' && index === 0);
            return (
              <li key={item.id}>
                <button
                  ref={element => { refs.current[index] = element; }}
                  type="button"
                  disabled={off}
                  aria-pressed={pressed}
                  data-forced-state={index === 0 ? forced : undefined}
                  className="suggestion-chip focus-ring tactile-press px-3 text-[length:var(--t-small)]"
                  onClick={() => choose(item.id)}
                  onKeyDown={event => onKeyDown(event, index)}
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
