import probe from '../assets/probe.webp';
import folio from '../assets/folio.webp';
import facet from '../assets/facet.webp';
import { useEffect, useId, useState } from 'react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

const PROMPT = 'Plan the pricing page release';
const TYPE_MS = 12;

type ToolKind = 'search' | 'globe' | 'doc' | 'pen' | 'check' | 'split';

interface AgentSpec {
  name: string;
  portrait: string;
  color: string;
  role: string;
  tools: [ToolKind, ToolKind];
}

const AGENTS: AgentSpec[] = [
  { name: 'Mira', portrait: probe, color: 'var(--viz-2)', role: 'Research', tools: ['search', 'globe'] },
  { name: 'Theo', portrait: folio, color: 'var(--accent-ink)', role: 'Draft', tools: ['doc', 'pen'] },
  { name: 'Noor', portrait: facet, color: 'var(--viz-1)', role: 'Review', tools: ['check', 'split'] },
];

const CARD_W = 200;
const CARD_H = 136;
const CARD_TOP = 244;
const CARD_CENTERS = [160, 380, 600];
function ToolGlyph({ kind }: { kind: ToolKind }) {
  const stroke = {
    fill: 'none',
    stroke: 'var(--ink-3)',
    strokeWidth: 1.3,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (kind) {
    case 'search':
      return (
        <g {...stroke}>
          <circle cx="8" cy="7.6" r="4.4" />
          <line x1="11.2" y1="10.8" x2="14" y2="13.6" />
        </g>
      );
    case 'globe':
      return (
        <g {...stroke}>
          <circle cx="8" cy="8" r="5.3" />
          <ellipse cx="8" cy="8" rx="2.3" ry="5.3" />
          <line x1="2.9" y1="8" x2="13.1" y2="8" />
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
          <path d="M6.6 5c2.6 0 3.2 3 6.6 3" />
          <path d="M6.6 11c2.6 0 3.2-3 6.6-3" />
        </g>
      );
  }
}

const CSS = `
.at-caption { font-family: var(--font-mono); font-size: var(--t-meta); fill: var(--ink-3); }
.at-prompt { font-size: var(--t-subtitle); font-weight: 500; letter-spacing: -0.02em; fill: var(--ink-1); }
.at-name { font-size: var(--t-subtitle); font-weight: 600; letter-spacing: -0.02em; fill: var(--ink-1); }
.at-role { font-size: var(--t-small); fill: var(--ink-3); }
.at-fade { transition: opacity 300ms var(--ease-out); }
.at-rise { transition: opacity 320ms var(--ease-out), transform 320ms var(--ease-out); }
.at-draw { transition: stroke-dashoffset 340ms var(--ease-out); }

.at-card { transition: transform 220ms var(--ease-out), opacity 320ms var(--ease-out); }
.at-card:hover .at-face { transform: translateY(-4px); }
.at-face { transition: transform 300ms var(--ease-out); }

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
      <svg
        aria-hidden="true"
        className="relative h-full w-full"
        viewBox="0 0 760 475"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <clipPath id={portraitClip} clipPathUnits="objectBoundingBox">
            <circle cx=".5" cy=".5" r=".5" />
          </clipPath>
        </defs>
        <g className="at-fade paper" style={{ opacity: step >= 1 ? 1 : 0 }}>
          <rect x="176" y="92" width="408" height="66" rx="20" fill="var(--bg-panel)" stroke="var(--line-strong)" />
          <text x="202" y="131" className="at-prompt">
            {PROMPT.slice(0, typed)}
            {typed < PROMPT.length && <tspan fill="var(--accent)" className="at-caret">|</tspan>}
          </text>
          <g className="at-rise" style={{ opacity: step >= 2 ? 1 : 0, transform: step >= 2 ? 'none' : 'translateY(4px)' }}>
            <circle cx="550" cy="125" r="20" fill="var(--accent)" />
            <path d="M550 133v-16m-7 7 7-7 7 7" fill="none" stroke="var(--ink-on-accent)"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>

        {CARD_CENTERS.map((cx, index) => (
          <path
            key={cx}
            className="at-draw"
            d={`M380 158 C380 222 ${cx} 177 ${cx} ${CARD_TOP}`}
            stroke={AGENTS[index].color}
            fill="none"
            pathLength="1"
            strokeWidth="2"
            strokeDasharray="1"
            strokeDashoffset={step >= 3 ? 0 : 1}
            style={{ transitionDelay: `${index * 40}ms` }}
          />
        ))}

        {/* Agent cards */}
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
                <rect className="paper" x={x} y={CARD_TOP} width={CARD_W} height={CARD_H} rx="20"
                  fill="var(--bg-panel)" stroke="var(--line-strong)" />
                <circle cx={center} cy={CARD_TOP} r="5" fill={agent.color} stroke="var(--bg-panel)" strokeWidth="2" />
                <image x={x + 18} y={CARD_TOP + 23} width="48" height="48"
                  href={agent.portrait} clipPath={`url(#${portraitClip})`} />
                <text x={x + 80} y={CARD_TOP + 43} className="at-name">{agent.name}</text>
                <text x={x + 80} y={CARD_TOP + 64} className="at-role">{agent.role}</text>
                <line x1={x + 18} y1={CARD_TOP + 88} x2={x + CARD_W - 18} y2={CARD_TOP + 88} stroke="var(--line)" />
                <text x={x + 20} y={CARD_TOP + 117} className="at-caption">Tools</text>
                {agent.tools.map((tool, i) => (
                  <g key={tool} transform={`translate(${x + 128 + i * 30} ${CARD_TOP + 100})`}>
                    <rect width="24" height="24" rx="6" fill="var(--bg-surface)" stroke="var(--line)" />
                    <g transform="translate(4 4)">
                      <ToolGlyph kind={tool} />
                    </g>
                  </g>
                ))}
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
