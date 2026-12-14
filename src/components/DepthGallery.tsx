import { useId, useRef, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface DepthGalleryProps {
  items: ReadonlyArray<{ src: string; label: string }>;
  label: string;
  defaultIndex?: number;
  onChange?: (index: number) => void;
  disabled?: boolean;
}

export function DepthGallery({ items, label, defaultIndex = 0, onChange, disabled }: DepthGalleryProps) {
  const uid = useId();
  const state = useForcedState();
  const loading = state === 'loading';
  const count = items.length;
  const off = disabled || state === 'disabled' || count < 2;
  const reduced = useStudioReducedMotion();
  const [cursor, setCursor] = useState(() => Math.max(0, Math.min(count - 1, Math.trunc(defaultIndex) || 0)));
  const [drag, setDrag] = useState(0);
  const start = useRef<{ id: number; x: number } | null>(null);
  const wrap = (index: number) => ((index % count) + count) % count;
  if (!count) return null;
  const current = wrap(cursor);
  const buffer = count >= 5;
  const first = buffer ? 3 : count === 2 ? current : Math.floor(count / 2);
  const stopDrag = () => { start.current = null; setDrag(0); };

  function move(delta: number) {
    if (off || loading || !delta) return;
    setCursor(cursor + delta);
    onChange?.(wrap(cursor + delta));
  }

  return (
    <div className="depth-gallery glyph-art focus-ring" role="listbox" aria-label={label}
      aria-orientation="horizontal" aria-activedescendant={`${uid}-${current}`}
      aria-busy={loading || undefined} aria-disabled={off || undefined} tabIndex={off || loading ? -1 : 0}
      data-state={state} data-forced-state={state} data-dragging={drag !== 0 || undefined}
      onKeyDown={event => {
        if (event.key === 'ArrowRight') move(1);
        else if (event.key === 'ArrowLeft') move(-1);
        else if (event.key === 'Home') move(-current);
        else if (event.key === 'End') move(count - 1 - current);
        else return;
        event.preventDefault();
      }}
      onPointerDown={event => {
        if (off || loading || !event.isPrimary || event.button !== 0) return;
        start.current = { id: event.pointerId, x: event.clientX };
      }}
      onPointerLeave={event => {
        if (start.current && !event.currentTarget.hasPointerCapture(event.pointerId)) start.current = null;
      }}
      onPointerMove={event => {
        if (start.current?.id !== event.pointerId || off || loading) return;
        const dx = event.clientX - start.current.x;
        if (Math.abs(dx) < 5 && !drag) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag(Math.max(-1, Math.min(1, dx / (event.currentTarget.clientWidth * 0.22))));
      }}
      onPointerUp={event => {
        if (start.current?.id !== event.pointerId) return;
        const dx = event.clientX - start.current.x;
        if (Math.abs(dx) > event.currentTarget.clientWidth * 0.06) move(-Math.sign(dx));
        stopDrag();
      }}
      onLostPointerCapture={event => {
        // Touch capture moves from the pressed image to the list when a swipe starts.
        if (event.target !== event.currentTarget) return;
        stopDrag();
      }}
      onPointerCancel={stopDrag}
    >
      {Array.from({ length: buffer ? 7 : count }, (_, i) => {
        // Keep the virtual positions as keys so a wrap continues in the same direction.
        const delta = i - first;
        const edge = Math.abs(delta) === 3;
        const index = wrap(cursor + delta);
        const item = items[index];
        const d = delta + (reduced ? 0 : drag);
        const distance = Math.abs(d);
        return (
          <div key={cursor + delta} className="depth-cover" aria-hidden={edge || undefined}
            {...(!edge && {
              id: `${uid}-${index}`, role: 'option', 'aria-label': item.label,
              'aria-selected': delta === 0, 'aria-setsize': count, 'aria-posinset': index + 1,
              onClick: () => move(delta),
            })}
            style={{
              zIndex: Math.round(100 - distance * 10),
              opacity: Math.min(1, Math.max(0, 3 - distance)),
              transform: `translateX(${Math.sign(d) * Math.min(171, distance * (95 - distance * 8))}%) translateZ(${-distance * 8}cqi) rotateY(${d * -16}deg) rotateZ(${d * 4}deg)`,
              filter: `brightness(${1 - 0.14 * distance})`,
              transition: reduced ? 'none' : undefined,
            }}>
            <img src={item.src} draggable={false} alt="" />
          </div>
        );
      })}
      <span aria-hidden="true">{items[current].label}</span>
    </div>
  );
}
