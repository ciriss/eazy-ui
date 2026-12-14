import { useId, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';

export interface AspectRatioPickerProps {
  label: string;
  options: readonly string[];
  value?: string;
  defaultValue?: string;
  onChange?: (ratio: string) => void;
  disabled?: boolean;
}

export function AspectRatioPicker({ label, options, value, defaultValue, onChange, disabled }: AspectRatioPickerProps) {
  const id = useId();
  const state = useForcedState();
  const busy = state === 'loading';
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const [own, setOwn] = useState(defaultValue);
  const ratios = Array.from(new Set(options)).filter(r => /^[1-9]\d{0,3}:[1-9]\d{0,3}$/.test(r));
  const selected = value ?? (own && ratios.includes(own) ? own : ratios[0]);
  return (
    <fieldset className="control-group ratio-picker" data-state={state} aria-busy={busy || undefined}
      aria-disabled={off || undefined} disabled={off || busy}>
      <legend className="field-label">{label}</legend>
      <div>
        {ratios.map(r => {
          const [w, h] = r.split(':').map(Number);
          const size = 23 / Math.max(w, h);
          return (
            <label key={r} data-forced-state={r === selected ? state : undefined}>
              <input type="radio" className="sr-only" name={id} checked={r === selected}
                value={r} onChange={() => {
                  if (value === undefined) setOwn(r);
                  onChange?.(r);
                }} />
              <span><i aria-hidden="true" style={{ width: Math.max(2, w * size), height: Math.max(2, h * size) }} /></span>
              {r}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
