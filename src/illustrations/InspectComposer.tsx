import { useEffect, useState } from 'react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

/*
 * Inspect Composer.
 * The selection frame follows the measured rows of the composer.
 */

type RowId = 'message' | 'toolbar' | 'footer';

interface RowMeasure {
  id: RowId;
  label: string;
  /** Frame in card-local coordinates. */
  y: number;
  height: number;
}

const ROWS: RowMeasure[] = [
  { id: 'message', label: 'Message row', y: -96, height: 80 },
  { id: 'toolbar', label: 'Toolbar row', y: -4, height: 60 },
  { id: 'footer', label: 'Footer row', y: 68, height: 52 },
];

const RULER_STEP = 20;
const RULER_LEFT = 92;
const RULER_RIGHT = 668;

const CSS = `
.ic-ann { font-family: var(--font-mono); font-size: var(--t-micro); letter-spacing: 0.13em; text-transform: uppercase; fill: var(--ink-3); }
.ic-mono { font-family: var(--font-mono); font-size: var(--t-micro); letter-spacing: 0.05em; fill: var(--ink-3); }
.ic-msg { font-family: var(--font-sans); font-size: var(--t-subtitle); font-weight: 500; letter-spacing: -0.02em; fill: var(--ink-1); }
.ic-placeholder { font-family: var(--font-sans); font-size: var(--t-meta); letter-spacing: 0.01em; fill: var(--ink-4); }
.ic-chip { font-family: var(--font-mono); font-size: var(--t-micro); letter-spacing: 0.08em; fill: var(--ink-3); }
.ic-num { font-family: var(--font-mono); font-size: var(--t-micro); letter-spacing: 0.04em; fill: var(--accent-ink); }

.ic-card { transform-box: fill-box; transform-origin: center; transition: transform 325ms var(--ease-out), opacity 235ms var(--ease-out); }
.ic-row { transition: opacity 180ms var(--ease-out); }
.ic-frame { transition: opacity 180ms var(--ease-out); }
.ic-hover-row { cursor: crosshair; }
`;

const X_LABELS = new Set([0, 5, 10, 15, 20, 25]);
const Y_LABELS = new Set([0, 5, 10, 15]);

function RulerTicks({ axis }: { axis: 'x' | 'y' }) {
  if (axis === 'x') {
    const ticks = [];
    for (let x = RULER_LEFT; x <= RULER_RIGHT; x += RULER_STEP) {
      const index = (x - RULER_LEFT) / RULER_STEP;
      const major = X_LABELS.has(index);
      ticks.push(
        <g key={`x-${x}`}>
          <line
            x1={x}
            y1="70"
            x2={x}
            y2={major ? 62 : 66}
            stroke={major ? 'var(--line-strong)' : 'var(--line)'}
          />
          {major ? (
            <text x={x} y="56" textAnchor="middle" className="ic-ann">
              {index * 20}
            </text>
          ) : null}
        </g>,
      );
    }
    return (
      <g>
        <line x1={RULER_LEFT} y1="70" x2={RULER_RIGHT} y2="70" stroke="var(--line)" />
        {ticks}
      </g>
    );
  }
  const ticks = [];
  for (let y = 92; y <= 412; y += RULER_STEP) {
    const index = (y - 92) / RULER_STEP;
    const major = Y_LABELS.has(index);
    ticks.push(
      <g key={`y-${y}`}>
        <line
          x1="92"
          y1={y}
          x2={major ? 100 : 96}
          y2={y}
          stroke={major ? 'var(--line-strong)' : 'var(--line)'}
        />
        {major ? (
          <text x="88" y={y + 3.5} textAnchor="end" className="ic-ann">
            {index * 20}
          </text>
        ) : null}
      </g>,
    );
  }
  return (
    <g>
      <line x1="92" y1="92" x2="92" y2="412" stroke="var(--line)" />
      {ticks}
    </g>
  );
}

export function InspectComposer({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [settled, setSettled] = useState(reducedMotion);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      setSettled(true);
      return;
    }
    const frame = window.requestAnimationFrame(() => setSettled(true));
    return () => window.cancelAnimationFrame(frame);
  }, [reducedMotion]);

  const active = ROWS[index];
  const activeRow = active.id;

  return (
    <div
      className={`diagram ${className}`}
      data-library-item="inspect-composer"
      role="group"
      aria-label={`Composer. ${active.label} is ${active.height} pixels tall. Use the up and down arrow keys to inspect a row.`}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          setIndex((i) => (i + (event.key === 'ArrowDown' ? 1 : -1) + ROWS.length) % ROWS.length);
        }
      }}
    >
      <style href="ill-inspect-composer" precedence="default">
        {CSS}
      </style>
      <svg
        aria-hidden="true"
        className="relative h-full w-full"
        viewBox="0 0 760 475"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Drafting frame: rulers and centre guides */}
        <g>
          <RulerTicks axis="x" />
          <RulerTicks axis="y" />
          <line x1="380" y1="70" x2="380" y2="412" stroke="var(--accent)" opacity="0.14" strokeDasharray="4 6" />
          <line x1="92" y1="238" x2="668" y2="238" stroke="var(--accent)" opacity="0.14" strokeDasharray="4 6" />
          <g stroke="var(--line-strong)">
            <line x1="376" y1="238" x2="384" y2="238" />
            <line x1="380" y1="234" x2="380" y2="242" />
            <line x1="376" y1="70" x2="384" y2="70" />
            <line x1="376" y1="412" x2="384" y2="412" />
          </g>
        </g>

        {/* Specimen card, tilted on the sheet */}
        <g transform="translate(378 236)">
          <g
            className="ic-card paper"
            style={{
              transform: settled ? 'translateY(0px)' : 'translateY(12px)',
              opacity: settled ? 1 : 0,
            }}
          >
            <rect x="-230" y="-126" width="460" height="252" rx="20" fill="var(--bg-panel)" stroke="var(--line-strong)" />

            {/* Header strip */}
            <text x="-206" y="-104" className="ic-ann">
              To · agents
            </text>
            <text x="208" y="-104" textAnchor="end" className="ic-ann">
              Lattice 4
            </text>

            {/* Message row */}
            <rect
              className="ic-row"
              x="-218"
              y="-96"
              width="436"
              height="80"
              rx="8"
              fill="var(--accent-tint)"
              opacity={activeRow === 'message' ? 1 : 0}
            />
            <text x="-206" y="-50" className="ic-msg">
              Review the new pricing page
            </text>
            <text x="208" y="-50" textAnchor="end" className="ic-mono">
              14:02
            </text>

            <line x1="-208" y1="-8" x2="208" y2="-8" stroke="var(--line-soft)" />

            {/* Toolbar row */}
            <rect
              className="ic-row"
              x="-218"
              y="-4"
              width="436"
              height="60"
              rx="8"
              fill="var(--accent-tint)"
              opacity={activeRow === 'toolbar' ? 1 : 0}
            />
            <rect x="-206" y="6" width="60" height="32" rx="7" fill="color-mix(in oklch, var(--accent) 14%, var(--bg-surface))" stroke="var(--accent)" strokeOpacity="0.55" />
            <text x="-176" y="26" textAnchor="middle" className="ic-chip" fill="var(--accent-ink)">
              Auto
            </text>
            <rect x="-138" y="6" width="56" height="32" rx="7" fill="var(--bg-surface)" stroke="var(--line)" />
            <text x="-110" y="26" textAnchor="middle" className="ic-chip">
              Plan
            </text>
            <rect x="-74" y="6" width="78" height="32" rx="7" fill="var(--bg-surface)" stroke="var(--line)" />
            <g transform="translate(-62 16)" fill="none" stroke="var(--ink-3)" strokeWidth="1.2" strokeLinejoin="round">
              <rect x="0" y="0" width="11" height="11" rx="1.6" />
              <circle cx="3.4" cy="3.6" r="1.1" />
              <path d="M1 10 4.4 6.6 7 9.2l1.6-1.7L11 9.6" />
            </g>
            <text x="-45" y="26" className="ic-chip">
              Images
            </text>
            <text x="208" y="26" textAnchor="end" className="ic-mono">
              03 tools
            </text>

            <line x1="-208" y1="64" x2="208" y2="64" stroke="var(--line-soft)" />

            {/* Footer row */}
            <rect
              className="ic-row"
              x="-218"
              y="68"
              width="436"
              height="52"
              rx="8"
              fill="var(--accent-tint)"
              opacity={activeRow === 'footer' ? 1 : 0}
            />
            <text x="-206" y="100" className="ic-placeholder">
              Ask for a change…
            </text>
            <rect x="172" y="76" width="32" height="32" rx="16" fill="var(--accent)" stroke="var(--line-strong)" />
            <g transform="translate(181 85)" fill="none" stroke="var(--ink-on-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="7" y1="15" x2="7" y2="1" />
              <path d="M2.4 5.6 7 1l4.6 4.6" />
            </g>

            {/* Measured selection frames */}
            {ROWS.map((row) => {
              const isActive = row.id === activeRow;
              return (
                <g key={row.id} className="ic-frame" style={{ opacity: isActive ? 1 : 0 }}>
                  <rect
                    x="-218"
                    y={row.y}
                    width="436"
                    height={row.height}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2"
                  />
                  {[
                    [-218, row.y],
                    [218, row.y],
                    [-218, row.y + row.height],
                    [218, row.y + row.height],
                  ].map(([handleX, handleY]) => (
                    <rect
                      key={`${handleX}-${handleY}`}
                      x={handleX - 4.5}
                      y={handleY - 4.5}
                      width="9"
                      height="9"
                      fill="var(--accent)"
                      stroke="var(--bg-panel)"
                      strokeWidth="1.2"
                    />
                  ))}
                  <line x1="232" y1={row.y + 12} x2="232" y2={row.y + row.height - 12} stroke="var(--accent)" opacity="0.75" />
                  <line x1="218" y1={row.y + row.height / 2} x2="232" y2={row.y + row.height / 2} stroke="var(--accent)" opacity="0.75" />
                  <text x="240" y={row.y + row.height / 2 + 4} className="ic-num">
                    {row.height}
                  </text>
                </g>
              );
            })}

            {/* Guides through the selected row */}
            <line
              x1="-250"
              y1={active.y + active.height / 2}
              x2="250"
              y2={active.y + active.height / 2}
              stroke="var(--accent)"
              opacity="0.34"
              strokeDasharray="4 6"
            />
            <line x1="-206" y1="-126" x2="-206" y2="126" stroke="var(--accent)" opacity="0.24" strokeDasharray="4 6" />

            {/* Hover targets for the three rows */}
            {ROWS.map((row, i) => (
              <rect
                key={`hit-${row.id}`}
                className="ic-hover-row"
                x="-218"
                y={row.y}
                width="436"
                height={row.height}
                rx="8"
                fill="transparent"
                onPointerEnter={() => setIndex(i)}
              />
            ))}
          </g>
        </g>

        {/* Width dimension below the specimen */}
        <g>
          <line x1="150" y1="374" x2="150" y2="404" stroke="var(--line-soft)" strokeDasharray="3 4" />
          <line x1="610" y1="374" x2="610" y2="404" stroke="var(--line-soft)" strokeDasharray="3 4" />
          <path d="M150 404H358 M402 404H610" stroke="var(--line)" />
          <line x1="150" y1="399" x2="150" y2="409" stroke="var(--line-strong)" />
          <line x1="610" y1="399" x2="610" y2="409" stroke="var(--line-strong)" />
          <text x="380" y="408" textAnchor="middle" className="ic-mono">
            460
          </text>
        </g>

        <g transform="translate(636 377)">
          <rect x="-70" y="-20" width="140" height="40" rx="10" fill="var(--accent)" />
          <text y="5" textAnchor="middle" fill="var(--ink-on-accent)" fontSize="var(--t-small)" fontWeight="550">
            {active.label} · {active.height}
          </text>
        </g>
      </svg>
    </div>
  );
}
