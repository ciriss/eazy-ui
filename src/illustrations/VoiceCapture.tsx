import { useEffect, useId, useState } from 'react';
import { DIAGRAM_PAINT, DIAGRAM_RADIUS, DIAGRAM_STROKE } from '../artwork/optics';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PlateSvg } from './plate';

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
    <g fill="none" stroke={DIAGRAM_PAINT.inkOnAccent} strokeWidth={DIAGRAM_STROKE.primary} strokeLinecap={DIAGRAM_STROKE.strokeLinecap} strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}>
      <rect x="6" y="2.4" width="4" height="7.4" rx="1" />
      <path d="M3.6 8.2h8.8v1.6H3.6z" />
      <line x1="8" y1="12.6" x2="8" y2="14.4" vectorEffect={DIAGRAM_STROKE.vectorEffect} />
      <line x1="5.6" y1="14.4" x2="10.4" y2="14.4" vectorEffect={DIAGRAM_STROKE.vectorEffect} />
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
  .vc-playhead, .vc-counter { animation: none; }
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
      <PlateSvg>
        <defs>
          <clipPath id={`${id}-time`}>
            <rect x={PANEL.x + 428} y={PANEL.y + 20} width="96" height={DIGIT_HEIGHT} />
          </clipPath>
          <clipPath id={`${id}-progress`}>
            <rect {...head} x={WELL.x - WELL.w} y={WELL.y}
              width={WELL.w} height={WELL.h} />
          </clipPath>
        </defs>

        <g
          className="vc-panel paper"
          style={{ opacity: ready ? 1 : 0, transform: ready ? 'translateY(0px)' : 'translateY(12px)' }}
        >
          <rect
            x={PANEL.x}
            y={PANEL.y}
            width={PANEL.w}
            height={PANEL.h}
            rx={DIAGRAM_RADIUS.panel}
            fill={DIAGRAM_PAINT.panel}
            stroke={DIAGRAM_PAINT.line}
            strokeWidth={DIAGRAM_STROKE.primary}
            vectorEffect={DIAGRAM_STROKE.vectorEffect}
          />

          <rect
            x={PANEL.x + 21}
            y={PANEL.y + 17}
            width="42"
            height="42"
            rx={DIAGRAM_RADIUS.control}
            fill={DIAGRAM_PAINT.accent}
          />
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
            <rect x={PANEL.x + 405} y={PANEL.y + 34} width="10" height="10" fill="var(--danger)" />
            <rect
              x={PANEL.x + 401}
              y={PANEL.y + 30}
              width="18"
              height="18"
              fill="none"
              stroke="var(--danger)"
              strokeWidth={DIAGRAM_STROKE.primary}
              vectorEffect={DIAGRAM_STROKE.vectorEffect}
            />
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

          <line
            x1={PANEL.x + 26}
            y1={PANEL.y + 76}
            x2={PANEL.x + PANEL.w - 26}
            y2={PANEL.y + 76}
            stroke={DIAGRAM_PAINT.lineSoft}
            strokeWidth={DIAGRAM_STROKE.primary}
            vectorEffect={DIAGRAM_STROKE.vectorEffect}
          />

          <rect
            x={WELL.x}
            y={WELL.y}
            width={WELL.w}
            height={WELL.h}
            rx={DIAGRAM_RADIUS.control}
            fill={DIAGRAM_PAINT.sunken}
            stroke={DIAGRAM_PAINT.line}
            strokeWidth={DIAGRAM_STROKE.primary}
            vectorEffect={DIAGRAM_STROKE.vectorEffect}
          />
          <line
            x1={WELL.x + 10}
            y1={BASELINE}
            x2={WELL.x + WELL.w - 10}
            y2={BASELINE}
            stroke={DIAGRAM_PAINT.lineStrong}
            strokeDasharray="2 6"
            strokeWidth={DIAGRAM_STROKE.primary}
            vectorEffect={DIAGRAM_STROKE.vectorEffect}
          />
          <g stroke={DIAGRAM_PAINT.line} strokeWidth={DIAGRAM_STROKE.primary}>
            <line x1={WELL.x + 10} y1={WELL.y + 12} x2={WELL.x + 10} y2={WELL.y + WELL.h - 12} vectorEffect={DIAGRAM_STROKE.vectorEffect} />
            <line x1={WELL.x + WELL.w - 10} y1={WELL.y + 12} x2={WELL.x + WELL.w - 10} y2={WELL.y + WELL.h - 12} vectorEffect={DIAGRAM_STROKE.vectorEffect} />
          </g>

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
          <g strokeWidth={DIAGRAM_STROKE.primary} strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}>
            <use href={`#${id}-bars`} fill={DIAGRAM_PAINT.ink4} fillOpacity="0.55" stroke={DIAGRAM_PAINT.ink3} strokeOpacity="0.7" />
            <use href={`#${id}-bars`} fill={DIAGRAM_PAINT.ink1} stroke={DIAGRAM_PAINT.ink2} clipPath={`url(#${id}-progress)`} />
          </g>
          <g {...head}>
            <line
              x1={WELL.x}
              y1={WELL.y + 8}
              x2={WELL.x}
              y2={WELL.y + WELL.h}
              stroke={DIAGRAM_PAINT.ink1}
              strokeWidth={DIAGRAM_STROKE.emphasis}
              vectorEffect={DIAGRAM_STROKE.vectorEffect}
            />
            <line
              x1={WELL.x}
              y1={WELL.y + WELL.h}
              x2={WELL.x}
              y2={WELL.y + WELL.h + 30}
              stroke={DIAGRAM_PAINT.accent}
              strokeWidth={DIAGRAM_STROKE.emphasis}
              vectorEffect={DIAGRAM_STROKE.vectorEffect}
            />
            <rect x={WELL.x - 4} y={WELL.y + 4} width="8" height="8" fill={DIAGRAM_PAINT.ink1} />
          </g>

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
                  stroke={major ? DIAGRAM_PAINT.lineStrong : DIAGRAM_PAINT.line}
                  strokeWidth={DIAGRAM_STROKE.primary}
                  vectorEffect={DIAGRAM_STROKE.vectorEffect}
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
      </PlateSvg>
    </div>
  );
}
