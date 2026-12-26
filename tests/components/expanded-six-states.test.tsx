// Six-state contract for the expanded primitives.
//
// The Studio inspector drives every primitive through the same six forced
// states. This matrix proves each expanded module:
//   * renders a root carrying that exact data-state,
//   * exposes a busy region while loading,
//   * exposes aria-disabled or a native disabled control while disabled,
//   * stays keyboard reachable in its default state when it is interactive.
// It intentionally avoids snapshots so styling can keep moving.
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { InteractiveState, NewPrimitiveId } from '../../src/types/studio';
import { ForcedState } from '../../src/context/ForcedStateContext';
import { ApprovalCard } from '../../src/components/ApprovalCard';
import { ToolCallCard } from '../../src/components/ToolCallCard';
import { AgentPlan } from '../../src/components/AgentPlan';
import { RunControls } from '../../src/components/RunControls';
import { DecisionCard } from '../../src/components/DecisionCard';
import { AgentTree } from '../../src/components/AgentTree';
import { TraceWaterfall } from '../../src/components/TraceWaterfall';
import { ContextWindow } from '../../src/components/ContextWindow';
import { MessageActions } from '../../src/components/MessageActions';
import { ModelPicker } from '../../src/components/ModelPicker';
import { AiAnswer } from '../../src/components/AiAnswer';
import { ThinkingLoader } from '../../src/components/ThinkingLoader';
import { PromptLibrary } from '../../src/components/PromptLibrary';
import { SourceMap } from '../../src/components/SourceMap';
import { StatCard } from '../../src/components/StatCard';
import { STAT_CARD_DEMO } from '../../src/studio/demo/statCard';
import { TrendChart } from '../../src/components/TrendChart';
import { UsageMeter } from '../../src/components/UsageMeter';
import { NotificationStack } from '../../src/components/NotificationStack';
import { Badge } from '../../src/components/Badge';
import { Avatar } from '../../src/components/Avatar';
import { NumberInput } from '../../src/components/NumberInput';
import { TagInput } from '../../src/components/TagInput';
import { Skeleton } from '../../src/components/Skeleton';
import { Combobox } from '../../src/components/Combobox';
import { DateRangePicker } from '../../src/components/DateRangePicker';
import { FileDropzone } from '../../src/components/FileDropzone';
import { PinInput } from '../../src/components/PinInput';
import { Breadcrumbs } from '../../src/components/Breadcrumbs';
import { ColorPicker } from '../../src/components/ColorPicker';
import { RangeSlider } from '../../src/components/RangeSlider';
import { Dialog } from '../../src/components/Dialog';
import { AsciiOrb } from '../../src/components/AsciiOrb';
import { ParticleText } from '../../src/components/ParticleText';
import { AsciiImage } from '../../src/components/AsciiImage';
import { BlendPad } from '../../src/components/BlendPad';
import { BeatGrid } from '../../src/components/BeatGrid';
import { EditReview } from '../../src/components/EditReview';
import { BranchMap } from '../../src/components/BranchMap';
import { ModelDuel } from '../../src/components/ModelDuel';
import { FlipClock } from '../../src/components/FlipClock';
import { Spinner } from '../../src/components/Spinner';
import { CodeBlock } from '../../src/components/CodeBlock';
import { FileTree } from '../../src/components/FileTree';
import { ImageCropper } from '../../src/components/ImageCropper';
import { MultiSelect } from '../../src/components/MultiSelect';
import { PasswordField } from '../../src/components/PasswordField';
import { Rating } from '../../src/components/Rating';
import { SplitPane } from '../../src/components/SplitPane';
import { TimeRange } from '../../src/components/TimeRange';
import { SearchField } from '../../src/components/SearchField';
import { TextArea } from '../../src/components/TextArea';
import { DatePicker } from '../../src/components/DatePicker';
import { Heatmap } from '../../src/components/Heatmap';
import { Sparkline } from '../../src/components/Sparkline';
import { SuggestionRow } from '../../src/components/SuggestionRow';
import { CitationChip } from '../../src/components/CitationChip';
import { AttachmentTray } from '../../src/components/AttachmentTray';
import { VoiceMeter } from '../../src/components/VoiceMeter';
import { Stepper } from '../../src/components/Stepper';
import { Drawer } from '../../src/components/Drawer';
import { MemoryNote } from '../../src/components/MemoryNote';
import { TokenMeter } from '../../src/components/TokenMeter';
import { EmptyState } from '../../src/components/EmptyState';
import { SelectList } from '../../src/components/SelectList';

const STATES: InteractiveState[] = [
  'default',
  'hover',
  'focus-visible',
  'active',
  'loading',
  'disabled',
];

/** Interactive primitives, i.e. every expanded module that owns a control. */
const INTERACTIVE_IDS = new Set<NewPrimitiveId>([
  'approval-card',
  'tool-call-card',
  'agent-plan',
  'run-controls',
  'decision-card',
  'agent-tree',
  'trace-waterfall',
  'context-window',
  'message-actions',
  'model-picker',
  'ai-answer',
  'thinking-loader',
  'prompt-library',
  'source-map',
  'stat-card',
  'trend-chart',
  'usage-meter',
  'notification-stack',
  'number-input',
  'tag-input',
  'combobox',
  'date-range-picker',
  'file-dropzone',
  'pin-input',
  'breadcrumbs',
  'color-picker',
  'range-slider',
  'dialog',
  'image-cropper',
  'time-range',
  'file-tree',
  'multi-select',
  'split-pane',
  'password-field',
  'code-block',
  'rating',
  'blend-pad',
  'beat-grid',
  'edit-review',
  'branch-map',
  'model-duel',
  'search-field',
  'text-area',
  'date-picker',
  'heatmap',
  'sparkline',
  'suggestion-row',
  'citation-chip',
  'attachment-tray',
  'stepper',
  'drawer',
  'memory-note',
  'empty-state',
  'select-list',
]);

interface Fixture {
  id: NewPrimitiveId;
  element: ReactElement;
}

const FIXTURES: Fixture[] = [
  {
    id: 'approval-card',
    element: <ApprovalCard title="Rotate the deploy key" onApprove={() => {}} onDeny={() => {}} />,
  },
  {
    id: 'tool-call-card',
    element: (
      <ToolCallCard
        name="search_docs"
        status="success"
        args={{ query: 'pricing page' }}
        result={{ hits: 3 }}
      />
    ),
  },
  {
    id: 'agent-plan',
    element: (
      <AgentPlan
        defaultSteps={[
          { id: 'brief', title: 'Read the brief' },
          { id: 'draft', title: 'Draft the page' },
        ]}
      />
    ),
  },
  {
    id: 'run-controls',
    element: <RunControls prompt="Ship the pricing page from the approved spec" status="running" />,
  },
  {
    id: 'decision-card',
    element: (
      <DecisionCard
        decisions={[
          {
            id: 'publish',
            question: 'Publish the new pricing page now?',
            options: [
              { id: 'now', title: 'Publish now' },
              { id: 'tomorrow', title: 'Publish tomorrow' },
            ],
          },
        ]}
      />
    ),
  },
  { id: 'agent-tree', element: <AgentTree /> },
  { id: 'trace-waterfall', element: <TraceWaterfall /> },
  { id: 'context-window', element: <ContextWindow defaultExpanded={['files']} /> },
  { id: 'message-actions', element: <MessageActions text="Rotate the signing key in two phases." /> },
  { id: 'model-picker', element: <ModelPicker /> },
  {
    id: 'ai-answer',
    element: (
      <AiAnswer
        answer="Rotation runs in two phases. [1]"
        sources={[{ id: 'runbook', name: 'Runbook', title: 'Rotating a signing key', snippet: 'Publish, then retire.' }]}
        followUps={['Can retirement be scheduled?']}
      />
    ),
  },
  { id: 'thinking-loader', element: <ThinkingLoader phases={['Reading', 'Drafting']} /> },
  { id: 'prompt-library', element: <PromptLibrary /> },
  { id: 'source-map', element: <SourceMap /> },
  { id: 'stat-card', element: <StatCard {...STAT_CARD_DEMO} /> },
  { id: 'trend-chart', element: <TrendChart labels={['Mon','Tue','Wed']} series={[{ label: 'Credits', values: [3, 5, 4] }]} /> },
  { id: 'usage-meter', element: <UsageMeter title="Atelier" total={10_000} used={[{ label: 'Chat', value: 4_380 }, { label: 'Search', value: 1_860 }]} /> },
  { id: 'notification-stack', element: <NotificationStack /> },
  { id: 'badge', element: <Badge>Ready</Badge> },
  { id: 'avatar', element: <Avatar name="Mira Chen" /> },
  { id: 'number-input', element: <NumberInput label="Workers" defaultValue={4} /> },
  { id: 'tag-input', element: <TagInput label="Tags" defaultValue={['ops']} /> },
  { id: 'skeleton', element: <Skeleton /> },
  { id: 'spinner', element: <Spinner label="Loading runs" /> },
  { id: 'combobox', element: <Combobox label="Reviewer" options={[{ value: 'jn', label: 'Jun' }]} /> },
  { id: 'date-range-picker', element: <DateRangePicker defaultValue={{ start: '2026-03-10' }} /> },
  { id: 'file-dropzone', element: <FileDropzone label="Choose file" /> },
  { id: 'pin-input', element: <PinInput label="Access code" /> },
  { id: 'breadcrumbs', element: <Breadcrumbs items={[{ id: 'team', label: 'Team' }, { id: 'work', label: 'Work' }]} onNavigate={() => {}} /> },
  { id: 'color-picker', element: <ColorPicker label="Ink" /> },
  { id: 'range-slider', element: <RangeSlider label="Hours" /> },
  { id: 'dialog', element: <Dialog trigger="Open" title="Options">Edit</Dialog> },
  { id: 'image-cropper', element: <ImageCropper src="/cover.jpg" alt="Cover" /> },
  { id: 'time-range', element: <TimeRange label="Working hours" /> },
  { id: 'file-tree', element: <FileTree label="Files" items={[{ id: "doc", label: "Notes" }]} /> },
  { id: 'multi-select', element: <MultiSelect label="Sources" options={[{ value: "a", label: "Notes" }]} /> },
  { id: 'split-pane', element: <SplitPane label="Sidebar" first="Files" second="Preview" /> },
  { id: 'password-field', element: <PasswordField label="Password" /> },
  { id: 'code-block', element: <CodeBlock code="const a = 1;" /> },
  { id: 'rating', element: <Rating label="Rating" /> },
  { id: 'ascii-orb', element: <AsciiOrb /> },
  { id: 'particle-text', element: <ParticleText text="Type" /> },
  { id: 'ascii-image', element: <AsciiImage src="/sample.png" alt="Sketch" /> },
  { id: 'flip-clock', element: <FlipClock /> },
  { id: 'blend-pad', element: <BlendPad labels={['A', 'B', 'C', 'D']} /> },
  { id: 'beat-grid', element: <BeatGrid /> },
  { id: 'edit-review', element: <EditReview title="Draft" parts={[{ before: 'a', after: 'b' }]} /> },
  { id: 'branch-map', element: <BranchMap root={{ id: 'a', label: 'Start', text: 'Question' }} /> },
  { id: 'model-duel', element: <ModelDuel prompt="Which?" answers={[{ source: 'Brief', text: 'One' }, { source: 'Long', text: 'Two' }]} /> },
  { id: 'search-field', element: <SearchField label="Find a run" defaultValue="key" onChange={() => {}} /> },
  { id: 'text-area', element: <TextArea label="Notes" defaultValue="Keep both keys." /> },
  { id: 'date-picker', element: <DatePicker defaultValue="2026-03-12" onChange={() => {}} /> },
  { id: 'heatmap', element: <Heatmap label="Daily runs" cells={[{ date: '2026-03-12', value: 4 }]} value="2026-03-12" onChange={() => {}} /> },
  { id: 'sparkline', element: <Sparkline label="Latency" values={[3, 5, 4]} value={2} onChange={() => {}} /> },
  { id: 'suggestion-row', element: <SuggestionRow label="Follow up" items={[{ id: 'short', label: 'Make it shorter' }]} onSelect={() => {}} /> },
  { id: 'citation-chip', element: <CitationChip index={1} title="Runbook" source="Docs" snippet="Keep both keys active." /> },
  { id: 'attachment-tray', element: <AttachmentTray label="Attachments" items={[{ id: 'brief', name: 'brief.md' }]} onRemove={() => {}} /> },
  { id: 'voice-meter', element: <VoiceMeter label="Input level" level={0.6} state="listening" /> },
  { id: 'stepper', element: <Stepper label="Draft steps" steps={[{ id: 'brief', label: 'Read the brief' }]} value="brief" onChange={() => {}} /> },
  { id: 'drawer', element: <Drawer title="Run details" trigger="Open details">Waiting</Drawer> },
  { id: 'memory-note', element: <MemoryNote title="Short openings" body="Name the decision." source="Run notes" onPin={() => {}} onDismiss={() => {}} /> },
  { id: 'token-meter', element: <TokenMeter label="Context budget" used={12} limit={32} /> },
  { id: 'empty-state', element: <EmptyState title="No runs yet" action={<button type="button">New run</button>} /> },
  { id: 'select-list', element: <SelectList label="Queue" items={[{ id: 'rotate', title: 'Rotate key' }]} value="rotate" onChange={() => {}} /> },
];

function withState(element: ReactElement, forcedState: InteractiveState): ReactElement {
  return <ForcedState state={forcedState}>{element}</ForcedState>;
}

describe.each(FIXTURES)('$id six forced states', ({ id, element }) => {
  it('renders every forced state on a data-state root', () => {
    for (const state of STATES) {
      const { container, unmount } = render(withState(element, state));
      const roots = container.querySelectorAll(`[data-state="${state}"]`);
      expect(roots.length, `${id} data-state="${state}"`).toBeGreaterThan(0);
      unmount();
    }
  });

  it('exposes a busy region while loading', () => {
    const { container, unmount } = render(withState(element, 'loading'));
    expect(
      container.querySelector('[aria-busy="true"]'),
      `${id} loading must expose aria-busy`,
    ).not.toBeNull();
    unmount();
  });

  it('exposes its disabled semantics while disabled', () => {
    const { container, unmount } = render(withState(element, 'disabled'));
    expect(
      container.querySelector('[aria-disabled="true"]'),
      `${id} disabled must expose aria-disabled on the component root`,
    ).not.toBeNull();
    unmount();
  });
});

describe.each(FIXTURES.filter((fixture) => INTERACTIVE_IDS.has(fixture.id)))(
  '$id keyboard reachability',
  ({ id, element }) => {
    it('keeps at least one enabled keyboard target in the default state', () => {
      const { container, unmount } = render(withState(element, 'default'));
      if (id === 'image-cropper') {
        // jsdom does not decode an image when it mounts.
        const image = container.querySelector('img')!;
        Object.defineProperties(image, { naturalWidth: { value: 800 }, naturalHeight: { value: 600 } });
        fireEvent.load(image);
      }
      const focusable = container.querySelector(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex="0"]',
      );
      expect(focusable, `${id} keyboard target`).not.toBeNull();
      unmount();
    });

    it('removes its buttons from the tab order when disabled', () => {
      const { container, unmount } = render(withState(element, 'disabled'));
      const enabledButtons = Array.from(container.querySelectorAll('button')).filter(
        (button) => !button.disabled && button.getAttribute('aria-disabled') !== 'true',
      );
      expect(enabledButtons.length, `${id} enabled buttons while disabled`).toBe(0);
      unmount();
    });
  },
);
