import { useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { ControlPlane } from '../layout/ControlPlane';

export interface FocalPointProps {
  src: string;
  alt: string;
  value?: [number, number];
  defaultValue?: [number, number];
  onChange?: (position: [number, number]) => void;
  disabled?: boolean;
}

export function FocalPoint({ src, alt, value, defaultValue = [50, 50], onChange, disabled }: FocalPointProps) {
  const state = useForcedState();
  const busy = state === 'loading';
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const [own, setOwn] = useState(defaultValue);
  const [error, setError] = useState<string>();
  const [x, y] = (value ?? own).map(n => Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 50);
  if (!src || src === error) return <p role="status" data-state={state}>Image unavailable</p>;
  return (
    <div className="control-group focal-point" aria-busy={busy || undefined} aria-disabled={off || undefined} data-state={state}>
      <ControlPlane axes={['Horizontal position', 'Height from bottom']} state={state} point={[x, 100 - y]}
        disabled={Boolean(off || busy)} onChange={([left, up]) => {
          const point: [number, number] = [left, 100 - up];
          if (value === undefined) setOwn(point);
          onChange?.(point);
        }}>
        <img key={src} src={src} alt={alt} draggable={false} onError={() => setError(src)} />
        <div className="focal-cross" aria-hidden="true" style={{ top: `${y}%`, left: `${x}%` }} />
      </ControlPlane>
    </div>
  );
}
