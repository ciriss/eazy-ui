import { useId, useState, type KeyboardEvent } from 'react';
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

function isImeKey(event: KeyboardEvent<HTMLInputElement>) {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

export function MultiSelect({ label, options, value, defaultValue = [], onChange, disabled }: MultiSelectProps) {
  const state = useForcedState();
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const loading = state === 'loading';
  const blocked = off || loading;
  const id = useId();
  const [local, setLocal] = useState(defaultValue);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const chosen = new Set(value ?? local);
  const filter = query.trim().toLowerCase();
  const results = filter ? options.filter(item =>
    `${item.label} ${item.description ?? ''}`.toLowerCase().includes(filter)) : options;
  const selectable = options.filter(item => !item.disabled).map(item => item.value);
  const allSelected = selectable.length > 0 && selectable.every(key => chosen.has(key));
  const noneSelected = chosen.size === 0;

  function commit(values: string[]) {
    if (blocked) return;
    if (value === undefined) setLocal(values);
    onChange?.(values);
  }

  function toggle(key: string, checked: boolean) {
    const next = new Set(chosen);
    if (checked) next.add(key);
    else next.delete(key);
    commit([...next]);
  }

  function selectAll() {
    const next = new Set(chosen);
    for (const item of results) {
      if (!item.disabled) next.add(item.value);
    }
    commit([...next]);
  }

  function clearAll() {
    commit([]);
  }

  function onFilterKey(event: KeyboardEvent<HTMLInputElement>) {
    if (isImeKey(event)) return;
    if (event.key === 'Escape' && query) {
      event.preventDefault();
      setQuery('');
    }
  }

  return (
    <div role="group" aria-labelledby={id} className={`control-group ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`} data-state={state}
      aria-disabled={off || undefined} aria-busy={loading || undefined}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="field-label wrap-anywhere" id={id}>{label}</span>
        <output className="shrink-0 text-[length:var(--t-meta)] text-[var(--ink-3)] tabular-nums">{chosen.size} selected</output>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-1">
        <button type="button" className="btn-quiet focus-ring tactile-press min-h-8 px-2 text-[length:var(--t-meta)] pointer-coarse:min-h-11"
          disabled={blocked || allSelected} onClick={selectAll}>
          Select all
        </button>
        <button type="button" className="btn-quiet focus-ring tactile-press min-h-8 px-2 text-[length:var(--t-meta)] pointer-coarse:min-h-11"
          disabled={blocked || noneSelected} onClick={clearAll}>
          Clear all
        </button>
      </div>
      {(options.length > 6 || query) && (
        <div data-forced-state={state === 'default' ? undefined : state}
          data-focus={focused || (state === 'focus-visible' && !off) || undefined}
          className={`field-well mb-2 flex h-11 items-center gap-2 rounded-[var(--r-sm)] px-3 ${
            state === 'hover' && !off ? 'bg-[var(--bg-surface)]' : ''
          } ${state === 'active' ? 'scale-[0.992]' : ''}`}>
          <MagnifyingGlass className="field-icon text-[var(--ink-3)]" size={16} aria-hidden="true" />
          <input type="search" value={query} aria-label={`Filter ${label}`} placeholder="Filter…"
            className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[length:var(--t-small)] text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)] disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:hidden"
            disabled={blocked}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={onFilterKey} />
        </div>
      )}
      <div className="multi-choices" key={filter} style={options.length > 6 ? { height: 8 + Math.min(options.length, 8) * 44 } : undefined}>
        {results.map(item => (
          <Checkbox key={item.value} label={item.label} description={item.description}
            disabled={blocked || item.disabled} checked={chosen.has(item.value)}
            onChange={checked => toggle(item.value, checked)} />
        ))}
        {!results.length && <p role="status" className="py-4 text-center text-[length:var(--t-small)] text-[var(--ink-3)]">No matches</p>}
      </div>
    </div>
  );
}
