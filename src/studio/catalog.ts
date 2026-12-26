import { entriesForSection, SECTION_LABELS, SECTION_ORDER } from '../data/library';
import type { LibraryEntry, LibrarySection, MotionId } from '../types/library';
import type { PrimitiveId } from '../types/studio';

// Only the catalog uses this order. The registry still owns categories, keys and indices.
const COLLECTIONS = [
  {
    id: 'conversation', label: 'Chat & review',
    items: [
      'prompt-box', 'chat-stream', 'ai-answer',
      'message-actions', 'edit-review', 'model-duel',
      'prompt-library', 'model-picker', 'source-map',
      'suggestion-row', 'citation-chip', 'attachment-tray',
    ],
  },
  {
    id: 'agents', label: 'Agents & runs',
    items: [
      'agent-plan', 'approval-card', 'decision-card',
      'agent-tree', 'trace-waterfall', 'branch-map',
      'run-controls', 'thinking-trace', 'tool-call-card',
      'memory-note', 'voice-meter',
    ],
  },
  {
    id: 'charts', label: 'Charts & tables',
    items: [
      'trend-chart', 'usage-meter',
      'stat-card', 'context-window', 'data-table',
      'heatmap', 'sparkline', 'token-meter',
    ],
  },
  {
    id: 'forms', label: 'Form inputs',
    items: [
      'text-field', 'password-field', 'pin-input',
      'select-field', 'combobox', 'multi-select',
      'number-input', 'tag-input', 'switch-field',
      'file-dropzone', 'sketch-pad', 'selection-controls',
      'search-field', 'text-area',
    ],
  },
  {
    id: 'controls', label: 'Buttons & controls',
    items: [
      'tactile-button', 'copy-button', 'dialog',
      'precision-slider', 'rating', 'tooltip',
      'segmented-control', 'action-popover',
      'aspect-ratio-picker', 'stage-capsule', 'pagination',
      'stepper', 'date-picker',
    ],
  },
  {
    id: 'panels', label: 'Panels & lists',
    items: [
      'trace-sidebar', 'file-tree', 'command-palette',
      'revision-stack', 'code-block', 'accordion',
      'split-pane', 'breadcrumbs',
      'drawer', 'select-list',
    ],
  },
  {
    id: 'feedback', label: 'Status & feedback',
    items: [
      'avatar', 'badge', 'notification-stack',
      'skeleton', 'spinner', 'thinking-loader',
      'inline-alert', 'undo-toast', 'progress',
      'export-sheet', 'recovery-state', 'render-pipeline-bar',
      'empty-state',
    ],
  },
  {
    id: 'color', label: 'Color & palettes',
    items: [
      'image-palette', 'gradient-editor', 'color-picker',
      'taste-dna-card', 'tabs', 'blend-pad',
    ],
  },
  {
    id: 'timing', label: 'Audio & time',
    items: [
      'audio-track-chip', 'range-slider', 'beat-grid',
      'time-range', 'flip-clock', 'date-range-picker',
    ],
  },
  {
    id: 'media', label: 'Media previews',
    items: [
      'squircle-reel-card', 'filmstrip-scrubber',
      'contact-sheet', 'before-after-curtain',
    ],
  },
  {
    id: 'editing', label: 'Image controls',
    items: ['image-cropper', 'focal-point'],
  },
  {
    id: 'visuals', label: 'Visual effects',
    items: ['particle-text', 'ascii-orb', 'ascii-image'],
  },
] satisfies { id: string; label: string; items: PrimitiveId[] }[];

const MOTION_ORDER: MotionId[] = [
  'grid-background', 'tilt-card', 'blur-crossfade',
  'number-ticker', 'text-reveal', 'shimmer-loader',
];

interface CatalogCollection {
  id: string;
  label: string;
  entries: LibraryEntry[];
}

export interface CatalogSection {
  section: LibrarySection;
  entries: LibraryEntry[];
  groups: CatalogCollection[];
  titled: boolean;
}

function componentCollections(): CatalogCollection[] {
  const remaining = new Map(entriesForSection('components').map(entry => [entry.id, entry]));
  const groups = COLLECTIONS.map(({ id, label, items }) => {
    const entries: LibraryEntry[] = [];
    for (const item of items) {
      const entry = remaining.get(item);
      if (entry) entries.push(entry);
      remaining.delete(item);
    }
    return { id, label, entries };
  });
  // New components must remain discoverable before their placement is curated.
  if (remaining.size) groups.push({ id: 'more', label: 'More components', entries: [...remaining.values()] });
  return groups;
}

const catalog = SECTION_ORDER.map(section => {
  if (section === 'components') return { section, groups: componentCollections() };
  const entries = entriesForSection(section);
  if (section === 'motion') {
    const order = new Map<string, number>(MOTION_ORDER.map((id, i) => [id, i]));
    const rank = (entry: LibraryEntry) => order.get(entry.id) ?? order.size;
    entries.sort((a, b) => rank(a) - rank(b));
  }
  return { section, groups: [{ id: section, label: SECTION_LABELS[section], entries }] };
});

// A small result set needs neither a heading per match nor rows of isolated cards.
// Keep adjacent collections intact whenever at least two of their cards survive.
function compactGroups(groups: CatalogCollection[]) {
  const result: CatalogCollection[] = [];
  groups.forEach((group, index) => {
    const previous = result.at(-1);
    const loneTail = index === groups.length - 1 && group.entries.length === 1;
    if (previous && (previous.entries.length === 1 || loneTail)) {
      result[result.length - 1] = { ...previous, entries: [...previous.entries, ...group.entries] };
    } else {
      result.push(group);
    }
  });
  return result;
}

export function browseCatalog(filter: LibrarySection | 'all', category: string | null, query: string): CatalogSection[] {
  const needle = query.trim().toLowerCase();
  return catalog.filter(({ section }) => filter === 'all' || section === filter)
    .map(({ section, groups }) => {
      const matches = groups.map(group => {
        const matchGroup = !needle || group.label.toLowerCase() === needle;
        const entries = group.entries.filter(entry => {
          if (category && entry.category !== category) return false;
          if (matchGroup) return true;
          return `${entry.name} ${entry.summary} ${entry.category ?? ''} ${SECTION_LABELS[section]}`
            .toLowerCase().includes(needle);
        });
        return { ...group, entries };
      }).filter(group => group.entries.length);
      const titled = section === 'components' && !category && !needle;
      const entries = matches.flatMap(group => group.entries);
      return { section, entries, titled, groups: titled ? matches : compactGroups(matches) };
    }).filter(group => group.entries.length);
}
