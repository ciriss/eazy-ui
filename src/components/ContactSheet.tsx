// Thumbnails are a media plate: the frame viewport stays dark in both themes,
// so wash/overlay paint comes from the shared media-scrim token.
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ForcedState, useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import { Warning } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { filmstripPrint } from '../artwork/film';
import { FILMSTRIP_FRAMES } from '../data/primitives';
import { useMachinedRim } from '../hooks/useTactilePhysics';
import type { AspectRatioMode } from '../types/studio';
import { SegmentedControl } from './SegmentedControl';

export type SafeZoneProfile = 'none' | 'douyin' | 'rednote' | 'reels';

export interface ContactFrame {
  id: string;
  timecode: string;
  thumbUrl: string;
  apcaLc: number;
  deltaE: number;
  status: 'pass' | 'warn';
  note?: string;
}

const SAMPLES: (Omit<ContactFrame, 'thumbUrl'> & { index: number })[] = [
  { id: 'c0', timecode: '0:00', index: 0, apcaLc: 88, deltaE: 0.3, status: 'pass' },
  { id: 'c1', timecode: '0:01.2', index: 9, apcaLc: 84, deltaE: 0.4, status: 'pass' },
  { id: 'c2', timecode: '0:02.4', index: 19, apcaLc: 81, deltaE: 0.5, status: 'pass' },
  { id: 'c3', timecode: '0:03.6', index: 28, apcaLc: 68, deltaE: 0.6, status: 'warn', note: 'Text overlaps bottom caption area' },
  { id: 'c4', timecode: '0:04.8', index: 38, apcaLc: 86, deltaE: 0.4, status: 'pass' },
  { id: 'c5', timecode: '0:06', index: 47, apcaLc: 91, deltaE: 0.2, status: 'pass' },
];

export const DEFAULT_CONTACT_FRAMES: ContactFrame[] = SAMPLES.map(({ index, ...frame }) => ({
  ...frame,
  get thumbUrl() { return FILMSTRIP_FRAMES[index].thumbUrl; },
}));

const SAFE_ZONE_GEOMETRY: Record<
  Exclude<SafeZoneProfile, 'none'>,
  { label: string; topPct: number; bottomPct: number; rightPct: number }
> = {
  douyin: { label: 'Douyin 9:16', topPct: 12, bottomPct: 22, rightPct: 16 },
  rednote: { label: 'RedNote 9:16', topPct: 11, bottomPct: 19, rightPct: 14 },
  reels: { label: 'Reels 9:16', topPct: 13, bottomPct: 21, rightPct: 15 },
};

export interface SafeZoneOverlayProps {
  profile: SafeZoneProfile;
  /** Omits the corner label pill inside small multi-up contact sheet thumbnails. */
  compact?: boolean;
  className?: string;
}

/**
 * Hairline platform exclusion overlay for 9:16 short-form video viewports.
 * Highlights top chrome, right interaction stack and bottom caption blind spots.
 */
export function SafeZoneOverlay({
  profile,
  compact = false,
  className = '',
}: SafeZoneOverlayProps) {
  const reducedMotion = useStudioReducedMotion();
  const lastActiveProfileRef = useRef<Exclude<SafeZoneProfile, 'none'>>(
    profile !== 'none' ? profile : 'douyin',
  );

  if (profile !== 'none') {
    lastActiveProfileRef.current = profile;
  }

  const geom = SAFE_ZONE_GEOMETRY[lastActiveProfileRef.current];
  const zoneSpring = reducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 34 };

  return (
    <AnimatePresence initial={false}>
      {profile !== 'none' && (
        <motion.div
          key="safe-zone-overlay"
          aria-label={`${geom.label} safe zone guides`}
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.16, ease: [0.23, 1, 0.32, 1] }
          }
          className={`pointer-events-none absolute inset-0 z-10 overflow-hidden ${className}`}
        >
          {/* Top blind zone */}
          <motion.div
            initial={false}
            animate={{ height: `${geom.topPct}%` }}
            transition={zoneSpring}
            className="absolute inset-x-0 top-0 border-b border-dashed border-[var(--accent)]/65"
            style={{ background: 'color-mix(in srgb, var(--media-scrim) 51%, transparent)' }}
          />
          {/* Bottom caption blind zone */}
          <motion.div
            initial={false}
            animate={{ height: `${geom.bottomPct}%` }}
            transition={zoneSpring}
            className="absolute inset-x-0 bottom-0 border-t border-dashed border-[var(--accent)]/65"
            style={{ background: 'color-mix(in srgb, var(--media-scrim) 58%, transparent)' }}
          />
          {/* Right engagement stack */}
          <motion.div
            initial={false}
            animate={{
              top: `${geom.topPct}%`,
              bottom: `${geom.bottomPct}%`,
              width: `${geom.rightPct}%`,
            }}
            transition={zoneSpring}
            className="absolute right-0 border-l border-dashed border-[var(--accent)]/55"
            style={{ background: 'color-mix(in srgb, var(--media-scrim) 40%, transparent)' }}
          />
          {/* Safe content frame label (shown on full viewports only) */}
          {!compact && (
            <motion.span
              initial={false}
              animate={{ top: `${geom.topPct}%` }}
              transition={zoneSpring}
              className="absolute left-2 mt-1 rounded-[4px] bg-[var(--media-scrim)] px-1.5 py-0.5 text-[length:var(--t-micro)] uppercase tracking-[0.08em]"
              style={{
                fontFamily: 'var(--font-mono)',
                color: 'var(--accent-on-media)',
              }}
            >
              {geom.label} safe
            </motion.span>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export interface ContactSheetProps {
  frames?: ContactFrame[];
  aspectRatio?: AspectRatioMode;
  safeZone?: SafeZoneProfile;
  onSafeZoneChange?: (profile: SafeZoneProfile) => void;
  onSelectFrame?: (frame: ContactFrame) => void;
  className?: string;
}

/**
 * Optical QA contact sheet combining keyframe matrix inspection, LayoutProbe
 * contrast/delta telemetry and toggleable 9:16 platform safe-zone overlays.
 */
export function ContactSheet({
  frames: suppliedFrames,
  aspectRatio = '16:9',
  safeZone,
  onSafeZoneChange,
  onSelectFrame,
  className = '',
}: ContactSheetProps) {
  const forcedState = useForcedState();
  const frames = useMemo(() => {
    if (suppliedFrames) return suppliedFrames;
    if (aspectRatio === '16:9') return DEFAULT_CONTACT_FRAMES;
    return SAMPLES.map(({ index, ...frame }) => ({
      ...frame, thumbUrl: filmstripPrint(index / (FILMSTRIP_FRAMES.length - 1), 'portrait'),
    }));
  }, [suppliedFrames, aspectRatio]);
  const uid = useId();
  const reducedMotion = useStudioReducedMotion();
  const [selectedId, setSelectedId] = useState(frames[3]?.id ?? frames[0]?.id ?? '');
  const [internalSafeZone, setInternalSafeZone] = useState<SafeZoneProfile>('douyin');
  const gridRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled,
  });

  const activeZone = safeZone ?? internalSafeZone;
  const setZone = (next: SafeZoneProfile) => {
    if (safeZone === undefined) setInternalSafeZone(next);
    onSafeZoneChange?.(next);
  };

  const selectedFrame = useMemo(
    () => frames.find((f) => f.id === selectedId) ?? frames[0],
    [frames, selectedId],
  );

  const selectedIndex = Math.max(
    0,
    frames.findIndex((f) => f.id === selectedFrame?.id),
  );

  const warnCount = frames.filter((f) => f.status === 'warn').length;

  const resolveGridColumns = (): number => {
    const gridEl = gridRef.current;
    if (gridEl && typeof window !== 'undefined') {
      const template = window.getComputedStyle(gridEl).gridTemplateColumns;
      if (template && template !== 'none') {
        const tracks = template.trim().split(/\s+/).length;
        if (tracks > 0) return tracks;
      }
      return window.innerWidth >= 640 ? 3 : 2;
    }
    return 3;
  };

  const handleCardKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (isDisabled || isLoading) return;
    const count = frames.length;
    if (count === 0) return;

    const cols = resolveGridColumns();
    let nextIdx: number | null = null;

    if (e.key === 'ArrowRight') {
      nextIdx = (index + 1) % count;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (index - 1 + count) % count;
    } else if (e.key === 'ArrowDown') {
      if (index + cols < count) {
        nextIdx = index + cols;
      } else {
        nextIdx = Math.min(count - 1, index % cols);
      }
    } else if (e.key === 'ArrowUp') {
      if (index - cols >= 0) {
        nextIdx = index - cols;
      } else {
        const col = index % cols;
        const lastRowStart = Math.floor((count - 1) / cols) * cols;
        const candidate = lastRowStart + col;
        nextIdx = candidate < count ? candidate : Math.max(0, candidate - cols);
      }
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = count - 1;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      const nextFrame = frames[nextIdx];
      if (nextFrame) {
        setSelectedId(nextFrame.id);
        onSelectFrame?.(nextFrame);
        cardRefs.current[nextIdx]?.focus();
      }
    }
  };

  return (
    <div
      data-state={forcedState}
      className={`frame w-full ${aspectRatio === '9:16' ? 'max-w-[510px]' : 'max-w-[660px]'} rounded-[var(--r-lg)] p-1 transition-opacity ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      } ${className}`}
    >
      <div
        ref={rimRef}
        {...rimProps}
        className="machined-sheen overflow-hidden rounded-[var(--r-md)] bg-[var(--bg-panel)]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--line)] px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
              Keyframes
            </span>
            {warnCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--bg-sunken)] px-1.5 py-0.5 text-[length:var(--t-micro)] text-[var(--accent-ink)] shadow-[var(--rim-sunken)]">
                <Warning size={10} weight="bold" />
                {warnCount} {warnCount === 1 ? 'issue' : 'issues'}
              </span>
            )}
          </div>

          <ForcedState state={isDisabled ? 'disabled' : isLoading ? 'loading' : 'default'}>
          <SegmentedControl<SafeZoneProfile>
            ariaLabel="Safe zone overlay profile"
            size="sm"
            value={activeZone}
            onChange={setZone}
            options={[
              { value: 'none', label: 'Off' },
              { value: 'douyin', label: 'Douyin' },
              { value: 'rednote', label: 'RedNote' },
              { value: 'reels', label: 'Reels' },
            ]}
          />
          </ForcedState>
        </div>

        {/* 6-frame matrix */}
        <div
          ref={gridRef}
          role="group"
          aria-label="Keyframes"
          className="grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-3"
        >
          {frames.map((frame, index) => {
            const selected = frame.id === selectedFrame?.id;
            const showHover = simulateHover && index === (selectedIndex + 1) % Math.max(1, frames.length);
            const showFocus = simulateFocus && selected;
            const showActive = simulateActive && selected;

            return (
              <button
                key={frame.id}
                ref={(el) => {
                  cardRefs.current[index] = el;
                }}
                type="button"
                disabled={isDisabled || isLoading}
                tabIndex={isDisabled || isLoading ? -1 : selected ? 0 : -1}
                onClick={() => {
                  setSelectedId(frame.id);
                  onSelectFrame?.(frame);
                }}
                onKeyDown={(e) => handleCardKeyDown(e, index)}
                aria-pressed={selected}
                data-forced-state={
                  showFocus ? 'focus-visible' : showActive ? 'active' : undefined
                }
                className={`tactile-press focus-ring group relative flex flex-col overflow-hidden rounded-[var(--r-sm)] bg-[var(--bg-surface)] p-1 text-left transition-colors ${
                  showHover
                    ? 'bg-[var(--bg-raised)] shadow-[var(--rim-full)]'
                    : 'shadow-[var(--rim-full)] hover:bg-[var(--bg-raised)]/70'
                }`}
              >
                {selected && (
                  <motion.span
                    aria-hidden="true"
                    layoutId={`contact-selection-bezel-${uid}`}
                    className="pointer-events-none absolute inset-0 z-20 rounded-[var(--r-sm)]"
                    style={{
                      boxShadow: 'inset 0 0 0 2px var(--accent), 0 0 0 2px var(--accent-tint)',
                    }}
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 460, damping: 36 }
                    }
                  />
                )}

                <div
                  className={`relative w-full overflow-hidden rounded-[var(--r-xs)] bg-[var(--bg-media)] ${
                    aspectRatio === '9:16' ? 'aspect-[9/16]' : 'aspect-[16/9]'
                  }`}
                >
                  {isLoading ? (
                    <div className="skeleton-sweep h-full w-full bg-[var(--bg-media-raised)]" aria-busy="true" />
                  ) : (
                    <>
                      <img
                        src={frame.thumbUrl}
                        alt={`Frame at ${frame.timecode}`}
                        draggable={false}
                        className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-[var(--dur-slow)] group-hover:scale-105"
                      />
                      <SafeZoneOverlay profile={activeZone} compact />
                    </>
                  )}
                </div>

                <div
                  className="mt-1.5 flex items-center justify-between gap-1 px-1 pb-0.5 text-[length:var(--t-micro)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  <span className="tabular-nums text-[var(--ink-2)]">{frame.timecode}</span>
                  {frame.status === 'warn' && (
                    <span
                      aria-label="Issue detected"
                      className="grain-dot size-2 bg-[var(--warning)]"
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected frame note footer */}
        {selectedFrame?.note ? (
          <div className="flex items-center gap-2 border-t border-[var(--line)] bg-[var(--bg-panel)]/55 px-4 py-2 text-[length:var(--t-micro)]">
            <span
              className="shrink-0 tabular-nums text-[var(--ink-3)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {selectedFrame.timecode}
            </span>
            <span aria-hidden="true" className="text-[var(--ink-4)]">
              ·
            </span>
            <span
              className={`truncate ${
                selectedFrame.status === 'warn' ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-3)]'
              }`}
            >
              {selectedFrame.note}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
