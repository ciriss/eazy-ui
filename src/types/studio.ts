export type InteractiveState =
  | 'default'
  | 'hover'
  | 'focus-visible'
  | 'active'
  | 'loading'
  | 'disabled';

/**
 * Forced interactive states exposed by the Studio toolbar, in display order.
 *
 * This is a `Record<InteractiveState, string>` on purpose: adding a member to
 * the `InteractiveState` union without adding a toolbar label is a compile
 * error, so the six-state contract cannot silently go stale.
 */
export const STATE_OPTIONS: Record<InteractiveState, string> = {
  default: 'Live',
  hover: 'Hover',
  'focus-visible': 'Focus',
  active: 'Active',
  loading: 'Loading',
  disabled: 'Disabled',
};

export type AspectRatioMode = '16:9' | '9:16';

export type StudioViewMode = 'stage' | 'spec' | 'composed';

export type PrimitiveId =
  | 'prompt-box'
  | 'thinking-trace'
  | 'chat-stream'
  | 'squircle-reel-card'
  | 'filmstrip-scrubber'
  | 'stage-capsule'
  | 'trace-sidebar'
  | 'command-palette'
  | 'tactile-button'
  | 'segmented-control'
  | 'precision-slider'
  | 'switch-field'
  | 'action-popover'
  | 'undo-toast'
  | 'render-pipeline-bar'
  | 'taste-dna-card'
  | 'revision-stack'
  | 'contact-sheet'
  | 'before-after-curtain'
  | 'audio-track-chip'
  | 'export-sheet'
  | 'recovery-state'
  | 'text-field'
  | 'select-field'
  | 'selection-controls'
  | 'tabs'
  | 'tooltip'
  | 'accordion'
  | 'data-table'
  | 'pagination'
  | 'inline-alert'
  | 'progress'
  | 'approval-card'
  | 'tool-call-card'
  | 'agent-plan'
  | 'run-controls'
  | 'decision-card'
  | 'agent-tree'
  | 'trace-waterfall'
  | 'context-window'
  | 'message-actions'
  | 'model-picker'
  | 'ai-answer'
  | 'thinking-loader'
  | 'prompt-library'
  | 'source-map'
  | 'stat-card'
  | 'trend-chart'
  | 'usage-meter'
  | 'notification-stack'
  | 'badge'
  | 'avatar'
  | 'number-input'
  | 'tag-input'
  | 'skeleton'
  | 'spinner'
  | 'ascii-orb'
  | 'particle-text'
  | 'ascii-image'
  | 'blend-pad'
  | 'beat-grid'
  | 'edit-review'
  | 'branch-map'
  | 'model-duel'
  | 'flip-clock'
  | 'combobox'
  | 'date-range-picker'
  | 'file-dropzone'
  | 'pin-input'
  | 'breadcrumbs'
  | 'color-picker'
  | 'range-slider'
  | 'dialog'
  | 'image-cropper'
  | 'time-range'
  | 'file-tree'
  | 'multi-select'
  | 'split-pane'
  | 'password-field'
  | 'code-block'
  | 'rating'
  | 'image-palette'
  | 'gradient-editor'
  | 'focal-point'
  | 'aspect-ratio-picker'
  | 'sketch-pad'
  | 'copy-button'
  | 'search-field'
  | 'text-area'
  | 'date-picker'
  | 'heatmap'
  | 'sparkline'
  | 'suggestion-row'
  | 'citation-chip'
  | 'attachment-tray'
  | 'voice-meter'
  | 'stepper'
  | 'drawer'
  | 'memory-note'
  | 'token-meter'
  | 'empty-state'
  | 'select-list';

export type PrimitiveCategory =
  | 'INPUT & REASONING'
  | 'AGENTS & RUNS'
  | 'AI OUTPUT'
  | 'STAGE & MEDIA'
  | 'WORKBENCH'
  | 'CONTROLS'
  | 'CREATION STUDIO'
  | 'DATA & STATUS'
  | 'ESSENTIALS'
  | 'GENERAL'
  | 'CREATIVE';

/**
 * The primitives added in the library expansion. Kept as its own union so the
 * registry, specs and central stage map can be built from per-group modules
 * while still type-checking exhaustively against PrimitiveId.
 */
export type NewPrimitiveId =
  | 'approval-card'
  | 'tool-call-card'
  | 'agent-plan'
  | 'run-controls'
  | 'decision-card'
  | 'agent-tree'
  | 'trace-waterfall'
  | 'context-window'
  | 'message-actions'
  | 'model-picker'
  | 'ai-answer'
  | 'thinking-loader'
  | 'prompt-library'
  | 'source-map'
  | 'stat-card'
  | 'trend-chart'
  | 'usage-meter'
  | 'notification-stack'
  | 'badge'
  | 'avatar'
  | 'number-input'
  | 'tag-input'
  | 'skeleton'
  | 'spinner'
  | 'ascii-orb'
  | 'particle-text'
  | 'ascii-image'
  | 'blend-pad'
  | 'beat-grid'
  | 'edit-review'
  | 'branch-map'
  | 'model-duel'
  | 'flip-clock'
  | 'combobox'
  | 'date-range-picker'
  | 'file-dropzone'
  | 'pin-input'
  | 'breadcrumbs'
  | 'color-picker'
  | 'range-slider'
  | 'dialog'
  | 'image-cropper'
  | 'time-range'
  | 'file-tree'
  | 'multi-select'
  | 'split-pane'
  | 'password-field'
  | 'code-block'
  | 'rating'
  | 'image-palette'
  | 'gradient-editor'
  | 'focal-point'
  | 'aspect-ratio-picker'
  | 'sketch-pad'
  | 'copy-button'
  | 'search-field'
  | 'text-area'
  | 'date-picker'
  | 'heatmap'
  | 'sparkline'
  | 'suggestion-row'
  | 'citation-chip'
  | 'attachment-tray'
  | 'voice-meter'
  | 'stepper'
  | 'drawer'
  | 'memory-note'
  | 'token-meter'
  | 'empty-state'
  | 'select-list';


/** Registry seed: the index is derived from registry order, never hand-written. */
export type PrimitiveMetaSeed = Omit<PrimitiveMeta, 'index'>;

export interface PrimitiveMeta {
  id: PrimitiveId;
  index: string;
  name: string;
  category: PrimitiveCategory;
  summary: string;
  available: boolean;
  /** One-line keyboard affordance surfaced in the studio stage ledger. */
  keys?: string;
}

export interface PropSpec {
  name: string;
  type: string;
  default?: string;
  description: string;
}

export interface PrimitiveSpec {
  props: PropSpec[];
  notes: string;
}
