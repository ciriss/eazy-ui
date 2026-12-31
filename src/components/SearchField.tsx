import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { MagnifyingGlass, X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface SearchFieldProps {
  label: string;
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  disabled?: boolean;
}

function isImeKey(event: KeyboardEvent<HTMLInputElement>) {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

export function SearchField({
  label,
  value,
  defaultValue = '',
  placeholder = 'Search',
  onChange,
  onSubmit,
  disabled,
}: SearchFieldProps) {
  const id = useId();
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const [local, setLocal] = useState(defaultValue);
  const [focused, setFocused] = useState(false);
  const composing = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const text = value === undefined ? local : value;

  function update(next: string) {
    if (off || loading) return;
    if (value === undefined) setLocal(next);
    onChange?.(next);
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (off || loading || composing.current) return;
    onSubmit?.(text);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (isImeKey(event) || composing.current) return;
    if (event.key === 'Escape' && text) {
      event.preventDefault();
      update('');
    }
  }

  return (
    <form
      className={`search-field w-full ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`}
      data-state={forced}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
      onSubmit={submit}
    >
      <label htmlFor={id} className="field-label mb-2 block">{label}</label>
      <div
        data-forced-state={forced === 'default' ? undefined : forced}
        data-focus={focused || (forced === 'focus-visible' && !off) ? 'true' : undefined}
        className={`field-well relative flex h-11 items-center gap-2.5 rounded-[var(--r-sm)] px-3 ${
          forced === 'hover' && !off ? 'bg-[var(--bg-surface)]' : ''
        } ${forced === 'active' ? 'scale-[0.992]' : ''}`}
      >
        <MagnifyingGlass aria-hidden="true" size={16} className="field-icon shrink-0 text-[var(--ink-4)]" />
        <input
          ref={input}
          id={id}
          type="search"
          value={text}
          placeholder={placeholder}
          disabled={off}
          readOnly={loading}
          autoComplete="off"
          className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[length:var(--t-small)] text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)] disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:hidden"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={event => update(event.target.value)}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={() => { composing.current = false; }}
          onKeyDown={onKeyDown}
        />
        {loading ? (
          <PixelRing size={15} />
        ) : text && !off ? (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            className="btn-quiet focus-ring tactile-press -mr-1 size-7 shrink-0 px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            onClick={() => {
              update('');
              input.current?.focus();
            }}
          >
            <X size={12} weight="bold" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </form>
  );
}
