import { filmstripPrint } from '../artwork/film';
import type {
  NewPrimitiveId,
  PrimitiveCategory,
  PrimitiveId,
  PrimitiveMeta,
  PrimitiveMetaSeed,
  PrimitiveSpec,
} from '../types/studio';
import prism from '../assets/prism.webp';
import monolith from '../assets/monolith.webp';
import caustic from '../assets/caustic.webp';
import type { Option } from '../types/option';
import type { AsciiOrbProps } from '../components/AsciiOrb';
import { NEW_PRIMITIVE_META } from './registry/new-primitives';
import { AGENTS_RUNS_SPECS } from './specs/agents-runs';
import { AGENT_VIEWS_SPECS } from './specs/agent-views';
import { AI_OUTPUT_SPECS } from './specs/ai-output';
import { DATA_STATUS_SPECS } from './specs/data-status';
import { ESSENTIALS_EXTRA_SPECS } from './specs/essentials-extra';
import { CREATIVE_SPECS } from './specs/creative';
import { MEDIA_TOOLS_SPECS } from './specs/media-tools';
import { GENERAL_SPECS } from './specs/general';
import { EXPANSION_SPECS } from './specs/expansion';

export const CATEGORY_LABELS: Record<PrimitiveCategory, string> = {
  'INPUT & REASONING': 'Input',
  'AGENTS & RUNS': 'Agents',
  'AI OUTPUT': 'Output',
  'STAGE & MEDIA': 'Media',
  WORKBENCH: 'Shell',
  CONTROLS: 'Controls',
  'CREATION STUDIO': 'Studio',
  'DATA & STATUS': 'Data',
  ESSENTIALS: 'Essentials',
  GENERAL: 'General',
  CREATIVE: 'Creative',
};

const BASE_META: PrimitiveMetaSeed[] = [
  {
    id: 'prompt-box',
    name: 'PromptBox',
    category: 'INPUT & REASONING',
    summary: 'Prompt composer with image attachments, style presets, and send button.',
    available: true,
    keys: '⌘↵ send',
  },
  {
    id: 'thinking-trace',
    name: 'ThinkingTrace',
    category: 'INPUT & REASONING',
    summary: 'Collapsible progress card showing generation steps and elapsed time.',
    available: true,
    keys: 'space toggle',
  },
  {
    id: 'chat-stream',
    name: 'ChatStream',
    category: 'INPUT & REASONING',
    summary: 'Clean conversation thread with inline steps and image chips.',
    available: true,
    keys: '↵ send',
  },
  {
    id: 'squircle-reel-card',
    name: 'SquircleReelCard',
    category: 'STAGE & MEDIA',
    summary: 'Framed 16:9 and 9:16 video card with hover playback.',
    available: true,
    keys: '↵ play / pause',
  },
  {
    id: 'filmstrip-scrubber',
    name: 'FilmstripScrubber',
    category: 'STAGE & MEDIA',
    summary: 'Interactive video timeline with frame preview and chapter markers.',
    available: true,
    keys: '← → step',
  },
  {
    id: 'stage-capsule',
    name: 'StageCapsule',
    category: 'STAGE & MEDIA',
    summary: 'Floating control bar for playback, aspect ratio, view, and sharing.',
    available: true,
    keys: '← →',
  },
  {
    id: 'trace-sidebar',
    name: 'TraceSidebar',
    category: 'WORKBENCH',
    summary: 'Component navigation sidebar with an active accent trace line.',
    available: true,
    keys: '[ ] cycle',
  },
  {
    id: 'command-palette',
    name: 'CommandPalette',
    category: 'WORKBENCH',
    summary: 'Keyboard-first ⌘K search menu for components, views, and actions.',
    available: true,
    keys: '⌘K open',
  },
  {
    id: 'tactile-button',
    name: 'TactileButton',
    category: 'CONTROLS',
    summary: 'Buttons, icon triggers, and action groups with press feedback.',
    available: true,
    keys: '↵ activate',
  },
  {
    id: 'segmented-control',
    name: 'SegmentedControl',
    category: 'CONTROLS',
    summary: 'Recessed segmented switcher with a smooth spring indicator.',
    available: true,
    keys: '← → select',
  },
  {
    id: 'precision-slider',
    name: 'PrecisionSlider',
    category: 'CONTROLS',
    summary: 'Parameter slider with magnetic tick marks and double-click reset.',
    available: true,
    keys: '← → / R reset',
  },
  {
    id: 'switch-field',
    name: 'SwitchField',
    category: 'CONTROLS',
    summary: 'Day and night theme switch, editable project link and two preferences.',
    available: true,
    keys: 'space toggle',
  },
  {
    id: 'action-popover',
    name: 'ActionPopover',
    category: 'CONTROLS',
    summary: 'Anchored dropdown menu and confirmation dialog with keyboard navigation.',
    available: true,
    keys: '↑ ↓ / esc',
  },
  {
    id: 'undo-toast',
    name: 'UndoToast',
    category: 'CONTROLS',
    summary: 'Temporary undo notification that pauses its countdown on hover.',
    available: true,
    keys: '⌘Z undo',
  },
  {
    id: 'render-pipeline-bar',
    name: 'RenderPipelineBar',
    category: 'CREATION STUDIO',
    summary: 'Four-stage video export progress bar with live elapsed time.',
    available: true,
    keys: 'space pause',
  },
  {
    id: 'taste-dna-card',
    name: 'TasteDnaCard',
    category: 'CREATION STUDIO',
    summary: 'Visual style card with color swatches, motion curve, and lock.',
    available: true,
    keys: '↵ copy',
  },
  {
    id: 'revision-stack',
    name: 'RevisionStack',
    category: 'CREATION STUDIO',
    summary: 'Version history list with timestamps and restore.',
    available: true,
    keys: '↑ ↓ / ↵',
  },
  {
    id: 'contact-sheet',
    name: 'ContactSheet',
    category: 'CREATION STUDIO',
    summary: 'Six-frame video overview with 9:16 social caption safe zones.',
    available: true,
    keys: '↵ inspect',
  },
  {
    id: 'before-after-curtain',
    name: 'BeforeAfterCurtain',
    category: 'CREATION STUDIO',
    summary: 'Draggable split-screen comparison slider for before and after views.',
    available: true,
    keys: '← → split',
  },
  {
    id: 'audio-track-chip',
    name: 'AudioTrackChip',
    category: 'CREATION STUDIO',
    summary: 'Compact audio player with interactive waveform and track replacement.',
    available: true,
    keys: '← → seek',
  },
  {
    id: 'export-sheet',
    name: 'ExportSheet',
    category: 'CREATION STUDIO',
    summary: 'Tabbed export panel for MP4 download, share link, and embed.',
    available: true,
    keys: '← → tab',
  },
  {
    id: 'recovery-state',
    name: 'RecoveryState',
    category: 'CREATION STUDIO',
    summary: 'Empty, offline, failed-render and blocked-review state cards with recovery actions.',
    available: true,
    keys: '↵ action',
  },
  {
    id: 'text-field',
    name: 'TextField',
    category: 'ESSENTIALS',
    summary: 'Labelled text input with clear action, loading, and inline validation.',
    available: true,
    keys: '⌘A select',
  },
  {
    id: 'select-field',
    name: 'SelectField',
    category: 'ESSENTIALS',
    summary: 'Native select control with consistent surfaces and accessible descriptions.',
    available: true,
    keys: '↑ ↓ select',
  },
  {
    id: 'selection-controls',
    name: 'SelectionControls',
    category: 'ESSENTIALS',
    summary: 'Checkboxes and radio groups with descriptions and indeterminate state.',
    available: true,
    keys: 'space / arrows',
  },
  {
    id: 'tabs',
    name: 'Tabs',
    category: 'ESSENTIALS',
    summary: 'Accessible tab panels with automatic activation and a spring indicator.',
    available: true,
    keys: '← → tabs',
  },
  {
    id: 'tooltip',
    name: 'Tooltip',
    category: 'ESSENTIALS',
    summary: 'Portal tooltip with focus support, collision handling, and Escape dismissal.',
    available: true,
    keys: 'focus / esc',
  },
  {
    id: 'accordion',
    name: 'Accordion',
    category: 'ESSENTIALS',
    summary: 'Single or multiple disclosure sections with full keyboard navigation.',
    available: true,
    keys: '↑ ↓ / space',
  },
  {
    id: 'data-table',
    name: 'DataTable',
    category: 'ESSENTIALS',
    summary: 'Sortable and selectable data rows with empty, loading, and paged states.',
    available: true,
    keys: '↵ sort',
  },
  {
    id: 'pagination',
    name: 'Pagination',
    category: 'ESSENTIALS',
    summary: 'Compact page navigation with adaptive ranges and connected controls.',
    available: true,
    keys: '← → pages',
  },
  {
    id: 'inline-alert',
    name: 'InlineAlert',
    category: 'ESSENTIALS',
    summary: 'Persistent semantic feedback with optional action and dismiss controls.',
    available: true,
    keys: '↵ action',
  },
  {
    id: 'progress',
    name: 'Progress',
    category: 'ESSENTIALS',
    summary: 'Determinate and indeterminate linear and circular progress indicators.',
    available: true,
    keys: '← → mode',
  },
];

/**
 * One registry in navigation order: the hand-written base, then the AI-native
 * expansion. Indices are derived here so a new primitive can never desync the
 * specimen numbering, and `available` stays part of every seed.
 */
export const STUDIO_PRIMITIVES: PrimitiveMeta[] = [...BASE_META, ...NEW_PRIMITIVE_META].map(
  (seed, position): PrimitiveMeta => ({
    ...seed,
    index: String(position + 1).padStart(2, '0'),
  }),
);

const BASE_SPECS: Record<Exclude<PrimitiveId, NewPrimitiveId>, PrimitiveSpec> = {
  'prompt-box': {
    props: [
      { name: 'initialValue', type: 'string', description: 'Prefilled scene direction.' },
      {
        name: 'initialAttachments',
        type: 'PromptAttachment[]',
        default: 'DEFAULT_PROMPT_ATTACHMENTS',
        description: 'Stacked reference frames shown in the preview tray.',
      },
      {
        name: 'onSubmit',
        type: '(payload: PromptSubmission) => void | Promise<void>',
        description: 'Dispatches the prompt; success UI waits for the returned promise.',
      },
    ],
    notes:
      'Attach up to six images. Expand the stack to remove an image. The textarea grows to 260px.',
  },
  'thinking-trace': {
    props: [
      {
        name: 'steps',
        type: 'ThinkingStepItem[]',
        default: 'DEFAULT_THINKING_STEPS',
        description: 'Ordered passes with target durations.',
      },
      { name: 'grid', type: '3 | 4', default: '3', description: 'Pixel matrix resolution.' },
      {
        name: 'pattern',
        type: "'spiral' | 'wave' | 'scan'",
        default: "'spiral'",
        description: 'Pixel wavefront traversal.',
      },
      { name: 'isStreaming', type: 'boolean', default: 'true', description: 'Runs the timer loop.' },
      { name: 'defaultExpanded', type: 'boolean', default: 'true', description: 'Initial disclosure.' },
    ],
    notes:
      'The active step follows the clock. Reduced motion keeps the matrix still and hides replay.',
  },
  'chat-stream': {
    props: [
      {
        name: 'messages',
        type: 'ChatMessage[]',
        description: 'Turn list: role, body, optional attachments and inline trace steps.',
      },
      {
        name: 'streaming',
        type: 'boolean',
        default: 'false',
        description: 'Types out the last assistant turn with a block caret.',
      },
      {
        name: 'onCopyTurn',
        type: '(message: ChatMessage) => void',
        description: 'Fires from the per-turn copy affordance.',
      },
      {
        name: 'onDispatch',
        type: '(prompt: string) => void',
        description: 'Receives the composer text; without it and without messages the turn is appended internally.',
      },
      {
        name: 'onStop',
        type: '() => void',
        description: 'Called when Stop is pressed during a streaming turn.',
      },
      {
        name: 'onRetry',
        type: '() => void',
        description: 'Shows Retry after streaming ends.',
      },
    ],
    notes:
      'Requests align right. Agent replies keep their trace steps and media chips together on the left. Enter sends a turn and Shift+Enter inserts a line break. The transcript follows growing streamed text while pinned to the latest turn, and Latest returns after scrolling away. Stop appears while a turn is streaming.',
  },
  'squircle-reel-card': {
    props: [
      { name: 'preset', type: 'ReelPreset', default: 'REEL_PRESETS[0]', description: 'Media source and metadata.' },
      {
        name: 'aspectRatio',
        type: "'16:9' | '9:16'",
        default: "'16:9'",
        description: 'Viewport ratio; the bezel reflows around it.',
      },
      { name: 'stagePlaying', type: 'boolean', default: 'false', description: 'Externally driven transport.' },
      { name: 'onTogglePlay', type: '() => void', description: 'Connects playback requests on the frame to the external transport.' },
      {
        name: 'preferProcedural',
        type: 'boolean',
        default: 'false',
        description: 'Forces the canvas light study instead of the mp4 stream.',
      },
      { name: 'showCaption', type: 'boolean', default: 'true', description: 'Plinth metadata line below the bezel.' },
      {
        name: 'seekMs',
        type: 'number',
        description: 'External playhead in milliseconds; maps onto the media duration.',
      },
      {
        name: 'durationMs',
        type: 'number',
        default: '6000',
        description: 'Logical timeline length used to map seekMs and onTimeUpdate.',
      },
      {
        name: 'onTimeUpdate',
        type: '(ms: number) => void',
        description: 'Emits playback progress in milliseconds while the card plays.',
      },
      {
        name: 'variant',
        type: "'framed' | 'bare'",
        default: "'framed'",
        description: 'Framed draws the bezel; bare drops it when the card sits inside a larger frame.',
      },
    ],
    notes:
      'Hover previews the reel. Click, Space or Enter toggles playback. With reduced motion, only explicit playback runs. The canvas also appears while the video loads or when a source fails.',
  },
  'filmstrip-scrubber': {
    props: [
      { name: 'frames', type: 'FilmstripFrame[]', description: 'Ordered keyframe thumbnails.' },
      { name: 'durationMs', type: 'number', description: 'Timeline length in milliseconds.' },
      {
        name: 'valueMs',
        type: 'number',
        description: 'Controlled playhead; omit for internal state.',
      },
      { name: 'onSeek', type: '(ms: number) => void', description: 'Fires on drag, click and key step.' },
      { name: 'chapters', type: 'ChapterAnchor[]', description: 'Hoverable chapter anchors on the rail.' },
    ],
    notes:
      'Pointer capture keeps the drag alive outside the rail. Preview snaps to the nearest keyframe and clamps at both edges so the card never leaves the panel.',
  },
  'stage-capsule': {
    props: [
      { name: 'isPlaying', type: 'boolean', description: 'Displays Pause while the preview is playing.' },
      { name: 'onTogglePlay', type: '() => void', description: 'Play or pause the preview. Omit to hide transport controls.' },
      {
        name: 'aspectRatio',
        type: "'16:9' | '9:16'",
        description: 'Active ratio; the sliding indicator animates with a shared layout id.',
      },
      {
        name: 'onAspectRatioChange',
        type: '(ratio: AspectRatioMode) => void',
        description: 'Fires when a ratio segment is pressed or scrubbed. Omit to hide the ratio selector.',
      },
      {
        name: 'viewMode',
        type: "'stage' | 'spec' | 'composed'",
        description: 'Optional presentation switch. Omit to hide the segment.',
      },
      {
        name: 'onViewModeChange',
        type: '(mode: StudioViewMode) => void',
        description: 'Optional; adding it reveals the Stage, Compose and Spec segment.',
      },
      {
        name: 'isExpandedStage',
        type: 'boolean',
        default: 'false',
        description: 'Marks the expand segment while the stage fills the viewport.',
      },
      {
        name: 'onToggleExpandedStage',
        type: '() => void',
        description: 'Optional; adding it shows the expand and restore segment.',
      },
      { name: 'onShare', type: '() => void', description: 'Overrides the default clipboard permalink.' },
      {
        name: 'instanceId',
        type: 'string',
        default: "'primary'",
        description: 'Layout id namespace so multiple capsules keep separate sliding indicators.',
      },
    ],
    notes:
      'The toolbar shows the controls supported by the current view. Arrow keys move between actions, and sharing reports success or offers a retry if the clipboard is unavailable.',
  },
  'trace-sidebar': {
    props: [
      { name: 'items', type: 'PrimitiveMeta[]', description: 'Grouped navigation entries.' },
      { name: 'activeId', type: 'PrimitiveId', description: 'Target of the accent trace.' },
      { name: 'onSelect', type: '(id: PrimitiveId) => void', description: 'Selection handler.' },
      {
        name: 'standalonePreview',
        type: 'boolean',
        default: 'false',
        description: 'Renders the rail inside a bezel for specimen display.',
      },
    ],
    notes:
      'The polyline is measured from layout, not hardcoded: the trunk starts under the active category header and corners into the item centre.',
  },
  'command-palette': {
    props: [
      { name: 'open', type: 'boolean', description: 'Visibility, animated by AnimatePresence.' },
      { name: 'onClose', type: '() => void', description: 'Escape, backdrop click or after running.' },
      { name: 'commands', type: 'PaletteCommand[]', description: 'Flat list; the palette groups by field.' },
      { name: 'onRun', type: '(command: PaletteCommand) => void', description: 'Fires on Enter.' },
    ],
    notes:
      'Search names, categories and keywords. Name abbreviations also work, such as “sqrc” for SquircleReelCard. Arrow keys wrap through results.',
  },
  'tactile-button': {
    props: [
      {
        name: 'variant',
        type: "'primary' | 'secondary' | 'quiet' | 'danger'",
        default: "'secondary'",
        description: 'Visual emphasis of the action.',
      },
      { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Control height scale.' },
      { name: 'loading', type: 'boolean', default: 'false', description: 'Overlays spinner without shifting button width.' },
      { name: 'shortcut', type: 'string', description: 'Optional inline keycap hint.' },
      { name: 'leadingIcon', type: 'ReactNode', description: 'Icon rendered before the label.' },
      { name: 'trailingIcon', type: 'ReactNode', description: 'Icon rendered after the label.' },
      {
        name: 'onAction',
        type: '() => void | Promise<unknown>',
        description: 'Sync or async action; a returned promise drives the pending then success morph.',
      },
      {
        name: 'errorLabel',
        type: 'ReactNode',
        description: 'Failure caption shown after a sync throw or rejected action.',
      },
      {
        name: 'onActionError',
        type: '(error: unknown) => void',
        description: 'Receives sync throws and async rejections from onAction.',
      },
      {
        name: 'resetAfterMs',
        type: 'number',
        default: '1800',
        description: 'Milliseconds before a resolved action resets to idle; 0 latches success.',
      },
      { name: 'iconOnly', type: 'boolean', default: 'false', description: 'Uses square sizing. Provide an accessible name for the icon.' },
    ],
    notes:
      'Use IconButton for a single symbol or TactileButtonGroup for related actions. An asynchronous action shows pending, success and error states in the same space.',
  },
  'segmented-control': {
    props: [
      { name: 'options', type: 'SegmentedOption<T>[]', description: 'Ordered choices with optional icons or accent dot.' },
      { name: 'value', type: 'T', description: 'Currently selected option value.' },
      { name: 'onChange', type: '(next: T) => void', description: 'Fires on click or roving arrow-key navigation.' },
      { name: 'size', type: "'sm' | 'md'", default: "'md'", description: 'Track density.' },
      { name: 'ariaLabel', type: 'string', description: 'Accessible name of the radio group.' },
      { name: 'mono', type: 'boolean', default: 'true', description: 'Uses the monospace face for labels.' },
      { name: 'fullWidth', type: 'boolean', default: 'false', description: 'Distributes the options across the entire track.' },
    ],
    notes:
      'Uses role="radiogroup" with ArrowLeft/ArrowRight/Home/End roving selection and a spring-driven layoutId thumb that snaps cleanly under reduced motion.',
  },
  'precision-slider': {
    props: [
      { name: 'label', type: 'string', description: 'Parameter name shown above the rail.' },
      { name: 'min / max / step', type: 'number', description: 'Numeric domain and increment.' },
      { name: 'ticks', type: 'SliderTick[]', description: 'Named ruler detents along the track.' },
      { name: 'onChange', type: '(value: number) => void', description: 'Fires on drag, click, key step or reset.' },
      {
        name: 'value',
        type: 'number',
        description: 'Controlled value; leave out to let the slider own the number.',
      },
      {
        name: 'defaultValue',
        type: 'number',
        default: 'min',
        description: 'Starting value and the reset target for double-click or R.',
      },
      {
        name: 'unit',
        type: 'string',
        default: "''",
        description: 'Suffix in the readout, tick labels and aria-valuetext.',
      },
      {
        name: 'decimals',
        type: 'number',
        description: 'Optional precision. Defaults to the precision of the range, step and current value.',
      },
    ],
    notes:
      'Select a tick to jump to it. Arrow keys move one step, Shift moves ten. Double-click the rail or press R to reset.',
  },
  'switch-field': {
    props: [
      { name: 'checked / onChange', type: 'boolean / (next: boolean) => void', description: 'ToggleSwitch state contract.' },
      { name: 'variant', type: "'standard' | 'theme'", default: "'standard'", description: 'Use the illustrated track for dark mode. Checked means night.' },
      { name: 'label / description', type: 'string', description: 'Accessible row caption and helper line.' },
      { name: 'prefix / suffix', type: 'ReactNode', description: 'Monospace adornments inside SunkenField.' },
      { name: 'clearable', type: 'boolean', default: 'false', description: 'Shows a recessed clear trigger when non-empty.' },
    ],
    notes:
      'Drag the sun or moon to preview a theme, then release to apply it. Click or press Space to toggle. The host owns the preference.',
  },
  'action-popover': {
    props: [
      { name: 'triggerLabel', type: 'string', description: 'Name of the button anchoring the menu.' },
      { name: 'iconOnly', type: 'boolean', default: 'false', description: 'Show an overflow icon and keep the label for screen readers.' },
      { name: 'items', type: 'PopoverItem[]', description: 'Menu actions with hints, shortcuts, dividers and danger tone.' },
      { name: 'onSelect', type: '(item: PopoverItem) => void', description: 'Runs on click or Enter.' },
      { name: 'ConfirmDialog.tone', type: "'neutral' | 'danger'", default: "'neutral'", description: 'Visual severity for destructive confirmation.' },
    ],
    notes:
      'Portals to document.body, measures live bounds to flip above/below viewport edges, supports ArrowUp/ArrowDown/Home/End navigation and returns focus on Escape.',
  },
  'undo-toast': {
    props: [
      { name: 'item', type: 'UndoToastItem | null', description: 'Active optimistic action inside the grace window.' },
      { name: 'onUndo', type: '(item: UndoToastItem) => void', description: 'Reverses the pending action (also bound to ⌘Z).' },
      { name: 'onExpire', type: '(item: UndoToastItem) => void', description: 'Fires when the countdown completes uncancelled.' },
      {
        name: 'onDismiss',
        type: '(item: UndoToastItem) => void',
        description: 'Called when the capsule is dismissed by button, swipe or close.',
      },
      {
        name: 'undoLabel',
        type: 'string',
        default: "'Undo'",
        description: 'Caption of the undo button.',
      },
      { name: 'enableShortcut', type: 'boolean', default: 'true', description: 'Captures global ⌘Z / Ctrl+Z outside text inputs.' },
    ],
    notes:
      'The 2px accent countdown bar pauses immediately on pointer hover or keyboard focus so creators never race a disappearing undo button.',
  },
  'render-pipeline-bar': {
    props: [
      { name: 'stages', type: 'PipelineStage[]', default: 'DEFAULT_PIPELINE_STAGES', description: 'Ordered stage checkpoints and percentage gates.' },
      { name: 'progressPct', type: 'number', description: 'Controlled 0–100 progress; omit for live studio simulation.' },
      { name: 'status', type: "'running' | 'ready' | 'failed'", description: 'Pipeline state badge and progress tint.' },
      { name: 'elapsedSec', type: 'number', description: 'Monospace elapsed wall clock in seconds.' },
      {
        name: 'onReplay',
        type: '() => void',
        description: 'Replaces the built-in replay reset when the Replay button is pressed.',
      },
    ],
    notes:
      'Unites Script, Visuals, Check and Render stages into a single hairline-divided hardware bar with non-blocking reassurance copy.',
  },
  'taste-dna-card': {
    props: [
      { name: 'profile', type: 'TasteDnaProfile', default: 'DEFAULT_TASTE_DNA', description: 'Palette swatches, style tags and motion curve.' },
      { name: 'locked', type: 'boolean', description: 'Locks visual style across edits.' },
      { name: 'onToggleLock', type: '(next: boolean) => void', description: 'Toggles style lock state.' },
      { name: 'onSelectSwatch', type: '(swatch) => void', description: 'Fires when a color swatch is copied.' },
    ],
    notes:
      'Plots the easing curve inline as SVG and copies color tokens on click.',
  },
  'revision-stack': {
    props: [
      { name: 'revisions', type: 'RevisionEntry[]', default: 'DEFAULT_REVISIONS', description: 'Ordered version history entries.' },
      { name: 'activeRev', type: 'number', description: 'Highlighted active version.' },
      { name: 'onSelect', type: '(rev: number) => void', description: 'Selects a version row.' },
      { name: 'onRestore', type: '(entry: RevisionEntry) => void', description: 'Restores an earlier version.' },
    ],
    notes:
      'Arrow keys move the highlight. Restore applies the selected revision. Controlled lists use onSelect for navigation and onRestore to apply changes.',
  },
  'contact-sheet': {
    props: [
      { name: 'frames', type: 'ContactFrame[]', default: 'DEFAULT_CONTACT_FRAMES', description: 'Sampled keyframes with layout warning flags.' },
      { name: 'aspectRatio', type: "'16:9' | '9:16'", default: "'16:9'", description: 'Thumbnail aspect framing.' },
      { name: 'safeZone', type: "'none' | 'douyin' | 'rednote' | 'reels'", default: "'douyin'", description: 'Platform caption safe-zone overlay.' },
      { name: 'onSelectFrame', type: '(frame: ContactFrame) => void', description: 'Selects a frame.' },
      {
        name: 'onSafeZoneChange',
        type: '(profile: SafeZoneProfile) => void',
        description: 'Reports the profile picked in the header switcher.',
      },
    ],
    notes:
      'Exports SafeZoneOverlay independently so any 9:16 viewport can preview social caption safe zones.',
  },
  'before-after-curtain': {
    props: [
      { name: 'beforeLabel / afterLabel', type: 'string', description: 'Corner captions for each side.' },
      { name: 'beforeContent / afterContent', type: 'ReactNode', description: 'Custom layers; defaults to wireframe vs. final render.' },
      { name: 'positionPct', type: 'number', description: 'Controlled 0–100 split percentage.' },
      { name: 'onPositionChange', type: '(pct: number) => void', description: 'Fires on drag, snap or arrow-key step.' },
    ],
    notes:
      'Uses CSS clip-path with pointer capture and role="slider" keyboard stepping (ArrowLeft/ArrowRight, Home/End).',
  },
  'audio-track-chip': {
    props: [
      { name: 'track', type: 'AudioTrackMeta', default: 'DEFAULT_AUDIO_TRACK', description: 'Track title, duration, optional audio URL or Blob (src), BPM, LUFS and waveform peaks.' },
      { name: 'onReplaceFile', type: '(file: File) => void | Promise<void>', description: 'Enables file selection. Update track after the chosen file has loaded.' },
      { name: 'onSeekSec', type: '(sec: number) => void', description: 'Fires on waveform drag or arrow stepping.' },
      { name: 'onRemove', type: '() => void', description: 'Optional track removal callback.' },
    ],
    notes:
      'Playback and mute require an audio source. The example reads replacement files locally and derives the waveform from the audio.',
  },
  'export-sheet': {
    props: [
      { name: 'projectTitle', type: 'string', description: 'Project name for export metadata.' },
      { name: 'aspectRatio', type: "'16:9' | '9:16'", default: "'16:9'", description: 'Determines output resolution and embed dimensions.' },
      { name: 'shareUrl', type: 'string', description: 'Public share URL.' },
      { name: 'onExportMp4 / onCopy', type: '(opts) => void | Promise<void> / (kind, text) => void', description: 'Export completion waits for the promise; copy callbacks run only after a confirmed clipboard write.' },
    ],
    notes:
      'Without an exporter the MP4 action is explicitly a local preview and creates no file. Clipboard success requires a confirmed browser write.',
  },
  'recovery-state': {
    props: [
      { name: 'tone', type: "'empty' | 'render-failed' | 'qa-blocked' | 'offline'", default: "'qa-blocked'", description: 'Selects icon, default copy and ARIA role.' },
      { name: 'title', type: 'string', description: "Overrides the tone's default headline." },
      { name: 'description', type: 'string', description: "Overrides the tone's default supporting line." },
      { name: 'primaryLabel', type: 'string', description: "Overrides the tone's primary action label." },
      { name: 'secondaryLabel', type: 'string', description: "Overrides the tone's secondary action label." },
      { name: 'diagnosticCode / diagnosticDetail', type: 'string', description: 'Optional error code and collapsible log.' },
      { name: 'onPrimaryAction / onSecondaryAction', type: '() => void', description: 'Primary and secondary action callbacks.' },
    ],
    notes:
      'Keeps empty and error states calm and actionable, showing diagnostic logs only when explicitly provided.',
  },
  'text-field': {
    props: [
      { name: 'label', type: 'string', description: 'Visible label associated with the native input.' },
      { name: 'description / error', type: 'string', description: 'Help text or an asserted inline validation message.' },
      { name: 'clearable / onClear', type: 'boolean / () => void', description: 'Optional clear action for controlled values.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disables the input and clear action.' },
      { name: 'leadingIcon', type: 'ReactNode', description: 'Symbol inside the leading edge of the field.' },
      { name: 'mono', type: 'boolean', description: 'Uses monospace text for code or identifiers.' },
    ],
    notes: 'Extends native input attributes, forwards its ref, preserves aria-describedby, and renders deterministic states for the Studio inspector.',
  },
  'select-field': {
    props: [
      { name: 'label', type: 'string', description: 'Visible label tied to the native select.' },
      { name: 'options', type: 'Option[]', description: 'Options with optional per-item disabled state.' },
      { name: 'value / onChange', type: 'native select props', description: 'Standard controlled or uncontrolled select behavior.' },
      { name: 'placeholder', type: 'string', description: 'Optional disabled placeholder option.' },
      { name: 'description / error', type: 'string', description: 'Associated explanatory or validation copy.' },
      { name: 'leadingIcon', type: 'ReactNode', description: 'Symbol before the selected value.' },
    ],
    notes: 'Uses a real select element so mobile pickers, keyboard search, form submission, and platform accessibility keep working.',
  },
  'selection-controls': {
    props: [
      { name: 'checked / onChange', type: 'boolean / (checked: boolean) => void', description: 'Controlled Checkbox state and change handler.' },
      { name: 'indeterminate', type: 'boolean', default: 'false', description: 'Native mixed Checkbox state.' },
      { name: 'options / value', type: 'RadioOption[] / string', description: 'RadioGroup options and selected value.' },
      { name: 'orientation', type: "'vertical' | 'horizontal'", default: "'vertical'", description: 'RadioGroup layout direction.' },
    ],
    notes: 'Native inputs retain Space toggling, radio arrow-key groups, labels, form values, and focus semantics beneath the machined indicators.',
  },
  tabs: {
    props: [
      { name: 'items', type: 'TabItem[]', description: 'Tab labels, icons, disabled states, and panel content.' },
      { name: 'value / onChange', type: 'string / (value: string) => void', description: 'Controlled active tab.' },
      { name: 'ariaLabel', type: 'string', description: 'Accessible name for the tablist.' },
    ],
    notes: 'ArrowLeft/ArrowRight, Home, and End move and activate enabled tabs. Panel transitions share the Studio reduced-motion path.',
  },
  tooltip: {
    props: [
      { name: 'content', type: 'ReactNode', description: 'Tooltip content rendered in a portal.' },
      { name: 'children', type: 'ReactElement', description: 'A single trigger element; its aria-describedby is preserved.' },
      { name: 'side', type: "'top' | 'right' | 'bottom' | 'left'", default: "'top'", description: 'Preferred side with viewport collision flipping.' },
      { name: 'delayMs', type: 'number', default: '320', description: 'Pointer hover delay; keyboard focus is immediate.' },
    ],
    notes: 'The hint stays open when the pointer enters it. Escape dismisses it without moving focus.',
  },
  accordion: {
    props: [
      { name: 'items', type: 'AccordionItem[]', description: 'Disclosure titles, descriptions, content, and disabled states.' },
      { name: 'multiple', type: 'boolean', default: 'false', description: 'Allows multiple panels to stay open.' },
      { name: 'defaultOpenIds', type: 'string[]', description: 'Panel ids expanded on first render.' },
    ],
    notes: 'Arrow keys and Home/End move between headers. Regions use aria-labelledby and height animation collapses to zero-motion under Reduced.',
  },
  'data-table': {
    props: [
      { name: 'data / columns', type: 'Row[] / Array<DataColumn<Row>>', description: 'Generic row data and typed cell/sort accessors.' },
      { name: 'selectable / selectedIds', type: 'boolean / string[]', description: 'Optional row selection with controlled support.' },
      { name: 'pageSize', type: 'number', description: 'Enables local pagination when the row count exceeds this size.' },
      { name: 'caption', type: 'string', description: 'Accessible table caption.' },
      { name: 'onSelectionChange', type: '(ids: string[]) => void', description: 'Reports the updated selection.' },
    ],
    notes: 'Sort cycles ascending, descending, then natural order. Headers expose aria-sort and horizontal overflow stays inside the table.',
  },
  pagination: {
    props: [
      { name: 'page / totalPages', type: 'number', description: 'Controlled current page and total page count.' },
      { name: 'onChange', type: '(page: number) => void', description: 'Receives a clamped valid page number.' },
      { name: 'ariaLabel', type: 'string', default: "'Pagination'", description: 'Accessible navigation label.' },
    ],
    notes: 'The range collapses to first, last, and adjacent pages with ellipsis. Previous and next use the shared press treatment. getPaginationItems is exported for testing and custom layouts.',
  },
  'inline-alert': {
    props: [
      { name: 'tone', type: "'info' | 'success' | 'warning' | 'danger'", default: "'info'", description: 'Semantic icon, color, and live-region role.' },
      { name: 'title / children', type: 'string / ReactNode', description: 'Alert heading and supporting content.' },
      { name: 'actionLabel / onAction', type: 'string / () => void', description: 'Optional inline remedy.' },
      { name: 'onDismiss', type: '() => void', description: 'Adds an accessible dismiss control.' },
    ],
    notes: 'Color is reserved for semantic status only. Warning and danger use role=alert; info and success use role=status. Status icons use the regular Phosphor weight.',
  },
  progress: {
    props: [
      { name: 'value / max', type: 'number', default: '0 / 100', description: 'Determinate progress values.' },
      { name: 'indeterminate', type: 'boolean', default: 'false', description: 'Removes value ARIA attributes and shows pending motion.' },
      { name: 'tone', type: "'neutral' | 'success' | 'danger'", default: "'neutral'", description: 'Semantic progress color.' },
      { name: 'size / strokeWidth', type: 'number', description: 'ProgressCircle dimensions.' },
    ],
    notes: 'Exports ProgressBar and ProgressCircle. The fill carries a fine grain; the circle is a ring of discrete grains rather than a continuous arc. Indeterminate motion is reduced to a static state by the shared Reduced preference.',
  },
};
const NEW_SPECS: Record<NewPrimitiveId, PrimitiveSpec> = {
  ...AGENTS_RUNS_SPECS,
  ...AGENT_VIEWS_SPECS,
  ...AI_OUTPUT_SPECS,
  ...DATA_STATUS_SPECS,
  ...ESSENTIALS_EXTRA_SPECS,
  ...MEDIA_TOOLS_SPECS,
  ...GENERAL_SPECS,
  ...CREATIVE_SPECS,
  ...EXPANSION_SPECS,
};

export const PRIMITIVE_SPECS: Record<PrimitiveId, PrimitiveSpec> = {
  ...BASE_SPECS,
  ...NEW_SPECS,
};

export const VOICE_MODES: Option<NonNullable<AsciiOrbProps['state']>>[] = [
  { value: 'idle', label: 'Idle' }, { value: 'listening', label: 'Listen' },
  { value: 'thinking', label: 'Think' }, { value: 'speaking', label: 'Speak' },
];

export interface PromptAttachment {
  id: string;
  label: string;
  resolution: string;
  previewUrl: string;
}

/** Use distinct silhouettes in the small reference tray. */
export function createKeyframeThumbnail(variant: 'prism' | 'monolith' | 'caustic'): string {
  return { prism, monolith, caustic }[variant];
}

export const SAMPLE_PROMPT_ATTACHMENTS: PromptAttachment[] = [
  {
    id: 'frame-01',
    label: 'hero-screen.png',
    resolution: '1080p',
    previewUrl: createKeyframeThumbnail('prism'),
  },
  {
    id: 'frame-02',
    label: 'feature-card.png',
    resolution: '1080p',
    previewUrl: createKeyframeThumbnail('monolith'),
  },
  {
    id: 'frame-03',
    label: 'mobile-view.png',
    resolution: '9:16',
    previewUrl: createKeyframeThumbnail('caustic'),
  },
];

export interface ThinkingStepItem {
  id: string;
  label: string;
  detail: string;
  durationMs: number;
  status: 'done' | 'running' | 'pending';
}

export const DEFAULT_THINKING_STEPS: ThinkingStepItem[] = [
  {
    id: 'parse-rig',
    label: 'Framing layout',
    detail: '',
    durationMs: 340,
    status: 'done',
  },
  {
    id: 'solve-spline',
    label: 'Building motion',
    detail: '',
    durationMs: 680,
    status: 'done',
  },
  {
    id: 'compile-shader',
    label: 'Lighting scene',
    detail: '',
    durationMs: 920,
    status: 'running',
  },
  {
    id: 'optical-qa',
    label: 'Checking layout',
    detail: '',
    durationMs: 540,
    status: 'pending',
  },
];

export interface ReelPreset {
  id: string;
  title: string;
  spec: string;
  durationLabel: string;
  videoSrc?: string;
  proceduralScene: 'obsidian-prism' | 'orbital-rings' | 'monolith-sweep';
}

export const REEL_PRESETS: ReelPreset[] = [
  {
    id: 'neural-prism',
    title: 'Glass Card Launch',
    spec: '16:9 · 16s',
    durationLabel: '00:16',
    proceduralScene: 'obsidian-prism',
  },
  {
    id: 'kinetic-transformer',
    title: 'Kinetic Product Tour',
    spec: '16:9 · 16s',
    durationLabel: '00:16',
    proceduralScene: 'orbital-rings',
  },
  {
    id: 'apollo-monolith',
    title: 'Terminal Release Clip',
    spec: '9:16 · 20s',
    durationLabel: '00:20',
    proceduralScene: 'monolith-sweep',
  },
];

/* ------------------------------------------------------------------ */
/* Chat stream demo transcript                                          */
/* ------------------------------------------------------------------ */

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  body: string;
  meta?: string;
  attachments?: PromptAttachment[];
  trace?: ThinkingStepItem[];
  streaming?: boolean;
}

export const CHAT_TRANSCRIPT: ChatMessage[] = [
  {
    id: 'm1',
    role: 'user',
    body: 'Make a 6s launch clip from these screenshots, clean dark studio look.',
    attachments: [SAMPLE_PROMPT_ATTACHMENTS[0], SAMPLE_PROMPT_ATTACHMENTS[1]],
    meta: '14:02',
  },
  {
    id: 'm2',
    role: 'assistant',
    body: 'Framed the main screen at center with a soft top light.',
    trace: DEFAULT_THINKING_STEPS,
    meta: '14:02',
  },
  {
    id: 'm3',
    role: 'user',
    body: 'Make a 9:16 version for Reels.',
    meta: '14:04',
  },
  {
    id: 'm4',
    role: 'assistant',
    body: 'Reframed to 9:16 with safe margins for captions.',
    attachments: [SAMPLE_PROMPT_ATTACHMENTS[2]],
    meta: '14:04',
  },
];

/* ------------------------------------------------------------------ */
/* Filmstrip keyframes                                                  */
/* ------------------------------------------------------------------ */

export interface FilmstripFrame {
  index: number;
  thumbUrl: string;
  label: string;
}

export interface ChapterAnchor {
  id: string;
  label: string;
  atMs: number;
}

export function createFilmstripFrame(progress: number, draft = false, square = false) {
  return filmstripPrint(progress, square ? 'square' : 'wide', draft);
}

// Delay encoding the vector frames until the contact sheet or scrubber needs them.
export const FILMSTRIP_FRAMES: FilmstripFrame[] = Array.from({ length: 48 }, (_, index) => {
  let thumbnail: string;
  return {
    index,
    get thumbUrl() { return thumbnail ??= createFilmstripFrame(index / 47); },
    label: `Frame ${String(index + 1).padStart(3, '0')}`,
  };
});

export const FILMSTRIP_CHAPTERS: ChapterAnchor[] = [
  { id: 'ch-1', label: 'Intro', atMs: 0 },
  { id: 'ch-2', label: 'Highlight', atMs: 2600 },
  { id: 'ch-3', label: 'Outro', atMs: 4600 },
];

export const FILMSTRIP_DURATION_MS = 6000;
