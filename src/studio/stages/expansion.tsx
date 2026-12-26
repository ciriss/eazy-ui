import { useMemo, useState } from 'react';
import { Tray } from '@phosphor-icons/react';
import type { StageRendererMap, StageRendererProps } from './types';
import { Surface } from './Surface';
import { SearchField } from '../../components/SearchField';
import { TextArea } from '../../components/TextArea';
import { DatePicker } from '../../components/DatePicker';
import { Heatmap, type HeatmapCell } from '../../components/Heatmap';
import { Sparkline } from '../../components/Sparkline';
import { SuggestionRow } from '../../components/SuggestionRow';
import { CitationChip } from '../../components/CitationChip';
import { AttachmentTray, type AttachmentItem } from '../../components/AttachmentTray';
import { VoiceMeter } from '../../components/VoiceMeter';
import { Stepper } from '../../components/Stepper';
import { Drawer } from '../../components/Drawer';
import { MemoryNote } from '../../components/MemoryNote';
import { TokenMeter } from '../../components/TokenMeter';
import { EmptyState } from '../../components/EmptyState';
import { SelectList } from '../../components/SelectList';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TactileButton } from '../../components/TactileButton';

type GroupId =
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

const HEATMAP_CELLS: HeatmapCell[] = Array.from({ length: 84 }, (_, index) => {
  const day = Date.UTC(2026, 2, 2) + index * 86400000;
  const wave = (index * 7 + 3) % 11;
  return { date: new Date(day).toISOString().slice(0, 10), value: wave === 0 ? 0 : wave };
});

const SPARK_VALUES = [12, 18, 15, 22, 19, 27, 24, 31, 28, 34];
const SPARK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];

const SUGGESTIONS = [
  { id: 'tighten', label: 'Tighten the opening' },
  { id: 'sources', label: 'List the sources' },
  { id: 'shorter', label: 'Make it shorter' },
];

const ATTACHMENTS: AttachmentItem[] = [
  { id: 'brief', name: 'brief.md', detail: '12 KB', kind: 'file' },
  { id: 'cover', name: 'cover.png', detail: '240 KB', kind: 'image' },
];

const STEPS = [
  { id: 'brief', label: 'Read the brief', description: 'Collect the constraints.' },
  { id: 'draft', label: 'Draft the page', description: 'Write the first pass.' },
  { id: 'review', label: 'Review the draft', description: 'Check claims and sources.' },
];

const QUEUE = [
  { id: 'rotate', title: 'Rotate the signing key', description: 'Waiting on approval', meta: '2 min' },
  { id: 'publish', title: 'Publish the pricing page', description: 'Draft ready', meta: '8 min' },
  { id: 'archive', title: 'Archive last quarter', description: 'Blocked on export', meta: '14 min' },
];

function SearchStage() {
  const [query, setQuery] = useState('signing key');
  return (
    <Surface>
      <SearchField label="Find a run" value={query} onChange={setQuery} onSubmit={() => {}} />
    </Surface>
  );
}

function HeatmapStage() {
  const [day, setDay] = useState(HEATMAP_CELLS[10].date);
  return <div className="w-full max-w-[520px]"><Heatmap label="Daily runs" cells={HEATMAP_CELLS} value={day} onChange={setDay} /></div>;
}

function SparkStage() {
  const [index, setIndex] = useState(SPARK_VALUES.length - 1);
  return <div className="w-full max-w-[420px]"><Sparkline label="First-token latency" values={SPARK_VALUES} labels={SPARK_LABELS} value={index} onChange={setIndex} /></div>;
}

function AttachmentStage() {
  const [items, setItems] = useState(ATTACHMENTS);
  return <div className="w-full max-w-[420px]"><AttachmentTray label="Attachments" items={items} onRemove={id => setItems(current => current.filter(item => item.id !== id))} /></div>;
}

function VoiceStage({ preview }: StageRendererProps) {
  const [state, setState] = useState<'idle' | 'listening' | 'thinking'>('listening');
  return (
    <Surface width={420}>
      {!preview && (
        <div className="mb-4">
          <SegmentedControl
            ariaLabel="Voice state"
            options={[{ value: 'idle', label: 'Idle' }, { value: 'listening', label: 'Listen' }, { value: 'thinking', label: 'Think' }]}
            value={state}
            onChange={value => setState(value as typeof state)}
          />
        </div>
      )}
      <VoiceMeter label="Input level" level={state === 'listening' ? 0.72 : 0.18} state={state} />
    </Surface>
  );
}

function StepperStage() {
  const [step, setStep] = useState('draft');
  return <Surface width={420}><Stepper label="Draft steps" steps={STEPS} value={step} onChange={setStep} /></Surface>;
}

function MemoryStage() {
  const [pinned, setPinned] = useState(true);
  const [visible, setVisible] = useState(true);
  if (!visible) {
    return (
      <Surface>
        <EmptyState title="Memory dismissed" action={<TactileButton onClick={() => setVisible(true)}>Restore</TactileButton>} />
      </Surface>
    );
  }
  return (
    <Surface width={440}>
      <MemoryNote
        title="Prefers short openings"
        body="Keep the first sentence under twenty words and name the decision."
        source="Run notes · 12 Mar"
        pinned={pinned}
        onPin={() => setPinned(value => !value)}
        onDismiss={() => setVisible(false)}
      />
    </Surface>
  );
}

function SelectStage() {
  const [value, setValue] = useState<string | null>('rotate');
  const items = useMemo(() => QUEUE, []);
  return <Surface width={440}><SelectList label="Review queue" items={items} value={value} onChange={setValue} /></Surface>;
}

export const EXPANSION_STAGE_MAP: StageRendererMap<GroupId> = {
  'search-field': ({}) => <SearchStage />,
  'text-area': ({ preview }) => (
    <Surface>
      <TextArea label="Notes" defaultValue={preview ? 'Keep both keys active for one cache window.' : ''} description="Enter submits. Shift+Enter adds a line." onSubmit={() => {}} />
    </Surface>
  ),
  'date-picker': ({}) => <Surface width={380}><DatePicker defaultValue="2026-03-12" /></Surface>,
  heatmap: ({}) => <HeatmapStage />,
  sparkline: ({}) => <SparkStage />,
  'suggestion-row': ({}) => (
    <Surface width={460}>
      <SuggestionRow label="Follow up" items={SUGGESTIONS} onSelect={() => {}} />
    </Surface>
  ),
  'citation-chip': ({}) => (
    <Surface width={440}>
      <CitationChip index={1} title="Rotating a signing key" source="Runbook" snippet="Keep both keys active for one cache window." />
    </Surface>
  ),
  'attachment-tray': ({}) => <AttachmentStage />,
  'voice-meter': ({ ...props }) => <VoiceStage {...props} />,
  stepper: ({}) => <StepperStage />,
  drawer: ({}) => (
    <Surface>
      <Drawer title="Run details" trigger="Open details">
        <p className="m-0 text-[length:var(--t-small)] leading-5 text-[var(--ink-2)]">The current run is waiting on a key rotation review.</p>
      </Drawer>
    </Surface>
  ),
  'memory-note': ({}) => <MemoryStage />,
  'token-meter': ({}) => <div className="w-full max-w-[420px]"><TokenMeter label="Context budget" used={18420} limit={32000} /></div>,
  'empty-state': ({}) => (
    <Surface width={440}>
      <EmptyState title="No runs yet" description="Start a run to fill this list." icon={<Tray size={20} />} action={<TactileButton>New run</TactileButton>} />
    </Surface>
  ),
  'select-list': ({}) => <SelectStage />,
};

export function ExpansionStage({ id, ...props }: StageRendererProps & { id: string }) {
  return <>{EXPANSION_STAGE_MAP[id as GroupId](props)}</>;
}
