import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import { Check, LockSimple, LockSimpleOpen } from '@phosphor-icons/react';
import { PixelLoader } from './PixelLoader';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

import { writeToClipboard } from '../utils/clipboard';

export interface TasteDnaProfile {
  id: string;
  name: string;
  anchorId: string;
  polarity: 'dark-studio' | 'light-editorial';
  lockVersion: number;
  locked: boolean;
  palette: Array<{ role: string; token: string; color: string }>;
  radiusSpec: string;
  elevationSpec: string;
  motionCurve: [number, number, number, number];
  motionLabel: string;
}

export const DEFAULT_TASTE_DNA: TasteDnaProfile = {
  id: 'eazy-hardware-bevel',
  name: 'Graphite',
  anchorId: 'graphite',
  polarity: 'dark-studio',
  lockVersion: 1,
  locked: true,
  palette: [
    { role: 'Bg', token: 'var(--bg-shell)', color: 'var(--bg-shell)' },
    { role: 'Card', token: 'var(--bg-surface)', color: 'var(--bg-surface)' },
    { role: 'Text', token: 'var(--ink-1)', color: 'var(--ink-1)' },
    { role: 'Accent', token: 'var(--accent)', color: 'var(--accent)' },
  ],
  radiusSpec: 'Soft corners',
  elevationSpec: 'Subtle depth',
  motionCurve: [0.22, 1.15, 0.36, 1],
  motionLabel: 'Spring',
};

export interface TasteDnaCardProps {
  profile?: TasteDnaProfile;
  locked?: boolean;
  onToggleLock?: (nextLocked: boolean) => void;
  onSelectSwatch?: (swatch: TasteDnaProfile['palette'][number]) => void;
  className?: string;
}

function evalCubic1D(u: number, p1: number, p2: number): number {
  const inv = 1 - u;
  return 3 * inv * inv * u * p1 + 3 * inv * u * u * p2 + u * u * u;
}

function solveBezierUForX(targetX: number, x1: number, x2: number): number {
  if (!Number.isFinite(targetX) || targetX <= 0) return 0;
  if (targetX >= 1) return 1;
  const cx1 = Number.isFinite(x1) ? Math.min(1, Math.max(0, x1)) : 0;
  const cx2 = Number.isFinite(x2) ? Math.min(1, Math.max(0, x2)) : 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 14; i += 1) {
    const mid = 0.5 * (lo + hi);
    if (evalCubic1D(mid, cx1, cx2) < targetX) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Specimen card exposing a locked ProjectDesignDNA: OKLCH palette swatches,
 * surface grammar, live cubic-bezier trajectory and multi-turn DNA lock control.
 */
export function TasteDnaCard({
  profile = DEFAULT_TASTE_DNA,
  locked,
  onToggleLock,
  onSelectSwatch,
  className = '',
}: TasteDnaCardProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [internalLocked, setInternalLocked] = useState(profile.locked);
  const [copiedRole, setCopiedRole] = useState<string | null>(null);
  const [copyFailedRole, setCopyFailedRole] = useState<string | null>(null);
  const [copyAnnouncement, setCopyAnnouncement] = useState('');
  const [activeSwatchIdx, setActiveSwatchIdx] = useState(0);
  const [isPointerOver, setIsPointerOver] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);

  const swatchRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const copyTimerRef = useRef<number | null>(null);
  const beadRef = useRef<SVGRectElement | null>(null);
  const haloRef = useRef<SVGRectElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const engagedRef = useRef(false);
  const curveRef = useRef<[number, number, number, number]>(profile.motionCurve);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { ref: rimRef, getRimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled,
  });

  const isLocked = locked ?? internalLocked;
  const [x1, y1, x2, y2] = profile.motionCurve;
  curveRef.current = [x1, y1, x2, y2];

  // Map normalized cubic-bezier (0..1, overshoot allowed) into a 92x44 SVG box.
  const sx = (x: number) => 8 + x * 76;
  const sy = (y: number) => 38 - y * 26;
  const curveD = `M ${sx(0)} ${sy(0)} C ${sx(x1).toFixed(1)} ${sy(y1).toFixed(1)}, ${sx(x2).toFixed(1)} ${sy(y2).toFixed(1)}, ${sx(1)} ${sy(1)}`;

  const activeVisualIntent =
    !isDisabled && !isLoading && (isPointerOver || isFocusWithin || simulateHover || simulateActive);
  const curveLoopEngaged = activeVisualIntent && !reducedMotion;
  engagedRef.current = curveLoopEngaged;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const setBeadVisual = (cx: number, cy: number, opacity: number) => {
      const bead = beadRef.current;
      const halo = haloRef.current;
      if (bead) {
        bead.setAttribute('x', (cx - 2.6).toFixed(2));
        bead.setAttribute('y', (cy - 2.6).toFixed(2));
        bead.setAttribute('opacity', opacity.toFixed(3));
      }
      if (halo) {
        halo.setAttribute('x', (cx - 5.2).toFixed(2));
        halo.setAttribute('y', (cy - 5.2).toFixed(2));
        halo.setAttribute('opacity', (opacity * 0.28).toFixed(3));
      }
    };

    if (isDisabled || isLoading || reducedMotion) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (reducedMotion && activeVisualIntent) {
        const uMid = solveBezierUForX(0.5, x1, x2);
        const midX = sx(evalCubic1D(uMid, x1, x2));
        const midY = sy(evalCubic1D(uMid, y1, y2));
        setBeadVisual(midX, midY, 1);
      } else {
        setBeadVisual(sx(0), sy(0), 0);
      }
      return;
    }

    if (!curveLoopEngaged) {
      // If a pass is already in flight, let its rAF settle to the endpoint and halt itself.
      if (rafRef.current === null) {
        setBeadVisual(sx(0), sy(0), 0);
      }
      return;
    }

    if (rafRef.current !== null) return;

    const TRAVEL_MS = 960;
    const HOLD_MS = 300;
    const PAUSE_MS = 180;
    const CYCLE_MS = TRAVEL_MS + HOLD_MS + PAUSE_MS;
    let cycleOrigin = performance.now();

    const step = (now: number) => {
      let elapsed = now - cycleOrigin;

      if (!engagedRef.current) {
        // Decay smoothly to rest at the end of the current traversal rather than hard-cutting.
        if (elapsed >= TRAVEL_MS + HOLD_MS) {
          setBeadVisual(sx(1), sy(1), 0);
          rafRef.current = null;
          return;
        }
      } else if (elapsed >= CYCLE_MS) {
        cycleOrigin = now - (elapsed % CYCLE_MS);
        elapsed = now - cycleOrigin;
      }

      const [cx1, cy1, cx2, cy2] = curveRef.current;

      if (elapsed <= TRAVEL_MS) {
        const t = Math.min(1, Math.max(0, elapsed / TRAVEL_MS));
        const u = solveBezierUForX(t, cx1, cx2);
        const bx = evalCubic1D(u, cx1, cx2);
        const by = evalCubic1D(u, cy1, cy2);
        const fadeIn = Math.min(1, elapsed / 110);
        setBeadVisual(sx(bx), sy(by), fadeIn);
      } else if (elapsed <= TRAVEL_MS + HOLD_MS) {
        const holdT = (elapsed - TRAVEL_MS) / HOLD_MS;
        const fadeOut = 1 - holdT * holdT;
        setBeadVisual(sx(1), sy(1), Math.max(0, fadeOut));
      } else {
        setBeadVisual(sx(0), sy(0), 0);
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [curveLoopEngaged, activeVisualIntent, isDisabled, isLoading, reducedMotion, x1, y1, x2, y2]);

  const handleToggle = () => {
    if (isDisabled || isLoading) return;
    const next = !isLocked;
    if (locked === undefined) setInternalLocked(next);
    onToggleLock?.(next);
  };

  const handleCopySwatch = async (swatch: TasteDnaProfile['palette'][number], index?: number) => {
    if (isDisabled || isLoading) return;
    if (typeof index === 'number') {
      setActiveSwatchIdx(index);
    }
    onSelectSwatch?.(swatch);
    try {
      await writeToClipboard(swatch.token);
      setCopiedRole(swatch.role);
      setCopyFailedRole(null);
      setCopyAnnouncement(`${swatch.role} token copied.`);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedRole((cur) => (cur === swatch.role ? null : cur));
        copyTimerRef.current = null;
      }, 1200);
    } catch {
      setCopiedRole(null);
      setCopyFailedRole(swatch.role);
      setCopyAnnouncement('Copy failed. Check clipboard permissions and try again.');
    }
  };

  const handleSwatchKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (isDisabled || isLoading) return;
    const count = profile.palette.length;
    if (count === 0) return;

    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (index + 1) % count;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (index - 1 + count) % count;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = count - 1;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveSwatchIdx(nextIdx);
      swatchRefs.current[nextIdx]?.focus();
    }
  };

  const safeSwatchIdx = Math.min(activeSwatchIdx, Math.max(0, profile.palette.length - 1));

  return (
    <div
      data-state={forcedState}
      onPointerEnter={() => setIsPointerOver(true)}
      onPointerLeave={() => setIsPointerOver(false)}
      onFocusCapture={() => setIsFocusWithin(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusWithin(false);
        }
      }}
      className={`panel w-full max-w-[460px] rounded-[var(--r-lg)] transition-opacity ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      } ${className}`}
    >
      <div
        ref={rimRef}
        {...getRimProps()}
        className="machined-sheen overflow-hidden rounded-[inherit]"
        style={simulateHover ? { background: 'var(--bg-raised)' } : undefined}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="item-emblem"
            >
              <PixelLoader decorative active={false} pixelSize={3} gap={2} />
            </span>
            <h3 className="truncate text-[length:var(--t-body)] font-semibold tracking-tight text-[var(--ink-1)]">
              {profile.name}
            </h3>
          </div>

          <button
            type="button"
            disabled={isDisabled || isLoading}
            aria-pressed={isLocked}
            onClick={handleToggle}
            data-forced-state={
              simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
            }
            className={`tactile-press focus-ring inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--r-sm)] px-2.5 text-[length:var(--t-micro)] font-medium transition-colors ${
              isLocked
                ? 'bg-[var(--accent-tint)] text-[var(--accent-ink)]'
                : 'bg-[var(--bg-sunken)] text-[var(--ink-3)] shadow-[var(--rim-sunken)] hover:text-[var(--ink-1)]'
            }`}
          >
            {isLocked ? (
              <>
                <LockSimple size={14} weight="bold" />
                <span>Locked</span>
              </>
            ) : (
              <>
                <LockSimpleOpen size={11} weight="bold" />
                <span>Unlocked</span>
              </>
            )}
          </button>
        </div>

        {/* Palette strip */}
        <div className="p-3.5">
          {isLoading ? (
            <div className="skeleton-sweep well h-14 w-full rounded-[var(--r-sm)]" aria-busy="true" />
          ) : (
            <div
              role="toolbar"
              aria-label="Color palette"
              className="grid grid-cols-4 gap-1.5"
            >
              {profile.palette.map((swatch, index) => {
                const isCopied = copiedRole === swatch.role;
                return (
                  <button
                    key={swatch.role}
                    ref={(el) => {
                      swatchRefs.current[index] = el;
                    }}
                    type="button"
                    disabled={isDisabled}
                    tabIndex={isDisabled ? -1 : index === safeSwatchIdx ? 0 : -1}
                    onFocus={() => setActiveSwatchIdx(index)}
                    onClick={() => void handleCopySwatch(swatch, index)}
                    onKeyDown={(e) => handleSwatchKeyDown(e, index)}
                    title={`Copy ${swatch.role}: ${swatch.token}`}
                    aria-label={
                      copyFailedRole === swatch.role
                        ? `Copy ${swatch.role} failed, try again`
                        : `Copy ${swatch.role} token ${swatch.token}`
                    }
                    className="tactile-press focus-ring group relative flex min-w-0 flex-col justify-between rounded-[var(--r-sm)] text-left focus-visible:z-10"
                  >
                    <span
                      className="grain-swatch flex h-16 w-full items-center justify-center rounded-[var(--r-sm)] shadow-[inset_0_0_0_1px_var(--line-strong)] transition-transform duration-[var(--dur-base)] group-hover:-translate-y-0.5"
                      style={{ background: swatch.color }}
                    >
                      <AnimatePresence initial={false}>
                        {isCopied && (
                          <motion.span
                            key="copied-check"
                            initial={reducedMotion ? false : { scale: 0.45, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={reducedMotion ? { opacity: 0 } : { scale: 0.7, opacity: 0 }}
                            transition={
                              reducedMotion
                                ? { duration: 0 }
                                : { type: 'spring', stiffness: 520, damping: 28 }
                            }
                            className="inline-flex items-center justify-center"
                          >
                            <Check
                              size={12}
                              weight="bold"
                              className={
                                swatch.role === 'Text' || swatch.role === 'Ink'
                                  ? 'text-[var(--bg-shell)]'
                                  : 'text-[var(--ink-1)]'
                              }
                            />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <span className="mt-1.5 block w-full truncate pl-0.5 text-[length:var(--t-meta)] font-medium text-[var(--ink-2)]">
                      {isCopied ? 'Copied' : copyFailedRole === swatch.role ? 'Retry' : swatch.role}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Style traits & motion curve */}
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_108px] gap-2.5">
            <div className="well flex flex-wrap content-center items-center gap-x-2 gap-y-1 rounded-[var(--r-sm)] px-3 py-2.5 text-[length:var(--t-meta)] text-[var(--ink-2)]">
              <span>{profile.radiusSpec}</span>
              <span aria-hidden="true" className="text-[var(--ink-4)]">
                ·
              </span>
              <span>{profile.elevationSpec}</span>
              <span aria-hidden="true" className="text-[var(--ink-4)]">
                ·
              </span>
              <span>{profile.motionLabel}</span>
            </div>

            <div
              role="img"
              aria-label={`Easing curve cubic-bezier(${profile.motionCurve.join(', ')})`}
              className="lattice-wash well flex flex-col items-center justify-center rounded-[var(--r-sm)] p-1.5"
            >
              <svg viewBox="0 0 92 44" className="h-11 w-full overflow-visible">
                <line
                  x1="8"
                  y1="38"
                  x2="84"
                  y2="12"
                  stroke="var(--line-strong)"
                  strokeWidth="1"
                />
                <path
                  d={curveD}
                  fill="none"
                  stroke="var(--accent-ink)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <rect x="6" y="36" width="4" height="4" rx="1" fill="var(--ink-3)" />
                <rect x="81.8" y="9.8" width="4.4" height="4.4" rx="1" fill="var(--accent)" />
                <rect
                  ref={haloRef}
                  x="2.8"
                  y="32.8"
                  width="10.4"
                  height="10.4"
                  rx="1.6"
                  fill="var(--accent)"
                  opacity="0"
                />
                <rect
                  ref={beadRef}
                  x="5.4"
                  y="35.4"
                  width="5.2"
                  height="5.2"
                  rx="1.1"
                  fill="var(--accent)"
                  stroke="var(--bg-sunken)"
                  strokeWidth="0.9"
                  opacity="0"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {copyAnnouncement}
      </span>
    </div>
  );
}
