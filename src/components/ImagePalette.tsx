import { useState } from 'react';
import { Check } from '@phosphor-icons/react';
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
  const busy = state === 'loading' || Boolean(src && !colors);
  function sample(image: HTMLImageElement) {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 96 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) return setColors([]);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      setColors(extractColors(ctx.getImageData(0, 0, canvas.width, canvas.height).data, count));
    } catch {
      setColors([]);
    }
  }
  return (
    <div className="control-group palette-tool" data-state={state} aria-busy={busy || undefined} aria-disabled={off || undefined}>
      {src && <img src={src} alt={alt} crossOrigin="anonymous" onLoad={e => sample(e.currentTarget)} onError={() => setColors([])} />}
      {colors?.length ? <>
        <div className="flex" role="group" aria-label="Sampled colors">
          {colors.map((color, i) => <button key={color} type="button" className="focus-ring"
            aria-label={color} aria-pressed={i === index} disabled={busy || off} style={{ backgroundColor: color }}
            onClick={() => { setIndex(i); onSelect?.(color); }}>
            {i === index && <Check size={18} weight="bold" aria-hidden="true" />}
          </button>)}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <output className="font-mono">{colors[index]}</output>
          <CopyButton text={colors[index]} />
        </div>
      </> : !busy && <p className="mt-3" role="status">No colors available</p>}
    </div>
  );
}
