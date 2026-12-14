import { useCallback, useEffect, useMemo, useState } from 'react';
import { grain } from '../utils/glyphs';
import { useSceneCanvas, type CanvasScene } from '../layout/SceneCanvas';
import { useForcedState } from '../context/ForcedStateContext';

export interface AsciiImageProps {
  src: string;
  alt: string;
  columns?: number;
  invert?: boolean;
  /** Tint high-density dots with the source pixels. The selectable text stays monochrome. */
  colorize?: boolean;
  /** Resolve the high-density preview from the brightest samples first. */
  reveal?: boolean;
  onTextChange?: (text: string) => void;
}

const RAMP = " .',:;-~=+*oxX%#@";

// JetBrains Mono has a 0.6em cell. Sample in character space to preserve the aspect ratio.
function renderImage(image: HTMLImageElement, columns: number, invert: boolean) {
  if (!image.naturalWidth || !image.naturalHeight) return null;
  const canvas = document.createElement('canvas');
  const rows = Math.max(1, Math.round(columns * 0.6 * image.naturalHeight / image.naturalWidth));
  canvas.width = columns;
  canvas.height = Math.min(640, rows);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  try {
    ctx.imageSmoothingQuality = 'high';
    // Center very tall inputs instead of squeezing them into the row limit.
    const width = Math.max(1, Math.round(columns * canvas.height / rows));
    const xOffset = Math.floor((columns - width) / 2);
    ctx.drawImage(image, xOffset, 0, width, canvas.height);
    const bytes = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const tones = new Uint8ClampedArray(columns * canvas.height);
    const lines = [];
    for (let y = 0; y < canvas.height; y++) {
      let row = '';
      for (let x = 0; x < canvas.width; x++) {
        const index = y * columns + x;
        const i = index * 4;
        const light = (bytes[i] * 0.2126 + bytes[i + 1] * 0.7152 + bytes[i + 2] * 0.0722) / 255;
        const density = (invert ? 1 - light : light) * (bytes[i + 3] / 255);
        tones[index] = density * 255;
        const value = density + (grain(index) - 0.5) * 0.68 * density * (1 - density);
        row += RAMP[Math.round(value * (RAMP.length - 1))];
      }
      lines.push(row);
    }
    return { text: lines.join('\n'), height: canvas.height, xOffset, width, tones };
  } catch {
    // An image can decode successfully while the browser disallows canvas readback.
    return null;
  }
}

export function AsciiImage({ src, alt, columns = 512, invert = false, colorize = false, reveal = false, onTextChange }: AsciiImageProps) {
  const forced = useForcedState();
  const disabled = forced === 'disabled';
  const [loaded, setLoaded] = useState<{ src: string; image: HTMLImageElement | null }>();
  useEffect(() => {
    if (!src) return;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => setLoaded({ src, image });
    image.onerror = () => setLoaded({ src, image: null });
    image.src = src;
    return () => { image.onload = image.onerror = null; };
  }, [src]);
  const count = Number.isFinite(columns) ? Math.max(16, Math.min(512, Math.round(columns))) : 512;
  const image = loaded?.src === src ? loaded.image : undefined;
  const art = useMemo(() => image ? renderImage(image, count, invert) : null, [image, count, invert]);
  const scene = useCallback<CanvasScene>(({ ctx, width, height, brush }) => {
    const cell = Math.min(width / count, height * 0.6 / (art?.height ?? 1));
    const left = (width - cell * count) / 2;
    const { stamp, flush } = brush(cell * (colorize ? 1.54 : 1.37), ['--accent-on-media', '--media-ice', '--ink-on-media', '--ink-on-media']);
    return ({ time, still }) => {
      if (!art) return false;
      // The bright outlines register first, followed by the shadow detail.
      const progress = still ? 1 : Math.min(1, time / 0.46);
      for (let y = 0; y < art.height; y++) {
        for (let x = 0; x < count; x++) {
          const index = y * count + x;
          const light = art.tones[index] / 255;
          if (!light) continue;
          const density = Math.min(1, 0.23 + progress * 2.24 + light * 0.52 - grain(index + 1121) * 1.35);
          if (density <= 0) continue;
          // Stagger the tall character cells to give the halftone a nearly even pitch.
          const u = x + 0.5 + (grain(index + 537) - 0.5) * 0.38;
          const v = y + 0.25 + 0.5 * (x % 2) + (grain(index) - 0.5) * 0.32;
          stamp(left + u * cell, v * cell / 0.6, (colorize ? 0.42 + 0.58 * Math.sqrt(light) : 0.22 + 0.78 * light) * density,
            0.32 + 0.87 * light, 1.12 * Math.sqrt(light) * density);
        }
      }
      flush();
      if (colorize && image) {
        // Match the sampling rectangle, including the gutters of tall sources.
        const h = art.height * cell / 0.6;
        ctx.globalCompositeOperation = 'source-atop';
        ctx.drawImage(image, left + art.xOffset * cell, 0, art.width * cell, h);
      }
      return progress < 1;
    };
  }, [art, count, colorize, image]);
  // Limit the dot diameter on wide surfaces without downsampling tall images.
  const maxWidth = Math.min(3072, Math.max(count * 12, (art?.height ?? 0) * 10));
  const canvas = useSceneCanvas(scene, !reveal || disabled || forced === 'loading', maxWidth, { interactive: false });
  const loading = forced === 'loading' || Boolean(src && image === undefined);
  useEffect(() => { onTextChange?.(art?.text ?? ''); }, [art, onTextChange]);

  return (
    <div
      role="img"
      aria-label={art || loading ? alt : `Image unavailable: ${alt}`}
      aria-disabled={disabled || undefined}
      aria-busy={loading || undefined}
      data-state={forced}
      data-forced-state={forced === 'default' ? undefined : forced}
      className="glyph-art ascii-image focus-ring w-full rounded-[var(--r-md)]"
    >
      {art ? (
        <>
          {count > 128 && <canvas ref={canvas} aria-hidden="true" />}
          <pre aria-hidden="true" style={{ fontSize: `min(${100 / (count * 0.6)}cqw, ${54 / art.height}dvh)` }}>
            {art.text}
          </pre>
        </>
      ) : (
        <div className="grid aspect-[3/2] place-items-center text-[length:var(--t-small)] text-[var(--ink-on-media)]">
          {!loading && 'Image unavailable'}
        </div>
      )}
    </div>
  );
}
