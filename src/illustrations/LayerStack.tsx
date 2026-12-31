import { useEffect, useState } from 'react';
import { DIAGRAM_PAINT, DIAGRAM_RADIUS, DIAGRAM_STROKE } from '../artwork/optics';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PlateSvg } from './plate';

/*
 * Layer Stack.
 * An isometric stack of five render layers next to its index. Choosing a row
 * lifts that layer out of the stack; leader lines
 * tie every row to its plate. Hovering a row previews the lift, arrow keys
 * step the selection.
 */

type LayerGlyph = 'bolt' | 'database' | 'plug' | 'spark' | 'pulse';

interface LayerItem {
  title: string;
  hint: string;
  glyph: LayerGlyph;
}

const ITEMS: LayerItem[] = [
  { title: 'Triggered by events', hint: 'Webhooks', glyph: 'bolt' },
  { title: 'Grounded in context', hint: 'Documents', glyph: 'database' },
  { title: 'Connected to apps', hint: 'APIs', glyph: 'plug' },
  { title: 'Routed by model', hint: 'Routing', glyph: 'spark' },
  { title: 'Traced at every step', hint: 'Logs', glyph: 'pulse' },
];

const CX = 206;
const HALF_W = 128;
const HALF_H = 64;
const THICK = 15;
const TOP_Y = 150;
const STEP = 46;
const LIFT_SELECTED = 20;
const LIFT_ABOVE = 38;

const LIST_X = 400;
const LIST_W = 316;
const LIST_TOP = 100;
const ROW_H = 56;
const ROW_BODY_H = 50;
const LEADER_GUTTER = 360;

function liftOf(index: number, active: number): number {
  if (index < active) return LIFT_ABOVE;
  if (index === active) return LIFT_SELECTED;
  return 0;
}

function layerY(index: number, active: number): number {
  return TOP_Y + index * STEP - liftOf(index, active);
}

function Glyph({ kind, active }: { kind: LayerGlyph; active?: boolean }) {
  const stroke = {
    fill: 'none',
    stroke: active ? DIAGRAM_PAINT.ink1 : DIAGRAM_PAINT.ink2,
    strokeWidth: DIAGRAM_STROKE.primary,
    strokeLinecap: DIAGRAM_STROKE.strokeLinecap,
    strokeLinejoin: DIAGRAM_STROKE.strokeLinejoin,
    vectorEffect: DIAGRAM_STROKE.vectorEffect,
  } as const;
  switch (kind) {
    case 'bolt':
      return (
        <g {...stroke}>
          <path d="M12 2.5 5.5 12h5l-1.5 7.5L16.5 10h-5z" />
        </g>
      );
    case 'database':
      return (
        <g {...stroke}>
          <ellipse cx="10" cy="4.6" rx="6.4" ry="2.4" />
          <path d="M3.6 4.6v9.2c0 1.3 2.9 2.4 6.4 2.4s6.4-1.1 6.4-2.4V4.6" />
          <path d="M3.6 9.2c0 1.3 2.9 2.4 6.4 2.4s6.4-1.1 6.4-2.4" />
        </g>
      );
    case 'plug':
      return (
        <g {...stroke}>
          <path d="M6 2.6v4.2M14 2.6v4.2" />
          <path d="M4.2 6.8h11.6v2.6a5.8 5.8 0 0 1-11.6 0z" />
          <path d="M10 15.2v3.6" />
        </g>
      );
    case 'spark':
      return (
        <g {...stroke}>
          <path d="M10 2.4 11.8 8l5.6 1.8-5.6 1.8L10 17.2 8.2 11.6 2.6 9.8 8.2 8z" />
        </g>
      );
    case 'pulse':
      return (
        <g {...stroke}>
          <path d="M2.4 10h3.2l2-5.4 3.2 10.4 2.2-6.2h4.6" />
        </g>
      );
  }
}

const IDLE = {
  left: DIAGRAM_PAINT.surface,
  right: DIAGRAM_PAINT.panel,
  top: DIAGRAM_PAINT.raised,
  stroke: DIAGRAM_PAINT.lineStrong,
};

const ACTIVE = {
  left: DIAGRAM_PAINT.raised,
  right: DIAGRAM_PAINT.surface,
  top: DIAGRAM_PAINT.panel,
  stroke: DIAGRAM_PAINT.accent,
};

const CSS = `
.ls-title { font-family: var(--font-sans); font-size: var(--t-body); font-weight: 550; letter-spacing: -0.02em; fill: var(--ink-2); }
.ls-hint { font-family: var(--font-mono); font-size: var(--t-micro); letter-spacing: 0.08em; fill: var(--ink-4); }

.ls-layer { transition: transform 245ms var(--ease-out), opacity 210ms var(--ease-out); cursor: pointer; }
.ls-face { transition: fill var(--dur-base) var(--ease-out), stroke var(--dur-base) var(--ease-out); }
.ls-row-body { transition: opacity var(--dur-base) var(--ease-out); }
.ls-row-title { transition: fill var(--dur-base) var(--ease-out); }
.ls-leader { transition: stroke var(--dur-base) var(--ease-out), opacity var(--dur-base) var(--ease-out); }
.ls-row { cursor: pointer; }
.ls-row:hover .ls-title { fill: var(--ink-1); }
`;

export function LayerStack({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [ready, setReady] = useState(reducedMotion);
  const [selected, setSelected] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => {
    if (reducedMotion) {
      setReady(true);
      return;
    }
    const timer = window.setTimeout(() => setReady(true), 50);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  const active = hovered ?? selected;

  return (
    <div
      className={`diagram ${className}`}
      data-library-item="layer-stack"
      role="group"
      aria-label={`Layer stack. Selected layer: ${ITEMS[selected].title}. Use the up and down arrow keys.`}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          setHovered(null);
          setSelected((index) => (index - 1 + ITEMS.length) % ITEMS.length);
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setHovered(null);
          setSelected((index) => (index + 1) % ITEMS.length);
        }
      }}
    >
      <style href="ill-layer-stack" precedence="default">
        {CSS}
      </style>
      <PlateSvg>
        {[4, 3, 2, 1, 0].map((index) => {
          const item = ITEMS[index];
          const isActive = index === active;
          const y = TOP_Y + index * STEP;
          const face = `M${CX} ${y - HALF_H} L${CX + HALF_W} ${y} L${CX} ${y + HALF_H} L${CX - HALF_W} ${y} Z`;
          const lift = liftOf(index, active);
          const palette = isActive ? ACTIVE : IDLE;
          const strokeWidth = isActive ? DIAGRAM_STROKE.emphasis : DIAGRAM_STROKE.primary;
          return (
            <g
              key={item.title}
              className="ls-layer"
              onClick={() => setSelected(index)}
              style={{
                opacity: ready ? 1 : 0,
                transform: `translateY(${ready ? -lift : -lift + 16}px)`,
              }}
            >
              <path
                className="ls-face"
                d={`M${CX + HALF_W} ${y} L${CX} ${y + HALF_H} L${CX} ${y + HALF_H + THICK} L${CX + HALF_W} ${y + THICK} Z`}
                fill={palette.right}
                stroke={palette.stroke}
                strokeWidth={strokeWidth}
                strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
                vectorEffect={DIAGRAM_STROKE.vectorEffect}
              />
              <path
                className="ls-face"
                d={`M${CX - HALF_W} ${y} L${CX} ${y + HALF_H} L${CX} ${y + HALF_H + THICK} L${CX - HALF_W} ${y + THICK} Z`}
                fill={palette.left}
                stroke={palette.stroke}
                strokeWidth={strokeWidth}
                strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
                vectorEffect={DIAGRAM_STROKE.vectorEffect}
              />
              <path
                d={`M${CX - HALF_W} ${y + THICK} L${CX} ${y + HALF_H + THICK} L${CX + HALF_W} ${y + THICK}`}
                fill="none"
                stroke={palette.stroke}
                strokeWidth={DIAGRAM_STROKE.primary}
                strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
                vectorEffect={DIAGRAM_STROKE.vectorEffect}
              />
              <path
                className="ls-face"
                d={face}
                fill={palette.top}
                stroke={palette.stroke}
                strokeWidth={strokeWidth}
                strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
                vectorEffect={DIAGRAM_STROKE.vectorEffect}
              />
              <path
                d={`M${CX - HALF_W} ${y} L${CX} ${y - HALF_H} L${CX + HALF_W} ${y}`}
                fill="none"
                stroke={DIAGRAM_PAINT.line}
                strokeWidth={DIAGRAM_STROKE.primary}
                vectorEffect={DIAGRAM_STROKE.vectorEffect}
              />
              {isActive && (
                <g transform={`translate(${CX} ${y})`} fill="none" stroke={DIAGRAM_PAINT.lineStrong}>
                  {[0.35, 0.62].map((scale) => (
                    <path
                      key={scale}
                      d={`M0 ${-HALF_H * scale} L${HALF_W * scale} 0 L0 ${HALF_H * scale} L${-HALF_W * scale} 0 Z`}
                      strokeWidth={DIAGRAM_STROKE.primary}
                      vectorEffect={DIAGRAM_STROKE.vectorEffect}
                    />
                  ))}
                </g>
              )}
              <g transform={`translate(${CX - 16} ${y - 14}) scale(1.6)`}>
                <g style={{ opacity: isActive ? 1 : 0.7 }}>
                  <Glyph kind={item.glyph} active={isActive} />
                </g>
              </g>
            </g>
          );
        })}

        <g>
          {ITEMS.map((item, index) => {
            const rowTop = LIST_TOP + index * ROW_H;
            const center = rowTop + ROW_H / 2;
            const isSelected = index === selected;
            const isHovered = index === active;
            const layer = layerY(index, active);
            const leader = `M${CX + HALF_W} ${layer} H${LEADER_GUTTER} V${center} H${LIST_X}`;
            return (
              <g
                key={`row-${item.title}`}
                className="ls-row"
                onPointerEnter={() => setHovered(index)}
                onPointerLeave={() => setHovered(null)}
                onClick={() => setSelected(index)}
              >
                <rect
                  className="ls-row-body"
                  x={LIST_X}
                  y={rowTop + 3}
                  width={LIST_W}
                  height={ROW_BODY_H}
                  rx={DIAGRAM_RADIUS.control}
                  fill={DIAGRAM_PAINT.accentTint}
                  stroke={isHovered ? DIAGRAM_PAINT.line : 'none'}
                  strokeWidth={DIAGRAM_STROKE.primary}
                  opacity={isHovered ? 1 : 0}
                />
                <path
                  className="ls-leader"
                  d={leader}
                  fill="none"
                  stroke={isSelected ? DIAGRAM_PAINT.accent : DIAGRAM_PAINT.lineStrong}
                  strokeWidth={isSelected ? DIAGRAM_STROKE.emphasis : DIAGRAM_STROKE.primary}
                  strokeLinecap={DIAGRAM_STROKE.strokeLinecap}
                  strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
                  vectorEffect={DIAGRAM_STROKE.vectorEffect}
                  opacity={isSelected ? 1 : 0.7}
                />
                <rect
                  x={CX + HALF_W - 3}
                  y={layer - 3}
                  width="6"
                  height="6"
                  fill={isSelected ? DIAGRAM_PAINT.accent : DIAGRAM_PAINT.panel}
                  stroke={isSelected ? DIAGRAM_PAINT.accent : DIAGRAM_PAINT.lineStrong}
                  strokeWidth={DIAGRAM_STROKE.primary}
                  vectorEffect={DIAGRAM_STROKE.vectorEffect}
                />
                <g transform={`translate(${LIST_X + 16} ${center - 10})`}>
                  <Glyph kind={item.glyph} />
                </g>
                <text x={LIST_X + 52} y={center + 4} className="ls-title" style={{ fill: isSelected ? DIAGRAM_PAINT.ink1 : undefined }}>
                  {item.title}
                </text>
                <text x={LIST_X + LIST_W - 20} y={center + 4} textAnchor="end" className="ls-hint">
                  {item.hint}
                </text>
                <line
                  x1={LIST_X + 20}
                  y1={rowTop + ROW_H}
                  x2={LIST_X + LIST_W - 20}
                  y2={rowTop + ROW_H}
                  stroke={DIAGRAM_PAINT.lineSoft}
                  strokeWidth={DIAGRAM_STROKE.primary}
                  vectorEffect={DIAGRAM_STROKE.vectorEffect}
                />
              </g>
            );
          })}
        </g>
      </PlateSvg>
    </div>
  );
}
