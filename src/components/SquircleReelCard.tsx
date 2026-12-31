import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion, useSpring, useTransform } from 'motion/react';
import { Pause, Play } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { FILMSTRIP_DURATION_MS, REEL_PRESETS, type ReelPreset } from '../data/primitives';
import { useMachinedRim } from '../hooks/useTactilePhysics';
import type { AspectRatioMode } from '../types/studio';
import { reelPainter, type ReelScene } from '../artwork/reel';
import { formatTimecode } from './FilmstripScrubber';

export interface SquircleReelCardProps {
  preset?: ReelPreset;
  aspectRatio?: AspectRatioMode;
  stagePlaying?: boolean;
  onTogglePlay?: () => void;
  preferProcedural?: boolean;
  showCaption?: boolean;
  /** External playhead target in milliseconds (e.g. driven by FilmstripScrubber). */
  seekMs?: number;
  /** Logical timeline duration in milliseconds used to map seekMs onto media duration. */
  durationMs?: number;
  /** Emits playback progress in milliseconds while active. */
  onTimeUpdate?: (ms: number) => void;
  /** Frame chrome only. Pass "bare" when the card sits inside a larger frame. */
  variant?: 'framed' | 'bare';
  className?: string;
}

const PORTRAIT_MAX_WIDTH_PX = 296;
const ASPECT_LANDSCAPE = 16 / 9;
const ASPECT_PORTRAIT = 9 / 16;

// Share the reel's projection with the timeline, including the hover loupe.
export function makeStudyFrames(scene: ReelScene, aspectRatio: AspectRatioMode = '16:9') {
  if (typeof document === 'undefined') return [];
  const canvas = document.createElement('canvas');
  const portrait = aspectRatio === '9:16';
  canvas.width = portrait ? 108 : 192;
  canvas.height = portrait ? 192 : 108;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  const paint = reelPainter(ctx, scene);
  const count = 36;
  return Array.from({ length: count }, (_, index) => {
    // The rail only needs twelve frames. Encode the rest on first hover.
    let url: string;
    return {
      index,
      label: `Frame ${index + 1}`,
      get thumbUrl() {
        if (!url) {
          paint(index / count);
          url = canvas.toDataURL();
        }
        return url;
      },
    };
  });
}

function ProceduralLightStudyCanvas({
  scene,
  isPlaying,
  seekMs,
  durationMs = FILMSTRIP_DURATION_MS,
  onTimeUpdate,
}: {
  scene: ReelScene;
  isPlaying: boolean;
  seekMs?: number;
  durationMs?: number;
  onTimeUpdate?: (ms: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progress = useRef(0);
  const playing = useRef(isPlaying);
  const emit = useRef(onTimeUpdate);
  const lastEmit = useRef<number | undefined>(undefined);
  const invalidate = useRef(() => {});

  useEffect(() => { emit.current = onTimeUpdate; }, [onTimeUpdate]);

  useEffect(() => {
    playing.current = isPlaying;
    invalidate.current();
  }, [isPlaying]);

  // A parent echo of the time update must not reset the clock or the screen.
  useEffect(() => {
    if (seekMs === undefined || seekMs === lastEmit.current) return;
    progress.current = Math.min(1, Math.max(0, seekMs / Math.max(1, durationMs)));
    lastEmit.current = undefined;
    invalidate.current();
  }, [seekMs, durationMs]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let paint: ReturnType<typeof reelPainter> | undefined;
    let frame = 0;
    let last = 0;
    let sent = 0;

    const draw = (now: number) => {
      frame = 0;
      if (document.hidden || !paint) return;
      if (playing.current) {
        const elapsed = last ? Math.min(50, now - last) : 0;
        progress.current = (progress.current + elapsed / Math.max(1, durationMs)) % 1;
        if (emit.current && now - sent > 65) {
          sent = now;
          lastEmit.current = Math.round(progress.current * durationMs);
          emit.current(lastEmit.current);
        }
        frame = requestAnimationFrame(draw);
      }
      last = playing.current ? now : 0;
      paint(progress.current);
    };

    const wake = () => {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3, 2240 / Math.max(w, h));
      const width = Math.round(w * dpr), height = Math.round(h * dpr);
      if (paint && canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      paint = reelPainter(ctx, scene);
      // Resizing clears the backing store. Repaint before the browser composites it.
      paint(progress.current);
      if (playing.current) wake();
    };

    invalidate.current = wake;
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('resize', resize);
    return () => {
      invalidate.current = () => {};
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('resize', resize);
    };
  }, [scene, durationMs]);

  return <canvas ref={canvasRef} aria-hidden="true" className="block h-full w-full" />;
}

/**
 * The media frame. Everything that isn't the picture lives outside the
 * viewport: a hairline-thin transport appears on hover only, and the metadata
 * sits on a plinth below the frame, never over it.
 */
export function SquircleReelCard({
  preset = REEL_PRESETS[0],
  aspectRatio = '16:9',
  stagePlaying = false,
  onTogglePlay,
  preferProcedural = false,
  showCaption = true,
  seekMs,
  durationMs = FILMSTRIP_DURATION_MS,
  onTimeUpdate,
  variant = 'framed',
  className = '',
}: SquircleReelCardProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const figureRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastVideoSeekRef = useRef<number | undefined>(undefined);
  const prevAspectRef = useRef<AspectRatioMode>(aspectRatio);

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [manualPlay, setManualPlay] = useState(false);
  const [previewPaused, setPreviewPaused] = useState(false);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const [reflowingWidth, setReflowingWidth] = useState(false);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { attachRef, getRimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled || isLoading,
  });

  // Idle-halting springs for ±1.2° pointer micro-parallax and -4px hover lift
  const tiltX = useSpring(0, { stiffness: 300, damping: 28, mass: 0.6, restDelta: 0.001 });
  const tiltY = useSpring(0, { stiffness: 300, damping: 28, mass: 0.6, restDelta: 0.001 });
  const liftY = useSpring(0, { stiffness: 320, damping: 30, mass: 0.6, restDelta: 0.001 });
  const frameScale = useSpring(1, { stiffness: 420, damping: 32, mass: 0.5, restDelta: 0.0005 });

  // Idle-halting springs for smooth 16:9 <-> 9:16 bezel & viewport reflow
  const targetAspect = aspectRatio === '16:9' ? ASPECT_LANDSCAPE : ASPECT_PORTRAIT;
  const aspectSpring = useSpring(targetAspect, {
    stiffness: 340,
    damping: 34,
    mass: 0.7,
    restDelta: 0.001,
  });
  const aspectCss = useTransform(aspectSpring, (val) => `${val.toFixed(4)} / 1`);

  const widthSpring = useSpring(PORTRAIT_MAX_WIDTH_PX, {
    stiffness: 340,
    damping: 34,
    mass: 0.7,
    restDelta: 0.5,
  });
  const maxWidthCss = useTransform(widthSpring, (val) => `${Math.max(1, val).toFixed(1)}px`);

  useEffect(() => {
    setVideoDuration(null);
    setVideoFailed(false);
  }, [preset.videoSrc, preferProcedural]);

  const lifted = !isDisabled && !isLoading && (hovered || simulateHover);
  const activePress = !isDisabled && !isLoading && (pressed || simulateActive);

  useEffect(() => {
    if (reducedMotion || isDisabled || isLoading) {
      tiltX.jump(0);
      tiltY.jump(0);
      liftY.jump(0);
      frameScale.jump(1);
      return;
    }
    liftY.set(lifted ? -4 : 0);
    frameScale.set(activePress ? 0.994 : lifted ? 1.004 : 1);
  }, [reducedMotion, isDisabled, isLoading, lifted, activePress, tiltX, tiltY, liftY, frameScale]);

  useLayoutEffect(() => {
    const nextAspect = aspectRatio === '16:9' ? ASPECT_LANDSCAPE : ASPECT_PORTRAIT;
    if (prevAspectRef.current === aspectRatio) {
      aspectSpring.jump(nextAspect);
      return;
    }
    prevAspectRef.current = aspectRatio;

    if (reducedMotion) {
      aspectSpring.jump(nextAspect);
      setReflowingWidth(false);
      return;
    }

    const hostWidth = figureRef.current?.clientWidth ?? 0;
    if (hostWidth > PORTRAIT_MAX_WIDTH_PX) {
      const fromWidth =
        aspectRatio === '9:16' ? hostWidth : Math.min(hostWidth, PORTRAIT_MAX_WIDTH_PX);
      const toWidth =
        aspectRatio === '9:16' ? Math.min(hostWidth, PORTRAIT_MAX_WIDTH_PX) : hostWidth;
      widthSpring.jump(fromWidth);
      setReflowingWidth(true);
      widthSpring.set(toWidth);
    }

    aspectSpring.set(nextAspect);
  }, [aspectRatio, reducedMotion, aspectSpring, widthSpring]);

  useEffect(() => {
    if (!reflowingWidth) return;
    const unsubscribe = widthSpring.on('change', (latest) => {
      const hostWidth = figureRef.current?.clientWidth ?? 0;
      const target =
        aspectRatio === '9:16' ? Math.min(hostWidth, PORTRAIT_MAX_WIDTH_PX) : hostWidth;
      if (Math.abs(latest - target) <= 0.8 && Math.abs(widthSpring.getVelocity()) < 2) {
        setReflowingWidth(false);
      }
    });
    return unsubscribe;
  }, [reflowingWidth, aspectRatio, widthSpring]);

  const requested = stagePlaying || manualPlay;
  const previewing = !reducedMotion && !previewPaused && (hovered || simulateHover || simulateActive);
  const playing = !isDisabled && !isLoading && (requested || previewing);

  const useVideo = !preferProcedural && Boolean(preset.videoSrc) && !videoFailed;
  const videoReady = videoDuration !== null;
  const captionMs = useVideo && videoDuration !== null ? videoDuration : durationMs;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !useVideo || !videoReady) return;
    if (playing) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [playing, useVideo, videoReady]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !useVideo || !videoReady || seekMs === undefined) return;
    if (seekMs === lastVideoSeekRef.current) return;
    const mediaDur = video.duration;
    if (!Number.isFinite(mediaDur) || mediaDur <= 0) return;
    const targetSec = Math.min(mediaDur, Math.max(0, (seekMs / Math.max(1, durationMs)) * mediaDur));
    if (Math.abs(video.currentTime - targetSec) > 0.08) {
      video.currentTime = targetSec;
    }
    lastVideoSeekRef.current = seekMs;
  }, [seekMs, durationMs, useVideo, videoReady]);

  const toggle = () => {
    if (isDisabled || isLoading) return;
    setPreviewPaused(playing);
    if (!requested && previewing) return;
    if (onTogglePlay) onTogglePlay();
    else setManualPlay((prev) => !prev);
  };

  const resetParallax = () => {
    setPressed(false);
    if (reducedMotion) {
      tiltX.jump(0);
      tiltY.jump(0);
    } else {
      tiltX.set(0);
      tiltY.set(0);
    }
  };

  const framePointerProps = getRimProps({
    onPointerEnter: (event) => {
      if (!isDisabled && event.pointerType !== 'touch') {
        setPreviewPaused(false);
        setHovered(true);
      }
    },
    onPointerMove: (e) => {
      if (isDisabled || isLoading || reducedMotion) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1));
      tiltX.set(-ny * 1.2);
      tiltY.set(nx * 1.2);
    },
    onPointerDown: (e) => {
      if (isDisabled || isLoading) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      setPressed(true);
    },
    onPointerUp: () => {
      setPressed(false);
    },
    onPointerLeave: () => {
      setHovered(false);
      resetParallax();
    },
    onPointerCancel: () => {
      setHovered(false);
      resetParallax();
    },
  });

  const showTransport =
    !isDisabled &&
    !isLoading &&
    (hovered || focused || simulateHover || simulateFocus || simulateActive);

  return (
    <figure ref={figureRef} className={`group/reel m-0 flex w-full flex-col ${className}`}>
      <motion.div
        layout={reducedMotion ? false : 'position'}
        transition={
          reducedMotion ? { duration: 0 } : { layout: { type: 'spring', stiffness: 340, damping: 34 } }
        }
        className={`mx-auto flex w-full flex-col ${
          aspectRatio === '9:16' ? 'max-w-[296px]' : 'max-w-full'
        }`}
        style={reflowingWidth && !reducedMotion ? { maxWidth: maxWidthCss } : undefined}
      >
        {/* ---- The frame ------------------------------------------------- */}
        <motion.div
          ref={attachRef()}
          role="button"
          aria-pressed={playing}
          aria-disabled={isDisabled || isLoading || undefined}
          tabIndex={isDisabled || isLoading ? -1 : 0}
          aria-label={`${preset.title}, ${aspectRatio}`}
          data-state={forcedState}
          data-forced-state={
            simulateFocus
              ? 'focus-visible'
              : simulateActive
                ? 'active'
                : simulateHover
                  ? 'hover'
                  : undefined
          }
          {...framePointerProps}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          }}
          className={`machined-sheen before:z-20 focus-ring relative w-full select-none overflow-hidden bg-[var(--bg-media)] transition-shadow duration-[var(--dur-slow)] ${
            variant === 'framed'
              ? 'panel rounded-[var(--r-xl)] p-1.5'
              : 'rounded-[var(--r-xl)]'
          } ${
            isDisabled
              ? 'pointer-events-none opacity-[var(--opacity-disabled)]'
              : 'cursor-pointer'
          }`}
          style={
            reducedMotion
              ? undefined
              : {
                  transformPerspective: 1100,
                  rotateX: tiltX,
                  rotateY: tiltY,
                  y: liftY,
                  scale: frameScale,
                }
          }
        >
          {/* Viewport. Pure picture — no overlay chips, no labels. */}
          <motion.div
            className="well relative w-full overflow-hidden rounded-[var(--r-lg)]"
            style={{
              aspectRatio: reducedMotion
                ? aspectRatio === '16:9'
                  ? '16 / 9'
                  : '9 / 16'
                : aspectCss,
            }}
          >
            {isLoading ? (
              <div
                className="skeleton-sweep h-full w-full bg-[var(--bg-media)]"
                aria-busy="true"
                aria-label="Loading"
              />
            ) : (
              <>
                {(!useVideo || !videoReady) && (
                  <ProceduralLightStudyCanvas
                    scene={preset.proceduralScene}
                    isPlaying={playing}
                    seekMs={seekMs}
                    durationMs={durationMs}
                    onTimeUpdate={onTimeUpdate}
                  />
                )}
                {useVideo && preset.videoSrc && (
                  <video
                    ref={videoRef}
                    src={preset.videoSrc}
                    muted
                    loop
                    playsInline
                    preload="auto"
                    onLoadedMetadata={(e) => {
                      if (seekMs !== undefined && Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
                        e.currentTarget.currentTime = (seekMs / Math.max(1, durationMs)) * e.currentTarget.duration;
                      } else if (e.currentTarget.duration > 1.2) {
                        e.currentTarget.currentTime = 0.65;
                      }
                    }}
                    onTimeUpdate={(e) => {
                      if (!playing || !onTimeUpdate) return;
                      const dur = e.currentTarget.duration;
                      if (!Number.isFinite(dur) || dur <= 0) return;
                      const mappedMs = Math.round((e.currentTarget.currentTime / dur) * durationMs);
                      lastVideoSeekRef.current = mappedMs;
                      onTimeUpdate(mappedMs);
                    }}
                    onLoadedData={({ currentTarget }) => setVideoDuration(currentTarget.duration * 1000)}
                    onError={() => {
                      setVideoFailed(true);
                      setVideoDuration(null);
                    }}
                    className={`h-full w-full object-cover transition-opacity duration-[var(--dur-slow)] ${
                      videoReady ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}
              </>
            )}

            {/* Single hairline transport, hover-only. It fades, it never bounces. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3.5 bottom-3.5 flex items-center justify-between"
              style={{
                opacity: showTransport ? 1 : 0,
                transform:
                  reducedMotion || showTransport ? 'none' : 'translateY(4px)',
                transition: 'opacity 200ms var(--ease-out), transform 200ms var(--ease-out)',
              }}
            >
              <span className="flex size-9 items-center justify-center rounded-[var(--r-sm)] bg-[var(--media-scrim)] shadow-[var(--rim-full)] backdrop-blur-md">
                {playing ? (
                  <Pause size={15} weight="fill" className="text-[var(--ink-on-media)]/90" />
                ) : (
                  <Play size={15} weight="fill" className="text-[var(--ink-on-media)]/90" />
                )}
              </span>

              <span
                className="rounded-[var(--r-xs)] bg-[var(--media-scrim)] px-2.5 py-1 text-[length:var(--t-micro)] text-[var(--ink-on-media)]/75 backdrop-blur-md"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {aspectRatio}
              </span>
            </div>
          </motion.div>
        </motion.div>

        {/* ---- Plinth: metadata below the frame, on the stage surface ----- */}
        {showCaption && (
          <figcaption className="mt-3 flex items-center justify-between gap-4 px-1">
            <p className="min-w-0 truncate text-[length:var(--t-body)] font-medium tracking-[-0.011em] text-[var(--ink-1)]">
              {preset.title}
            </p>
            <span
              className="status-label shrink-0 items-center gap-1.5 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {playing && (
                <span className="grain-dot h-1.5 w-1.5 bg-[var(--accent)]" />
              )}
              {captionMs !== null && Number.isFinite(captionMs)
                ? formatTimecode(captionMs).split('.')[0]
                : preset.durationLabel}
            </span>
          </figcaption>
        )}
      </motion.div>
    </figure>
  );
}
