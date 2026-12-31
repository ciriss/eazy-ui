import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion, useSpring, useTransform } from 'motion/react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { comparisonPrint } from '../artwork/film';
import { computeMagneticDetent } from '../hooks/useTactilePhysics';

export interface BeforeAfterCurtainProps {
  beforeLabel?: string;
  afterLabel?: string;
  beforeContent?: ReactNode;
  afterContent?: ReactNode;
  /** Controlled split percentage 0..100. */
  positionPct?: number;
  defaultPositionPct?: number;
  onPositionChange?: (pct: number) => void;
  className?: string;
}

const SNAP_PRESETS = [
  { pct: 100, label: 'Before' },
  { pct: 50, label: 'Split' },
  { pct: 0, label: 'After' },
] as const;

/** Hairline of media ink at an exact alpha, for overlays inside a dark plate. */
function mediaInk(percent: number): string {
  return `color-mix(in srgb, var(--ink-on-media) ${percent}%, transparent)`;
}

const draftFrame = comparisonPrint('curtain', true);
const finalFrame = comparisonPrint('curtain', false);

/**
 * Optical split-curtain comparison stage for inspecting raw input / draft
 * revisions against the lit final cut. Pointer-captured and keyboard-scrubbable.
 */
export function BeforeAfterCurtain({
  beforeLabel = 'Before',
  afterLabel = 'After',
  beforeContent,
  afterContent,
  positionPct,
  defaultPositionPct = 50,
  onPositionChange,
  className = '',
}: BeforeAfterCurtainProps) {
  const forcedState = useForcedState();
  const uid = useId().replace(/:/g, '');
  const reducedMotion = useStudioReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLSpanElement>(null);
  const snapGroupRef = useRef<HTMLDivElement>(null);
  const dragVelocityRef = useRef<{ lastPct: number; lastTs: number } | null>(null);
  const snapDragRef = useRef<{ pointerId: number; startX: number; captured: boolean } | null>(null);
  const suppressSnapClickRef = useRef(false);

  const [internalPct, setInternalPct] = useState(defaultPositionPct);
  const [dragging, setDragging] = useState(false);
  const [stageHovered, setStageHovered] = useState(false);
  const [snapScrubbing, setSnapScrubbing] = useState(false);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const currentPct = Math.min(100, Math.max(0, positionPct ?? internalPct));
  const currentPctRef = useRef(currentPct);
  currentPctRef.current = currentPct;

  const engaged = dragging || simulateActive;
  const hovered = stageHovered || simulateHover;

  // Frame-locked spring driving both clipPath and divider position (0 rAF at rest)
  const visualPct = useSpring(currentPct, {
    stiffness: 380,
    damping: 34,
    mass: 0.7,
    restDelta: 0.01,
  });
  const clipPathStyle = useTransform(
    visualPct,
    (pct) => `inset(0 ${(100 - Math.min(100, Math.max(0, pct))).toFixed(2)}% 0 0)`,
  );
  const dividerLeftStyle = useTransform(
    visualPct,
    (pct) => `${Math.min(100, Math.max(0, pct)).toFixed(2)}%`,
  );

  useEffect(() => {
    if (reducedMotion) {
      visualPct.jump(currentPct);
    } else if (!dragging) {
      visualPct.set(currentPct);
    }
  }, [currentPct, reducedMotion, dragging, visualPct]);

  const syncHandleRim = (clientX: number, clientY: number) => {
    const handle = handleRef.current;
    if (!handle || reducedMotion || isDisabled || isLoading) return;
    const rect = handle.getBoundingClientRect();
    const px = Math.min(rect.width + 16, Math.max(-16, clientX - rect.left));
    const py = Math.min(rect.height + 16, Math.max(-16, clientY - rect.top));
    handle.style.setProperty('--px', `${px.toFixed(1)}px`);
    handle.style.setProperty('--py', `${py.toFixed(1)}px`);
    handle.style.setProperty('--rim-opacity', '1');
  };

  const clearHandleRim = () => {
    const handle = handleRef.current;
    if (!handle) return;
    handle.style.removeProperty('--rim-opacity');
    handle.style.removeProperty('--px');
    handle.style.removeProperty('--py');
  };

  useEffect(() => {
    if (reducedMotion || isDisabled || isLoading) {
      clearHandleRim();
    }
  }, [reducedMotion, isDisabled, isLoading]);

  const commit = (next: number) => {
    const clamped = Math.round(Math.min(100, Math.max(0, next)));
    if (positionPct === undefined) setInternalPct(clamped);
    onPositionChange?.(clamped);
    return clamped;
  };

  const pctFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return currentPct;
    const rect = el.getBoundingClientRect();
    return Math.min(100, Math.max(0, ((clientX - rect.left) / Math.max(1, rect.width)) * 100));
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    syncHandleRim(e.clientX, e.clientY);

    const rawPct = pctFromClientX(e.clientX);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    dragVelocityRef.current = { lastPct: rawPct, lastTs: now };

    const { value: magnetized } = computeMagneticDetent(rawPct, [50], 1.5);
    const committed = commit(magnetized);
    if (reducedMotion || Math.abs(rawPct - currentPct) <= 4) {
      visualPct.jump(magnetized);
    } else {
      visualPct.set(committed);
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    syncHandleRim(e.clientX, e.clientY);
    if (!dragging) return;

    const rawPct = pctFromClientX(e.clientX);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = dragVelocityRef.current;
    let speedPctPerMs = 0;
    if (prev) {
      const dt = Math.max(1, now - prev.lastTs);
      speedPctPerMs = Math.abs(rawPct - prev.lastPct) / dt;
    }
    dragVelocityRef.current = { lastPct: rawPct, lastTs: now };

    // Subtle ±1.5% center magnetic detent during slow pointer drag
    const slowFactor = Math.max(0, 1 - speedPctPerMs / 0.095);
    const { value: magnetized } = computeMagneticDetent(rawPct, [50], 1.5 * slowFactor);

    visualPct.jump(magnetized);
    commit(magnetized);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragVelocityRef.current = null;
    setDragging(false);
    if (reducedMotion) {
      visualPct.jump(currentPctRef.current);
    } else {
      visualPct.set(currentPctRef.current);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    const step = e.shiftKey ? 10 : 2;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      commit(currentPct - step);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      commit(currentPct + step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      commit(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      commit(100);
    }
  };

  const selectSnapAtClientX = (container: HTMLElement, clientX: number) => {
    const buttons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-snap-pct]:not(:disabled)'),
    );
    if (buttons.length === 0) return;

    let chosen = buttons[0];
    let bestDist = Infinity;
    for (const btn of buttons) {
      const rect = btn.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right) {
        chosen = btn;
        break;
      }
      const dist = Math.abs(clientX - (rect.left + rect.right) * 0.5);
      if (dist < bestDist) {
        bestDist = dist;
        chosen = btn;
      }
    }

    const nextPct = Number(chosen.dataset.snapPct);
    if (Number.isFinite(nextPct) && nextPct !== currentPctRef.current) {
      commit(nextPct);
    }
  };

  const handleSnapPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressSnapClickRef.current = false;
    snapDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      captured: false,
    };
  };

  const handleSnapPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = snapDragRef.current;
    if (!drag || e.pointerId !== drag.pointerId || isDisabled || isLoading) return;

    if (!drag.captured) {
      if (Math.abs(e.clientX - drag.startX) <= 3) return;
      drag.captured = true;
      suppressSnapClickRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setSnapScrubbing(true);
    }

    selectSnapAtClientX(e.currentTarget, e.clientX);
  };

  const finishSnapDrag = (e: PointerEvent<HTMLDivElement>, commitFinal: boolean) => {
    const drag = snapDragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;

    if (drag.captured) {
      if (commitFinal && !isDisabled && !isLoading) {
        selectSnapAtClientX(e.currentTarget, e.clientX);
      }
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      window.setTimeout(() => {
        suppressSnapClickRef.current = false;
      }, 0);
    }

    snapDragRef.current = null;
    setSnapScrubbing(false);
  };

  const handleSnapClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (suppressSnapClickRef.current) {
      suppressSnapClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleSnapKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    if (
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowRight' &&
      e.key !== 'Home' &&
      e.key !== 'End'
    ) {
      return;
    }

    const buttons = Array.from(
      snapGroupRef.current?.querySelectorAll<HTMLButtonElement>('[data-snap-pct]:not(:disabled)') ??
        [],
    );
    if (buttons.length === 0) return;

    let idx = buttons.findIndex((b) => b === document.activeElement);
    if (idx === -1) idx = 0;

    if (e.key === 'ArrowRight') idx = (idx + 1) % buttons.length;
    else if (e.key === 'ArrowLeft') idx = (idx - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') idx = 0;
    else if (e.key === 'End') idx = buttons.length - 1;

    e.preventDefault();
    const target = buttons[idx];
    target?.focus();
    const nextPct = Number(target?.dataset.snapPct);
    if (Number.isFinite(nextPct)) {
      commit(nextPct);
    }
  };

  return (
    <div
      data-state={forcedState}
      className={`frame w-full max-w-[660px] rounded-[var(--r-xl)] p-2 transition-opacity ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      } ${className}`}
    >
      <div className="overflow-hidden rounded-[var(--r-lg)] bg-[var(--bg-panel)]">
        {/* Split viewport */}
        <div
          ref={stageRef}
          role="slider"
          tabIndex={isDisabled ? -1 : 0}
          aria-label="Before and after comparison split"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={currentPct}
          aria-valuetext={`${currentPct}% before, ${100 - currentPct}% after`}
          aria-disabled={isDisabled}
          data-forced-state={
            simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
          }
          onPointerEnter={(e) => {
            if (!isDisabled) setStageHovered(true);
            syncHandleRim(e.clientX, e.clientY);
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={(e) => {
            handlePointerUp(e);
            setStageHovered(false);
            clearHandleRim();
          }}
          onPointerLeave={() => {
            setStageHovered(false);
            if (!dragging) clearHandleRim();
          }}
          onKeyDown={handleKeyDown}
          className={`focus-ring well relative aspect-[16/9] w-full cursor-ew-resize touch-none select-none overflow-hidden ${
            dragging ? 'cursor-grabbing' : ''
          }`}
        >
          {isLoading ? (
            <div className="skeleton-sweep flex h-full w-full items-center justify-center bg-[var(--bg-sunken)]" aria-busy="true">
              <span
                className="text-[length:var(--t-meta)] text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                aligning frames…
              </span>
            </div>
          ) : (
            <>
              {/* After layer (full width underneath) */}
              <div className="absolute inset-0">{afterContent ?? <img className="size-full object-cover" alt="" draggable={false} src={finalFrame} />}</div>

              {/* Before layer (clipped from right) */}
              <motion.div
                className="absolute inset-0"
                style={{
                  clipPath: reducedMotion
                    ? `inset(0 ${(100 - currentPct).toFixed(2)}% 0 0)`
                    : clipPathStyle,
                }}
              >
                {beforeContent ?? <img className="size-full object-cover" alt="" draggable={false} src={draftFrame} />}
              </motion.div>

              {/* Hairline curtain divider */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 z-10 w-px -translate-x-1/2"
                style={{
                  left: reducedMotion ? `${currentPct}%` : dividerLeftStyle,
                  background: engaged ? 'var(--accent)' : mediaInk(55),
                }}
              >
                <span
                  ref={handleRef}
                  className={`machined-sheen absolute left-1/2 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[var(--r-sm)] bg-[var(--bg-panel)]/92 text-[var(--ink-1)] backdrop-blur-md transition-transform ${
                    engaged
                      ? 'scale-105 shadow-[0_0_0_1px_var(--accent),var(--shadow-2)]'
                      : hovered
                        ? 'scale-105 shadow-[var(--rim-full),var(--shadow-2)]'
                        : 'shadow-[var(--rim-full),var(--shadow-2)]'
                  }`}
                >
                  <CaretLeft size={12} weight="bold" />
                  <CaretRight size={12} weight="bold" />
                </span>
              </motion.div>

              {/* Minimal corner captions */}
              <span
                className="pointer-events-none absolute left-3 top-3 rounded-[5px] bg-[var(--media-scrim)] px-2 py-0.5 text-[length:var(--t-micro)] backdrop-blur-sm"
                style={{
                  fontFamily: 'var(--font-mono)',
                  color: 'color-mix(in srgb, var(--ink-on-media) 78%, transparent)',
                }}
              >
                {beforeLabel}
              </span>
              <span
                className="pointer-events-none absolute right-3 top-3 rounded-[5px] bg-[var(--media-scrim)] px-2 py-0.5 text-[length:var(--t-micro)] text-[var(--ink-on-media)] backdrop-blur-sm"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {afterLabel}
              </span>
            </>
          )}
        </div>

        {/* Bottom snap rail */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] px-3.5 py-2">
          <span
            className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {currentPct}%
          </span>

          <div
            ref={snapGroupRef}
            role="group"
            aria-label="Curtain split presets"
            onPointerDown={handleSnapPointerDown}
            onPointerMove={handleSnapPointerMove}
            onPointerUp={(e) => finishSnapDrag(e, true)}
            onPointerCancel={(e) => finishSnapDrag(e, false)}
            onClickCapture={handleSnapClickCapture}
            onKeyDown={handleSnapKeyDown}
            className={`seg touch-none select-none ${snapScrubbing ? 'cursor-grabbing' : ''}`}
          >
            {SNAP_PRESETS.map((snap) => {
              const active = currentPct === snap.pct;
              return (
                <button
                  key={snap.pct}
                  type="button"
                  data-snap-pct={snap.pct}
                  disabled={isDisabled || isLoading}
                  onClick={() => commit(snap.pct)}
                  aria-pressed={active}
                  className={`seg-item tactile-press focus-ring relative !bg-transparent !shadow-none ${
                    active ? '!text-[var(--ink-1)]' : ''
                  }`}
                >
                  {active && (
                    <motion.span
                      aria-hidden="true"
                      layoutId={`${uid}-snap-thumb`}
                      animate={
                        reducedMotion
                          ? { scaleX: 1, scaleY: 1 }
                          : snapScrubbing
                            ? { scaleX: 1.04, scaleY: 0.97 }
                            : { scaleX: 1, scaleY: 1 }
                      }
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : {
                              layout: { type: 'spring', stiffness: 480, damping: 36 },
                              scaleX: { type: 'spring', stiffness: 500, damping: 32 },
                              scaleY: { type: 'spring', stiffness: 500, damping: 32 },
                            }
                      }
                      className="absolute inset-0 rounded-[var(--r-xs)] bg-[var(--bg-raised)]"
                      style={{ boxShadow: 'var(--rim-top), 0 1px 2px color-mix(in srgb, var(--shadow-color) 40%, transparent)' }}
                    />
                  )}
                  <span className="relative z-10">{snap.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
