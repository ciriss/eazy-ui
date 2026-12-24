import type { PrimitiveMetaSeed } from '../../types/studio';

/**
 * Registry seeds for the AI-native expansion. The Studio derives their display
 * index from registry order, so this array is the single source of ordering.
 * Summaries state what the primitive is and what it does; no marketing.
 */
export const NEW_PRIMITIVE_META: PrimitiveMetaSeed[] = [
  // ---- AGENTS & RUNS ------------------------------------------------------
  {
    id: 'approval-card',
    name: 'ApprovalCard',
    category: 'AGENTS & RUNS',
    summary:
      'Review a proposed action before an agent runs it.',
    available: true,
    keys: '⌘↵ approve',
  },
  {
    id: 'tool-call-card',
    name: 'ToolCallCard',
    category: 'AGENTS & RUNS',
    summary:
      'One agent tool call in a line: live timer, status and summary, folding open to arguments and result.',
    available: true,
    keys: '↵ expand',
  },
  {
    id: 'agent-plan',
    name: 'AgentPlan',
    category: 'AGENTS & RUNS',
    summary:
      'An agent step-by-step plan to review: rename, reorder and remove steps, then watch each one run with a timer.',
    available: true,
    keys: 'alt ↑ ↓ reorder',
  },
  {
    id: 'run-controls',
    name: 'RunControls',
    category: 'AGENTS & RUNS',
    summary:
      'The controls for a running agent in one bar: stop, resume, retry, steer and what is queued next.',
    available: true,
    keys: 'esc stop',
  },
  {
    id: 'decision-card',
    name: 'DecisionCard',
    category: 'AGENTS & RUNS',
    summary:
      'A question an agent asks above the composer: numbered options, approve or decline, and room for your own answer.',
    available: true,
    keys: '1-9 choose',
  },
  {
    id: 'agent-tree',
    name: 'AgentTree',
    category: 'AGENTS & RUNS',
    summary:
      'Who started whom: an orchestrator and its sub-agents as a tree with status, cost and folded branches.',
    available: true,
    keys: '↵ select',
  },
  {
    id: 'trace-waterfall',
    name: 'TraceWaterfall',
    category: 'AGENTS & RUNS',
    summary:
      'An agent run as a timeline: every model, tool and sub-agent span with its cost, and the slowest call marked.',
    available: true,
    keys: '← → scrub',
  },
  {
    id: 'context-window',
    name: 'ContextWindow',
    category: 'AGENTS & RUNS',
    summary:
      'What fills the model context as a field of cells: hover a part to read it, remove files, then compact.',
    available: true,
    keys: '↵ inspect',
  },
  {
    id: 'message-actions',
    name: 'MessageActions',
    category: 'AGENTS & RUNS',
    summary:
      'Copy, version navigation, feedback and optional local read aloud.',
    available: true,
    keys: 'esc release',
  },
  {
    id: 'model-picker',
    name: 'ModelPicker',
    category: 'AGENTS & RUNS',
    summary:
      'A model menu for a chat: speed, quality and cost per model, extended thinking, first-token time and price.',
    available: true,
    keys: '↑ ↓ browse',
  },

  // ---- AI OUTPUT ----------------------------------------------------------
  {
    id: 'ai-answer',
    name: 'AIAnswer',
    category: 'AI OUTPUT',
    summary:
      'A streamed answer with source cards, citation chips that preview their source, copy, regenerate and follow-ups.',
    available: true,
    keys: '↵ open source',
  },
  {
    id: 'thinking-loader',
    name: 'ThinkingLoader',
    category: 'AI OUTPUT',
    summary:
      'Pixel indicator and phase label that settle into a check when the response is ready.',
    available: true,
    keys: 'space advance',
  },
  {
    id: 'prompt-library',
    name: 'PromptLibrary',
    category: 'AI OUTPUT',
    summary:
      'Saved prompt templates with variables: type into the sentence and watch the finished prompt assemble below.',
    available: true,
    keys: '⇥ next variable',
  },
  {
    id: 'source-map',
    name: 'SourceMap',
    category: 'AI OUTPUT',
    summary:
      'Fields an agent pulled from a document, each with a line to the words it came from and a Not in input state.',
    available: true,
    keys: '↵ trace',
  },

  // ---- DATA & STATUS ------------------------------------------------------
  {
    id: 'stat-card',
    name: 'StatCard',
    category: 'DATA & STATUS',
    summary:
      'One number with its label, the change against last period and room for a sparkline underneath.',
    available: true,
    keys: '← → range',
  },
  {
    id: 'trend-chart',
    name: 'TrendChart',
    category: 'DATA & STATUS',
    summary:
      'Switch between line, area and bar charts. Hover or use the arrow keys to compare periods.',
    available: true,
    keys: '← → point',
  },
  {
    id: 'usage-meter',
    name: 'UsageMeter',
    category: 'DATA & STATUS',
    summary:
      'Check plan usage by category, inspect daily credits and see when you’re close to a limit.',
    available: true,
    keys: '← → category',
  },
  {
    id: 'notification-stack',
    name: 'NotificationStack',
    category: 'DATA & STATUS',
    summary: 'Notice cards stacked behind each other; dismiss the front one to reveal the next.',
    available: true,
    keys: 'esc dismiss',
  },

  // ---- ESSENTIALS ---------------------------------------------------------
  {
    id: 'badge',
    name: 'Badge',
    category: 'ESSENTIALS',
    summary:
      'A small status label that carries the color: soft tones, a leading dot or icon and a square count up to 99 plus.',
    available: true,
  },
  {
    id: 'avatar',
    name: 'Avatar',
    category: 'ESSENTIALS',
    summary:
      'A person, workspace or agent mark: initials on a soft tone, a status dot and an overlapping group ending in +N.',
    available: true,
  },
  {
    id: 'number-input',
    name: 'NumberInput',
    category: 'ESSENTIALS',
    summary:
      'A field for one number: minus and plus that repeat while held, arrow keys, min, max, step and a unit.',
    available: true,
    keys: '↑ ↓ step',
  },
  {
    id: 'tag-input',
    name: 'TagInput',
    category: 'ESSENTIALS',
    summary:
      'Several values in one field as chips: paste a list, duplicates flash, Backspace edits and arrows move.',
    available: true,
    keys: '↵ add',
  },
  {
    id: 'skeleton',
    name: 'Skeleton',
    category: 'ESSENTIALS',
    summary:
      'Sized placeholders with a quiet pulse and optional delay.',
    available: true,
  },
  {
    id: 'spinner',
    name: 'Spinner',
    category: 'ESSENTIALS',
    summary:
      'A small turning ring of grains for work that runs now: discrete marks in the text color, any size, announced only when labeled.',
    available: true,
  },

  // ---- CREATIVE
  {
    id: 'ascii-orb',
    name: 'AsciiOrb',
    category: 'CREATIVE',
    summary: 'A cloud of fine particles that changes shape with each voice state.',
    available: true,
  },
  {
    id: 'particle-text',
    name: 'ParticleText',
    category: 'CREATIVE',
    summary: 'Tiny squares scatter and settle into the letters of a word.',
    available: true,
  },
  {
    id: 'ascii-image',
    name: 'AsciiImage',
    category: 'CREATIVE',
    summary: 'Convert an image to selectable ASCII text with a halftone preview at high densities.',
    available: true,
  },
  {
    id: 'blend-pad',
    name: 'BlendPad',
    category: 'CREATIVE',
    summary: 'Blend four inputs on a two-dimensional pad and read their individual weights.',
    available: true,
    keys: '← ↑ ↓ → mix',
  },
  {
    id: 'beat-grid',
    name: 'BeatGrid',
    category: 'CREATIVE',
    summary: 'Program a repeating rhythm and play it with synthesized percussion.',
    available: true,
    keys: 'space toggle',
  },
  {
    id: 'edit-review',
    name: 'EditReview',
    category: 'CREATIVE',
    summary: 'Review suggested edits in context and accept, reject or undo each change.',
    available: true,
    keys: '↵ review',
  },
  {
    id: 'branch-map',
    name: 'BranchMap',
    category: 'CREATIVE',
    summary: 'Explore alternate replies and trace the path back through a conversation.',
    available: true,
    keys: '← ↑ ↓ → move',
  },
  {
    id: 'model-duel',
    name: 'ModelDuel',
    category: 'CREATIVE',
    summary: 'Compare two answers side by side and reveal their sources after choosing.',
    available: true,
    keys: '↵ choose',
  },

  {
    id: 'ascii-wave',
    name: 'AsciiWave',
    category: 'CREATIVE',
    summary: 'Fine particles trace a wave as it curls and breaks.',
    available: true,
  },
  {
    id: 'aurora-veil',
    name: 'AuroraVeil',
    category: 'CREATIVE',
    summary: 'Overlapping blue folds that shift with a touch or pointer.',
    available: true,
  },
  {
    id: 'contour-field',
    name: 'ContourField',
    category: 'CREATIVE',
    summary: 'A landscape of shifting contours that rises under the pointer.',
    available: true,
  },
  {
    id: 'lens-text',
    name: 'LensText',
    category: 'CREATIVE',
    summary: 'Magnify a word through a moving glass lens.',
    available: true,
  },

  {
    id: 'depth-gallery',
    name: 'DepthGallery',
    category: 'CREATIVE',
    summary: 'Browse a curved stack of images with a swipe or the arrow keys.',
    available: true,
    keys: '← → browse',
  },
  {
    id: 'foil-card',
    name: 'FoilCard',
    category: 'CREATIVE',
    summary: 'Flip a light-catching pass to read the details on the back.',
    available: true,
    keys: '↵ flip',
  },
  {
    id: 'flip-clock',
    name: 'FlipClock',
    category: 'CREATIVE',
    summary: 'A split-flap clock with separate leaves for each digit.',
    available: true,
  },

  // ---- GENERAL
  {
    id: 'combobox',
    name: 'Combobox',
    category: 'GENERAL',
    summary: 'Search a list and choose one option without leaving the field.',
    available: true,
    keys: '↑ ↓ navigate',
  },
  {
    id: 'date-range-picker',
    name: 'DateRangePicker',
    category: 'GENERAL',
    summary: 'Pick a start and end date on a keyboard-accessible calendar.',
    available: true,
    keys: '← ↑ ↓ → date',
  },
  {
    id: 'file-dropzone',
    name: 'FileDropzone',
    category: 'GENERAL',
    summary: 'Drop or browse for a local file, check its type and size, then clear or replace it.',
    available: true,
    keys: '↵ browse',
  },
  {
    id: 'pin-input',
    name: 'PinInput',
    category: 'GENERAL',
    summary: 'Enter or paste a verification code into a single field with separate digits.',
    available: true,
    keys: '← → move',
  },
  {
    id: 'breadcrumbs',
    name: 'Breadcrumbs',
    category: 'GENERAL',
    summary: 'Navigate a path with the middle folders collapsed into a menu.',
    available: true,
    keys: '↵ open',
  },
  {
    id: 'color-picker',
    name: 'ColorPicker',
    category: 'GENERAL',
    summary: 'Choose a hue, adjust saturation and brightness, or enter a hexadecimal color.',
    available: true,
    keys: '↑ ↓ adjust',
  },
  {
    id: 'range-slider',
    name: 'RangeSlider',
    category: 'GENERAL',
    summary: 'Set lower and upper bounds over a distribution.',
    available: true,
    keys: '← → adjust',
  },
  {
    id: 'dialog',
    name: 'Dialog',
    category: 'GENERAL',
    summary: 'Open a modal with a title, arbitrary content and focus return on close.',
    available: true,
    keys: 'esc close',
  },
  {
    id: 'image-cropper',
    name: 'ImageCropper',
    category: 'GENERAL',
    summary: 'Crop a square image with pan and zoom. Read the result in source pixels.',
    available: true,
    keys: '↑ ↓ ← → pan',
  },
  {
    id: 'time-range',
    name: 'TimeRange',
    category: 'GENERAL',
    summary: 'Set a start and end time and see the duration across midnight.',
    available: true,
  },
  {
    id: 'file-tree',
    name: 'FileTree',
    category: 'GENERAL',
    summary: 'Browse folders and select a file from a keyboard-accessible tree.',
    available: true,
    keys: '↑ ↓ ← → browse',
  },
  {
    id: 'multi-select',
    name: 'MultiSelect',
    category: 'GENERAL',
    summary: 'Filter a list and check multiple options without losing hidden selections.',
    available: true,
    keys: 'space toggle',
  },
  {
    id: 'split-pane',
    name: 'SplitPane',
    category: 'GENERAL',
    summary: 'Resize two adjacent views by dragging the divider or using the keyboard.',
    available: true,
    keys: '← → resize',
  },
  {
    id: 'password-field',
    name: 'PasswordField',
    category: 'GENERAL',
    summary: 'Reveal a password while editing. Leaving the field masks it again.',
    available: true,
  },
  {
    id: 'code-block',
    name: 'CodeBlock',
    category: 'GENERAL',
    summary: 'Read and copy plain code with its original spacing and line breaks.',
    available: true,
  },
  {
    id: 'rating',
    name: 'Rating',
    category: 'GENERAL',
    summary: 'Choose a score from one to five with a pointer or arrow keys.',
    available: true,
    keys: '← → rate',
  },
  {
    id: 'halftone-sky',
    name: 'HalftoneSky',
    category: 'CREATIVE',
    summary: 'Billows of light drawn with a single dot screen.',
    available: true,
  },
  {
    id: 'image-palette',
    name: 'ImagePalette',
    category: 'CREATION STUDIO',
    summary: 'Pick a representative color from an image and copy its hex value.',
    available: true,
    keys: 'Tab · Enter pick',
  },
  {
    id: 'gradient-editor',
    name: 'GradientEditor',
    category: 'CREATION STUDIO',
    summary: 'Edit angle and colors, then copy the CSS gradient.',
    available: true,
    keys: '← → rotate',
  },
  {
    id: 'focal-point',
    name: 'FocalPoint',
    category: 'CREATION STUDIO',
    summary: 'Choose the part of an image that should stay in view when cropped.',
    available: true,
    keys: '↑ ↓ ← → move',
  },
  {
    id: 'aspect-ratio-picker',
    name: 'AspectRatioPicker',
    category: 'CONTROLS',
    summary: 'Choose a frame by its proportions.',
    available: true,
    keys: '← → choose',
  },
  {
    id: 'sketch-pad',
    name: 'SketchPad',
    category: 'CREATION STUDIO',
    summary: 'Sketch a path with a pointer or keyboard, then undo individual strokes.',
    available: true,
    keys: 'Space draw · Esc cancel',
  },
  {
    id: 'copy-button',
    name: 'CopyButton',
    category: 'GENERAL',
    summary: 'Copy plain text with confirmation or failure feedback.',
    available: true,
    keys: 'Enter copy',
  },
];
