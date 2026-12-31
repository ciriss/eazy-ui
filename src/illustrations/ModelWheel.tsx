import { useRef, useState, type PointerEvent } from 'react';
import { DIAGRAM_PAINT, DIAGRAM_RADIUS, DIAGRAM_STROKE } from '../artwork/optics';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PlateSvg } from './plate';

/*
 * Model Wheel.
 * Model names sit on a shallow turning drum: rows bend away and fade at the
 * edges, and the model at the centre lands on a measured selection band.
 * Drag the drum or step it with the arrow keys; every turn settles on a whole row.
 */

interface WheelModel {
  name: string;
  tag: string;
}

const MODELS: WheelModel[] = [
  { name: 'Lattice 4', tag: 'Reasoning' },
  { name: 'Quill 2', tag: 'Writing' },
  { name: 'Prism Pro', tag: 'Vision' },
  { name: 'Slate 3', tag: 'Long context' },
  { name: 'Forge Mini', tag: 'Fast' },
  { name: 'Halo 2', tag: 'Tools' },
  { name: 'Vector 5', tag: 'Embeddings' },
];

const ROW_COUNT = MODELS.length;
const CY = 240;
const ANGLE_STEP = 22;
const RADIUS = 170;
const RAIL_LEFT = 166;
const RAIL_RIGHT = 594;

function wrapRel(rel: number): number {
  const wrapped = ((rel % ROW_COUNT) + ROW_COUNT) % ROW_COUNT;
  return wrapped > ROW_COUNT / 2 ? wrapped - ROW_COUNT : wrapped;
}

function centerIndex(offset: number): number {
  return ((Math.round(offset) % ROW_COUNT) + ROW_COUNT) % ROW_COUNT;
}

function rowTransform(rel: number): { y: number; scaleX: number; scaleY: number; opacity: number } {
  const angle = Math.min(Math.abs(rel), 3.6) * ANGLE_STEP;
  const rad = (angle * Math.PI) / 180;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  return {
    y: Math.sign(rel || 1) * sin * RADIUS,
    scaleX: 0.86 + 0.14 * cos,
    scaleY: 0.76 + 0.24 * cos,
    opacity: Math.abs(rel) > 3.3 ? 0 : Math.pow(Math.max(0, cos), 2),
  };
}

const CSS = `
.mw-name { font-size: var(--t-title); letter-spacing: -0.035em; font-weight: 550; fill: var(--ink-3); }
.mw-tag { font-size: var(--t-body); fill: var(--ink-3); }
.mw-readout { font-family: var(--font-mono); font-size: var(--t-meta); fill: var(--accent-ink); }
.mw-row { transform-box: fill-box; transform-origin: center; transition: transform 225ms var(--ease-out), opacity 160ms var(--ease-out); }
.mw-drum { cursor: grab; touch-action: none; }
.mw-drum[data-dragging="true"] { cursor: grabbing; }
.mw-drum[data-dragging="true"] .mw-row { transition: none; }
`;

export function ModelWheel({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startY: number; startOffset: number; pitch: number; tap: number } | null>(null);

  const activeIndex = centerIndex(offset);
  const activeModel = MODELS[activeIndex];

  const step = (direction: number) => setOffset((current) => Math.round(current) + direction);

  const endDrag = (event: PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const tapped = event.type === 'pointerup' && Math.abs(event.clientY - drag.startY) < 4;
    setOffset((current) => Math.round(tapped ? drag.tap : current));
  };

  return (
    <div
      className={`diagram ${className}`}
      data-library-item="model-wheel"
      role="slider"
      aria-label="Model wheel"
      aria-orientation="vertical"
      aria-valuemin={1}
      aria-valuemax={ROW_COUNT}
      aria-valuenow={activeIndex + 1}
      aria-valuetext={`${activeModel.name}, ${activeModel.tag}`}
      tabIndex={0}
      onKeyDown={(event) => {
        switch (event.key) {
          case 'ArrowUp': step(-1); break;
          case 'ArrowDown': step(1); break;
          case 'Home': setOffset(0); break;
          case 'End': setOffset(ROW_COUNT - 1); break;
          default: return;
        }
        event.preventDefault();
      }}
    >
      <style href="ill-model-wheel" precedence="default">
        {CSS}
      </style>
      <PlateSvg>
        <rect
          x={RAIL_LEFT}
          y="44"
          width={RAIL_RIGHT - RAIL_LEFT}
          height="392"
          rx={DIAGRAM_RADIUS.panel}
          fill={DIAGRAM_PAINT.panel}
          stroke={DIAGRAM_PAINT.line}
          strokeWidth={DIAGRAM_STROKE.primary}
          vectorEffect={DIAGRAM_STROKE.vectorEffect}
          className="paper"
        />
        <rect
          x={RAIL_LEFT + 16}
          y={CY - 32}
          width={RAIL_RIGHT - RAIL_LEFT - 32}
          height="64"
          rx={DIAGRAM_RADIUS.control}
          fill={DIAGRAM_PAINT.accentTint}
          stroke={DIAGRAM_PAINT.line}
          strokeWidth={DIAGRAM_STROKE.primary}
          vectorEffect={DIAGRAM_STROKE.vectorEffect}
        />
        {Array.from({ length: 41 }, (_, index) => {
          const y = CY + (index - 20) * 8;
          const major = index % 5 === 0;
          const w = index === 20 ? 32 : major ? 20 : 10;
          return (
            <path
              key={index}
              d={`M${RAIL_LEFT - 18} ${y}h-${w}M${RAIL_RIGHT + 18} ${y}h${w}`}
              stroke={index === 20 ? DIAGRAM_PAINT.accent : DIAGRAM_PAINT.lineStrong}
              strokeWidth={index === 20 || major ? DIAGRAM_STROKE.emphasis : DIAGRAM_STROKE.primary}
              strokeLinecap={DIAGRAM_STROKE.strokeLinecap}
              vectorEffect={DIAGRAM_STROKE.vectorEffect}
            />
          );
        })}
        <text x={RAIL_LEFT - 68} y={CY + 4} textAnchor="end" className="mw-readout">
          {String(activeIndex + 1).padStart(2, '0')}
        </text>
        <text x={RAIL_RIGHT + 68} y={CY + 4} className="mw-readout">
          {String(ROW_COUNT).padStart(2, '0')}
        </text>

        <g
          className="mw-drum"
          data-dragging={dragging ? 'true' : 'false'}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            const scale = event.currentTarget.getScreenCTM()?.d;
            if (!scale) return;
            const row = (event.target as Element).closest('[data-wheel-index]');
            event.currentTarget.setPointerCapture(event.pointerId);
            dragRef.current = {
              startY: event.clientY,
              startOffset: offset,
              pitch: rowTransform(1).y * scale,
              tap: row ? offset + wrapRel(Number(row.getAttribute('data-wheel-index')) - offset) : offset,
            };
            setDragging(true);
          }}
          onPointerMove={(event) => {
            const drag = dragRef.current;
            if (!drag || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
            setOffset(drag.startOffset - (event.clientY - drag.startY) / drag.pitch);
          }}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
        >
          <rect x={RAIL_LEFT} y="44" width={RAIL_RIGHT - RAIL_LEFT} height="392" fill="transparent" />
          {MODELS.map((model, index) => {
            const rel = wrapRel(index - offset);
            const place = rowTransform(rel);
            const isActive = activeIndex === index;
            return (
              <g
                key={model.name}
                className="mw-row"
                data-wheel-index={index}
                style={{
                  opacity: place.opacity,
                  transition: reducedMotion || Math.abs(rel) > 2.5 ? 'none' : undefined,
                  transform: `translateY(${place.y.toFixed(2)}px) scale(${place.scaleX.toFixed(3)}, ${place.scaleY.toFixed(3)})`,
                }}
              >
                <rect x={RAIL_LEFT + 16} y={CY - 32} width={RAIL_RIGHT - RAIL_LEFT - 32} height="64" fill="transparent" />
                <rect
                  x="213"
                  y={CY - 8}
                  width="16"
                  height="16"
                  rx="2"
                  fill={isActive ? DIAGRAM_PAINT.accent : DIAGRAM_PAINT.surface}
                  stroke={isActive ? DIAGRAM_PAINT.accent : DIAGRAM_PAINT.lineStrong}
                  strokeWidth={DIAGRAM_STROKE.primary}
                  vectorEffect={DIAGRAM_STROKE.vectorEffect}
                />
                <path
                  d="M216 240l4 4 6-8"
                  stroke={isActive ? DIAGRAM_PAINT.inkOnAccent : 'transparent'}
                  strokeWidth={DIAGRAM_STROKE.emphasis}
                  fill="none"
                  strokeLinecap={DIAGRAM_STROKE.strokeLinecap}
                  strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
                  vectorEffect={DIAGRAM_STROKE.vectorEffect}
                />
                <text x="252" y={CY + 9} className="mw-name" style={{ fill: isActive ? DIAGRAM_PAINT.ink1 : undefined }}>
                  {model.name}
                </text>
                <text x="548" y={CY + 5} textAnchor="end" className="mw-tag" style={{ fill: isActive ? DIAGRAM_PAINT.accentInk : undefined }}>
                  {model.tag}
                </text>
              </g>
            );
          })}
        </g>
      </PlateSvg>
    </div>
  );
}
