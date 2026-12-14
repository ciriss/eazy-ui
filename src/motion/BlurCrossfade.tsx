import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import { Badge } from '../components/Badge';
import { comparisonPrint } from '../artwork/film';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

/**
 * BlurCrossfade — two content states that swap through a short blur while the
 * box eases to the height of the next state.
 *
 * The incoming content is measured with a ref after render, so the box glides
 * to its real height instead of a guessed one. The leaving copy is kept as an
 * absolutely positioned, aria-hidden layer for one short fade. Reduced motion
 * swaps the states and the height with no transition.
 */
const SWAP_MS = 260;

const PREVIEWS = [comparisonPrint('thumbnail', true), comparisonPrint('thumbnail', false)];

export function BlurCrossfade({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [active, setActive] = useState(0);
  const [outgoing, setOutgoing] = useState<number | null>(null);
  const [boxHeight, setBoxHeight] = useState<number | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    const measure = () => setBoxHeight(element.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [active]);

  useEffect(() => {
    if (outgoing === null) return;
    const timer = window.setTimeout(() => setOutgoing(null), SWAP_MS);
    return () => window.clearTimeout(timer);
  }, [outgoing]);

  const toggle = () => {
    const next = 1 - active;
    if (reducedMotion) {
      setOutgoing(null);
      setActive(next);
      return;
    }
    setOutgoing(active);
    setActive(next);
  };

  const renderState = (index: number) => {
    const done = index === 1;
    return (
      <div className="bc-content">
        <img src={PREVIEWS[index]} alt="" className="rounded-[var(--r-md)]" />
        <div className="min-w-0">
          <Badge size="sm" tone={done ? 'success' : 'warning'} dot>
            {done ? 'Complete' : 'Queued'}
          </Badge>
          <p className="mt-1.5 font-semibold tracking-[-0.02em]">Glass Card Launch</p>
          {done && <p className="mt-1 text-[length:var(--t-meta)] text-[var(--ink-3)]">Ready to export</p>}
        </div>
      </div>
    );
  };

  return (
    <div data-library-item="blur-crossfade" className={`motion-study ${className}`}>
      <style href="motion-blur-crossfade" precedence="default">
        {crossfadeCss}
      </style>
      <div className="bc-wrap">
        <div
          aria-live="polite"
          className="panel relative overflow-hidden rounded-[var(--r-lg)]"
          style={{
            height: boxHeight ?? undefined,
            transition: reducedMotion ? undefined : `height ${SWAP_MS}ms var(--ease-out)`,
          }}
        >
          <div key={active} ref={contentRef} className={outgoing !== null && !reducedMotion ? 'bc-enter' : undefined}>
            {renderState(active)}
          </div>
          {outgoing !== null && !reducedMotion && (
            <div key={`out-${outgoing}`} className="bc-leave absolute inset-0" aria-hidden="true">
              {renderState(outgoing)}
            </div>
          )}
        </div>
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={toggle} className="btn focus-ring">
            {active === 0 ? 'Show result' : 'Show queue'}
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

const crossfadeCss = /* css */ `
.bc-wrap { width: min(394px, 85%); }
.bc-content {
  display: flex;
  align-items: center;
  gap: min(3cqw, 22px);
  padding: min(4cqw, 24px);
  font-size: clamp(var(--t-body), 3cqw, var(--t-subtitle));
}
.bc-content img { width: min(16cqw, 64px); aspect-ratio: 1; object-fit: cover; }
.bc-enter {
  animation: bc-in 240ms var(--ease-out) both;
}

.bc-leave {
  animation: bc-out 160ms var(--ease-out) both;
  pointer-events: none;
}

@keyframes bc-in {
  from {
    opacity: 0;
    filter: blur(4px);
    transform: translateY(5px) scale(0.985);
  }
  to {
    opacity: 1;
    filter: blur(0);
    transform: translateY(0) scale(1);
  }
}

@keyframes bc-out {
  from {
    opacity: 1;
    filter: blur(0);
    transform: translateY(0) scale(1);
  }
  to {
    opacity: 0;
    filter: blur(4px);
    transform: translateY(-5px) scale(0.985);
  }
}
`;
