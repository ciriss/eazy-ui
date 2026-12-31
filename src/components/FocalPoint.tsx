import { useState } from 'react';
import { Warning } from '@phosphor-icons/react';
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
  const [attempt, setAttempt] = useState(0);
  const [x, y] = (value ?? own).map(n => Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 50);
  const failed = !src || src === error;

  return (
    <div
      className="control-group focal-point media-frame frame w-full max-w-[444px] rounded-[var(--r-lg)] p-1"
      data-state={state}
      aria-busy={busy || undefined}
      aria-disabled={off || undefined}
    >
      <div className="media-frame-inner overflow-hidden rounded-[var(--r-md)] bg-[var(--bg-panel)]">
        {failed ? (
          <div className="media-error lattice-wash" role="alert">
            <Warning size={18} aria-hidden="true" />
            <p>Image unavailable</p>
            <p className="media-error-copy">The file could not be decoded. Retry to load it again.</p>
            <button type="button" className="btn-quiet focus-ring tactile-press" disabled={Boolean(off || busy || !src)}
              onClick={() => { setError(undefined); setAttempt(n => n + 1); }}>
              Retry
            </button>
          </div>
        ) : (
          <ControlPlane axes={['Horizontal position', 'Height from bottom']} state={state} point={[x, 100 - y]}
            disabled={Boolean(off || busy)} onChange={([left, up]) => {
              const point: [number, number] = [left, 100 - up];
              if (value === undefined) setOwn(point);
              onChange?.(point);
            }}>
            {busy ? (
              <div className="skeleton-sweep aspect-[16/9] w-full bg-[var(--bg-media)]" aria-busy="true" aria-label="Loading" />
            ) : (
              <img key={`${src}:${attempt}`} src={src} alt={alt} draggable={false} onError={() => setError(src)} />
            )}
            <div className="focal-cross" aria-hidden="true" style={{ top: `${y}%`, left: `${x}%` }} />
          </ControlPlane>
        )}
        <output className="focal-readout media-readout" aria-live="polite">{x}% {y}%</output>
      </div>
    </div>
  );
}
