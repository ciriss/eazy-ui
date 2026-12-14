import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import subPulse from '../assets/sub-pulse.mp3';
import { useForcedState } from '../context/ForcedStateContext';
import {
  Pause,
  Play,
  SpeakerHigh,
  SpeakerSlash,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

export interface AudioTrackMeta {
  name: string;
  src?: string | Blob;
  bpm?: number;
  lufs?: number;
  durationSec: number;
  /** Normalized amplitudes for the waveform. */
  peaks?: number[];
}

const EMPTY_WAVEFORM = Array<number>(48).fill(0.12);

export const DEFAULT_AUDIO_TRACK: AudioTrackMeta = {
  name: 'Sub-Pulse Beat',
  src: subPulse,
  bpm: 120,
  lufs: -19.5,
  durationSec: 6,
  // Normalized RMS of the bundled loop, one bar per sixteenth note.
  peaks: [
    0.63, 0.51, 0.62, 0.70, 0.61, 0.45, 0.34, 0.34, 0.97, 0.31, 0.27, 0.48, 0.66, 0.71, 0.33, 0.18,
    0.63, 0.54, 0.62, 0.72, 0.62, 0.39, 0.36, 0.35, 0.74, 0.35, 0.27, 0.48, 0.67, 0.74, 0.34, 0.06,
    0.63, 0.52, 0.63, 0.68, 0.59, 0.43, 0.26, 0.34, 1.00, 0.30, 0.24, 0.48, 0.67, 0.72, 0.34, 0.06,
  ],
};

export interface AudioTrackChipProps {
  track?: AudioTrackMeta;
  onReplaceFile?: (file: File) => void | Promise<void>;
  onRemove?: () => void;
  onSeekSec?: (sec: number) => void;
  className?: string;
}

function fmtSec(sec: number): string {
  const safe = Math.round(Math.max(0, sec) * 10) / 10;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

/** Waveform scrubbing is available even for a metadata-only track. */
export function AudioTrackChip({
  track = DEFAULT_AUDIO_TRACK,
  onReplaceFile,
  onRemove,
  onSeekSec,
  className = '',
}: AudioTrackChipProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const fileRef = useRef<HTMLInputElement>(null);
  const waveRef = useRef<HTMLDivElement>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muteEnabled, setMuted] = useState(false);
  const muted = !!track.src && muteEnabled;
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState('');
  const start = track === DEFAULT_AUDIO_TRACK ? 2.2 : 0;
  const [currentSec, setCurrentSec] = useState(start);
  const [dragging, setDragging] = useState(false);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading' || replacing;
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { attachRef, rimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled || isLoading,
  });

  const peaks = track.peaks ?? EMPTY_WAVEFORM;
  const beats = track.bpm ? track.bpm * track.durationSec / 60 : 0;
  const barsPerMeasure = beats > 0 ? Math.max(1, Math.round(4 * peaks.length / beats)) : 0;
  const safeDuration = Math.max(0.1, track.durationSec);
  const ratio = Math.min(1, Math.max(0, currentSec / safeDuration));
  const engaged = dragging || simulateActive;
  const effectiveHoverRatio = hoverRatio ?? (simulateHover ? 0.62 : null);
  const hoverBarFloat =
    effectiveHoverRatio !== null ? effectiveHoverRatio * Math.max(1, peaks.length - 1) : null;

  useEffect(() => {
    setCurrentSec(start);
    setPlaying(false);
    setError('');
    const player = audioRef.current;
    const source = track.src;
    if (!player || !source) return;
    const url = typeof source === 'string' ? source : URL.createObjectURL(source);
    player.src = url;
    return () => {
      if (!player.paused) player.pause();
      player.removeAttribute('src');
      if (typeof source !== 'string') URL.revokeObjectURL(url);
    };
  }, [track.src, start]);

  useEffect(() => {
    const player = audioRef.current;
    if (isLoading || isDisabled) {
      if (player && !player.paused) player.pause();
      setDragging(false);
      setHoverRatio(null);
      return;
    }
    if (!player || !playing || reducedMotion) return;
    const tick = () => {
      setCurrentSec(Math.min(track.durationSec, player.currentTime));
      frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, isDisabled, isLoading, reducedMotion, track.durationSec]);

  const togglePlayback = async () => {
    const player = audioRef.current;
    if (!player) return;
    if (!player.paused) {
      player.pause();
      return;
    }
    setError('');
    try {
      player.currentTime = currentSec >= track.durationSec ? 0 : currentSec;
      await player.play();
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      setError('Unable to play this track.');
    }
  };

  const commitSeekSec = (rawSec: number) => {
    const clamped = Math.min(
      track.durationSec,
      Math.max(0, Number(rawSec.toFixed(2))),
    );
    if (audioRef.current?.readyState) audioRef.current.currentTime = clamped;
    setCurrentSec(clamped);
    onSeekSec?.(clamped);
  };

  const ratioFromClientX = (clientX: number): number | null => {
    const el = waveRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const padPx = parseFloat(getComputedStyle(el).paddingLeft) || 9.375;
    const usableWidth = Math.max(1, rect.width - padPx * 2);
    return Math.min(1, Math.max(0, (clientX - (rect.left + padPx)) / usableWidth));
  };

  const handleWaveMove = (e: PointerEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading || !e.isPrimary) return;
    const r = ratioFromClientX(e.clientX);
    if (r === null) return;
    if (e.pointerType !== 'touch') setHoverRatio(r);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) commitSeekSec(r * track.durationSec);
  };

  const handleWaveDown = (e: PointerEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading || !e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    handleWaveMove(e);
  };

  const handleWaveKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled || isLoading || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 1.0 : 0.25;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      commitSeekSec(currentSec + step);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      commitSeekSec(currentSec - step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      commitSeekSec(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      commitSeekSec(track.durationSec);
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onReplaceFile || isDisabled || isLoading) return;
    setReplacing(true);
    setError('');
    try {
      await onReplaceFile(file);
    } catch {
      setError('Cannot read this audio file.');
    } finally {
      setReplacing(false);
    }
  };

  return (
    <div
      ref={attachRef()}
      data-state={forcedState}
      {...rimProps}
      className={`track-panel machined-sheen panel w-full max-w-[580px] overflow-hidden rounded-[var(--r-lg)] p-4 transition-opacity ${
        isDisabled ? 'pointer-events-none opacity-40' : ''
      } ${className}`}
      style={simulateHover ? { boxShadow: 'var(--rim-full), var(--shadow-3)' } : undefined}
    >
      {track.src && (
        <audio
          ref={audioRef}
          preload="none"
          muted={muted}
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={({ currentTarget }) => {
            if (currentTarget.readyState) setCurrentSec(Math.min(track.durationSec, currentTarget.currentTime));
          }}
          onError={() => {
            setPlaying(false);
            setError('Unable to play this track.');
          }}
        />
      )}
      {onReplaceFile && (
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
          onChange={handleFile}
          hidden
        />
      )}

      {/* Top row: transport + track meta + actions */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex min-w-0 items-center gap-3">
          {track.src && (
            <button
              type="button"
              disabled={isDisabled || isLoading}
              onClick={togglePlayback}
              aria-pressed={playing}
              aria-label={playing ? 'Pause soundtrack preview' : 'Play soundtrack preview'}
              data-forced-state={
                simulateActive ? 'active' : undefined
              }
              className="track-art tactile-press focus-ring shrink-0"
            >
              {playing ? <Pause size={17} weight="fill" /> : <Play size={17} weight="fill" />}
            </button>
          )}

          <div className="min-w-0">
            <p title={track.name} className="truncate text-[length:var(--t-body)] font-semibold tracking-[-0.025em] text-[var(--ink-1)]">
              {track.name}
            </p>
            {(track.bpm != null || track.lufs != null) && (
              <p className="mt-0.5 truncate text-[length:var(--t-meta)] text-[var(--ink-3)]">
                {track.bpm != null && `${track.bpm} BPM`}
                {track.lufs != null && (
                  <span className={track.bpm != null ? 'track-level' : undefined}>
                    {track.bpm != null && ' · '}{track.lufs} LUFS
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 pointer-coarse:gap-0">
          {track.src && (
            <button
              type="button"
              disabled={isDisabled || isLoading}
              onClick={() => setMuted(!muted)}
              aria-pressed={muted}
              aria-label={muted ? 'Unmute audio track' : 'Mute audio track'}
              title={muted ? 'Unmute' : 'Mute'}
              className="btn-quiet !h-8 !w-8 !px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            >
              {muted ? <SpeakerSlash size={14} /> : <SpeakerHigh size={14} />}
            </button>
          )}

          {onReplaceFile && (
            <button
              type="button"
              disabled={isDisabled || isLoading}
              onClick={() => fileRef.current?.click()}
              aria-label="Replace soundtrack file"
              title="Replace BGM"
              className="btn-quiet !h-8 !w-8 !px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            >
              <UploadSimple size={14} />
            </button>
          )}

          {onRemove && (
            <button
              type="button"
              disabled={isDisabled || isLoading}
              onClick={onRemove}
              aria-label="Remove soundtrack"
              title="Remove BGM"
              className="btn-quiet !h-8 !w-8 !px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            >
              <Trash size={14} />
            </button>
          )}
        </div>
      </div>

      {error && <p role="alert" className="mt-2 text-[length:var(--t-meta)] text-[var(--danger-ink)]">{error}</p>}
      <div className="mt-3">
        {isLoading ? (
          <div
            className="skeleton-sweep well h-16 w-full rounded-[var(--r-sm)]"
            aria-busy="true"
            aria-label="Analyzing audio beat grid"
          />
        ) : (
          <div
            ref={waveRef}
            role="slider"
            tabIndex={isDisabled ? -1 : 0}
            aria-label="Audio beat timeline"
            aria-valuemin={0}
            aria-valuemax={Math.round(track.durationSec * 100)}
            aria-valuenow={Math.round(currentSec * 100)}
            aria-valuetext={fmtSec(currentSec)}
            aria-disabled={isDisabled}
            data-forced-state={
              simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
            }
            onPointerEnter={handleWaveMove}
            onPointerDown={handleWaveDown}
            onPointerMove={handleWaveMove}
            onLostPointerCapture={() => setDragging(false)}
            onPointerLeave={() => setHoverRatio(null)}
            onKeyDown={handleWaveKeyDown}
            className={`track-wave focus-ring relative flex h-16 cursor-ew-resize touch-pan-y touch-pinch-zoom select-none items-center gap-[3px] overflow-hidden rounded-[var(--r-sm)] px-2.5 ${
              engaged ? 'cursor-grabbing' : ''
            }`}
          >
            {peaks.map((amp, idx) => {
              const barPos = idx / Math.max(1, peaks.length - 1);
              const passed = barPos <= ratio;
              const isDownbeat = barsPerMeasure > 0 && idx % barsPerMeasure === 0;
              const dist = hoverBarFloat !== null ? Math.abs(idx - hoverBarFloat) : Infinity;
              const proximity = dist < 2.1 ? Math.pow(1 - dist / 2.1, 1.45) : 0;

              const barBg = muted
                ? 'var(--ink-4)'
                : passed
                  ? `color-mix(in oklab, var(--viz-2) ${Math.round(100 * barPos)}%, var(--viz-5))`
                  : proximity > 0.02 ? 'var(--ink-2)' : 'var(--ink-4)';

              const barScaleY =
                !reducedMotion && !muted && proximity > 0.02
                  ? 1 + proximity * (passed ? 0.1 : 0.14)
                  : 1;

              return (
                <div
                  key={idx}
                  className="relative flex h-full flex-1 flex-col items-center justify-center"
                >
                  {isDownbeat && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 size-[3px] rounded-full bg-[var(--ink-4)]/70"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className="w-full max-w-[5px] rounded-full transition-[background-color,transform,opacity] duration-100"
                    style={{
                      height: `${Math.max(3, Math.round(amp * 40))}px`,
                      background: barBg,
                      opacity: muted ? 0.35 : passed ? 1 : 0.42 + proximity * 0.5,
                      transform: barScaleY !== 1 ? `scaleY(${barScaleY.toFixed(3)})` : undefined,
                    }}
                  />
                </div>
              );
            })}

            {/* Hover ghost seek needle */}
            {effectiveHoverRatio !== null && !engaged && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-1.5 w-px -translate-x-1/2 bg-[var(--ink-2)]/42"
                style={{
                  left: `calc(0.625rem + (100% - 1.25rem) * ${effectiveHoverRatio.toFixed(4)})`,
                }}
              />
            )}

            {/* Playhead needle */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-1 -translate-x-1/2 bg-[var(--ink-1)] transition-[width] duration-100 ${
                engaged ? 'w-[2px]' : 'w-[1.5px]'
              }`}
              style={{
                left: `calc(0.625rem + (100% - 1.25rem) * ${ratio.toFixed(4)})`,
              }}
            >
              {engaged && (
                <span className="absolute -top-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[var(--accent)]" />
              )}
            </span>
          </div>
        )}
      </div>
      <div className="mt-1.5 flex justify-between px-1 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]" aria-hidden="true">
        <span>{fmtSec(currentSec)}</span>
        <span>{fmtSec(track.durationSec)}</span>
      </div>
    </div>
  );
}
