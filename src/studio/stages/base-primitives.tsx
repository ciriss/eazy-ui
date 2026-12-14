import { useState, type ReactNode } from 'react';
import { ArrowUpRight, ChartLine, ChatTeardropText, Command, FilmStrip } from '@phosphor-icons/react';
import type {
  AspectRatioMode,
  InteractiveState,
  NewPrimitiveId,
  PrimitiveId,
  StudioViewMode,
} from '../../types/studio';
import { REEL_PRESETS, STUDIO_PRIMITIVES } from '../../data/primitives';
import { ChatStream } from '../../components/ChatStream';
import { FilmstripScrubber } from '../../components/FilmstripScrubber';
import { PromptBox } from '../../components/PromptBox';
import { SegmentedControl } from '../../components/SegmentedControl';
import { SquircleReelCard } from '../../components/SquircleReelCard';
import { StageCapsule } from '../../components/StageCapsule';
import { ThinkingTrace } from '../../components/ThinkingTrace';
import { TraceSidebar } from '../../components/TraceSidebar';
import {
  ActionPopoverSpecimen,
  AudioTrackSpecimen,
  BeforeAfterSpecimen,
  ContactSheetSpecimen,
  ExportSheetSpecimen,
  PrecisionSliderSpecimen,
  RecoveryStateSpecimen,
  RenderPipelineSpecimen,
  RevisionStackSpecimen,
  SegmentedControlSpecimen,
  SwitchFieldSpecimen,
  TactileButtonSpecimen,
  TasteDnaSpecimen,
  UndoToastSpecimen,
} from '../../components/SpecimenStage';
import {
  AccordionSpecimen,
  DataTableSpecimen,
  InlineAlertSpecimen,
  PaginationSpecimen,
  ProgressSpecimen,
  SelectFieldSpecimen,
  SelectionControlsSpecimen,
  TabsSpecimen,
  TextFieldSpecimen,
  TooltipSpecimen,
} from '../../components/GeneralSpecimens';
import type { StageRenderer, StageRendererProps } from './types';

/** Labelled segmented control backed by the real spring SegmentedControl primitive. */
function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="field items-center">
      <span className="field-label">{label}</span>
      <SegmentedControl<T>
        ariaLabel={label}
        size="sm"
        value={value}
        onChange={onChange}
        options={options}
      />
    </div>
  );
}

/** Stage renderers for the 32 original primitives, extracted from the shell. */
function useExistingStageRenderers(): Record<Exclude<PrimitiveId, NewPrimitiveId>, StageRenderer> {
  const [reelIndex, setReelIndex] = useState(0);
  const [reelSource, setReelSource] = useState<'3d' | 'video'>('3d');
  const [scrubMs, setScrubMs] = useState(2600);

  return {
    'prompt-box': ({ }) => <PromptBox />,
    'thinking-trace': ({ }) => (
      <div className="w-full max-w-[640px]">
        <ThinkingTrace />
      </div>
    ),
    'chat-stream': ({ }) => (
      <div className="h-[560px] w-full max-w-[620px]">
        <ChatStream />
      </div>
    ),
    'squircle-reel-card': ({ aspectRatio, stagePlaying, onTogglePlay, preview }) => (
      <>
        <SquircleReelCard
          preset={REEL_PRESETS[reelIndex]}
          aspectRatio={aspectRatio}
          stagePlaying={stagePlaying}
          onTogglePlay={onTogglePlay}
          preferProcedural={reelSource === '3d'}
        />
        {!preview && (
          <div className="flex flex-wrap items-end justify-center gap-5">
            <Segmented
              label="Reel"
              value={reelIndex}
              onChange={(index) => setReelIndex(index)}
              options={REEL_PRESETS.map((_, index) => ({
                value: index,
                label: `0${index + 1}`,
              }))}
            />
            <Segmented<'3d' | 'video'>
              label="Source"
              value={reelSource}
              onChange={setReelSource}
              options={[{ value: '3d', label: '3D' }, { value: 'video', label: 'Video' }]}
            />
          </div>
        )}
      </>
    ),
    'filmstrip-scrubber': ({ }) => (
      <div className="w-full max-w-[660px]">
        <FilmstripScrubber valueMs={scrubMs} onSeek={setScrubMs} />
      </div>
    ),
    'stage-capsule': ({
      stagePlaying,
      aspectRatio,
      viewMode,
      onViewModeChange,
      isExpandedStage,
      onToggleExpandedStage,
    }) => (
      <StageCapsule
        isPlaying={stagePlaying}
        aspectRatio={aspectRatio}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        isExpandedStage={isExpandedStage}
        onToggleExpandedStage={onToggleExpandedStage}
      />
    ),
    'trace-sidebar': ({ onSelectPrimitive }) => (
      <TraceSidebar
        items={STUDIO_PRIMITIVES.filter(({ category }) => category === 'INPUT & REASONING' || category === 'WORKBENCH')}
        activeId="trace-sidebar"
        onSelect={onSelectPrimitive}
        standalonePreview
      />
    ),
    'command-palette': ({ onOpenPalette, onSelectPrimitive, forcedState }) => (
      <div className="panel flex w-full max-w-[420px] flex-col gap-1 rounded-[var(--r-lg)] p-2.5">
        <button
          type="button"
          onClick={onOpenPalette}
          disabled={forcedState === 'disabled' || forcedState === 'loading'}
          data-forced-state={forcedState}
          className="btn field-well tactile-press focus-ring w-full !h-12 !justify-between !px-3"
        >
          <span className="flex items-center gap-3 text-[length:var(--t-small)] font-normal text-[var(--ink-2)]">
            <Command size={19} className="text-[var(--accent-ink)]" />
            {forcedState === 'loading' ? 'Loading commands…' : 'Search commands…'}
          </span>
          <span className="flex items-center gap-1 pointer-coarse:hidden">
            <span className="kbd">⌘</span>
            <span className="kbd">K</span>
          </span>
        </button>
        <div className="my-1 border-t border-[var(--line-soft)]" />
        {([
          ['prompt-box', ChatTeardropText],
          ['filmstrip-scrubber', FilmStrip],
          ['trend-chart', ChartLine],
        ] as const).map(([id, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelectPrimitive(id)}
            disabled={forcedState === 'disabled' || forcedState === 'loading'}
            className="btn-quiet !h-10 w-full !justify-start !gap-3 !px-2.5 pointer-coarse:min-h-11"
          >
            <Icon size={17} className="text-[var(--accent-ink)]" />
            {STUDIO_PRIMITIVES.find((item) => item.id === id)?.name}
            <ArrowUpRight size={14} className="ml-auto text-[var(--ink-4)]" />
          </button>
        ))}
      </div>
    ),
    'tactile-button': ({ forcedState }) => <TactileButtonSpecimen forcedState={forcedState} />,
    'segmented-control': ({ forcedState }) => <SegmentedControlSpecimen forcedState={forcedState} />,
    'precision-slider': ({ forcedState }) => <PrecisionSliderSpecimen forcedState={forcedState} />,
    'switch-field': ({ preview }) => <SwitchFieldSpecimen preview={preview} />,
    'action-popover': ({ forcedState }) => <ActionPopoverSpecimen forcedState={forcedState} />,
    'undo-toast': ({ forcedState, preview }) => <UndoToastSpecimen forcedState={forcedState} preview={preview} />,
    'render-pipeline-bar': ({ forcedState }) => <RenderPipelineSpecimen forcedState={forcedState} />,
    'taste-dna-card': ({ forcedState }) => <TasteDnaSpecimen forcedState={forcedState} />,
    'revision-stack': ({ forcedState }) => <RevisionStackSpecimen forcedState={forcedState} />,
    'contact-sheet': ({ forcedState, aspectRatio }) => (
      <ContactSheetSpecimen aspectRatio={aspectRatio} forcedState={forcedState} />
    ),
    'before-after-curtain': ({ forcedState }) => <BeforeAfterSpecimen forcedState={forcedState} />,
    'audio-track-chip': ({ forcedState }) => <AudioTrackSpecimen forcedState={forcedState} />,
    'export-sheet': ({ forcedState, aspectRatio }) => (
      <ExportSheetSpecimen aspectRatio={aspectRatio} forcedState={forcedState} />
    ),
    'recovery-state': ({ forcedState }) => <RecoveryStateSpecimen forcedState={forcedState} />,
    'text-field': ({ forcedState }) => <TextFieldSpecimen forcedState={forcedState} />,
    'select-field': ({ forcedState }) => <SelectFieldSpecimen forcedState={forcedState} />,
    'selection-controls': ({ forcedState }) => <SelectionControlsSpecimen forcedState={forcedState} />,
    tabs: ({ forcedState }) => <TabsSpecimen forcedState={forcedState} />,
    tooltip: ({ preview, forcedState }) => <TooltipSpecimen preview={preview} forcedState={forcedState} />,
    accordion: ({ forcedState }) => <AccordionSpecimen forcedState={forcedState} />,
    'data-table': ({ forcedState }) => <DataTableSpecimen forcedState={forcedState} />,
    pagination: ({ forcedState }) => <PaginationSpecimen forcedState={forcedState} />,
    'inline-alert': ({ forcedState }) => <InlineAlertSpecimen forcedState={forcedState} />,
    progress: ({ forcedState }) => <ProgressSpecimen forcedState={forcedState} />,
  };
}

export interface BasePrimitiveStageProps {
  id: string;
  forcedState: InteractiveState;
  aspectRatio: AspectRatioMode;
  stagePlaying: boolean;
  onTogglePlay: () => void;
  viewMode: StudioViewMode;
  onViewModeChange: (next: StudioViewMode) => void;
  isExpandedStage: boolean;
  onToggleExpandedStage: () => void;
  onOpenPalette: () => void;
  onSelectPrimitive: (id: PrimitiveId) => void;
  /** Preview surfaces (library cards, spec sheets) hide demo-only controls. */
  preview?: boolean;
}

/**
 * The single renderer for every primitive's stage surface. The Studio route and
 * the library index share it, so a specimen can never drift between the two.
 */
export function BasePrimitiveStage({
  id,
  forcedState,
  aspectRatio,
  stagePlaying,
  onTogglePlay,
  viewMode,
  onViewModeChange,
  isExpandedStage,
  onToggleExpandedStage,
  onOpenPalette,
  onSelectPrimitive,
  preview = false,
}: BasePrimitiveStageProps) {
  const existingRenderers = useExistingStageRenderers();
  const renderer: StageRenderer =
    (existingRenderers as Record<string, StageRenderer | undefined>)[id] ??
    (() => null);
  const props: StageRendererProps = {
    forcedState,
    preview,
    aspectRatio,
    stagePlaying,
    onTogglePlay,
    viewMode,
    onViewModeChange,
    isExpandedStage,
    onToggleExpandedStage,
    onOpenPalette,
    onSelectPrimitive,
  };
  return <>{renderer(props) as ReactNode}</>;
}
