import { useEffect, useRef, useState } from 'react';
import { ArrowClockwise } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

/**
 * NumberTicker — odometer digits that roll to each new value and count in from
 * zero on mount.
 *
 * Each numeric column is a clipped 0–9 wheel. A single rAF timeline moves every
 * wheel from its current digit to the next one, in the shortest direction that
 * matches the value's direction of travel. Columns are keyed from the right, so
 * the ones column keeps its identity when a new place appears. Reduced motion
 * jumps straight to the target digits.
 */
const VALUES = [24860, 31240, 18790];
const SCALE_MAX = 40000;
const ROLL_MS = 360;
const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const MONEY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

type DigitPart = { key: string; kind: 'digit'; digit: number };
type StaticPart = { key: string; kind: 'static'; char: string };
type Part = DigitPart | StaticPart;

/** Split a formatted value; every column is keyed from the right. */
function splitParts(text: string): Part[] {
  const chars = Array.from(text);
  const parts: Part[] = [];
  let digits = 0;
  let statics = 0;
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    const char = chars[i];
    if (char >= '0' && char <= '9') {
      parts.unshift({ key: `d${digits}`, kind: 'digit', digit: char.charCodeAt(0) - 48 });
      digits += 1;
    } else {
      parts.unshift({ key: `s${statics}`, kind: 'static', char });
      statics += 1;
    }
  }
  return parts;
}

const mod10 = (value: number) => ((value % 10) + 10) % 10;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function NumberTicker({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [target, setTarget] = useState(VALUES[0]);
  const [delta, setDelta] = useState<number | null>(null);
  const parts = splitParts(MONEY.format(target));

  const positions = useRef(new Map<string, number>());
  const wheels = useRef(new Map<string, HTMLElement>());
  const previousTarget = useRef(0);

  useEffect(() => {
    const digits = splitParts(MONEY.format(target)).filter(
      (part): part is DigitPart => part.kind === 'digit',
    );
    const movingUp = target >= previousTarget.current;
    const rolls = new Map<string, { from: number; to: number }>();
    for (const part of digits) {
      const current = positions.current.get(part.key) ?? 0;
      const distance = movingUp
        ? mod10(part.digit - mod10(current))
        : -mod10(mod10(current) - part.digit);
      rolls.set(part.key, { from: current, to: current + distance });
    }
    previousTarget.current = target;

    const apply = () => {
      for (const [key, position] of positions.current) {
        const wheel = wheels.current.get(key);
        if (wheel) wheel.style.transform = `translateY(${(-mod10(position) / 11) * 100}%)`;
      }
    };

    if (reducedMotion) {
      for (const [key, roll] of rolls) positions.current.set(key, roll.to);
      apply();
      return;
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ROLL_MS);
      const eased = easeOut(t);
      for (const [key, roll] of rolls) {
        positions.current.set(key, roll.from + (roll.to - roll.from) * eased);
      }
      apply();
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reducedMotion]);

  const showNewNumbers = () => {
    const index = VALUES.indexOf(target);
    const next = VALUES[(index + 1) % VALUES.length];
    setDelta(next - target);
    setTarget(next);
  };

  const readout = MONEY.format(target);
  const changeReadout =
    delta === null ? '—' : delta > 0 ? `+${MONEY.format(delta)}` : `−${MONEY.format(Math.abs(delta))}`;

  return (
    <div
      data-library-item="number-ticker"
      className={`motion-study ${className}`}
    >
      <style href="motion-number-ticker" precedence="default">
        {tickerCss}
      </style>
      <div className="nt-body panel rounded-[var(--r-lg)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[length:var(--t-small)] font-medium text-[var(--ink-2)]">
            Invoiced · USD
          </span>
          <button type="button" onClick={showNewNumbers} className="btn focus-ring">
            <ArrowClockwise size={14} aria-hidden="true" />
            Update
          </button>
        </div>
        <div className="nt-total">
          <span className="nt-value" aria-hidden="true">
            {parts.map((part) =>
              part.kind === 'digit' ? (
                <span key={part.key} className="nt-col">
                  <span
                    className="nt-wheel"
                    ref={(element) => {
                      if (!element) return;
                      wheels.current.set(part.key, element);
                      const position = positions.current.get(part.key) ?? 0;
                      element.style.transform = `translateY(${(-mod10(position) / 11) * 100}%)`;
                      return () => {
                        wheels.current.delete(part.key);
                      };
                    }}
                  >
                    {CELLS.map((cell, cellIndex) => (
                      <span key={cellIndex} className="nt-cell">
                        {cell}
                      </span>
                    ))}
                  </span>
                </span>
              ) : (
                <span key={part.key} className="nt-static">
                  {part.char}
                </span>
              ),
            )}
          </span>
          <span className="sr-only" aria-live="polite">
            {readout}
          </span>
          {delta !== null && (
            <span className={`text-[length:var(--t-meta)] font-medium tracking-normal ${delta > 0 ? 'text-[var(--success-ink)]' : 'text-[var(--danger-ink)]'}`}>
              {changeReadout}
            </span>
          )}
        </div>
        <div className="nt-ruler" aria-hidden="true">
          <div className="nt-marker" style={{ width: `${(target / SCALE_MAX) * 100}%` }} />
        </div>
        <div className="mt-1 flex justify-between font-mono text-[length:var(--t-micro)] text-[var(--ink-3)]" aria-hidden="true">
          <span>0</span>
          <span>40k</span>
        </div>
      </div>
    </div>
  );
}

const tickerCss = /* css */ `
.nt-body {
  width: min(474px, 86%);
  padding: clamp(14px, 3.5cqw, 28px);
  box-shadow: var(--rim-full), var(--shadow-2);
}
.nt-total {
  display: flex;
  align-items: center;
  gap: 3cqw;
  margin: 0.3em 0 0.5em;
  font-size: min(8.7cqw, 60px);
  font-weight: 560;
  letter-spacing: -0.045em;
}
.nt-value {
  display: inline-flex;
  align-items: flex-start;
  line-height: 1.06;
  font-variant-numeric: tabular-nums;
}

.nt-col {
  display: inline-block;
  height: 1.06em;
  width: 1ch;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(transparent, var(--ink-1) 16%, var(--ink-1) 84%, transparent);
  mask-image: linear-gradient(transparent, var(--ink-1) 16%, var(--ink-1) 84%, transparent);
}

.nt-wheel {
  display: flex;
  flex-direction: column;
  will-change: transform;
}

.nt-cell {
  display: block;
  height: 1.06em;
  line-height: 1.06em;
  text-align: center;
}

.nt-static {
  display: inline-block;
  height: 1.06em;
  line-height: 1.06em;
}

.nt-ruler {
  background: var(--line-strong);
  height: clamp(15px, 4cqw, 34px);
  mask: repeating-linear-gradient(90deg, black 0 1.2%, transparent 1.2% 2%);
}
.nt-marker {
  height: 100%;
  background: linear-gradient(105deg, var(--viz-2), var(--accent) 80%, var(--viz-5));
  transition: width 400ms var(--ease-out);
}
`;
