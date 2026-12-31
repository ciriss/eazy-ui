import { useRef, useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface ImageCrop {
  x: number;
  y: number;
  size: number;
}

export interface ImageCropperProps {
  src: string;
  alt: string;
  onChange?: (crop: ImageCrop | null) => void;
  disabled?: boolean;
}

function fit(width: number, height: number, zoom: number, x: number, y: number) {
  const safeW = Number.isFinite(width) && width > 0 ? Math.round(width) : 1;
  const safeH = Number.isFinite(height) && height > 0 ? Math.round(height) : 1;
  const safeZoom = Number.isFinite(zoom) ? Math.max(1, zoom) : 1;
  const maxSide = Math.min(safeW, safeH);
  const size = Math.max(1, Math.min(maxSide, Math.round(maxSide / safeZoom)));
  const cx = Number.isFinite(x) ? x : safeW / 2;
  const cy = Number.isFinite(y) ? y : safeH / 2;
  return {
    x: Math.max(0, Math.min(safeW - size, Math.round(cx - size / 2))),
    y: Math.max(0, Math.min(safeH - size, Math.round(cy - size / 2))),
    size,
  };
}

const CROP_CORNERS = ['nw', 'ne', 'sw', 'se'] as const;

export function ImageCropper({ src, alt, onChange, disabled }: ImageCropperProps) {
  const state = useForcedState();
  const off = disabled || state === 'disabled';
  const [image, setImage] = useState<{ src: string; width: number; height: number; zoom: number; crop: ImageCrop }>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const drag = useRef({ x: 0, y: 0, scale: 1 });
  const current = image?.src === src ? image : undefined;
  const failed = !src || error === src;
  const loading = state === 'loading' || (!current && !failed);
  const locked = loading || off || !current;
  const { width = 0, height = 0, zoom = 1 } = current ?? {};
  const { x, y, size } = current?.crop ?? { x: 0, y: 0, size: 1 };

  function move(left: number, top: number, nextZoom = zoom) {
    if (locked) return;
    const crop = fit(width, height, nextZoom, left + size / 2, top + size / 2);
    if (crop.x === x && crop.y === y && zoom === nextZoom) return;
    setImage({ src, width, height, zoom: nextZoom, crop });
    onChange?.(crop);
  }

  return (
    <div
      className="control-group crop-tool media-frame frame w-full max-w-[376px] rounded-[var(--r-lg)] p-1"
      data-state={state}
      data-forced-state={state === 'default' ? undefined : state}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <div className="media-frame-inner overflow-hidden rounded-[var(--r-md)] bg-[var(--bg-panel)]">
        <div className="crop-viewport" data-forced-state={state} aria-disabled={(off || loading) || undefined}>
          <div className="crop-window"
            onPointerDown={event => {
              if (locked || !event.isPrimary || event.button !== 0) return;
              const target = event.currentTarget;
              const scale = size / target.getBoundingClientRect().width;
              drag.current = { x: x + event.clientX * scale, y: y + event.clientY * scale, scale };
              target.setPointerCapture(event.pointerId);
            }}
            onPointerMove={event => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const start = drag.current;
              move(start.x - event.clientX * start.scale, start.y - event.clientY * start.scale);
            }}>
            {src && <img key={`${src}:${attempt}`} src={src} alt={alt} draggable={false}
              style={current ? { width: `${100 * width / size}%`, left: `${-100 * x / size}%`, top: `${-100 * y / size}%` } : { visibility: 'hidden' }}
              onLoad={event => {
                const { naturalWidth: w, naturalHeight: h } = event.currentTarget;
                const crop = fit(w, h, 1.25, w / 2, h / 2);
                setImage({ src, width: w, height: h, zoom: 1.25, crop });
                setError('');
                onChange?.(crop);
              }}
              onError={() => { setImage(undefined); setError(src); onChange?.(null); }} />}
            {current && (
              <>
                <span className="crop-frame" aria-hidden="true">
                  {CROP_CORNERS.map((corner) => (
                    <span key={corner} className="crop-handle" data-corner={corner} />
                  ))}
                </span>
                <input type="range" min={0} max={width - size} value={x} aria-label="Crop left" disabled={locked || width === size}
                  onChange={event => move(event.target.valueAsNumber, y)} />
                <input type="range" min={0} max={height - size} value={y} aria-label="Crop top" disabled={locked || height === size}
                  onChange={event => move(x, event.target.valueAsNumber)} />
              </>
            )}
          </div>
          {loading && !failed && (
            <div className="skeleton-sweep absolute inset-0 bg-[var(--bg-media)]" aria-busy="true" aria-label="Loading" />
          )}
          {failed && (
            <div className="media-error crop-error lattice-wash" role="alert">
              <Warning size={18} aria-hidden="true" />
              <p>Image unavailable</p>
              <p className="media-error-copy">The file could not be decoded. Retry to load it again.</p>
              <button type="button" className="btn-quiet focus-ring tactile-press" disabled={off || !src}
                onClick={() => { setError(''); setImage(undefined); setAttempt(n => n + 1); }}>
                Retry
              </button>
            </div>
          )}
        </div>
        <label className="crop-zoom-row media-readout text-[var(--ink-2)]">
          Zoom
          <input type="range" min={1} max={4} step={0.05} value={zoom} disabled={locked} aria-label="Zoom" aria-valuetext={`${Math.round(zoom * 100)}%`}
            className="crop-zoom focus-ring h-11 min-w-0 flex-1"
            data-forced-state={state === 'default' ? undefined : state}
            style={{ backgroundSize: `${(zoom - 1) / 3 * 100}% 4px, 100% 4px` }}
            onChange={event => move(x, y, event.target.valueAsNumber)} />
          <span className="w-11 text-right tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>{Math.round(zoom * 100)}%</span>
        </label>
      </div>
    </div>
  );
}
