import { useState } from 'react';
import { Check, Warning } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { extractColors } from '../utils/palette';
import { CopyButton } from './CopyButton';

export interface ImagePaletteProps {
  src: string;
  alt: string;
  count?: number;
  onSelect?: (hex: string) => void;
}

export function ImagePalette({ src, alt, count = 5, onSelect }: ImagePaletteProps) {
  const size = Number.isFinite(count) ? Math.min(8, Math.max(1, Math.round(count))) : 5;
  return <Palette key={src + ':' + size} src={src} alt={alt} count={size} onSelect={onSelect} />;
}

function Palette({ src, alt, count = 5, onSelect }: ImagePaletteProps) {
  const state = useForcedState();
  const off = state === 'disabled';
  const [colors, setColors] = useState<string[]>();
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const busy = state === 'loading' || Boolean(src && !colors && !failed);
  function sample(image: HTMLImageElement) {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 96 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setFailed(true);
        return setColors([]);
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const next = extractColors(ctx.getImageData(0, 0, canvas.width, canvas.height).data, count);
      setFailed(next.length === 0);
      setColors(next);
    } catch {
      setFailed(true);
      setColors([]);
    }
  }
  function retry() {
    setFailed(false);
    setColors(undefined);
    setIndex(0);
    setAttempt(n => n + 1);
  }
  return (
    <div className="control-group palette-tool" data-state={state} data-forced-state={state === 'default' ? undefined : state}
      aria-busy={busy || undefined} aria-disabled={off || undefined}>
      {src && !failed && (
        <img key={`${src}:${attempt}`} src={src} alt={alt} crossOrigin="anonymous"
          onLoad={e => sample(e.currentTarget)} onError={() => { setFailed(true); setColors([]); }} />
      )}
      {colors?.length ? <>
        <div className="flex" role="group" aria-label="Sampled colors">
          {colors.map((color, i) => <button key={color} type="button" className="focus-ring tactile-press"
            data-forced-state={i === index ? state : undefined}
            aria-label={color} aria-pressed={i === index} disabled={busy || off} style={{ backgroundColor: color }}
            onClick={() => { setIndex(i); onSelect?.(color); }}>
            {i === index && <Check size={18} weight="bold" aria-hidden="true" />}
          </button>)}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <output className="font-mono">{colors[index]}</output>
          <CopyButton text={colors[index]} disabled={off} />
        </div>
      </> : !busy && (
        <div className="media-error lattice-wash" role="status">
          <Warning size={18} aria-hidden="true" />
          <p>No colors available</p>
          <button type="button" className="btn-quiet focus-ring tactile-press" disabled={off || !src} onClick={retry}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
