import probe from '../assets/probe.webp';
import folio from '../assets/folio.webp';
import facet from '../assets/facet.webp';
import { useEffect, useId, useState } from 'react';
import { DIAGRAM_PAINT, DIAGRAM_RADIUS, DIAGRAM_STROKE } from '../artwork/optics';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PlateSvg } from './plate';

const PROMPT = 'Plan the pricing page release';
const TYPE_MS = 12;

type ToolKind = 'search' | 'globe' | 'doc' | 'pen' | 'check' | 'split';

interface AgentSpec {
  name: string;
  portrait: string;
  role: string;
  tools: [ToolKind, ToolKind];
}

const AGENTS: AgentSpec[] = [
  { name: 'Mira', portrait: probe, role: 'Research', tools: ['search', 'globe'] },
  { name: 'Theo', portrait: folio, role: 'Draft', tools: ['doc', 'pen'] },
  { name: 'Noor', portrait: facet, role: 'Review', tools: ['check', 'split'] },
];

const CARD_W = 200;
const CARD_H = 136;
const CARD_TOP = 244;
const CARD_CENTERS = [160, 380, 600];
const PROMPT_BOX = { x: 176, y: 92, w: 408, h: 66 };
const BRANCH_Y = 200;

function ToolGlyph({ kind }: { kind: ToolKind }) {
  const stroke = {
    fill: 'none',
    stroke: DIAGRAM_PAINT.ink3,
    strokeWidth: DIAGRAM_STROKE.primary,
    strokeLinecap: DIAGRAM_STROKE.strokeLinecap,
    strokeLinejoin: DIAGRAM_STROKE.strokeLinejoin,
    vectorEffect: DIAGRAM_STROKE.vectorEffect,
  } as const;
  switch (kind) {
    case 'search':
      return (
        <g {...stroke}>
          <rect x="3.4" y="3.2" width="8.2" height="8.2" rx="1" />
          <line x1="11.2" y1="10.8" x2="14" y2="13.6" />
        </g>
      );
    case 'globe':
      return (
        <g {...stroke}>
          <rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1" />
          <line x1="8" y1="2.6" x2="8" y2="13.4" />
          <line x1="2.6" y1="8" x2="13.4" y2="8" />
        </g>
      );
    case 'doc':
      return (
        <g {...stroke}>
          <rect x="4.7" y="2.6" width="6.6" height="10.8" rx="1" />
          <line x1="6.4" y1="5.6" x2="9.6" y2="5.6" />
          <line x1="6.4" y1="8" x2="9.6" y2="8" />
        </g>
      );
    case 'pen':
      return (
        <g {...stroke}>
          <path d="M3.4 12.6 10.8 5.2l2 2-7.4 7.4-2.8.8z" />
          <line x1="9.4" y1="6.6" x2="11.4" y2="8.6" />
        </g>
      );
    case 'check':
      return (
        <g {...stroke}>
          <path d="M3.4 8.6 6.5 11.7 12.7 4.8" />
        </g>
      );
    case 'split':
      return (
        <g {...stroke}>
          <path d="M2.8 5h3.8" />
          <path d="M2.8 11h3.8" />
          <path d="M6.6 5h3.2v6h3.4" />
          <path d="M6.6 11h3.2V5" />
        </g>
      );
  }
}

function branchPath(cx: number) {
  const startX = PROMPT_BOX.x + PROMPT_BOX.w / 2;
  const startY = PROMPT_BOX.y + PROMPT_BOX.h;
  if (cx === startX) return `M${startX} ${startY} V${CARD_TOP}`;
  return `M${startX} ${startY} V${BRANCH_Y} H${cx} V${CARD_TOP}`;
}

const CSS = `
.at-caption { font-family: var(--font-mono); font-size: var(--t-meta); fill: var(--ink-3); }
.at-prompt { font-size: var(--t-subtitle); font-weight: 500; letter-spacing: -0.02em; fill: var(--ink-1); }
.at-name { font-size: var(--t-subtitle); font-weight: 600; letter-spacing: -0.02em; fill: var(--ink-1); }
.at-role { font-size: var(--t-small); fill: var(--ink-3); }
.at-fade { transition: opacity var(--dur-slow) var(--ease-out); }
.at-rise { transition: opacity var(--dur-slow) var(--ease-out), transform var(--dur-slow) var(--ease-out); }
.at-draw { transition: stroke-dashoffset 340ms var(--ease-out); }

.at-card { transition: transform var(--dur-base) var(--ease-out), opacity var(--dur-slow) var(--ease-out); }
.at-face { transition: transform var(--dur-base) var(--ease-out); }

@keyframes at-blink { 0%, 45% { opacity: 1; } 55%, 100% { opacity: 0.1; } }
.at-caret { animation: at-blink 1s steps(1, end) infinite; }

@media (prefers-reduced-motion: reduce) {
  .at-caret { animation: none; }
}
`;

export function AgentTeam({ className = '' }: { className?: string }) {
  const portraitClip = useId();
  const reducedMotion = useStudioReducedMotion();
  const [step, setStep] = useState(reducedMotion ? 9 : 0);
  const [typed, setTyped] = useState(reducedMotion ? PROMPT.length : 0);

  useEffect(() => {
    if (reducedMotion) {
      setStep(9);
      setTyped(PROMPT.length);
      return;
    }
    const timers: number[] = [];
    timers.push(window.setTimeout(() => setStep(1), 40));
    timers.push(window.setTimeout(() => setStep(2), 340));
    timers.push(window.setTimeout(() => setStep(3), 420));
    timers.push(window.setTimeout(() => setStep(4), 480));
    timers.push(window.setTimeout(() => setStep(5), 540));
    timers.push(window.setTimeout(() => setStep(6), 600));
    const typing = window.setInterval(() => {
      setTyped((count) => {
        if (count >= PROMPT.length) {
          window.clearInterval(typing);
          return count;
        }
        return count + 1;
      });
    }, TYPE_MS);
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.clearInterval(typing);
    };
  }, [reducedMotion]);

  const cardIn = (index: number) => step >= 4 + index;
  const sendX = PROMPT_BOX.x + PROMPT_BOX.w - 52;
  const sendY = PROMPT_BOX.y + 13;

  return (
    <div
      className={`diagram ${className}`}
      data-library-item="agent-team"
      role="img"
      aria-label="A prompt line types itself and branches into three agents with roles, tool marks and connector lines."
    >
      <style href="ill-agent-team" precedence="default">
        {CSS}
      </style>
      <PlateSvg>
        <defs>
          <clipPath id={portraitClip} clipPathUnits="userSpaceOnUse">
            <rect x="0" y="0" width="48" height="48" rx={DIAGRAM_RADIUS.chip} />
          </clipPath>
        </defs>
        <g className="at-fade paper" style={{ opacity: step >= 1 ? 1 : 0 }}>
          <rect
            x={PROMPT_BOX.x}
            y={PROMPT_BOX.y}
            width={PROMPT_BOX.w}
            height={PROMPT_BOX.h}
            rx={DIAGRAM_RADIUS.panel}
            fill={DIAGRAM_PAINT.panel}
            stroke={DIAGRAM_PAINT.line}
            strokeWidth={DIAGRAM_STROKE.primary}
            vectorEffect={DIAGRAM_STROKE.vectorEffect}
          />
          <text x="202" y="131" className="at-prompt">
            {PROMPT.slice(0, typed)}
            {typed < PROMPT.length && <tspan fill={DIAGRAM_PAINT.accent} className="at-caret">|</tspan>}
          </text>
          <g className="at-rise" style={{ opacity: step >= 2 ? 1 : 0, transform: step >= 2 ? 'none' : 'translateY(4px)' }}>
            <rect
              x={sendX}
              y={sendY}
              width="40"
              height="40"
              rx={DIAGRAM_RADIUS.control}
              fill={DIAGRAM_PAINT.accent}
            />
            <path
              d={`M${sendX + 20} ${sendY + 28}v-16m-7 7 7-7 7 7`}
              fill="none"
              stroke={DIAGRAM_PAINT.inkOnAccent}
              strokeWidth={DIAGRAM_STROKE.emphasis}
              strokeLinecap={DIAGRAM_STROKE.strokeLinecap}
              strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
              vectorEffect={DIAGRAM_STROKE.vectorEffect}
            />
          </g>
        </g>

        {CARD_CENTERS.map((cx, index) => (
          <path
            key={cx}
            className="at-draw"
            d={branchPath(cx)}
            stroke={DIAGRAM_PAINT.lineStrong}
            fill="none"
            pathLength="1"
            strokeWidth={DIAGRAM_STROKE.primary}
            strokeLinecap={DIAGRAM_STROKE.strokeLinecap}
            strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
            vectorEffect={DIAGRAM_STROKE.vectorEffect}
            strokeDasharray="1"
            strokeDashoffset={step >= 3 ? 0 : 1}
            style={{ transitionDelay: `${index * 40}ms` }}
          />
        ))}

        {AGENTS.map((agent, index) => {
          const center = CARD_CENTERS[index];
          const x = center - CARD_W / 2;
          return (
            <g
              key={agent.name}
              className="at-card"
              style={{
                opacity: cardIn(index) ? 1 : 0,
                transform: cardIn(index) ? 'translateY(0px)' : 'translateY(10px)',
              }}
            >
              <g className="at-face">
                <rect
                  className="paper"
                  x={x}
                  y={CARD_TOP}
                  width={CARD_W}
                  height={CARD_H}
                  rx={DIAGRAM_RADIUS.panel}
                  fill={DIAGRAM_PAINT.panel}
                  stroke={DIAGRAM_PAINT.line}
                  strokeWidth={DIAGRAM_STROKE.primary}
                  vectorEffect={DIAGRAM_STROKE.vectorEffect}
                />
                <rect
                  x={center - 4}
                  y={CARD_TOP - 4}
                  width="8"
                  height="8"
                  fill={DIAGRAM_PAINT.panel}
                  stroke={DIAGRAM_PAINT.lineStrong}
                  strokeWidth={DIAGRAM_STROKE.primary}
                  vectorEffect={DIAGRAM_STROKE.vectorEffect}
                />
                <g transform={`translate(${x + 18} ${CARD_TOP + 23})`}>
                  <image width="48" height="48" href={agent.portrait} clipPath={`url(#${portraitClip})`} />
                  <rect
                    width="48"
                    height="48"
                    rx={DIAGRAM_RADIUS.chip}
                    fill="none"
                    stroke={DIAGRAM_PAINT.line}
                    strokeWidth={DIAGRAM_STROKE.primary}
                    vectorEffect={DIAGRAM_STROKE.vectorEffect}
                  />
                </g>
                <text x={x + 80} y={CARD_TOP + 43} className="at-name">{agent.name}</text>
                <text x={x + 80} y={CARD_TOP + 64} className="at-role">{agent.role}</text>
                <line
                  x1={x + 18}
                  y1={CARD_TOP + 88}
                  x2={x + CARD_W - 18}
                  y2={CARD_TOP + 88}
                  stroke={DIAGRAM_PAINT.line}
                  strokeWidth={DIAGRAM_STROKE.primary}
                  vectorEffect={DIAGRAM_STROKE.vectorEffect}
                />
                <text x={x + 20} y={CARD_TOP + 117} className="at-caption">Tools</text>
                {agent.tools.map((tool, i) => (
                  <g key={tool} transform={`translate(${x + 128 + i * 30} ${CARD_TOP + 100})`}>
                    <rect
                      width="24"
                      height="24"
                      rx={DIAGRAM_RADIUS.chip}
                      fill={DIAGRAM_PAINT.surface}
                      stroke={DIAGRAM_PAINT.line}
                      strokeWidth={DIAGRAM_STROKE.primary}
                      vectorEffect={DIAGRAM_STROKE.vectorEffect}
                    />
                    <g transform="translate(4 4)">
                      <ToolGlyph kind={tool} />
                    </g>
                  </g>
                ))}
              </g>
            </g>
          );
        })}
      </PlateSvg>
    </div>
  );
}
