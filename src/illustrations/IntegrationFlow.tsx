import { useEffect, useId, useState } from 'react';
import { INK } from '../artwork/optics';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

/*
 * Integration Flow.
 * Five tool pills sit on one measured dashed arc and feed a central analysis
 * hub. A pulse travels each spoke and lands on the hub core. Hovering a pill
 * focuses its spoke and names the source in the hub readout.
 */

type SourceGlyph = 'grid' | 'branch' | 'chat' | 'doc' | 'ticket';

interface Source {
  name: string;
  detail: string;
  glyph: SourceGlyph;
  x: number;
  y: number;
}

const HUB = { x: 380, y: 300 };
const ARC_CENTER = { x: 380, y: 252 };
const ARC_RX = 272;
const ARC_RY = 142;
const ARC_START = 20;
const ARC_END = 160;

const SOURCE_SEED: Array<Pick<Source, 'name' | 'detail' | 'glyph'>> = [
  { name: 'Linear', detail: 'issues', glyph: 'ticket' },
  { name: 'Figma', detail: 'files', glyph: 'grid' },
  { name: 'Slack', detail: 'messages', glyph: 'chat' },
  { name: 'GitHub', detail: 'commits', glyph: 'branch' },
  { name: 'Notion', detail: 'docs', glyph: 'doc' },
];

function arcPoint(angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: ARC_CENTER.x + ARC_RX * Math.cos(rad),
    y: ARC_CENTER.y - ARC_RY * Math.sin(rad),
  };
}

const SLOT_ANGLES = [ARC_END, 125, 90, 55, ARC_START];
const PLACED: Source[] = SOURCE_SEED.map((source, index) => {
  const point = arcPoint(SLOT_ANGLES[index]);
  return { ...source, x: point.x, y: point.y };
});

function spokePath(source: Source): string {
  const dx = HUB.x - source.x;
  const dy = HUB.y - source.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const startX = source.x + ux * 54;
  const startY = source.y + uy * 20;
  const endX = HUB.x - ux * 70;
  const endY = HUB.y - uy * 70;
  const bowX = -uy * 18;
  const bowY = ux * 18;
  return `M${startX.toFixed(1)} ${startY.toFixed(1)}C${(startX + ux * len * 0.34 + bowX).toFixed(1)} ${(startY + uy * len * 0.34 + bowY).toFixed(1)} ${(endX - ux * len * 0.26 + bowX).toFixed(1)} ${(endY - uy * len * 0.26 + bowY).toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`;
}

function Glyph({ kind }: { kind: SourceGlyph }) {
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (kind) {
    case 'grid':
      return (
        <g {...stroke}>
          <rect x="2.4" y="2.4" width="4.6" height="4.6" rx="1" />
          <rect x="9" y="2.4" width="4.6" height="4.6" rx="1" />
          <rect x="2.4" y="9" width="4.6" height="4.6" rx="1" />
          <rect x="9" y="9" width="4.6" height="4.6" rx="1" />
        </g>
      );
    case 'branch':
      return (
        <g {...stroke}>
          <circle cx="4" cy="3.4" r="1.7" />
          <circle cx="12" cy="3.4" r="1.7" />
          <circle cx="8" cy="12.4" r="1.7" />
          <path d="M4 5.1v2.2c0 1.4 1.2 2.4 2.6 2.4h.6" />
          <path d="M12 5.1v2.2c0 1.4-1.2 2.4-2.6 2.4h-.6" />
          <path d="M8 7.9v2.8" />
        </g>
      );
    case 'chat':
      return (
        <g {...stroke}>
          <path d="M2.4 4.2a1.8 1.8 0 0 1 1.8-1.8h7.6a1.8 1.8 0 0 1 1.8 1.8v4.4a1.8 1.8 0 0 1-1.8 1.8H7l-3.2 2.4v-2.4h-.6a.8.8 0 0 1-.8-.8z" />
        </g>
      );
    case 'doc':
      return (
        <g {...stroke}>
          <rect x="3.4" y="2.2" width="9.2" height="11.6" rx="1.2" />
          <line x1="5.6" y1="5.4" x2="10.4" y2="5.4" />
          <line x1="5.6" y1="8" x2="10.4" y2="8" />
          <line x1="5.6" y1="10.6" x2="8.6" y2="10.6" />
        </g>
      );
    case 'ticket':
      return (
        <g {...stroke}>
          <path d="M2.4 4.4a1 1 0 0 1 1-1h9.2a1 1 0 0 1 1 1v1.4a1.8 1.8 0 0 0 0 3.6v1.4a1 1 0 0 1-1 1H3.4a1 1 0 0 1-1-1v-1.4a1.8 1.8 0 0 0 0-3.6z" />
        </g>
      );
  }
}

function outerArcPath(): string {
  const start = arcPoint(ARC_END);
  const end = arcPoint(ARC_START);
  return `M${start.x.toFixed(1)} ${start.y.toFixed(1)}A${ARC_RX} ${ARC_RY} 0 0 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

const CSS = `
.if-pill-name { font-size: var(--t-body); font-weight: 550; fill: var(--ink-1); }
.if-hub-name { font-size: var(--t-subtitle); font-weight: 600; letter-spacing: -0.02em; fill: var(--ink-on-media); }
.if-hub-sub { font-size: var(--t-meta); fill: ${INK.frost}; }
.if-pill { cursor: pointer; }
.if-pill-body { transition: fill var(--dur-base) var(--ease-out), stroke var(--dur-base) var(--ease-out); }
.if-spoke { transition: opacity 220ms var(--ease-out); }
.if-draw { transition: stroke-dashoffset 620ms var(--ease-out); }

@keyframes if-ring { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
.if-ring { animation: if-ring 90s linear infinite; transform-box: fill-box; transform-origin: center; }

.if-core { transition: transform 320ms var(--ease-out); }

@media (prefers-reduced-motion: reduce) {
  .if-ring { animation: none; }
  .if-core { transition: none; }
}
`;

export function IntegrationFlow({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [settled, setSettled] = useState(reducedMotion);
  const [hovered, setHovered] = useState<number | null>(null);
  const id = useId();

  useEffect(() => {
    if (reducedMotion) {
      setSettled(true);
      return;
    }
    const timer = window.setTimeout(() => setSettled(true), 60);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  const focused = hovered === null ? null : PLACED[hovered];
  const arcLength = 620;

  return (
    <div
      className={`diagram ${className}`}
      data-library-item="integration-flow"
      role="group"
      aria-label={`Integration flow. ${focused ? focused.name + ' · ' + focused.detail : 'Five sources feed the analysis hub'}. Use the left and right arrow keys to inspect a source.`}
      tabIndex={0}
      onBlur={() => setHovered(null)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          const forward = event.key === 'ArrowRight';
          setHovered((index) => ((index ?? (forward ? -1 : 0)) + (forward ? 1 : -1) + PLACED.length) % PLACED.length);
        }
      }}
    >
      <style href="ill-integration-flow" precedence="default">
        {CSS}
      </style>
      <svg
        aria-hidden="true"
        className="relative h-full w-full"
        viewBox="0 0 760 475"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Measured arc the sources sit on */}
        <g>
          <path
            d={outerArcPath()}
            fill="none"
            stroke="var(--line-strong)"
            strokeWidth="1.2"
            strokeDasharray="3 6"
            className="if-draw"
            strokeDashoffset={settled ? 0 : arcLength}
          />
          {SLOT_ANGLES.map((angle) => {
            const point = arcPoint(angle);
            const rad = (angle * Math.PI) / 180;
            const nx = Math.cos(rad) * 7;
            const ny = -Math.sin(rad) * 7;
            return (
              <line
                key={`arc-tick-${angle}`}
                x1={point.x - nx}
                y1={point.y - ny}
                x2={point.x + nx}
                y2={point.y + ny}
                stroke="var(--line-strong)"
              />
            );
          })}
          <line x1={HUB.x} y1={HUB.y} x2={HUB.x} y2="322" stroke="var(--line-soft)" strokeDasharray="3 5" />
        </g>

        {/* Spokes from each source into the hub */}
        {PLACED.map((source, index) => {
          const path = spokePath(source);
          const dim = hovered !== null && hovered !== index;
          return (
            <g key={`spoke-${source.name}`} className="if-spoke" style={{ opacity: dim ? 0.26 : 1 }}>
              <path
                d={path}
                fill="none"
                stroke={hovered === index ? 'var(--accent)' : 'var(--accent-ink)'}
                strokeWidth={hovered === index ? 2 : 1.4}
                opacity={hovered === index ? 1 : 0.6}
                style={{ transition: 'stroke 200ms var(--ease-out)' }}
              />
              {!reducedMotion && (
                <g fill="var(--accent-ink)">
                  <rect x="-4" y="-4" width="8" height="8" rx="1" />
                  <rect x="-11" y="-2" width="4" height="4" opacity="0.5" />
                  <animateMotion dur="2.2s" begin={`-${index * 0.42}s`} repeatCount="indefinite" path={path} rotate="auto" />
                </g>
              )}
            </g>
          );
        })}

        {/* Source pills */}
        {PLACED.map((source, index) => (
          <g
            key={`pill-${source.name}`}
            className="if-pill paper"
            style={{ color: ['var(--accent-ink)', 'var(--viz-1)', 'var(--viz-3)', 'var(--ink-1)', 'var(--viz-2)'][index] }}
            onPointerEnter={() => setHovered(index)}
            onPointerLeave={(event) => { if (event.pointerType !== 'touch') setHovered(null); }}
          >
            <rect
              className="if-pill-body"
              x={source.x - 60}
              y={source.y - 23}
              width="120"
              height="46"
              rx="14"
              fill={hovered === index ? 'var(--bg-raised)' : 'var(--bg-panel)'}
              stroke={hovered === index ? 'currentColor' : 'var(--line-strong)'}
            />
            <g transform={`translate(${source.x - 44} ${source.y - 10}) scale(1.25)`}>
              <Glyph kind={source.glyph} />
            </g>
            <text className="if-pill-name" x={source.x - 15} y={source.y + 5}>
              {source.name}
            </text>
          </g>
        ))}

        <defs>
          <linearGradient id={`${id}-ink`} x1="20%" y1="88%" x2="84%" y2="4%">
            <stop stopColor={INK.night} />
            <stop offset="0.52" stopColor={INK.marine} />
            <stop offset="1" stopColor={INK.cobalt} />
          </linearGradient>
          <linearGradient id={`${id}-blade`} x1=".26" y1="1" x2=".8" y2="0">
            <stop stopColor={INK.lapis} />
            <stop offset="0.52" stopColor={INK.azure} />
            <stop offset="1" stopColor={INK.snow} />
          </linearGradient>
        </defs>
        <g transform={`translate(${HUB.x} ${HUB.y})`}>
          <g className={reducedMotion ? undefined : 'if-ring'}>
            <circle r="107" fill="none" stroke={INK.azure} strokeWidth="7" strokeDasharray="1 6" />
            <circle r="97" fill="none" stroke="var(--line-strong)" strokeDasharray="3 8" />
          </g>
          <circle className="paper" r="85" fill={`url(#${id}-ink)`} stroke={INK.azure} strokeWidth="1.5" />
          <circle r="81" fill="none" stroke={INK.frost} strokeOpacity="0.54" />
          <g transform="translate(0 -27)">
            <g className={reducedMotion ? undefined : 'if-core'}
              style={{ transform: `rotate(${hovered === null ? 0 : 90 - SLOT_ANGLES[hovered]}deg)` }}>
              {PLACED.map(({ name }, i) => (
                <g key={name} transform={`rotate(${i * 72})`}>
                  <path d="M-5-5-18-17Q-6-28 10-23L3-6Z"
                    fill={`url(#${id}-blade)`} stroke={INK.edge} strokeWidth="0.9" />
                  <path d="M-18-18Q-6-29 10-24M-19-21Q-6-32 10-27M-17-26Q-7-34 7-31"
                    stroke={INK.edge} strokeWidth="2" fill="none" strokeLinecap="round"
                    strokeDasharray="0.12 3.46" />
                  <path d="M-10-12Q-5-17 5-15M-13-15Q-5-21 7-18"
                    stroke={INK.marine} strokeWidth="1.73" fill="none" strokeLinecap="round"
                    opacity="0.84" strokeDasharray=".12 2.9" />
                </g>
              ))}
            </g>
          </g>
          <text y="23" textAnchor="middle" className="if-hub-name">{focused?.name ?? 'Analysis'}</text>
          <text y="44" textAnchor="middle" className="if-hub-sub">{focused?.detail ?? '5 sources'}</text>
        </g>
      </svg>
    </div>
  );
}
