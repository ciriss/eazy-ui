import { useEffect, useState } from 'react';
import { DIAGRAM_PAINT, DIAGRAM_RADIUS, DIAGRAM_STROKE } from '../artwork/optics';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PlateSvg } from './plate';

/*
 * Integration Flow.
 * Five tool plates sit on one measured rail and feed a central analysis hub.
 * Hovering a plate focuses its spoke and names the source in the hub readout.
 */

type SourceGlyph = 'grid' | 'branch' | 'chat' | 'doc' | 'ticket';

interface Source {
  name: string;
  detail: string;
  glyph: SourceGlyph;
  x: number;
  y: number;
}

const HUB = { x: 380, y: 318, size: 148 };
const RAIL_Y = 118;
const SOURCE_SEED: Array<Pick<Source, 'name' | 'detail' | 'glyph'>> = [
  { name: 'Linear', detail: 'issues', glyph: 'ticket' },
  { name: 'Figma', detail: 'files', glyph: 'grid' },
  { name: 'Slack', detail: 'messages', glyph: 'chat' },
  { name: 'GitHub', detail: 'commits', glyph: 'branch' },
  { name: 'Notion', detail: 'docs', glyph: 'doc' },
];

const PLACED: Source[] = SOURCE_SEED.map((source, index) => ({
  ...source,
  x: 108 + index * 136,
  y: RAIL_Y,
}));

function spokePath(source: Source): string {
  const hubTop = HUB.y - HUB.size / 2;
  const midY = (source.y + 23 + hubTop) / 2;
  return `M${source.x} ${source.y + 23} V${midY} H${HUB.x} V${hubTop}`;
}

function Glyph({ kind }: { kind: SourceGlyph }) {
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: DIAGRAM_STROKE.primary,
    strokeLinecap: DIAGRAM_STROKE.strokeLinecap,
    strokeLinejoin: DIAGRAM_STROKE.strokeLinejoin,
    vectorEffect: DIAGRAM_STROKE.vectorEffect,
  } as const;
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
          <rect x="2.4" y="1.8" width="3.2" height="3.2" />
          <rect x="10.4" y="1.8" width="3.2" height="3.2" />
          <rect x="6.4" y="10.8" width="3.2" height="3.2" />
          <path d="M4 5.1v2.2h4v3.4" />
          <path d="M12 5.1v2.2H8" />
        </g>
      );
    case 'chat':
      return (
        <g {...stroke}>
          <path d="M2.4 3.2h11.2v7.2H7.2L3.6 13.2V10.4H2.4z" />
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
          <path d="M2.4 4.4h11.2v2.2h-1.6v2.8h1.6v2.2H2.4V9.4H4V6.6H2.4z" />
        </g>
      );
  }
}

const CSS = `
.if-pill-name { font-size: var(--t-body); font-weight: 550; fill: var(--ink-1); }
.if-hub-name { font-size: var(--t-subtitle); font-weight: 600; letter-spacing: -0.02em; fill: var(--ink-1); }
.if-hub-sub { font-size: var(--t-meta); fill: var(--ink-3); }
.if-pill { cursor: pointer; }
.if-pill-body { transition: fill var(--dur-base) var(--ease-out), stroke var(--dur-base) var(--ease-out); }
.if-spoke { transition: opacity var(--dur-base) var(--ease-out); }
.if-draw { transition: stroke-dashoffset var(--dur-slow) var(--ease-out); }
`;

export function IntegrationFlow({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [settled, setSettled] = useState(reducedMotion);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => {
    if (reducedMotion) {
      setSettled(true);
      return;
    }
    const timer = window.setTimeout(() => setSettled(true), 60);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  const focused = hovered === null ? null : PLACED[hovered];
  const hubX = HUB.x - HUB.size / 2;
  const hubY = HUB.y - HUB.size / 2;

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
      <PlateSvg>
        <g>
          <line
            x1={PLACED[0].x}
            y1={RAIL_Y - 38}
            x2={PLACED[PLACED.length - 1].x}
            y2={RAIL_Y - 38}
            stroke={DIAGRAM_PAINT.lineStrong}
            strokeWidth={DIAGRAM_STROKE.primary}
            vectorEffect={DIAGRAM_STROKE.vectorEffect}
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={settled ? 0 : 1}
            className="if-draw"
          />
          {PLACED.map((source) => (
            <g key={`tick-${source.name}`}>
              <line
                x1={source.x}
                y1={RAIL_Y - 44}
                x2={source.x}
                y2={RAIL_Y - 32}
                stroke={DIAGRAM_PAINT.lineStrong}
                strokeWidth={DIAGRAM_STROKE.primary}
                vectorEffect={DIAGRAM_STROKE.vectorEffect}
              />
              <line
                x1={source.x}
                y1={RAIL_Y - 32}
                x2={source.x}
                y2={source.y - 23}
                stroke={DIAGRAM_PAINT.lineSoft}
                strokeWidth={DIAGRAM_STROKE.primary}
                vectorEffect={DIAGRAM_STROKE.vectorEffect}
              />
            </g>
          ))}
        </g>

        {PLACED.map((source, index) => {
          const dim = hovered !== null && hovered !== index;
          const active = hovered === index;
          return (
            <path
              key={`spoke-${source.name}`}
              className="if-spoke"
              d={spokePath(source)}
              fill="none"
              stroke={active ? DIAGRAM_PAINT.accent : DIAGRAM_PAINT.lineStrong}
              strokeWidth={active ? DIAGRAM_STROKE.emphasis : DIAGRAM_STROKE.primary}
              strokeLinecap={DIAGRAM_STROKE.strokeLinecap}
              strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
              vectorEffect={DIAGRAM_STROKE.vectorEffect}
              opacity={dim ? 0.26 : 1}
            />
          );
        })}

        {PLACED.map((source, index) => (
          <g
            key={`pill-${source.name}`}
            className="if-pill paper"
            style={{ color: hovered === index ? DIAGRAM_PAINT.ink1 : DIAGRAM_PAINT.ink2 }}
            onPointerEnter={() => setHovered(index)}
            onPointerLeave={(event) => { if (event.pointerType !== 'touch') setHovered(null); }}
          >
            <rect
              className="if-pill-body"
              x={source.x - 60}
              y={source.y - 23}
              width="120"
              height="46"
              rx={DIAGRAM_RADIUS.control}
              fill={hovered === index ? DIAGRAM_PAINT.raised : DIAGRAM_PAINT.panel}
              stroke={hovered === index ? DIAGRAM_PAINT.accent : DIAGRAM_PAINT.line}
              strokeWidth={hovered === index ? DIAGRAM_STROKE.emphasis : DIAGRAM_STROKE.primary}
              vectorEffect={DIAGRAM_STROKE.vectorEffect}
            />
            <g transform={`translate(${source.x - 44} ${source.y - 10}) scale(1.25)`}>
              <Glyph kind={source.glyph} />
            </g>
            <text className="if-pill-name" x={source.x - 15} y={source.y + 5}>
              {source.name}
            </text>
          </g>
        ))}

        <g>
          <rect
            className="paper"
            x={hubX}
            y={hubY}
            width={HUB.size}
            height={HUB.size}
            rx={DIAGRAM_RADIUS.panel}
            fill={DIAGRAM_PAINT.panel}
            stroke={DIAGRAM_PAINT.line}
            strokeWidth={DIAGRAM_STROKE.primary}
            vectorEffect={DIAGRAM_STROKE.vectorEffect}
          />
          <rect
            x={HUB.x - 18}
            y={hubY + 22}
            width="36"
            height="36"
            rx={DIAGRAM_RADIUS.control}
            fill={DIAGRAM_PAINT.surface}
            stroke={DIAGRAM_PAINT.lineStrong}
            strokeWidth={DIAGRAM_STROKE.primary}
            vectorEffect={DIAGRAM_STROKE.vectorEffect}
          />
          <rect
            x={HUB.x - 6}
            y={hubY + 34}
            width="12"
            height="12"
            fill={hovered === null ? DIAGRAM_PAINT.ink3 : DIAGRAM_PAINT.accent}
          />
          <text y={HUB.y + 28} x={HUB.x} textAnchor="middle" className="if-hub-name">{focused?.name ?? 'Analysis'}</text>
          <text y={HUB.y + 48} x={HUB.x} textAnchor="middle" className="if-hub-sub">{focused?.detail ?? '5 sources'}</text>
        </g>
      </PlateSvg>
    </div>
  );
}
