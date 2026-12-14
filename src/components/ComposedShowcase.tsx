import { useMemo, useState } from 'react';
import { ForcedState, useForcedState } from '../context/ForcedStateContext';
import { FilmSlate } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import {
  CHAT_TRANSCRIPT,
  FILMSTRIP_DURATION_MS,
  REEL_PRESETS,
  type ChatMessage,
} from '../data/primitives';
import type { AspectRatioMode } from '../types/studio';
import { ChatStream } from './ChatStream';
import { FilmstripScrubber, ScrubberTransport } from './FilmstripScrubber';
import { SegmentedControl } from './SegmentedControl';
import { SquircleReelCard, makeStudyFrames } from './SquircleReelCard';

export interface ComposedShowcaseProps {
  aspectRatio: AspectRatioMode;
  onAspectRatioChange: (ratio: AspectRatioMode) => void;
}

const PRESET_SLUGS = ['Prism', 'Orbit', 'Stack'];

export function ComposedShowcase({
  aspectRatio,
}: ComposedShowcaseProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [playheadMs, setPlayheadMs] = useState(2600);
  const [presetIndex, setPresetIndex] = useState(0);
  const [transcript, setTranscript] = useState<ChatMessage[]>(CHAT_TRANSCRIPT);

  const preset = REEL_PRESETS[presetIndex];
  const frames = useMemo(() => makeStudyFrames(preset.proceduralScene, aspectRatio), [preset, aspectRatio]);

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
            className={`h-1.5 w-1.5 rounded-full ${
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
              <SquircleReelCard
                preset={preset}
                preferProcedural
                aspectRatio={aspectRatio}
                stagePlaying={playing}
                onTogglePlay={() => setPlaying((previous) => !previous)}
                seekMs={playheadMs}
                durationMs={FILMSTRIP_DURATION_MS}
                onTimeUpdate={setPlayheadMs}
                className="max-w-[560px]"
                showCaption={false}
              />
            </ForcedState>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <SegmentedControl<number>
                ariaLabel="Stage reel preset"
                size="sm"
                value={presetIndex}
                onChange={setPresetIndex}
                options={REEL_PRESETS.map((_, index) => ({
                  value: index,
                  label: `0${index + 1} ${PRESET_SLUGS[index]}`,
                }))}
              />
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
                className={aspectRatio === '9:16' ? 'compose-scrubber compose-portrait' : 'compose-scrubber'}
              />
            </ForcedState>
          </div>
        </div>
      </div>
    </div>
  );
}
