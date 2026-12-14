import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowClockwise } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

/**
 * TextReveal — a sentence that arrives word by word through a printed edge when the
 * plate scrolls into view, with a replay control.
 *
 * The full sentence is exposed to screen readers once; the animated words are
 * aria-hidden. Replaying remounts the word row, which restarts the staggered
 * CSS animation without a JS timeline. Reduced motion shows the sentence at
 * once and skips the stagger.
 */
const SENTENCE = 'Word by word, the sentence comes into focus.';
const WORDS = SENTENCE.split(' ');
const STAGGER_MS = 66;
const WORD_MS = 490;

export function TextReveal({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [shown, setShown] = useState(false);
  const [run, setRun] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reducedMotion) {
      setShown(true);
      return;
    }
    const element = rootRef.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const replay = () => {
    setShown(true);
    setRun((current) => current + 1);
  };

  return (
    <div
      ref={rootRef}
      data-library-item="text-reveal"
      className={`motion-study ${className}`}
    >
      <style href="motion-text-reveal" precedence="default">
        {revealCss}
      </style>
      <p className="tr-root" data-play={shown} data-reduced={reducedMotion}>
        <span className="sr-only">{SENTENCE}</span>
        <span key={run} aria-hidden="true">
          {WORDS.map((word, index) => (
            <span key={index}>
              <span className="tr-word" style={{ '--tr-index': index } as CSSProperties}>{word}</span>
              {index < WORDS.length - 1 ? ' ' : ''}
            </span>
          ))}
        </span>
      </p>
      {!reducedMotion && (
        <button
          type="button"
          onClick={replay}
          className="btn focus-ring absolute bottom-[5cqw]"
          aria-label="Replay text reveal"
        >
          <ArrowClockwise size={14} aria-hidden="true" />
          Replay
        </button>
      )}
    </div>
  );
}

const revealCss = /* css */ `
.tr-root {
  max-width: 77%;
  text-align: center;
  text-wrap: balance;
  font-size: 5.9cqw;
  font-weight: 580;
  letter-spacing: -0.047em;
  line-height: 1.12;
}
.tr-root:not([data-reduced="true"]) { margin-bottom: 5cqw; }
.tr-root > span > span:last-child .tr-word {
  color: var(--accent-ink);
}
.tr-word {
  display: inline-block;
  padding-bottom: 0.12em;
  margin-bottom: -0.12em;
}

.tr-root[data-play="false"][data-reduced="false"] .tr-word { opacity: 0; }
.tr-root[data-play="true"][data-reduced="false"] .tr-word {
  animation: tr-word-in ${WORD_MS}ms var(--ease-out) backwards;
  animation-delay: calc(var(--tr-index) * ${STAGGER_MS}ms);
}

@keyframes tr-word-in {
  from {
    opacity: 0;
    transform: translateY(0.14em);
    mask: var(--dither), linear-gradient(black 0 0) no-repeat;
    mask-position: -64px center, 200% center;
    mask-size: 64px 8px, calc(200% + 64px) 100%;
  }
  to {
    opacity: 1;
    transform: translateY(0);
    mask: var(--dither), linear-gradient(black 0 0) no-repeat;
    mask-position: calc(100% + 64px) center, 100% center;
    mask-size: 64px 8px, calc(200% + 64px) 100%;
  }
}
`;
