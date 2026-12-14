import { useEffect, useId, useState } from 'react';
import { INK } from '../artwork/optics';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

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

const TONE_LEFT = 'color-mix(in oklch, var(--bg-raised) 85%, var(--shadow-color))';
const TONE_RIGHT = 'color-mix(in oklch, var(--bg-raised) 68%, var(--shadow-color))';
const TONE_EDGE = 'color-mix(in oklch, var(--bg-raised) 62%, var(--shadow-color))';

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
    stroke: active ? 'var(--ink-on-accent)' : 'var(--ink-2)',
    strokeWidth: 1.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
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

const GRAPHITE = {
  left: TONE_LEFT,
  right: TONE_RIGHT,
  edge: TONE_EDGE,
  stroke: 'var(--line-strong)',
};


const GLASS = {
  left: INK.shadow,
  right: INK.lapis,
  edge: INK.azure,
  stroke: INK.frost,
};

const CSS = `
.ls-title { font-family: var(--font-sans); font-size: var(--t-body); font-weight: 550; letter-spacing: -0.02em; fill: var(--ink-2); }
.ls-hint { font-family: var(--font-mono); font-size: var(--t-micro); letter-spacing: 0.08em; fill: var(--ink-4); }

.ls-layer { transition: transform 245ms var(--ease-out), opacity 210ms var(--ease-out); cursor: pointer; }
.ls-face { transition: fill 220ms var(--ease-out), stroke 220ms var(--ease-out); }
.ls-row-body { transition: opacity 200ms var(--ease-out); }
.ls-row-title { transition: fill 200ms var(--ease-out); }
.ls-leader { transition: stroke 220ms var(--ease-out), opacity 220ms var(--ease-out); }
.ls-row { cursor: pointer; }
.ls-row:hover .ls-title { fill: var(--ink-1); }
`;

export function LayerStack({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const id = useId();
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
      <svg
        aria-hidden="true"
        className="relative h-full w-full"
        viewBox="0 0 760 475"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id={`${id}-glass`} x1="15%" y1="76%" x2="95%" y2="34%">
            <stop stopColor={INK.night} />
            <stop offset="0.33" stopColor={INK.marine} />
            <stop offset="0.58" stopColor={INK.cobalt} />
            <stop offset="0.82" stopColor={INK.azure} />
            <stop offset="1" stopColor={INK.edge} />
          </linearGradient>
          <linearGradient id={`${id}-slate`} x2="100%" y2="40%">
            <stop stopColor="var(--bg-raised)" />
            <stop offset="1" stopColor="var(--bg-panel)" />
          </linearGradient>
        </defs>

        {/* Isometric layers, painted bottom to top */}
        {[4, 3, 2, 1, 0].map((index) => {
          const item = ITEMS[index];
          const isActive = index === active;
          const y = TOP_Y + index * STEP;
          const face = `M${CX} ${y - HALF_H} L${CX + HALF_W} ${y} L${CX} ${y + HALF_H} L${CX - HALF_W} ${y} Z`;
          const lift = liftOf(index, active);
          const palette = isActive ? GLASS : GRAPHITE;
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
              {/* Right side face */}
              <path
                className="ls-face"
                d={`M${CX + HALF_W} ${y} L${CX} ${y + HALF_H} L${CX} ${y + HALF_H + THICK} L${CX + HALF_W} ${y + THICK} Z`}
                fill={palette.right}
                stroke={palette.stroke}
                strokeLinejoin="round"
              />
              {/* Left side face */}
              <path
                className="ls-face"
                d={`M${CX - HALF_W} ${y} L${CX} ${y + HALF_H} L${CX} ${y + HALF_H + THICK} L${CX - HALF_W} ${y + THICK} Z`}
                fill={palette.left}
                stroke={palette.stroke}
                strokeLinejoin="round"
              />
              {/* Bottom rim, the fourth tone */}
              <path
                d={`M${CX - HALF_W} ${y + THICK} L${CX} ${y + HALF_H + THICK} L${CX + HALF_W} ${y + THICK}`}
                fill="none"
                stroke={palette.edge}
                strokeWidth="2.5"
                strokeLinejoin="round"
                opacity="0.85"
              />
              {/* Top face */}
              <path
                className="ls-face"
                d={face}
                fill={`url(#${id}-${isActive ? 'glass' : 'slate'})`}
                stroke={palette.stroke}
                strokeLinejoin="round"
              />
              <path
                d={`M${CX - HALF_W} ${y} L${CX} ${y - HALF_H} L${CX + HALF_W} ${y}`}
                fill="none"
                stroke="var(--bevel-highlight)"
                strokeWidth="1"
                opacity="0.8"
              />
              {isActive && (
                <g transform={`translate(${CX} ${y})`} fill="none" stroke={INK.edge}>
                  {/* The engraved circuit is projected in the lifted plane. */}
                  {Array.from({ length: 16 }, (_, n) => {
                    const x = 38 + 5.56 * n;
                    const pulse = 0.5 + 0.5 * Math.cos(n * 0.69 - index);
                    return (
                      <path key={n} d={`M0 ${-x / 2}L${x} 0 0 ${x / 2} ${-x} 0Z`}
                        stroke={n < 10 ? INK.edge : INK.marine}
                        strokeDasharray={n === 15 ? undefined : `.2 ${2.72 + pulse} ${pulse ** 3 * 8 + 0.1} 3.24`}
                        strokeDashoffset={n * 0.84} strokeLinecap="round"
                        strokeOpacity={0.28 + pulse * 0.52} strokeWidth={0.75 + 1.36 * (1 - pulse)} />
                    );
                  })}
                  {[5, 10].map(dy => (
                    <path key={dy} d={`M-128 ${dy}l128 64 128-64`} strokeOpacity="0.54" />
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

        {/* Index list with leader lines */}
        <g>
          {ITEMS.map((item, index) => {
            const rowTop = LIST_TOP + index * ROW_H;
            const center = rowTop + ROW_H / 2;
            const isSelected = index === selected;
            const isHovered = index === active;
            const layer = layerY(index, active);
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
                  rx="8"
                  fill="var(--accent-tint)"
                  stroke="var(--accent-glow)"
                  opacity={isHovered ? 1 : 0}
                />
                <line
                  className="ls-leader"
                  x1={LIST_X - 16}
                  y1={center}
                  x2={CX + HALF_W}
                  y2={layer}
                  stroke={isSelected ? 'var(--accent)' : 'var(--line-strong)'}
                  strokeWidth={isSelected ? 1.2 : 1}
                  strokeDasharray={isSelected ? '4 4' : '2 5'}
                  opacity={isSelected ? 0.9 : 0.6}
                />
                <circle
                  cx={CX + HALF_W}
                  cy={layer}
                  r="2.4"
                  fill={isSelected ? 'var(--accent)' : 'var(--line-strong)'}
                />
                <line
                  x1={LIST_X - 16}
                  y1={center}
                  x2={LIST_X}
                  y2={center}
                  stroke={isSelected ? 'var(--accent)' : 'var(--line-strong)'}
                  strokeWidth={isSelected ? 1.2 : 1}
                />
                <g transform={`translate(${LIST_X + 16} ${center - 10})`}>
                  <Glyph kind={item.glyph} />
                </g>
                <text x={LIST_X + 52} y={center + 4} className="ls-title" style={{ fill: isSelected ? 'var(--ink-1)' : undefined }}>
                  {item.title}
                </text>
                <text x={LIST_X + LIST_W - 20} y={center + 4} textAnchor="end" className="ls-hint">
                  {item.hint}
                </text>
                <line x1={LIST_X + 20} y1={rowTop + ROW_H} x2={LIST_X + LIST_W - 20} y2={rowTop + ROW_H} stroke="var(--line-soft)" />
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
