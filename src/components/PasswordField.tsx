import { useId, useRef, useState } from 'react';
import { Eye, EyeSlash } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface PasswordFieldProps {
  label: string;
  name?: string;
  autoComplete?: 'current-password' | 'new-password';
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

export function PasswordField({ label, name, autoComplete = 'current-password', value, defaultValue, onChange,
  error, disabled }: PasswordFieldProps) {
  const state = useForcedState();
  const loading = state === 'loading';
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const revealed = visible && !loading && !off;
  const Icon = revealed ? EyeSlash : Eye;

  return (
    <div className={`control-group wrap-anywhere ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`} data-state={state} aria-busy={loading || undefined} aria-disabled={off || undefined}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setVisible(false);
      }}>
      <label className="field-label mb-2 block" htmlFor={id}>{label}</label>
      <div className={`field-well flex h-11 items-center rounded-[var(--r-sm)] pl-3 ${
        state === 'hover' && !off ? 'bg-[var(--bg-surface)]' : ''
      } ${state === 'active' ? 'scale-[0.992]' : ''}`}
        data-forced-state={state === 'default' ? undefined : state}
        data-focus={focused || (state === 'focus-visible' && !off) || undefined}>
        <input ref={input} id={id} type={revealed ? 'text' : 'password'} name={name}
          spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete={autoComplete}
          value={value} defaultValue={defaultValue} disabled={loading || off}
          onChange={event => onChange?.(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-invalid={Boolean(error) || undefined} aria-describedby={error ? `${id}-error` : undefined}
          className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[length:var(--t-small)] text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)] disabled:cursor-not-allowed" />
        <button type="button" className="focus-ring tactile-press grid size-11 shrink-0 place-items-center rounded-[var(--r-sm)] text-[var(--ink-3)] hover:text-[var(--ink-1)]"
          disabled={loading || off} aria-controls={id} aria-label={revealed ? 'Hide password' : 'Show password'}
          data-forced-state={state === 'focus-visible' ? 'focus-visible' : undefined}
          onMouseDown={event => event.preventDefault()} onClick={event => {
            if (event.detail) input.current?.focus({ preventScroll: true });
            setVisible(!revealed);
          }}>
          <Icon aria-hidden="true" size={16} />
        </button>
      </div>
      {error && <p id={`${id}-error`} role="alert" className="mt-2 text-[length:var(--t-meta)] text-[var(--danger-ink)]">{error}</p>}
    </div>
  );
}
