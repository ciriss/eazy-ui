import { CATEGORY_LABELS, STUDIO_PRIMITIVES } from './primitives';
import type {
  BlockId,
  IllustrationId,
  LibraryEntry,
  LibrarySection,
  MotionId,
  ScreenId,
  SectionItemId,
  SectionItemMeta,
} from '../types/library';

export const SECTION_LABELS: Record<LibrarySection, string> = {
  components: 'Components',
  screens: 'Screens',
  blocks: 'Blocks',
  illustrations: 'Illustrations',
  motion: 'Motion',
};

export const SECTION_ORDER: LibrarySection[] = [
  'components',
  'screens',
  'blocks',
  'illustrations',
  'motion',
];

/** Component categories in navigation order (rail grouping). */
export const COMPONENT_CATEGORY_ORDER = [
  'INPUT & REASONING',
  'AGENTS & RUNS',
  'AI OUTPUT',
  'STAGE & MEDIA',
  'WORKBENCH',
  'CONTROLS',
  'CREATION STUDIO',
  'DATA & STATUS',
  'ESSENTIALS',
  'GENERAL',
  'CREATIVE',
] as const;

export const SCREEN_ITEMS: Array<SectionItemMeta<ScreenId>> = [
  {
    id: 'agent-run',
    name: 'Agent Run',
    summary:
      'One agent run on one page: the prompt, the step plan, the trace waterfall and the approval it is waiting on.',
    notes:
      'Select a plan step to inspect its trace. Approving or declining the request updates the plan, trace and run controls together. The output and its versions share one panel.',
  },
  {
    id: 'approval-inbox',
    name: 'Approval Inbox',
    summary:
      'A review queue for agent actions that need a person, sorted by risk, with the pending item opened for a decision.',
    notes:
      'Filter the queue by pending or high-risk requests. A decision updates the counts and opens the next pending request. All keeps resolved items available for review.',
  },
  {
    id: 'usage-dashboard',
    name: 'Usage Dashboard',
    summary:
      'Model usage for one project: spend by model, the daily trend and the budget line the current pace lands on.',
    notes:
      'Built from StatCard, TrendChart, UsageMeter, DataTable and ProgressBar on one deterministic billing fixture. The header range control is the single range authority (the stat cards own switches are suppressed); it drives the three stat cards, the current and previous trend, the plan meter, the model table and the month-end budget projection on the same credits-per-day pace.',
  },
];

export const BLOCK_ITEMS: Array<SectionItemMeta<BlockId>> = [
  {
    id: 'kpi-board',
    name: 'KPI Board',
    summary:
      'The top row of a dashboard: three stat cards with rolling numbers and a trend line that follows the selected range.',
    notes:
      'StatCard x3 plus TrendChart in a twelve column grid. One range state drives the numbers and the chart so the block can be dropped above any analytics screen.',
  },
  {
    id: 'mission-timeline',
    name: 'Mission Timeline',
    summary:
      'Every agent on one clock: one lane per agent with the work it ran, the approvals it waits on and handoffs between lanes.',
    notes:
      'A dedicated timeline block drawn from the same span fixture as TraceWaterfall. Lanes scroll horizontally on mobile; the now line is one shared marker.',
  },
  {
    id: 'agent-overview',
    name: 'Agent Overview',
    summary:
      'One agent dashboard: what it did, what it cost, how fast it answers and when it runs next, in one grid.',
    notes:
      'One range selector updates the metrics and trend. Upcoming runs show their schedule and scope inline, alongside monthly usage.',
  },
];

export const ILLUSTRATION_ITEMS: Array<SectionItemMeta<IllustrationId>> = [
  {
    id: 'agent-team',
    name: 'Agent Team',
    summary: 'A prompt typing itself, then branching into three named agents with their own tool marks.',
    notes:
      'A prompt types once and branches into three agents. Hover over a card to follow its connection.',
  },
  {
    id: 'integration-flow',
    name: 'Integration Flow',
    summary: 'Five tools connect to the analysis hub along curved paths.',
    notes:
      'Hover over a tool, tap it or use the left and right arrow keys to see which data it supplies.',
  },
  {
    id: 'layer-stack',
    name: 'Layer Stack',
    summary: 'Choose a layer to highlight its position in a five-level isometric stack.',
    notes:
      'Select a plate or its label to keep the corresponding layer highlighted. The up and down arrow keys cycle through the stack.',
  },
  {
    id: 'inspect-composer',
    name: 'Inspect Composer',
    summary:
      'Inspect the three rows of a prompt composer on a measured grid.',
    notes:
      'Move over the message, toolbar or footer to read the row height in the illustration. The up and down arrow keys cycle through the three rows.',
  },
  {
    id: 'voice-capture',
    name: 'Voice Capture',
    summary: 'A dictation panel with a running timer and a playhead crossing the waveform.',
    notes:
      'The illustration uses 54 generated bars. The playhead and the elapsed time stay in sync. Reduced motion holds both still.',
  },
  {
    id: 'model-wheel',
    name: 'Model Wheel',
    summary: 'A wheel for choosing a model by name and specialty.',
    notes:
      'Tap a model, drag the wheel or move one row at a time with the arrow keys. Home and End select the first and last models.',
  },
];

export const MOTION_ITEMS: Array<SectionItemMeta<MotionId>> = [
  {
    id: 'grid-background',
    name: 'Grid Background',
    summary: 'A fine drafting grid that drifts behind content and fades out toward the edges.',
    notes:
      'The CSS animation moves the field by two grid cells across and one down before repeating. The grid stays still when reduced motion is enabled.',
  },
  {
    id: 'number-ticker',
    name: 'Number Ticker',
    summary: 'Odometer digits that roll to their new value on mount and on every target change.',
    notes:
      'Each digit is a clipped column of numerals translated with an ease-out tween. Values stay tabular so the width never jumps.',
  },
  {
    id: 'text-reveal',
    name: 'Text Reveal',
    summary: 'A short line resolves from fine dots into solid type.',
    notes:
      'The first word appears when the text enters the viewport. Replay starts the sequence again.',
  },
  {
    id: 'shimmer-loader',
    name: 'Shimmer Loader',
    summary: 'A loading state with a steady label and three lines of shifting dots.',
    notes:
      'The lines pulse in sequence. The label stays readable and reduced motion leaves a still placeholder.',
  },
  {
    id: 'tilt-card',
    name: 'Tilt Card',
    summary: 'A printed card tilts toward the pointer and springs back on release.',
    notes:
      'Pointer movement changes the rotation and the location of the highlight. The surface returns to its resting angle on release.',
  },
  {
    id: 'blur-crossfade',
    name: 'Blur Crossfade',
    summary: 'Content swaps through a short blur while the box eases to the size of what comes next.',
    notes:
      'Measures the incoming content with a ref before swapping, then animates the box height and a short blur out of the way. Reduced motion swaps instantly.',
  },
];

export const SECTION_ITEMS: Record<Exclude<LibrarySection, 'components'>, SectionItemMeta<SectionItemId>[]> = {
  screens: SCREEN_ITEMS,
  blocks: BLOCK_ITEMS,
  illustrations: ILLUSTRATION_ITEMS,
  motion: MOTION_ITEMS,
};

export const LIBRARY_ENTRIES: LibraryEntry[] = [
  ...STUDIO_PRIMITIVES.map((primitive) => ({
    id: primitive.id,
    name: primitive.name,
    section: 'components' as const,
    category: CATEGORY_LABELS[primitive.category],
    summary: primitive.summary,
    notes: null,
    keys: primitive.keys ?? null,
  })),
  ...SECTION_ORDER.filter((section): section is Exclude<LibrarySection, 'components'> => section !== 'components').flatMap(
    (section) =>
      SECTION_ITEMS[section].map((item) => ({
        id: item.id,
        name: item.name,
        section,
        category: null,
        summary: item.summary,
        notes: item.notes,
        keys: null,
      })),
  ),
];

export function entriesForSection(section: LibrarySection): LibraryEntry[] {
  return LIBRARY_ENTRIES.filter((entry) => entry.section === section);
}

export function findLibraryEntry(section: LibrarySection, id: string): LibraryEntry | undefined {
  return LIBRARY_ENTRIES.find((entry) => entry.section === section && entry.id === id);
}

export function isSectionItemId(section: LibrarySection, id: string): id is SectionItemId {
  if (section === 'components') return false;
  return SECTION_ITEMS[section].some((item) => item.id === id);
}

export const LIBRARY_SECTION_COUNTS: Record<LibrarySection, number> = {
  components: STUDIO_PRIMITIVES.length,
  screens: SCREEN_ITEMS.length,
  blocks: BLOCK_ITEMS.length,
  illustrations: ILLUSTRATION_ITEMS.length,
  motion: MOTION_ITEMS.length,
};

export const LIBRARY_TOTAL = LIBRARY_ENTRIES.length;
