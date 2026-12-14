// Every frame strip below is a media plate: dark in both themes, painted from
// the shared --bg-media / --ink-on-media roles instead of night literals.
import { useCallback, useMemo, useRef, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Play } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import {
  FILMSTRIP_CHAPTERS,
  FILMSTRIP_DURATION_MS,
  FILMSTRIP_FRAMES,
  type ChapterAnchor,
  type FilmstripFrame,
} from '../data/primitives';
import { computeMagneticDetent, useMachinedRim } from '../hooks/useTactilePhysics';

export interface FilmstripScrubberProps {
  title?: string;
  frames?: FilmstripFrame[];
  durationMs?: number;
  valueMs?: number;
  chapters?: ChapterAnchor[];
  onSeek?: (ms: number) => void;
  className?: string;
}

function pad(value: number): string {
  return String(Math.floor(value)).padStart(2, '0');
}

export function formatTimecode(ms: number): string {
  const totalTenths = Math.round(Math.max(0, ms) / 100);
  const minutes = Math.floor(totalTenths / 600);
  const tenths = totalTenths % 600;
  return `${pad(minutes)}:${(tenths / 10).toFixed(1).padStart(4, '0')}`;
}

export function FilmstripScrubber({
  title = 'Timeline',
  frames = FILMSTRIP_FRAMES,
  durationMs = FILMSTRIP_DURATION_MS,
  valueMs,
  chapters = FILMSTRIP_CHAPTERS,
  onSeek,
  className = '',
}: FilmstripScrubberProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const railRef = useRef<HTMLDivElement>(null);
  const scrubVelocityRef = useRef<{ lastX: number; lastTs: number } | null>(null);

  const [internalMs, setInternalMs] = useState(2600);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [hoverFrame, setHoverFrame] = useState<number | null>(null);
  const [detentTargetMs, setDetentTargetMs] = useState<number | null>(null);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { attachRef: attachSurfaceRef, rimProps: surfaceRimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled || isLoading,
  });

  const safeDurationMs = Math.max(1, durationMs);
  const frameCount = Math.max(1, frames.length);
  const currentMs = valueMs ?? internalMs;
  const ratio = Math.min(1, Math.max(0, currentMs / safeDurationMs));
  const frameIndex = Math.min(frameCount - 1, Math.max(0, Math.floor(ratio * frameCount)));
  const activeFrame = frames[frameIndex];

  const engaged = isScrubbing || simulateActive;
  const ghostRatio = hoverRatio ?? (simulateHover ? 0.5 : null);
  const loupeRatio = isScrubbing
    ? ratio
    : hoverRatio ?? (simulateHover ? 0.5 : simulateActive ? ratio : null);
  const loupeFrameIndex = isScrubbing
    ? frameIndex
    : hoverFrame ??
      (loupeRatio !== null
        ? Math.min(frameCount - 1, Math.max(0, Math.floor(loupeRatio * frameCount)))
        : null);
  const previewFrameData = loupeFrameIndex !== null ? frames[loupeFrameIndex] : activeFrame;
  const showLoupe = loupeRatio !== null && loupeFrameIndex !== null && !isLoading && !isDisabled;

  const chapterTargets = useMemo(() => chapters.map((chapter) => chapter.atMs), [chapters]);

  const activeChapter = useMemo(
    () => [...chapters].reverse().find((chapter) => currentMs >= chapter.atMs),
    [chapters, currentMs],
  );

  const seek = useCallback(
    (nextMs: number) => {
      const clamped = Math.min(durationMs, Math.max(0, Math.round(nextMs)));
      if (valueMs === undefined) setInternalMs(clamped);
      onSeek?.(clamped);
    },
    [durationMs, valueMs, onSeek],
  );

  const ratioFromEvent = (clientX: number): number => {
    const el = railRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    scrubVelocityRef.current = { lastX: e.clientX, lastTs: now };
    setIsScrubbing(true);

    const r = ratioFromEvent(e.clientX);
    setHoverRatio(r);
    setHoverFrame(Math.min(frameCount - 1, Math.floor(r * frameCount)));

    const rawMs = r * durationMs;
    const { value: detentedMs, activeTarget } = computeMagneticDetent(
      rawMs,
      chapterTargets,
      durationMs * 0.015,
    );
    setDetentTargetMs(activeTarget);
    seek(detentedMs);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    const r = ratioFromEvent(e.clientX);
    setHoverRatio(r);
    setHoverFrame(Math.min(frameCount - 1, Math.floor(r * frameCount)));

    if (!isScrubbing) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = scrubVelocityRef.current;
    let speedPxPerMs = 0;
    if (prev) {
      const dt = Math.max(1, now - prev.lastTs);
      speedPxPerMs = Math.abs(e.clientX - prev.lastX) / dt;
    }
    scrubVelocityRef.current = { lastX: e.clientX, lastTs: now };

    // Smoothly attenuate chapter magnetic attraction when scrubbing quickly
    const slowFactor = Math.max(0, 1 - speedPxPerMs / 0.72);
    const toleranceMs = durationMs * 0.022 * slowFactor;
    const rawMs = r * durationMs;
    const { value: detentedMs, activeTarget } = computeMagneticDetent(
      rawMs,
      chapterTargets,
      toleranceMs,
    );
    setDetentTargetMs(activeTarget);
    seek(detentedMs);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    scrubVelocityRef.current = null;
    setIsScrubbing(false);
    setDetentTargetMs(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading) return;
    const step = e.shiftKey ? 500 : 100;
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = currentMs + step;
    else if (e.key === 'ArrowLeft') next = currentMs - step;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = durationMs;
    if (next !== null) {
      e.preventDefault();
      seek(next);
    }
  };

  return (
    <div
      data-state={forcedState}
      className={`frame w-full max-w-[640px] rounded-[var(--r-lg)] p-1 transition-opacity duration-150 ${
        isDisabled ? 'pointer-events-none select-none opacity-40' : ''
      } ${className}`}
    >
      <div
        ref={attachSurfaceRef()}
        {...surfaceRimProps}
        className="machined-sheen overflow-hidden rounded-[var(--r-md)] bg-[var(--bg-panel)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-2.5">
          <span className="truncate text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
            {title}
          </span>
          <span
            aria-live="off"
            className="shrink-0 rounded-[var(--r-xs)] bg-[var(--bg-sunken)] px-2 py-0.5 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-2)] shadow-[var(--rim-sunken)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span className="whitespace-nowrap">{formatTimecode(currentMs)}</span>
            <span className="whitespace-nowrap text-[var(--ink-4)]"> / {formatTimecode(durationMs)}</span>
          </span>
        </div>

        {/* Optical stage: enlarged frame left, chapter stack right */}
        <div className="filmstrip-details flex flex-col gap-3 p-3 sm:flex-row sm:gap-4 sm:p-4">
          <div
            className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-[var(--r-sm)] bg-[var(--bg-media)] sm:w-[48%]"
            style={{ boxShadow: '0 2px 10px -2px color-mix(in srgb, var(--shadow-color) 70%, transparent)' }}
          >
            {isLoading ? (
              <div className="skeleton-sweep h-full w-full bg-[var(--bg-media-raised)]" aria-busy="true" />
            ) : (
              <img
                src={activeFrame?.thumbUrl}
                alt={activeFrame?.label ?? 'Current frame'}
                className="h-full w-full object-cover"
                draggable={false}
              />
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <div className="filmstrip-chapters space-y-0.5">
              {chapters.map((chapter) => {
                const isActive = activeChapter?.id === chapter.id;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    disabled={isDisabled || isLoading}
                    onClick={() => seek(chapter.atMs)}
                    aria-current={isActive ? 'true' : undefined}
                    className={`tactile-press focus-ring flex w-full items-center justify-between gap-2 rounded-[var(--r-xs)] px-2 py-1.5 text-left ${
                      isActive
                        ? 'bg-[var(--accent-tint)] text-[var(--ink-1)] shadow-[var(--rim-top)]'
                        : 'text-[var(--ink-3)] hover:bg-[var(--bg-raised)]/50 hover:text-[var(--ink-2)]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2 text-[length:var(--t-small)]">
                      <span
                        aria-hidden="true"
                        className={`h-1 w-1 shrink-0 rounded-full ${
                          isActive ? 'bg-[var(--accent)]' : 'bg-[var(--ink-4)]/60'
                        }`}
                      />
                      <span className="truncate">{chapter.label}</span>
                    </span>
                    <span
                      className="chapter-time ml-1.5 shrink-0 text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {formatTimecode(chapter.atMs)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Filmstrip rail */}
        <div className="relative px-3 pb-3">
          <AnimatePresence>
            {showLoupe && loupeRatio !== null && (
              <motion.div
                key="filmstrip-loupe"
                aria-hidden="true"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 3 }}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { duration: 0.14, ease: [0.23, 1, 0.32, 1] }
                }
                className="filmstrip-loupe pointer-events-none absolute z-20 overflow-hidden rounded-[var(--r-xs)] bg-[var(--bg-raised)] p-0.5 shadow-[var(--rim-full),0_8px_24px_-6px_color-mix(in_srgb,var(--shadow-color)_82%,transparent)]"
                style={{
                  left: `clamp(8px, calc(${(loupeRatio * 100).toFixed(3)}% - var(--loupe-width) / 2), calc(100% - var(--loupe-width) - 8px))`,
                  transformOrigin: '50% 100%',
                }}
              >
                <img
                  src={previewFrameData?.thumbUrl}
                  alt=""
                  className="filmstrip-loupe-image aspect-[16/9] w-full rounded-[3px] object-cover"
                />
                <span
                  className="flex items-center justify-center gap-1 px-1 pt-0.5 pb-0.5 text-center text-[length:var(--t-micro)] text-[var(--ink-2)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {detentTargetMs !== null && (
                    <span className="h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
                  )}
                  <span>{formatTimecode(loupeRatio * durationMs)}</span>
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <div
            ref={railRef}
            role="slider"
            tabIndex={isDisabled ? -1 : 0}
            aria-label="Timeline playhead"
            aria-valuemin={0}
            aria-valuemax={durationMs}
            aria-valuenow={currentMs}
            aria-valuetext={formatTimecode(currentMs)}
            aria-disabled={isDisabled}
            data-forced-state={
              simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
            }
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              setHoverRatio(null);
              setHoverFrame(null);
              if (!isScrubbing) setDetentTargetMs(null);
            }}
            onKeyDown={handleKeyDown}
            className={`focus-ring group relative h-14 cursor-crosshair touch-none select-none overflow-hidden rounded-[var(--r-sm)] bg-[var(--bg-media)] shadow-[var(--rim-sunken)] ${
              engaged ? 'cursor-grabbing' : ''
            }`}
            style={{ WebkitTapHighlightColor: 'transparent' }}
          >
            {isLoading ? (
              <div className="skeleton-sweep h-full w-full bg-[var(--bg-media-raised)]" aria-busy="true" />
            ) : (
              <>
                <div className="pointer-events-none absolute inset-0 flex">
                  {frames.filter((_, index) => index % Math.ceil(frames.length / 12) === 0).map((frame) => (
                    <img
                      key={frame.index}
                      src={frame.thumbUrl}
                      alt=""
                      draggable={false}
                      className={`h-full min-w-0 flex-1 object-cover transition-opacity duration-100 ${
                        frame === activeFrame
                          ? 'opacity-100'
                          : simulateHover || engaged
                            ? 'opacity-65'
                            : 'opacity-80 group-hover:opacity-95'
                      }`}
                    />
                  ))}
                </div>

                {/* Unscrubbed veil */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0"
                  style={{
                    left: `${(ratio * 100).toFixed(3)}%`,
                    background: 'color-mix(in srgb, var(--bg-media) 40%, transparent)',
                  }}
                />

                {/* Chapter ticks */}
                {chapters.map((chapter) => {
                  const isMagnetized = detentTargetMs === chapter.atMs;
                  return (
                    <span
                      key={chapter.id}
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-0 w-px transition-colors duration-100 ${
                        isMagnetized ? 'bg-[var(--accent)]/90' : 'bg-[var(--ink-on-media)]/25'
                      }`}
                      style={{ left: `${((chapter.atMs / safeDurationMs) * 100).toFixed(3)}%` }}
                    />
                  );
                })}

                {/* Hover ghost playhead */}
                {ghostRatio !== null && !engaged && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-px bg-[var(--ink-on-media)]/35"
                    style={{ left: `${(ghostRatio * 100).toFixed(3)}%` }}
                  />
                )}

                {/* Playhead */}
                <motion.span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 z-10 w-[1.5px] bg-[var(--accent)]"
                  style={{ left: `${(ratio * 100).toFixed(3)}%` }}
                  animate={{ opacity: engaged ? 1 : 0.92 }}
                  transition={reducedMotion ? { duration: 0 } : { duration: 0.1 }}
                >
                  <span
                    className={`absolute -top-px left-1/2 -translate-x-1/2 rounded-b-[2px] bg-[var(--accent)] transition-[width,height] duration-100 ${
                      engaged ? 'h-3.5 w-2.5' : 'h-2 w-2'
                    }`}
                  />
                </motion.span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Small transport button used by the composed showcase above the scrubber. */
export function ScrubberTransport({
  playing,
  onToggle,
  reducedMotion,
}: {
  playing: boolean;
  onToggle: () => void;
  reducedMotion?: boolean;
}) {
  void reducedMotion;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={playing}
      aria-label={playing ? 'Pause' : 'Play'}
      title={playing ? 'Pause' : 'Play'}
      className="btn-quiet !h-7 !w-7 !px-0"
    >
      {playing ? <Pause size={11} weight="fill" /> : <Play size={11} weight="fill" />}
    </button>
  );
}
