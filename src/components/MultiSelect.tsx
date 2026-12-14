import { useId, useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import type { Option } from '../types/option';
import { Checkbox } from './SelectionControls';

export interface MultiSelectProps {
  label: string;
  options: readonly Omit<Option, 'icon'>[];
  value?: readonly string[];
  defaultValue?: readonly string[];
  onChange?: (values: string[]) => void;
  disabled?: boolean;
}

export function MultiSelect({ label, options, value, defaultValue = [], onChange, disabled }: MultiSelectProps) {
  const state = useForcedState();
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const loading = state === 'loading';
  const id = useId();
  const [local, setLocal] = useState(defaultValue);
  const [query, setQuery] = useState('');
  const chosen = new Set(value ?? local);
  const filter = query.trim().toLowerCase();
  const results = filter ? options.filter(item =>
    `${item.label} ${item.description ?? ''}`.toLowerCase().includes(filter)) : options;

  function toggle(key: string, checked: boolean) {
    const next = new Set(chosen);
    if (checked) next.add(key);
    else next.delete(key);
    const values = [...next];
    if (value === undefined) setLocal(values);
    onChange?.(values);
  }

  return (
    <div role="group" aria-labelledby={id} className="control-group" data-state={state}
      aria-disabled={off || undefined} aria-busy={loading || undefined}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <span className="field-label wrap-anywhere" id={id}>{label}</span>
        <output className="shrink-0 text-[length:var(--t-meta)] text-[var(--ink-3)] tabular-nums">{chosen.size} selected</output>
      </div>
      {(options.length > 6 || query) && (
        <div data-forced-state={state} data-focus={state === 'focus-visible' || undefined}
          className="field-well mb-2 flex h-11 items-center gap-2 rounded-[var(--r-sm)] px-3">
          <MagnifyingGlass className="field-icon text-[var(--ink-3)]" size={16} aria-hidden="true" />
          <input type="search" value={query} aria-label={`Filter ${label}`} placeholder="Filter…"
            className="h-full min-w-0 flex-1 outline-none" disabled={off || loading}
            onChange={event => setQuery(event.target.value)} />
        </div>
      )}
      <div className="multi-choices" key={filter} style={options.length > 6 ? { height: 8 + Math.min(options.length, 8) * 44 } : undefined}>
        {results.map(item => (
          <Checkbox key={item.value} label={item.label} description={item.description}
            disabled={off || loading || item.disabled} checked={chosen.has(item.value)}
            onChange={checked => toggle(item.value, checked)} />
        ))}
        {!results.length && <p role="status" className="py-4 text-center text-[var(--ink-3)]">No matches</p>}
      </div>
    </div>
  );
}
