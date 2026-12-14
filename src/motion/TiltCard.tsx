import { BrandMark } from '../studio/BrandMark';
import studio from '../assets/studio.webp';
import { useEffect, useRef, type PointerEvent } from 'react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

/**
 * TiltCard — a small specimen card that tilts toward the pointer with a soft
 * specular, then springs back to rest when the pointer leaves.
 *
 * Pointer positions are written straight into the card transform inside one
 * rAF loop; a light spring integrates the rotation so the card settles with a
 * soft overshoot. The card rests at a readable zero tilt. Reduced motion keeps
 * the card flat: no tilt, no specular.
 */
const MAX_TILT = 8;
const STIFFNESS = 246;
const DAMPING = 24;

interface SpringState {
  raf: number;
  last: number;
  rotateX: number;
  rotateY: number;
  velocityX: number;
  velocityY: number;
  targetX: number;
  targetY: number;
  scale: number;
  targetScale: number;
  glare: number;
  targetGlare: number;
  glareX: number;
  glareY: number;
}

function createSpring(): SpringState {
  return {
    raf: 0,
    last: 0,
    rotateX: 0,
    rotateY: 0,
    velocityX: 0,
    velocityY: 0,
    targetX: 0,
    targetY: 0,
    scale: 1,
    targetScale: 1,
    glare: 0,
    targetGlare: 0,
    glareX: 50,
    glareY: 50,
  };
}

export function TiltCard({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const spring = useRef<SpringState>(createSpring());

  const apply = () => {
    const card = cardRef.current;
    const state = spring.current;
    if (!card) return;
    card.style.transform = `rotateX(${state.rotateX.toFixed(2)}deg) rotateY(${state.rotateY.toFixed(2)}deg) scale(${state.scale.toFixed(3)})`;
    card.style.setProperty('--tc-glare', state.glare.toFixed(3));
    card.style.setProperty('--tc-gx', `${state.glareX.toFixed(1)}%`);
    card.style.setProperty('--tc-gy', `${state.glareY.toFixed(1)}%`);
  };

  const step = (now: number) => {
    const state = spring.current;
    const card = cardRef.current;
    if (!card) {
      state.raf = 0;
      return;
    }
    const dt = state.last === 0 ? 1 / 60 : Math.min(32, now - state.last) / 1000;
    state.last = now;

    state.velocityX += ((state.targetX - state.rotateX) * STIFFNESS - state.velocityX * DAMPING) * dt;
    state.velocityY += ((state.targetY - state.rotateY) * STIFFNESS - state.velocityY * DAMPING) * dt;
    state.rotateX += state.velocityX * dt;
    state.rotateY += state.velocityY * dt;

    const ease = Math.min(1, dt * 14);
    state.scale += (state.targetScale - state.scale) * ease;
    state.glare += (state.targetGlare - state.glare) * ease;

    apply();

    const settled =
      Math.abs(state.velocityX) < 0.02 &&
      Math.abs(state.velocityY) < 0.02 &&
      Math.abs(state.rotateX - state.targetX) < 0.02 &&
      Math.abs(state.rotateY - state.targetY) < 0.02 &&
      Math.abs(state.scale - state.targetScale) < 0.001 &&
      Math.abs(state.glare - state.targetGlare) < 0.01;

    if (settled) {
      state.rotateX = state.targetX;
      state.rotateY = state.targetY;
      state.scale = state.targetScale;
      state.glare = state.targetGlare;
      apply();
      state.raf = 0;
      state.last = 0;
      return;
    }
    state.raf = requestAnimationFrame(step);
  };

  const ensureRunning = () => {
    const state = spring.current;
    if (state.raf) return;
    state.last = 0;
    state.raf = requestAnimationFrame(step);
  };

  useEffect(() => {
    if (!reducedMotion) return;
    const state = spring.current;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    state.last = 0;
    state.rotateX = 0;
    state.rotateY = 0;
    state.velocityX = 0;
    state.velocityY = 0;
    state.targetX = 0;
    state.targetY = 0;
    state.scale = 1;
    state.targetScale = 1;
    state.glare = 0;
    state.targetGlare = 0;
    apply();
  }, [reducedMotion]);

  useEffect(
    () => () => {
      const state = spring.current;
      if (state.raf) cancelAnimationFrame(state.raf);
    },
    [],
  );

  const handlePointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || event.pointerType === 'touch') return;
    const state = spring.current;
    state.targetScale = 1.025;
    state.targetGlare = 1;
    ensureRunning();
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
    const state = spring.current;
    state.targetX = -ny * MAX_TILT;
    state.targetY = nx * MAX_TILT;
    state.targetScale = 1.025;
    state.targetGlare = 1;
    state.glareX = (nx + 1) * 50;
    state.glareY = (ny + 1) * 50;
    ensureRunning();
  };

  const handlePointerLeave = () => {
    if (reducedMotion) return;
    const state = spring.current;
    state.targetX = 0;
    state.targetY = 0;
    state.targetScale = 1;
    state.targetGlare = 0;
    ensureRunning();
  };

  return (
    <div
      data-library-item="tilt-card"
      className={`motion-study tc-scene ${className}`}
    >
      <style href="motion-tilt-card" precedence="default">
        {tiltCss}
      </style>
      <div
        ref={cardRef}
        className="tc-card"
        onPointerEnter={handlePointerEnter}
        onPointerDown={handlePointerMove}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        onPointerUp={(event) => { if (event.pointerType === 'touch') handlePointerLeave(); }}
      >
        <img className="tc-print" src={studio} alt="" draggable={false} />
        <div className="tc-brand">
          <BrandMark />
          EazyUI
        </div>
        <span className="tc-title">Studio</span>
        <span className="tc-glare" aria-hidden="true" />
      </div>
    </div>
  );
}

const tiltCss = /* css */ `
.tc-scene {
  perspective: 1000px;
}
.tc-card {
  position: relative;
  width: min(440px, 71%);
  aspect-ratio: 5 / 3;
  color: var(--ink-on-media);
  background: color-mix(in srgb, var(--sky-night) 54%, var(--bg-media));
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-start;
  box-shadow: var(--rim-full), var(--shadow-3);
  border-radius: var(--r-lg);
  padding: min(4cqw, 29px);
  transform-style: preserve-3d;
  touch-action: pan-y;
  user-select: none;
}
.tc-brand, .tc-title { transform: translateZ(calc(var(--tc-glare, 0) * 16px)); }
.tc-brand {
  display: flex;
  align-items: center;
  font-size: min(3cqw, var(--t-subtitle));
  letter-spacing: -0.02em;
  font-weight: 560;
  gap: 0.5em;
}
.tc-brand img { width: 1.5em; pointer-events: none; }
.tc-title { font-size: min(6cqw, 41px); font-weight: 580; letter-spacing: -0.045em; }
.tc-print, .tc-glare {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  pointer-events: none;
}
.tc-print {
  object-fit: cover;
}
.tc-glare {
  opacity: var(--tc-glare, 0);
  background: radial-gradient(ellipse at var(--tc-gx, 50%) var(--tc-gy, 50%), var(--bevel-strong), transparent 58%);
  mask: url("${studio}") center / cover luminance;
  mix-blend-mode: screen;
}
`;
