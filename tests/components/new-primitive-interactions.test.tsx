// Deterministic interaction contracts for the expanded primitives. These tests
// assert callbacks, ARIA state changes and keyboard paths only — no snapshots,
// no fake timers. Components with genuinely delayed feedback are asserted with
// `findBy`/`waitFor`, the way a user observes them.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApprovalCard } from '../../src/components/ApprovalCard';
import { ToolCallCard } from '../../src/components/ToolCallCard';
import { AgentPlan } from '../../src/components/AgentPlan';
import { KpiBoard } from '../../src/blocks/KpiBoard';
import { RunControls } from '../../src/components/RunControls';
import { DecisionCard } from '../../src/components/DecisionCard';
import { AgentTree } from '../../src/components/AgentTree';
import { TraceWaterfall } from '../../src/components/TraceWaterfall';
import { ContextWindow } from '../../src/components/ContextWindow';
import { MessageActions } from '../../src/components/MessageActions';
import { ModelPicker } from '../../src/components/ModelPicker';
import { AiAnswer } from '../../src/components/AiAnswer';
import { ThinkingLoader } from '../../src/components/ThinkingLoader';
import { PromptLibrary, type PromptTemplate } from '../../src/components/PromptLibrary';
import { SourceMap, type SourceDoc } from '../../src/components/SourceMap';
import { StatCard } from '../../src/components/StatCard';
import { STAT_CARD_DEMO } from '../../src/studio/demo/statCard';
import { TrendChart } from '../../src/components/TrendChart';
import { UsageMeter } from '../../src/components/UsageMeter';
import { NotificationStack, type Notice } from '../../src/components/NotificationStack';
import { Badge } from '../../src/components/Badge';
import { Avatar } from '../../src/components/Avatar';
import { NumberInput } from '../../src/components/NumberInput';
import { TagInput } from '../../src/components/TagInput';
import { Skeleton, SkeletonLoading } from '../../src/components/Skeleton';
import { Spinner } from '../../src/components/Spinner';
import { ForcedState } from '../../src/context/ForcedStateContext';

/**
 * user-event installs its own clipboard stub during setup(), so a component
 * copy test defines the spy afterwards, right before rendering: the click then
 * writes through this mock and the assertion is deterministic.
 */
function stubClipboard(): ReturnType<typeof vi.fn> {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
  return writeText;
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
});

/* ------------------------------------------------------------------ */
/* AGENTS & RUNS                                                      */
/* ------------------------------------------------------------------ */

describe('ApprovalCard', () => {
  const renderCard = (props: Partial<Parameters<typeof ApprovalCard>[0]> = {}) =>
    render(
      <ApprovalCard
        title="Rotate the deploy key"
        onApprove={() => {}}
        onDeny={() => {}}
        {...props}
      />,
    );

  it('omits unavailable decisions on controlled cards and ignores shortcuts after resolution', async () => {
    const onApprove = vi.fn();
    const onDeny = vi.fn();
    const { rerender } = render(<ApprovalCard title="Release" status="pending" options={[{ id: 'a', title: 'Preview' }]} />);
    expect(screen.getByText('Preview')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    rerender(<ApprovalCard title="Release" status="pending" onApprove={onApprove} />);
    expect(screen.queryByRole('button', { name: 'Deny' })).toBeNull();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    rerender(<ApprovalCard title="Release" status="approved" onApprove={onApprove} onDeny={onDeny} />);
    const card = screen.getByRole('group', { name: /Approved.*Release/ });
    fireEvent.keyDown(card, { key: 'Enter', metaKey: true });
    fireEvent.keyDown(card, { key: 'Escape' });
    expect(onApprove).toHaveBeenCalledTimes(1);
    expect(onDeny).not.toHaveBeenCalled();
  });

  it('resolves to Approved after the approve button is clicked', async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn();
    renderCard({ onApprove });

    await user.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => expect(onApprove).toHaveBeenCalledWith({ always: false }));
    const result = await screen.findByText('Approved', { exact: true });
    expect(result).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(result.closest('[tabindex="-1"]')));
  });

  it('denies from Escape while focus is inside the card', async () => {
    const user = userEvent.setup();
    const onDeny = vi.fn();
    renderCard({ onDeny });

    screen.getByRole('button', { name: 'Deny' }).focus();
    await user.keyboard('{Escape}');

    await waitFor(() => expect(onDeny).toHaveBeenCalledWith({ reason: 'user' }));
  });

  it('approves from the Meta+Enter shortcut', async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn();
    renderCard({ onApprove });

    screen.getByRole('button', { name: 'Approve' }).focus();
    await user.keyboard('{Meta>}{Enter}{/Meta}');

    await waitFor(() => expect(onApprove).toHaveBeenCalledTimes(1));
  });

  it('locks both decisions while loading', () => {
    render(
      <ForcedState state="loading">
        <ApprovalCard title="Rotate the deploy key" onApprove={() => {}} onDeny={() => {}} />
      </ForcedState>,
    );
    for (const name of ['Working', 'Deny']) {
      const button = screen.getByRole('button', { name });
      expect(button.hasAttribute('disabled'), `${name} disabled`).toBe(true);
    }
  });
});

describe('ToolCallCard', () => {
  it('folds its payload open and closed from the header', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <ToolCallCard
        name="search_docs"
        status="success"
        args={{ query: 'pricing page' }}
        result={{ hits: 3 }}
      />,
    );

    const header = screen.getByRole('button', { name: /search_docs/ });
    expect(header.getAttribute('aria-expanded')).toBe('false');
    const body = container.querySelector<HTMLElement>(`#${CSS.escape(header.getAttribute('aria-controls') ?? '')}`);
    expect(body?.getAttribute('aria-hidden')).toBe('true');

    await user.click(header);
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(body?.getAttribute('aria-hidden')).toBe('false');

    await user.keyboard('{Enter}');
    expect(header.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('AgentPlan', () => {
  const STEPS = [
    { id: 'brief', title: 'Read the brief' },
    { id: 'draft', title: 'Draft the page' },
  ];

  it('renames a step from the row keyboard path', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<AgentPlan defaultSteps={STEPS} onChange={onChange} />);

    const row = container.querySelector<HTMLElement>('[aria-label="Step 1: Read the brief"]');
    expect(row).not.toBeNull();
    row?.focus();
    await user.keyboard('{Enter}');

    const field = screen.getByLabelText('Step title');
    await user.clear(field);
    await user.type(field, 'Read the brief twice{Enter}');

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const latest = onChange.mock.calls.at(-1)?.[0] as Array<{ id: string; title: string }>;
    expect(latest[0].id).toBe('brief');
    expect(latest[0].title).toBe('Read the brief twice');
  });

  it('moves and removes steps from one menu and keeps composing text intact', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AgentPlan defaultSteps={STEPS} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Step 1 actions' }));
    expect(screen.getByRole('menuitem', { name: 'Move up' }).hasAttribute('disabled')).toBe(true);
    await user.click(screen.getByRole('menuitem', { name: 'Move down' }));
    expect(onChange.mock.lastCall?.[0][0].id).toBe('draft');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Step 2 actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Remove step' }));
    expect(onChange.mock.lastCall?.[0].map((step: { id: string }) => step.id)).toEqual(['draft']);
    await user.click(screen.getByRole('button', { name: 'Rename Draft the page' }));
    const field = screen.getByLabelText('Step title');
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    expect(screen.getByLabelText('Step title')).toBe(field);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe('Step 1: Draft the page'));
  });

  it('reorders a step with Alt+ArrowUp', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<AgentPlan defaultSteps={STEPS} onChange={onChange} />);

    container.querySelector<HTMLElement>('[aria-label="Step 2: Draft the page"]')?.focus();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const latest = onChange.mock.calls.at(-1)?.[0] as Array<{ id: string }>;
    expect(latest.map((step) => step.id)).toEqual(['draft', 'brief']);
  });

  it('adds a step from the composer field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AgentPlan defaultSteps={STEPS} onChange={onChange} />);

    await user.type(screen.getByLabelText('Add a step'), 'Ship it{Enter}');

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const latest = onChange.mock.calls.at(-1)?.[0] as Array<{ title: string }>;
    expect(latest.map((step) => step.title)).toEqual(['Read the brief', 'Draft the page', 'Ship it']);
  });
});

describe('RunControls', () => {
  it('calls onStop from the running toolbar', async () => {
    const user = userEvent.setup();
    const onStop = vi.fn();
    render(<RunControls prompt="Ship the pricing page" status="running" onStop={onStop} />);

    await user.click(screen.getByRole('button', { name: /Stop/ }));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('changes run mode from the mode radiogroup', async () => {
    const user = userEvent.setup();
    const onModeChange = vi.fn();
    render(<RunControls prompt="Ship the pricing page" status="running" onModeChange={onModeChange} />);

    const group = screen.getByRole('radiogroup', { name: 'Run mode' });
    await user.click(within(group).getByRole('radio', { name: 'Chat' }));
    expect(onModeChange).toHaveBeenLastCalledWith('chat');
  });
});

describe('DecisionCard', () => {
  const DECISIONS = [
    {
      id: 'publish',
      question: 'Publish the new pricing page now?',
      options: [
        { id: 'now', title: 'Publish now' },
        { id: 'tomorrow', title: 'Publish tomorrow' },
      ],
    },
  ];

  it('keeps an empty queue quiet, including when it was folded', () => {
    render(<DecisionCard decisions={[]} defaultFolded />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getAllByText('No open decisions')).toHaveLength(1);
  });

  it('answers a decision from the option list', async () => {
    const user = userEvent.setup();
    const onDecide = vi.fn();
    render(<DecisionCard decisions={DECISIONS} onDecide={onDecide} />);

    await user.click(screen.getByRole('option', { name: /Publish tomorrow/ }));
    expect(onDecide).toHaveBeenCalledWith('publish', { option: 'tomorrow' });
  });

  it('answers with the number key while the option list is focused', async () => {
    const user = userEvent.setup();
    const onDecide = vi.fn();
    render(<DecisionCard decisions={DECISIONS} onDecide={onDecide} />);

    screen.getByRole('option', { name: /Publish now/ }).focus();
    await user.keyboard('2');

    expect(onDecide).toHaveBeenCalledWith('publish', { option: 'tomorrow' });
  });

  it('keeps unsent answers with their decision when paging and defers IME submission', async () => {
    const user = userEvent.setup();
    const onDecide = vi.fn();
    render(<DecisionCard decisions={[...DECISIONS, { id: 'notes', question: 'Anything else?' }]} onDecide={onDecide} />);
    expect(screen.queryByRole('button', { name: 'Send own answer' })).toBeNull();
    await user.type(screen.getByRole('textbox'), 'Next Friday');
    await user.click(screen.getByRole('button', { name: 'Next decision' }));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('');
    await user.type(screen.getByRole('textbox'), 'Add screenshots');
    await user.click(screen.getByRole('button', { name: 'Previous decision' }));
    const first = screen.getByRole('textbox') as HTMLInputElement;
    expect(first.value).toBe('Next Friday');
    fireEvent.keyDown(first, { key: 'Enter', isComposing: true });
    expect(onDecide).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Send own answer' }));
    expect(onDecide).toHaveBeenCalledWith('publish', { text: 'Next Friday' });
    expect(first.value).toBe('');
  });

  it('defers the current decision with Later', async () => {
    const user = userEvent.setup();
    const onLater = vi.fn();
    render(<DecisionCard decisions={DECISIONS} onLater={onLater} />);

    await user.click(screen.getByRole('button', { name: 'Later' }));
    expect(onLater).toHaveBeenCalledWith('publish');
  });
});

describe('AgentTree', () => {
  it('selects an agent row and floors the selection in ARIA', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<AgentTree onSelect={onSelect} />);

    await user.click(screen.getByText('Orchestrator'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect((onSelect.mock.calls[0][0] as { name: string }).name).toBe('Orchestrator');
    expect(screen.getAllByRole('treeitem')[0].getAttribute('aria-selected')).toBe('true');
  });

  it('keeps a single row selected when a branch folds and reopens', async () => {
    const user = userEvent.setup();
    render(<AgentTree />);
    const rows = screen.getAllByRole('treeitem');
    expect(rows[0].contains(rows[1])).toBe(false);
    expect(rows[1].getAttribute('aria-level')).toBe('2');
    expect(rows[1].getAttribute('aria-posinset')).toBe('1');
    rows[0].focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getAllByRole('treeitem')).toHaveLength(1);
    await user.keyboard('{ArrowRight}');
    expect(screen.getAllByRole('treeitem')).toHaveLength(rows.length);
    expect(screen.getAllByRole('treeitem', { selected: true })).toHaveLength(1);
  });

  it('moves focus between agents with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<AgentTree />);

    const rows = screen.getAllByRole('treeitem');
    rows[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).not.toBe(rows[0]);
    expect(rows.slice(1).some((row) => row === document.activeElement)).toBe(true);
  });
});

describe('TraceWaterfall', () => {
  it('pins a span when its row is clicked', async () => {
    const user = userEvent.setup();
    render(<TraceWaterfall />);

    const rows = screen.getAllByRole('treeitem');
    await user.click(screen.getAllByText('Launch the pricing page')[0]);
    expect(rows[0].getAttribute('aria-selected')).toBe('true');
  });

  it('walks the span rows with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<TraceWaterfall />);

    const rows = screen.getAllByRole('treeitem');
    rows[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).not.toBe(rows[0]);
  });
});

describe('ContextWindow', () => {
  it('fills exactly the displayed share when separate parts round down', () => {
    const parts = ['a', 'b', 'c'].map(id => ({ id, label: id, tokens: 1 }));
    const { rerender } = render(<ContextWindow parts={parts} limit={240} />);
    const cells = () => screen.getByRole('img', { name: /Context field/ }).querySelectorAll('.context-cell');
    expect(cells()).toHaveLength(4);
    rerender(<ContextWindow parts={parts} limit={2} />);
    expect(cells()).toHaveLength(320);
  });

  it('removes a file item', async () => {
    const user = userEvent.setup();
    const onRemoveItem = vi.fn();
    render(<ContextWindow defaultExpanded={['files']} onRemoveItem={onRemoveItem} />);

    await user.click(screen.getByRole('button', { name: 'Remove schema.prisma' }));
    expect(onRemoveItem).toHaveBeenCalledWith('files', 'schema');
  });

  it('compacts the conversation part', async () => {
    const user = userEvent.setup();
    const onCompact = vi.fn();
    render(<ContextWindow onCompact={onCompact} />);

    await user.click(screen.getByRole('button', { name: /Compact conversation/ }));
    expect(onCompact).toHaveBeenCalledWith('history');
  });
});

/* ------------------------------------------------------------------ */
/* AI OUTPUT                                                          */
/* ------------------------------------------------------------------ */

describe('MessageActions', () => {
  const TEXT = 'Rotate the signing key in two phases.';

  it('reports a copy through the callback and the live region', async () => {
    const user = userEvent.setup();
    const writeText = stubClipboard();
    const onCopy = vi.fn();
    const { container } = render(<MessageActions text={TEXT} onCopy={onCopy} />);

    await user.click(screen.getByRole('button', { name: 'Copy message' }));
    await waitFor(() => expect(onCopy).toHaveBeenCalledWith(TEXT));
    expect(writeText).toHaveBeenCalledWith(TEXT);
    const status = container.querySelector('[role="status"][aria-live="polite"]');
    expect(status?.textContent).toBe('Copied');
  });

  it('steps back a version', async () => {
    const user = userEvent.setup();
    const onVersionChange = vi.fn();
    render(<MessageActions text={TEXT} versions={3} onVersionChange={onVersionChange} />);

    await user.click(screen.getByRole('button', { name: 'Previous version' }));
    expect(onVersionChange).toHaveBeenCalledWith(1);
  });
});

describe('ModelPicker', () => {
  it('opens the listbox and selects a model', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ModelPicker onChange={onChange} />);

    const trigger = screen.getByRole('button', { name: /^Model: Sonnet 4\.5/ });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox', { name: 'Models' });
    expect(within(listbox).getAllByRole('option').length).toBeGreaterThan(1);

    await user.click(screen.getByRole('option', { name: /^Opus 4\.5/ }));
    expect(onChange).toHaveBeenCalledWith('opus');
    expect(screen.getByRole('button', { name: /^Model: Opus 4\.5/ })).toBeTruthy();
  });
});

describe('AiAnswer', () => {
  const ANSWER = 'Rotation runs in two phases: publish, then retire.';
  const SOURCES = [{ id: 'runbook', name: 'Runbook', title: 'Rotating a signing key', snippet: 'Publish, then retire.' }];

  it('copies the answer and its source list', async () => {
    const user = userEvent.setup();
    const writeText = stubClipboard();
    const onCopy = vi.fn();
    render(<AiAnswer answer={ANSWER} sources={SOURCES} onCopy={onCopy} />);

    await user.click(screen.getByRole('button', { name: 'Copy answer and sources' }));
    await waitFor(() => expect(onCopy).toHaveBeenCalledTimes(1));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(String(writeText.mock.calls[0][0])).toContain(ANSWER);
    expect(String(onCopy.mock.calls[0][0])).toContain(ANSWER);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Copied answer and sources' })).toBeTruthy(),
    );
  });

  it('queues a follow-up question', async () => {
    const user = userEvent.setup();
    const onFollowUp = vi.fn();
    render(
      <AiAnswer answer={ANSWER} sources={SOURCES} followUps={['What happens to tokens issued before rotation?']} onFollowUp={onFollowUp} />,
    );

    await user.click(
      screen.getByRole('button', { name: /What happens to tokens issued before rotation/ }),
    );
    expect(onFollowUp).toHaveBeenCalledWith('What happens to tokens issued before rotation?');
  });
});

describe('ThinkingLoader', () => {
  it('advances to the next phase when activated', async () => {
    const user = userEvent.setup();
    const onPhaseChange = vi.fn();
    render(<ThinkingLoader phases={['Reading', 'Drafting']} onPhaseChange={onPhaseChange} />);

    await user.click(screen.getByRole('button', { name: /Thinking, phase 1 of 2/ }));
    await waitFor(() => expect(onPhaseChange).toHaveBeenLastCalledWith(1));
  });
});

describe('PromptLibrary', () => {
  const TEMPLATES: PromptTemplate[] = [
    {
      id: 'release-notes',
      title: 'Release notes',
      category: 'Docs',
      description: 'Turns a version range into notes.',
      body: 'Write release notes for {project}.',
      variables: { project: { default: 'sync service' } },
    },
    {
      id: 'incident-summary',
      title: 'Incident summary',
      category: 'Ops',
      description: 'Summarises a timeline.',
      body: 'Summarize the {service} incident.',
      variables: { service: { default: 'ingest' } },
    },
  ];

  it('selects another template through the option list', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<PromptLibrary templates={TEMPLATES} onSelect={onSelect} />);
    expect(screen.queryByRole('button', { name: 'Use prompt' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Copy prompt' })).toBeTruthy();

    await user.click(screen.getByRole('option', { name: /Incident summary/ }));
    expect(onSelect).toHaveBeenCalledWith('incident-summary');
  });

  it('uses a template once every variable has a value', async () => {
    const user = userEvent.setup();
    const onUse = vi.fn();
    render(<PromptLibrary templates={TEMPLATES} onUse={onUse} />);

    await user.click(screen.getByRole('button', { name: 'Use prompt' }));
    expect(onUse).toHaveBeenCalledTimes(1);
    expect(onUse.mock.calls[0][1]).toMatchObject({ id: 'release-notes' });
    expect(String(onUse.mock.calls[0][0])).toContain('sync service');
  });
});

describe('SourceMap', () => {
  const DOC: SourceDoc = {
    id: 'invoice',
    source: 'Email',
    title: 'Invoice thread',
    meta: 'billing@example.com',
    text: 'Invoice 4821 for $3,200 is due on 12 March.',
    fields: [
      { id: 'number', label: 'invoice_no', type: 'id', value: '4821', quote: '4821' },
      { id: 'amount', label: 'amount', type: 'currency', value: '$3,200', quote: '$3,200' },
      { id: 'reference', label: 'po_number', type: 'id' },
    ],
  };

  it('selects a traced field', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<SourceMap doc={DOC} onSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: /amount: \$3,200, from the input/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect((onSelect.mock.calls[0][0] as { id: string }).id).toBe('amount');
    expect(
      screen.getByRole('button', { name: /amount: \$3,200, from the input/ }).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('marks a field the input does not contain', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<SourceMap doc={DOC} onSelect={onSelect} />);

    const missing = screen.getByRole('button', { name: 'po_number: not in the input' });
    await user.click(missing);
    expect((onSelect.mock.calls[0][0] as { id: string }).id).toBe('reference');
  });
});

/* ------------------------------------------------------------------ */
/* DATA & STATUS                                                      */
/* ------------------------------------------------------------------ */

describe('StatCard', () => {
  it('switches the window through the radio group', async () => {
    const user = userEvent.setup();
    const onRangeChange = vi.fn();
    render(<StatCard {...STAT_CARD_DEMO} onRangeChange={onRangeChange} />);

    await user.click(screen.getByRole('radio', { name: '30d' }));
    expect(onRangeChange).toHaveBeenCalledWith('30d');
    expect(screen.getByRole('radio', { name: '30d' }).getAttribute('aria-checked')).toBe('true');
  });

  it('moves the window with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<StatCard {...STAT_CARD_DEMO} />);

    screen.getByRole('radio', { name: '7d' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: '30d' }).getAttribute('aria-checked')).toBe('true');
  });

  it('reads the last point of the sparkline from the keyboard', async () => {
    const user = userEvent.setup();
    const { container } = render(<StatCard {...STAT_CARD_DEMO} />);

    screen.getByRole('group', { name: 'First-token latency trend' }).focus();
    await user.keyboard('{End}');
    const readout = container.querySelector('[aria-live="polite"]');
    expect(readout?.textContent).toMatch(/Mar 4/);
  });
});

it('KPI board reads the same final day from the card and the plot in every window', async () => {
  const user = userEvent.setup();
  render(<KpiBoard />);
  const spark = screen.getByRole('group', { name: 'Runs per day trend' });
  const stat = spark.closest('section')!;
  const plot = screen.getByRole('group', { name: 'Runs per day' });
  const summary = document.getElementById(plot.getAttribute('aria-describedby')!)!;
  for (const range of ['7d', '30d', '90d']) {
    await user.click(screen.getByRole('radio', { name: range }));
    spark.focus();
    await user.keyboard('{End}');
    const readout = document.getElementById(stat.getAttribute('aria-describedby')!)!.textContent!;
    const [day, value] = readout.split(' · ');
    plot.focus();
    await user.keyboard('{End}');
    expect(summary.textContent).toContain(`${day}: This window ${value.split(' ')[0]},`);
  }
});

describe('TrendChart', () => {
  it('switches rendering between line, area and bars', async () => {
    const user = userEvent.setup();
    const onVariantChange = vi.fn();
    render(<TrendChart labels={['Mon','Tue','Wed']} series={[{ label: 'Credits', values: [3, 5, 4] }]} onVariantChange={onVariantChange} />);

    await user.click(screen.getByRole('radio', { name: 'Bars' }));
    expect(onVariantChange).toHaveBeenCalledWith('bar');
    expect(screen.getByRole('radio', { name: 'Bars' }).getAttribute('aria-checked')).toBe('true');
  });

  it('scrubs the tooltip from the keyboard', async () => {
    const user = userEvent.setup();
    render(<TrendChart labels={['Mon','Tue','Wed']} series={[{ label: 'Credits', values: [3, 5, 4] }]} />);

    screen.getByRole('group', { name: 'Credits per day' }).focus();
    await user.keyboard('{End}');
    const readout = screen.getByText((_, element) => element?.getAttribute('role') === 'status');
    await waitFor(() => expect(readout.textContent).toMatch(/Wed/));
  });

  it('plots signed fractions on either side of zero and skips missing bars', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TrendChart labels={['A', 'B', 'C']} series={[{ label: 'Change', values: [-0.5, null, 0.5] }]} variant="bar" />,
    );
    const bars = container.querySelectorAll<HTMLElement>('.plot-bar');
    expect(bars).toHaveLength(2);
    expect(bars[0].style.bottom).toBe('0%');
    expect(bars[1].style.bottom).toBe('50%');
    expect(bars[0].style.height).toBe('50%');
    screen.getByRole('group', { name: 'Credits per day' }).focus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('status').textContent).toBe('A: Change -0.5');
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('status').textContent).toBe('B: Change —');
  });

  it('keeps a missing period distinct from a measured zero', () => {
    const { rerender } = render(<TrendChart labels={[]} series={[]} />);
    expect(screen.getByText('Credits per day. No data for this period.')).toBeTruthy();
    rerender(<TrendChart labels={['Mon']} series={[{ label: 'Used', values: [null] }]} />);
    expect(screen.getByText('Credits per day. No data for this period.')).toBeTruthy();
    rerender(<TrendChart labels={['Mon']} series={[{ label: 'Used', values: [0] }]} />);
    expect(screen.getByText(/This period totals 0/)).toBeTruthy();
  });

  it('only offers a comparison when the chart has previous data', async () => {
    const user = userEvent.setup();
    const labels = ['Mon', 'Tue', 'Wed'];
    const current = { label: 'Credits', values: [3, 5, 4] };
    const previous = { label: 'Last period', previous: true, values: [4, 6, 3] };
    const { container, rerender } = render(<TrendChart labels={labels} series={[current]} />);
    expect(screen.queryByRole('button', { name: 'Last period' })).toBeNull();
    rerender(<TrendChart labels={labels} series={[current, { ...previous, values: [null] }]} />);
    expect(screen.queryByRole('button', { name: 'Last period' })).toBeNull();
    rerender(<TrendChart labels={labels} series={[current, previous]} />);
    const toggle = screen.getByRole('button', { name: 'Last period' });
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('.plot-series')).toHaveLength(2);
    await user.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(container.querySelectorAll('.plot-series')).toHaveLength(1);
  });
});

const METER: import('../../src/index').UsageMeterProps = {
  title: 'Atelier',
  plan: 'Studio plan',
  total: 10_000,
  used: [
    { label: 'Chat', value: 4_380 },
    { label: 'Search', value: 1_860 },
    { label: 'Images', value: 1_150 },
    { label: 'API', value: 850 },
  ],
  periods: [
    { id: 'month', label: 'This month' },
    { id: 'last', label: 'Last month' },
    { id: '7d', label: '7 days' },
  ],
};

describe('UsageMeter', () => {
  it('omits an unconnected period switch and skips the empty category bar', () => {
    render(<UsageMeter {...METER} used={[]} />);
    expect(screen.queryByRole('radiogroup', { name: 'Billing period' })).toBeNull();
    expect(screen.getByRole('group', { name: 'credits by category' }).tabIndex).toBe(-1);
  });

  it('changes the billing period', async () => {
    const user = userEvent.setup();
    const onPeriodChange = vi.fn();
    render(<UsageMeter {...METER} onPeriodChange={onPeriodChange} />);

    await user.click(screen.getByRole('radio', { name: 'Last month' }));
    expect(onPeriodChange).toHaveBeenCalledWith('last');
  });

  it('steps through categories from the bar keyboard', async () => {
    const user = userEvent.setup();
    const { container } = render(<UsageMeter {...METER} />);

    screen.getByRole('group', { name: 'credits by category' }).focus();
    await user.keyboard('{ArrowRight}');
    const readout = container.querySelector('[aria-live="polite"]');
    expect(readout?.textContent).toMatch(/Search/);
  });

  it('keeps the allowance and fits each category in the ring during an overrun', () => {
    const { container, rerender } = render(<UsageMeter {...METER} total={8000} />);
    expect(screen.getByText('of 8,000 credits')).toBeTruthy();
    expect(screen.getByText('103%')).toBeTruthy();
    expect(screen.getByText('Over the plan limit')).toBeTruthy();
    const arcs = container.querySelectorAll('circle[pathLength="100"]');
    expect(arcs).toHaveLength(METER.used.length);
    expect(parseFloat(arcs[0].getAttribute('stroke-dasharray')!)).toBeCloseTo(4380 / 8240 * 100 - 0.65);
    rerender(<UsageMeter {...METER} total={0} used={[]} />);
    expect(screen.getByText('of 0 credits')).toBeTruthy();
    expect(container.textContent).not.toMatch(/NaN|Infinity/);
  });

  it('links the legend to the dial and distinguishes an empty date from zero usage', async () => {
    const user = userEvent.setup();
    render(<UsageMeter {...METER} daily={[{ label: 'Mon', value: 0 }, { label: 'Tue', value: null }]} />);
    const chat = screen.getByRole('button', { name: /Chat 4,380/ });
    await user.click(chat);
    await user.unhover(chat);
    expect(screen.getByText('53%')).toBeTruthy();
    expect(chat.getAttribute('aria-pressed')).toBe('true');
    const chart = screen.getByRole('group', { name: 'Daily credits' });
    chart.focus();
    await user.keyboard('{Home}');
    expect(document.getElementById(chart.getAttribute('aria-describedby')!)?.textContent).toBe('Mon · 0 credits');
    await user.keyboard('{End}');
    expect(screen.getByText('Tue · not yet')).toBeTruthy();
  });

  it('reports the plan level from the action button', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<UsageMeter {...METER} onAction={onAction} />);

    await user.click(screen.getByRole('button', { name: /Add credits/ }));
    expect(onAction).toHaveBeenCalledWith('warn');
  });
});

describe('NotificationStack', () => {
  const NOTICES: Notice[] = [
    { id: 'first', tone: 'notice', title: 'First notice', text: 'First body.' },
    { id: 'second', tone: 'info', title: 'Second notice', text: 'Second body.' },
  ];

  it('dismisses the front notice and reveals the next one', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<NotificationStack notices={NOTICES} onDismiss={onDismiss} />);

    await user.click(screen.getByRole('button', { name: 'Dismiss First notice' }));
    expect(onDismiss).toHaveBeenCalledWith(NOTICES[0]);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Dismiss First notice' })).toBeNull(),
    );
    expect(screen.getByRole('button', { name: 'Dismiss Second notice' })).toBeTruthy();
  });

  it('dismisses the front notice from Escape', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<NotificationStack notices={NOTICES} onDismiss={onDismiss} />);

    screen.getByRole('button', { name: 'Dismiss First notice' }).focus();
    await user.keyboard('{Escape}');
    expect(onDismiss).toHaveBeenCalledWith(NOTICES[0]);
  });

  it('reaches the empty state when every notice is dismissed', async () => {
    const user = userEvent.setup();
    render(<NotificationStack notices={NOTICES} />);

    await user.click(screen.getByRole('button', { name: 'Dismiss First notice' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Dismiss First notice' })).toBeNull(),
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss Second notice' }));
    await waitFor(() => expect(screen.getByText('No open notices')).toBeTruthy());
  });
});

/* ------------------------------------------------------------------ */
/* ESSENTIALS                                                         */
/* ------------------------------------------------------------------ */

describe('Badge', () => {
  it('renders a count and caps it with a plus', () => {
    const { container, unmount } = render(<Badge count={120} max={99} />);
    expect(container.textContent).toBe('99+');
    unmount();

    const small = render(<Badge count={5} />);
    expect(small.container.textContent).toBe('5');
  });

  it('renders nothing without a label', () => {
    const { container } = render(<Badge />);
    expect(container.innerHTML).toBe('');
  });
});

describe('Avatar', () => {
  it('runs the click handler from pointer and keyboard', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Avatar name="Mira Chen" onClick={onClick} />);

    const button = screen.getByRole('button', { name: /Mira Chen/ });
    await user.click(button);
    button.focus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('exposes the person as an image when it is not interactive', () => {
    render(<Avatar name="Jonas Frei" status="online" />);
    expect(screen.getByRole('img', { name: /Jonas Frei/ })).toBeTruthy();
  });
});

describe('NumberInput', () => {
  it('steps, clamps and commits typed values', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberInput label="Workers" defaultValue={4} min={1} max={8} step={1} onValueChange={onValueChange} />,
    );
    const input = screen.getByRole('spinbutton', { name: 'Workers' });

    input.focus();
    await user.keyboard('{ArrowUp}');
    expect(onValueChange).toHaveBeenLastCalledWith(5);

    await user.keyboard('{Home}');
    expect(onValueChange).toHaveBeenLastCalledWith(1);

    await user.clear(input);
    await user.type(input, '99{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(8);
  });
});

describe('TagInput', () => {
  it('adds a tag on Enter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TagInput label="Tags" defaultValue={['ops']} onChange={onChange} />);

    const input = screen.getByRole('textbox', { name: 'Tags' });
    await user.type(input, 'design{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(['ops', 'design']);
  });

  it('rejects a duplicate without adding it twice', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TagInput label="Tags" defaultValue={['ops']} onChange={onChange} />);

    await user.type(screen.getByRole('textbox', { name: 'Tags' }), 'ops{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toMatch(/ops is already added/);
  });

  it('removes a chip from its button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TagInput label="Tags" defaultValue={['ops', 'design']} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Remove ops' }));
    expect(onChange).toHaveBeenLastCalledWith(['design']);
  });
});

describe('Skeleton', () => {
  it('freezes the shape while disabled and marks it busy while loading', () => {
    const disabled = render(
      <ForcedState state="disabled">
        <Skeleton />
      </ForcedState>,
    );
    expect(disabled.container.querySelector('[data-state="disabled"]')).not.toBeNull();
    expect(disabled.container.querySelector('[aria-disabled="true"]')).not.toBeNull();
    disabled.unmount();

    const loading = render(
      <ForcedState state="loading">
        <Skeleton />
      </ForcedState>,
    );
    expect(loading.container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('gives a loading area one labelled status', () => {
    render(
      <SkeletonLoading label="Loading runs" delay={0}>
        <Skeleton />
      </SkeletonLoading>,
    );
    const status = screen.getByRole('status', { name: 'Loading runs' });
    expect(status.getAttribute('aria-busy')).toBe('true');
  });
});

describe('Spinner', () => {
  it('is a labelled status when a label is given', () => {
    render(<Spinner label="Loading runs" />);
    expect(screen.getByRole('status', { name: 'Loading runs' })).toBeTruthy();
  });

  it('is hidden from assistive tech without a label', () => {
    const { container } = render(<Spinner />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('status')).toBeNull();
  });
});
