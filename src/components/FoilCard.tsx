import { useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

export interface FoilCardProps {
  title: string;
  subtitle: string;
  details: string;
  disabled?: boolean;
}

export function FoilCard({ title, subtitle, details, disabled }: FoilCardProps) {
  const state = useForcedState();
  const loading = state === 'loading';
  const off = disabled || state === 'disabled';
  const [back, setBack] = useState(false);
  const { ref, rimProps } = useMachinedRim<HTMLButtonElement>({ disabled: off || loading });

  return (
    <button ref={ref} {...rimProps} type="button" className="foil-card glyph-art focus-ring"
      aria-pressed={back} aria-busy={loading || undefined} aria-disabled={off || undefined}
      data-state={state} data-forced-state={state} disabled={off || loading} onClick={() => setBack(!back)}>
      <span className="foil-turn">
        <span className="foil-face" aria-hidden={back}>
          <strong>{title}</strong>{' '}
          <span>{subtitle}</span>
        </span>
        <span className="foil-face foil-reverse" aria-hidden={!back}>
          <strong>{title}</strong>{' '}
          <span>{details}</span>
        </span>
      </span>
    </button>
  );
}
