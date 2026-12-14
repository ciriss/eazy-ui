import { useEffect, useId, useState } from 'react';
import { INK } from '../artwork/optics';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

/*
 * Voice Capture.
 * The counter, playhead and clip share a timeline. Only the counter steps.
 */

const PANEL = { x: 110, y: 92, w: 540, h: 258 };
const WELL = { x: 130, y: 182, w: 500, h: 116 };
const BASELINE = 240;
const BAR_COUNT = 54;
const BAR_STEP = 9;
const START_SEC = 7;
const TAKE_SECONDS = 15;
const PX_PER_SEC = WELL.w / TAKE_SECONDS;
const DIGIT_HEIGHT = 36;

const ENVELOPE = Array.from({ length: BAR_COUNT }, (_, index) => {
  const wave = Math.abs(Math.sin(index * 0.52 + 0.4) * 0.62 + Math.sin(index * 0.21 + 1.6) * 0.38);
  const lobe = 0.42 + 0.58 * Math.sin(index * 0.135 + 0.9) ** 2;
  const pause = index % 17 === 0 || index % 23 === 0 ? 0.12 : 1;
  return Math.max(0.08, Math.min(1, (0.14 + 0.86 * wave) * lobe * pause));
});

// The quiet part of a sample is continuous. Near its peaks the same
// column separates into increasingly small packets along the shear.
function sampleBar(value: number, index: number) {
  const x = WELL.x + 12 + index * BAR_STEP;
  const half = 2.8 + value * 43;
  const split = half * (0.32 + 0.41 * Math.cos(index * 0.54) ** 2);
  const segment = (y: number, h: number, w: number) =>
    `M${(-w / 2).toFixed(2)} ${y.toFixed(2)}h${w.toFixed(2)}v${h.toFixed(2)}H${(-w / 2).toFixed(2)}Z`;
  let d = segment(-split, 2 * split, 5.85);
  for (let y = split + 1.65; y < half; y += 4.65) {
    const width = 2.1 + 3.65 * (half - y) / (half - split);
    const h = Math.min(3.2, Math.max(1.42, half - y));
    d += segment(y, h, width) + segment(-y - h, h, width);
  }
  return { x, d };
}

const BARS = ENVELOPE.map(sampleBar);

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function MicGlyph() {
  return (
    <g fill="none" stroke="var(--ink-on-accent)" strokeWidth="1.3" strokeLinecap="round">
      <rect x="6" y="2.4" width="4" height="7.4" rx="2" />
      <path d="M3.6 8.2a4.4 4.4 0 0 0 8.8 0" />
      <line x1="8" y1="12.6" x2="8" y2="14.4" />
      <line x1="5.6" y1="14.4" x2="10.4" y2="14.4" />
    </g>
  );
}

const CSS = `
.vc-ann { font-size: var(--t-subtitle); font-weight: 600; letter-spacing: -0.02em; fill: var(--ink-1); }
.vc-timer { font-family: var(--font-mono); font-size: var(--t-title); letter-spacing: -0.04em; fill: var(--ink-1); }
.vc-note, .vc-cap { font-family: var(--font-mono); font-size: var(--t-meta); fill: var(--ink-3); }

.vc-bar { transform-box: fill-box; transform-origin: center; transition: transform 280ms var(--ease-out); }
.vc-panel { transition: opacity 240ms var(--ease-out), transform 300ms var(--ease-out); }
.vc-playhead, .vc-counter {
  animation: vc-play ${TAKE_SECONDS}s linear -${START_SEC}s infinite;
}
.vc-counter {
  animation-name: vc-count;
  animation-timing-function: steps(${TAKE_SECONDS});
}
@keyframes vc-play { to { transform: translateX(${WELL.w}px); } }
@keyframes vc-count { to { transform: translateY(-${TAKE_SECONDS * DIGIT_HEIGHT}px); } }

@keyframes vc-rec { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.vc-rec { animation: vc-rec 2.4s var(--ease-in-out) infinite; }

@media (prefers-reduced-motion: reduce) {
  .vc-rec { animation: none; }
  .vc-bar { transition: none; }
}
`;

export function VoiceCapture({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [ready, setReady] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setReady(true);
      return;
    }
    const timer = window.setTimeout(() => setReady(true), 60);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  const head = reducedMotion
    ? { style: { transform: `translateX(${START_SEC * PX_PER_SEC}px)` } }
    : { className: 'vc-playhead' };

  return (
    <div
      className={`diagram ${className}`}
      data-library-item="voice-capture"
      role="img"
      aria-label="A dictation timer and playhead follow a segmented waveform."
    >
      <style href="ill-voice-capture" precedence="default">
        {CSS}
      </style>
      <svg
        aria-hidden="true"
        className="relative h-full w-full"
        viewBox="0 0 760 475"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id={`${id}-well`} x1=".13" y1=".87" x2=".95" y2=".14">
            <stop stopColor={INK.night} />
            <stop offset="0.74" stopColor={INK.shadow} />
            <stop offset="1" stopColor={INK.marine} />
          </linearGradient>
          <linearGradient id={`${id}-wave`} x1="0" y1="1" x2="0.05" y2="0">
            <stop stopColor={INK.lapis} />
            <stop offset=".36" stopColor={INK.cobalt} />
            <stop offset=".68" stopColor={INK.azure} />
            <stop offset="1" stopColor={INK.edge} />
          </linearGradient>
          <clipPath id={`${id}-time`}>
            <rect x={PANEL.x + 428} y={PANEL.y + 20} width="96" height={DIGIT_HEIGHT} />
          </clipPath>
          <clipPath id={`${id}-progress`}>
            <rect {...head} x={WELL.x - WELL.w} y={WELL.y}
              width={WELL.w} height={WELL.h} />
          </clipPath>
        </defs>

        {/* Dictation panel */}
        <g
          className="vc-panel paper"
          style={{ opacity: ready ? 1 : 0, transform: ready ? 'translateY(0px)' : 'translateY(12px)' }}
        >
          <rect x={PANEL.x} y={PANEL.y} width={PANEL.w} height={PANEL.h} rx="24" fill="var(--bg-panel)" stroke="var(--line-strong)" />

          <circle cx={PANEL.x + 42} cy={PANEL.y + 38} r="21" fill="var(--accent)" />
          <g transform={`translate(${PANEL.x + 34} ${PANEL.y + 30})`}>
            <MicGlyph />
          </g>
          <text x={PANEL.x + 72} y={PANEL.y + 36} className="vc-ann">
            Dictation
          </text>
          <text x={PANEL.x + 72} y={PANEL.y + 54} className="vc-note">
            Voice memo
          </text>

          <g className={reducedMotion ? undefined : 'vc-rec'}>
            <circle cx={PANEL.x + 410} cy={PANEL.y + 39} r="5" fill="var(--viz-1)" />
            <circle cx={PANEL.x + 410} cy={PANEL.y + 39} r="10" fill="none" stroke="var(--viz-1)" strokeOpacity="0.4" />
          </g>
          <g clipPath={`url(#${id}-time)`}>
            <g className={reducedMotion ? undefined : 'vc-counter'}>
              {Array.from({ length: reducedMotion ? 1 : TAKE_SECONDS }, (_, second) => (
                <text key={second} x={PANEL.x + PANEL.w - 26} y={PANEL.y + 48 + second * DIGIT_HEIGHT} textAnchor="end" className="vc-timer">
                  {formatClock(reducedMotion ? START_SEC : second)}
                </text>
              ))}
            </g>
          </g>

          <line x1={PANEL.x + 26} y1={PANEL.y + 76} x2={PANEL.x + PANEL.w - 26} y2={PANEL.y + 76} stroke="var(--line-soft)" />

          {/* Voice well */}
          <rect x={WELL.x} y={WELL.y} width={WELL.w} height={WELL.h} rx="12" fill={`url(#${id}-well)`} />
          <line
            x1={WELL.x + 10}
            y1={BASELINE}
            x2={WELL.x + WELL.w - 10}
            y2={BASELINE}
            stroke={INK.frost}
            strokeDasharray="2 6"
            opacity="0.65"
          />
          <g stroke={INK.azure} strokeOpacity="0.34">
            <line x1={WELL.x + 10} y1={WELL.y + 12} x2={WELL.x + 10} y2={WELL.y + WELL.h - 12} />
            <line x1={WELL.x + WELL.w - 10} y1={WELL.y + 12} x2={WELL.x + WELL.w - 10} y2={WELL.y + WELL.h - 12} />
          </g>

          {/* Bars: deterministic envelope, growing out of the baseline */}
          <defs>
            <g id={`${id}-bars`}>
              {BARS.map(({ x, d }, index) => (
                <g key={x} transform={`translate(${x} ${BASELINE}) skewX(-8)`}>
                  <path
                    className="vc-bar"
                    d={d}
                    style={{
                      transform: ready ? 'scaleY(1)' : 'scaleY(0.08)',
                      transitionDelay: `${index * 3}ms`,
                    }}
                  />
                </g>
              ))}
            </g>
          </defs>
          <g strokeWidth="0.64" strokeLinejoin="round">
            <use href={`#${id}-bars`} fill={INK.azure} fillOpacity="0.24" stroke={INK.frost} strokeOpacity="0.45" />
            <use href={`#${id}-bars`} fill={`url(#${id}-wave)`} stroke={INK.edge} clipPath={`url(#${id}-progress)`} />
          </g>
          <g {...head}>
            <line x1={WELL.x} y1={WELL.y + 8} x2={WELL.x} y2={WELL.y + WELL.h} stroke={INK.snow} strokeWidth="1.6" />
            <line x1={WELL.x} y1={WELL.y + WELL.h} x2={WELL.x} y2={WELL.y + WELL.h + 30} stroke="var(--accent)" strokeWidth="1.6" />
            <path
              d={`M${WELL.x - 4} ${WELL.y + 8}L${WELL.x + 4} ${WELL.y + 8}L${WELL.x} ${WELL.y + 15}Z`}
              fill={INK.snow}
            />
          </g>

          {/* Ruler under the well */}
          {Array.from({ length: TAKE_SECONDS + 1 }, (_, second) => {
            const x = WELL.x + second * PX_PER_SEC;
            const major = second % 5 === 0;
            return (
              <g key={`ruler-${second}`}>
                <line
                  x1={x}
                  y1={WELL.y + WELL.h + 2}
                  x2={x}
                  y2={WELL.y + WELL.h + (major ? 11 : 6)}
                  stroke={major ? 'var(--line-strong)' : 'var(--line)'}
                />
                {major ? (
                  <text x={x} y={WELL.y + WELL.h + 24} textAnchor={second === 0 ? 'start' : second === TAKE_SECONDS ? 'end' : 'middle'} className="vc-cap">
                    {formatClock(second)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
