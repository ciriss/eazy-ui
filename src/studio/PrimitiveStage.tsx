import { lazy, Suspense, type ComponentType } from 'react';
import type {
  AspectRatioMode,
  InteractiveState,
  NewPrimitiveId,
  PrimitiveId,
  StudioViewMode,
} from '../types/studio';
import type { StageRenderer, StageRendererProps } from './stages/types';
import { ForcedState } from '../context/ForcedStateContext';

/** Kept explicit so the base and expansion renderer contracts stay type checked. */
type ExistingStageRendererMap = Record<Exclude<PrimitiveId, NewPrimitiveId>, StageRenderer>;
type ExpansionStageRendererMap = Record<NewPrimitiveId, StageRenderer>;
type LazyStageComponent = ComponentType<StageRendererProps & { id: string }>;

const BaseStage = lazy(async () => ({
  default: (await import('./stages/base-primitives')).BasePrimitiveStage,
}));
const AgentsRunsStage = lazy(async () => ({
  default: (await import('./stages/agents-runs')).AgentsRunsPrimitiveStage,
}));
const AgentViewsStage = lazy(async () => ({
  default: (await import('./stages/agent-views')).AgentViewsPrimitiveStage,
}));
const AiOutputStage = lazy(async () => ({
  default: (await import('./stages/ai-output')).AiOutputPrimitiveStage,
}));
const DataStatusStage = lazy(async () => ({
  default: (await import('./stages/data-status')).DataStatusPrimitiveStage,
}));
const EssentialsExtraStage = lazy(async () => ({
  default: (await import('./stages/essentials-extra')).EssentialsExtraPrimitiveStage,
}));

const CreativeStage = lazy(async () => ({
  default: (await import('./stages/creative')).CreativeStage,
}));

const GeneralStage = lazy(async () => ({
  default: (await import('./stages/general')).GeneralStage,
}));

const MediaToolsStage = lazy(async () => ({
  default: (await import('./stages/media-tools')).MediaToolsStage,
}));
const ExpansionStage = lazy(async () => ({
  default: (await import('./stages/expansion')).ExpansionStage,
}));

const EXPANSION_STAGES: { [K in NewPrimitiveId]?: LazyStageComponent } = {
  'approval-card': AgentsRunsStage,
  'tool-call-card': AgentsRunsStage,
  'agent-plan': AgentsRunsStage,
  'run-controls': AgentsRunsStage,
  'decision-card': AgentsRunsStage,
  'agent-tree': AgentViewsStage,
  'trace-waterfall': AgentViewsStage,
  'context-window': AgentViewsStage,
  'message-actions': AgentViewsStage,
  'model-picker': AgentViewsStage,
  'ai-answer': AiOutputStage,
  'thinking-loader': AiOutputStage,
  'prompt-library': AiOutputStage,
  'source-map': AiOutputStage,
  'stat-card': DataStatusStage,
  'trend-chart': DataStatusStage,
  'usage-meter': DataStatusStage,
  'notification-stack': DataStatusStage,
  'badge': EssentialsExtraStage,
  'avatar': EssentialsExtraStage,
  'number-input': EssentialsExtraStage,
  'tag-input': EssentialsExtraStage,
  'skeleton': EssentialsExtraStage,
  'spinner': EssentialsExtraStage,
  'combobox': GeneralStage,
  'date-range-picker': GeneralStage,
  'file-dropzone': GeneralStage,
  'pin-input': GeneralStage,
  'breadcrumbs': GeneralStage,
  'color-picker': GeneralStage,
  'range-slider': GeneralStage,
  'dialog': GeneralStage,
  'image-cropper': GeneralStage,
  'time-range': GeneralStage,
  'file-tree': GeneralStage,
  'multi-select': GeneralStage,
  'split-pane': GeneralStage,
  'password-field': GeneralStage,
  'code-block': GeneralStage,
  'rating': GeneralStage,
  'image-palette': MediaToolsStage,
  'gradient-editor': MediaToolsStage,
  'focal-point': MediaToolsStage,
  'aspect-ratio-picker': MediaToolsStage,
  'sketch-pad': MediaToolsStage,
  'copy-button': MediaToolsStage,
  'ascii-orb': CreativeStage,
  'particle-text': CreativeStage,
  'ascii-image': CreativeStage,
  'blend-pad': CreativeStage,
  'beat-grid': CreativeStage,
  'edit-review': CreativeStage,
  'branch-map': CreativeStage,
  'model-duel': CreativeStage,
  'flip-clock': CreativeStage,
  'search-field': ExpansionStage,
  'text-area': ExpansionStage,
  'date-picker': ExpansionStage,
  heatmap: ExpansionStage,
  sparkline: ExpansionStage,
  'suggestion-row': ExpansionStage,
  'citation-chip': ExpansionStage,
  'attachment-tray': ExpansionStage,
  'voice-meter': ExpansionStage,
  stepper: ExpansionStage,
  drawer: ExpansionStage,
  'memory-note': ExpansionStage,
  'token-meter': ExpansionStage,
  'empty-state': ExpansionStage,
  'select-list': ExpansionStage,
};

export interface PrimitiveStageProps {
  id: PrimitiveId;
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

function StageLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading component stage"
      className="flex w-full max-w-[560px] flex-col gap-3 rounded-[var(--r-lg)] bg-[var(--bg-panel)] p-5 shadow-[var(--rim-full)]"
    >
      <span className="sr-only">Loading component stage</span>
      <span className="skeleton-sweep h-4 w-2/5 rounded bg-[var(--bg-raised)]" aria-hidden="true" />
      <span className="skeleton-sweep h-24 w-full rounded-[var(--r-md)] bg-[var(--bg-surface)]" aria-hidden="true" />
      <span className="skeleton-sweep h-8 w-1/2 self-end rounded bg-[var(--bg-raised)]" aria-hidden="true" />
    </div>
  );
}

/**
 * Route-level code splitting: the registry remains exhaustive, but only the
 * current stage group is downloaded. Library previews and spec canvases share
 * this boundary, so they never reintroduce an eager all-component bundle.
 */
export function PrimitiveStage(props: PrimitiveStageProps) {
  const Component = EXPANSION_STAGES[props.id as NewPrimitiveId] ?? BaseStage;
  const stageProps: StageRendererProps = {
    forcedState: props.forcedState,
    preview: props.preview ?? false,
    aspectRatio: props.aspectRatio,
    stagePlaying: props.stagePlaying,
    onTogglePlay: props.onTogglePlay,
    viewMode: props.viewMode,
    onViewModeChange: props.onViewModeChange,
    isExpandedStage: props.isExpandedStage,
    onToggleExpandedStage: props.onToggleExpandedStage,
    onOpenPalette: props.onOpenPalette,
    onSelectPrimitive: props.onSelectPrimitive,
  };

  return (
    <div className="relative my-auto flex w-full max-w-[820px] flex-col items-center gap-8">
      <Suspense fallback={<StageLoading />}>
        <ForcedState state={props.forcedState}>
          <Component {...stageProps} id={props.id} />
        </ForcedState>
      </Suspense>
    </div>
  );
}

// Keep the two exhaustive map types referenced in this route boundary as well
// as in their authored modules. A missing id remains a compile-time concern.
export type { ExistingStageRendererMap, ExpansionStageRendererMap };
