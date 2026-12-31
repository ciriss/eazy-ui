import { useId, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';

export interface RatingProps {
  label: string;
  name?: string;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  disabled?: boolean;
  readOnly?: boolean;
}

export function Rating({ label, name, value, defaultValue = 0, onChange, disabled, readOnly }: RatingProps) {
  const state = useForcedState();
  const loading = state === 'loading';
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const locked = off || loading || Boolean(readOnly);
  const id = useId();
  const [local, setLocal] = useState(defaultValue);
  const [hover, setHover] = useState(0);
  const score = Math.max(0, Math.min(5, Math.round(value ?? local) || 0));
  const preview = locked ? 0 : hover || (state === 'hover' || state === 'active' ? 5 : 0);

  function commit(next: number) {
    if (locked) return;
    if (value === undefined) setLocal(next);
    onChange?.(next);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    setHover(0);
    if (locked) return;
    if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
      event.preventDefault();
      commit(0);
    }
  }

  return (
    <fieldset className={`control-group ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`} data-state={state} aria-busy={loading || undefined}
      aria-disabled={off || undefined} aria-readonly={readOnly || undefined} disabled={off || loading}>
      <legend className="field-label mb-2 max-w-full wrap-anywhere">{label}</legend>
      <div className="rating-stars" onPointerLeave={() => setHover(0)} onKeyDown={onKeyDown}>
        {[1, 2, 3, 4, 5].map(n => (
          <label key={n} data-lit={n <= (preview || score) || undefined} data-forced-state={n === (score || 1) ? state : undefined}
            onPointerEnter={event => { if (!locked && event.pointerType === 'mouse') setHover(n); }}>
            <input type="radio" name={name ?? id} value={n} checked={n === score}
              disabled={locked}
              aria-label={n === 1 ? '1 star' : `${n} stars`}
              onChange={() => commit(n)}
              onClick={() => { if (n === score) commit(0); }} />
            <span className="rating-mark" aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
