import { useMemo, useState } from 'react';
import { ForcedState, useForcedState } from '../context/ForcedStateContext';
import { FilmSlate } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import {
  CHAT_TRANSCRIPT,
  FILMSTRIP_DURATION_MS,
  FILMSTRIP_FRAMES,
  type ChatMessage,
} from '../data/primitives';
import type { AspectRatioMode } from '../types/studio';
import { ChatStream } from './ChatStream';
import { FilmstripScrubber, ScrubberTransport } from './FilmstripScrubber';

export interface ComposedShowcaseProps {
  aspectRatio: AspectRatioMode;
  onAspectRatioChange: (ratio: AspectRatioMode) => void;
}

export function ComposedShowcase({
  aspectRatio,
}: ComposedShowcaseProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [playheadMs, setPlayheadMs] = useState(2600);
  const [transcript, setTranscript] = useState<ChatMessage[]>(CHAT_TRANSCRIPT);

  const frames = FILMSTRIP_FRAMES;
  const frameIndex = Math.min(
    frames.length - 1,
    Math.max(0, Math.floor((playheadMs / FILMSTRIP_DURATION_MS) * frames.length)),
  );
  const preview = frames[frameIndex];
  const previewSrc = useMemo(() => preview?.thumbUrl ?? '', [preview]);

  const handleDispatch = (prompt: string) => {
    setTranscript((prev) => [
      ...prev,
      { id: `live-${Date.now()}`, role: 'user', body: prompt, meta: 'now' },
    ]);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            className="item-emblem"
            aria-hidden="true"
          >
            <FilmSlate size={20} weight="duotone" />
          </span>
          <h2 className="truncate text-[length:var(--t-body)] font-semibold tracking-tight text-[var(--ink-1)]">
            App Launch Teaser
          </h2>
          <span
            className="shrink-0 rounded-[5px] bg-[var(--bg-sunken)] px-1.5 py-0.5 text-[length:var(--t-micro)] text-[var(--ink-3)] shadow-[var(--rim-sunken)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            v4
          </span>
        </div>

        <span
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[var(--r-xs)] bg-[var(--bg-sunken)] px-2.5 text-[length:var(--t-micro)] text-[var(--ink-2)] shadow-[var(--rim-sunken)]"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          <span
            aria-hidden="true"
            className={`grain-dot h-1.5 w-1.5 ${
              playing ? 'bg-[var(--accent)]' : 'bg-[var(--ink-4)]'
            }`}
          />
          {playing ? 'Live' : 'Paused'}
        </span>
      </div>

      {/* Body */}
      <div className="compose-workspace">
        <div className="compose-chat">
          <ChatStream
            messages={transcript}
            streaming={!reducedMotion}
            onDispatch={handleDispatch}
            className="max-w-none xl:h-full"
          />
        </div>

        <div className="compose-editor">
          <div className="flex flex-col items-center gap-3">
            <ForcedState state={forcedState === 'hover' || forcedState === 'active' ? forcedState : 'default'}>
              <figure
                className="panel m-0 w-full max-w-[560px] overflow-hidden rounded-[var(--r-lg)] bg-[var(--bg-media)]"
                data-aspect={aspectRatio}
              >
                {previewSrc ? (
                  <img
                    src={previewSrc}
                    alt={preview?.label ?? 'Timeline frame'}
                    className="block aspect-video w-full object-cover"
                  />
                ) : null}
              </figure>
            </ForcedState>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <ScrubberTransport
                playing={playing}
                onToggle={() => setPlaying((prev) => !prev)}
                reducedMotion={reducedMotion}
              />
            </div>
          </div>

          <div className="shrink-0">
            <ForcedState state={forcedState === 'disabled' ? 'disabled' : 'default'}>
              <FilmstripScrubber
                frames={frames}
                valueMs={playheadMs}
                onSeek={(ms) => {
                  setPlayheadMs(ms);
                  setPlaying(false);
                }}
                durationMs={FILMSTRIP_DURATION_MS}
                className="compose-scrubber"
              />
            </ForcedState>
          </div>
        </div>
      </div>
    </div>
  );
}
