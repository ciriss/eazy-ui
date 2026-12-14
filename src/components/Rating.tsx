import { useId, useState } from 'react';
import { Star } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface RatingProps {
  label: string;
  name?: string;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  disabled?: boolean;
}

export function Rating({ label, name, value, defaultValue = 0, onChange, disabled }: RatingProps) {
  const state = useForcedState();
  const loading = state === 'loading';
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const id = useId();
  const [local, setLocal] = useState(defaultValue);
  const [hover, setHover] = useState(0);
  const score = Math.max(0, Math.min(5, Math.round(value ?? local) || 0));
  const preview = off || loading ? 0 : hover || (state === 'hover' || state === 'active' ? 5 : 0);

  return (
    <fieldset className="control-group text-center" data-state={state} aria-busy={loading || undefined}
      aria-disabled={off || undefined} disabled={off || loading}>
      <legend className="field-label mx-auto mb-2 max-w-full wrap-anywhere">{label}</legend>
      <div className="rating-stars" onPointerLeave={() => setHover(0)} onKeyDown={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map(n => (
          <label key={n} data-lit={n <= (preview || score) || undefined} data-forced-state={n === (score || 1) ? state : undefined}
            onPointerEnter={event => { if (!off && !loading && event.pointerType === 'mouse') setHover(n); }}>
            <input type="radio" name={name ?? id} value={n} checked={n === score}
              aria-label={n === 1 ? '1 star' : `${n} stars`}
              onChange={() => {
                if (value === undefined) setLocal(n);
                onChange?.(n);
              }} />
            <Star size={30} aria-hidden="true" weight={n <= (preview || score) ? 'fill' : 'regular'} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
