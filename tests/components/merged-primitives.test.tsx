import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  ApprovalCard,
  EmptyState,
  InlineAlert,
  ProgressBar,
  RadioGroup,
  SegmentedControl,
  SelectField,
  Spinner,
  Stack,
  TactileButton,
  TextField,
  TraceWaterfall,
  type KeyValueItem,
  type Option,
  type TraceSpan,
} from '../../src/index';

describe('consolidated public primitives', () => {
  it('renders Stack horizontally with alignment and wrap', () => {
    const { container } = render(
      <Stack direction="horizontal" align="baseline" justify="between" wrap={false}>
        <span>One</span>
        <span>Two</span>
      </Stack>,
    );
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain('flex-row');
    expect(el.className).toContain('flex-nowrap');
    expect(el.className).toContain('items-baseline');
    expect(el.className).toContain('justify-between');
  });

  it('supports iconOnly square sizing on TactileButton', () => {
    render(
      <TactileButton iconOnly size="sm" aria-label="Close panel">
        <span aria-hidden="true">×</span>
      </TactileButton>,
    );
    const button = screen.getByRole('button', { name: 'Close panel' });
    expect(button.className).toContain('h-8');
    expect(button.className).toContain('w-8');
  });

  it('supports mono styling on TextField', () => {
    render(<TextField label="Slug" mono defaultValue="northwind-labs" />);
    const input = screen.getByRole('textbox', { name: 'Slug' });
    expect(input.className).toContain('font-mono');
  });

  it('renders EmptyState as alert for warning/danger tones', () => {
    render(<EmptyState title="Upload failed" description="Check connection." tone="danger" />);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Upload failed');
  });

  it('renders ProgressBar circular variant', () => {
    render(<ProgressBar variant="circle" size={48} value={64} label="Asset upload" />);
    const bar = screen.getByRole('progressbar', { name: 'Asset upload' });
    expect(bar.getAttribute('aria-valuenow')).toBe('64');
    expect(bar.style.width).toBe('48px');
  });

  it('renders phased and settled states through Spinner', () => {
    const { rerender } = render(<Spinner phases={['Reading', 'Drafting']} />);
    expect(screen.getByText('Reading')).toBeTruthy();
    rerender(<Spinner phases={['Reading', 'Drafting']} done="Thought for 3s" />);
    expect(screen.getAllByText('Thought for 3s').length).toBeGreaterThan(0);
  });

  it('auto-dismisses InlineAlert after durationMs and pauses on hover', () => {
    vi.useFakeTimers();
    try {
      const onDismiss = vi.fn();
      const { container } = render(
        <InlineAlert title="Clip removed" durationMs={500} onDismiss={onDismiss} />,
      );
      const alert = container.querySelector('section')!;
      fireEvent.mouseEnter(alert);
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(onDismiss).not.toHaveBeenCalled();

      fireEvent.mouseLeave(alert);
      act(() => {
        vi.advanceTimersByTime(550);
      });
      expect(onDismiss).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('supports numbered options, custom allowAlways text, and KeyValueItem details on ApprovalCard', async () => {
    const user = userEvent.setup();
    const onSelectOption = vi.fn();
    const details: KeyValueItem[] = [{ label: 'Repo', value: 'northwind/billing' }];
    render(
      <ApprovalCard
        title="Merge release branch"
        details={details}
        allowAlways="Always allow merges"
        options={[
          { id: 'squash', title: 'Squash and merge', recommended: true },
          { id: 'rebase', title: 'Rebase and merge' },
        ]}
        onSelectOption={onSelectOption}
      />,
    );
    expect(screen.getByText('northwind/billing')).toBeTruthy();
    expect(screen.getByText('Always allow merges')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Rebase and merge/ }));
    expect(onSelectOption).toHaveBeenCalledWith('rebase');
  });

  it('renders an agent hierarchy tree from TraceWaterfall when view="tree"', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const root: TraceSpan = {
      id: 'root',
      name: 'Orchestrator',
      kind: 'agent',
      status: 'running',
      start: 0,
      detail: 'Coordinate run',
      children: [
        {
          id: 'worker',
          name: 'Researcher',
          kind: 'subagent',
          status: 'done',
          start: 100,
          end: 2100,
          detail: 'Read specs',
          tokensIn: 500,
          tokensOut: 200,
          cost: 0.04,
        },
      ],
    };
    render(<TraceWaterfall root={root} view="tree" title="Agents" onOpenChange={onOpenChange} />);
    const items = screen.getAllByRole('treeitem');
    expect(items).toHaveLength(2);
    await user.click(screen.getByText('Researcher'));
    expect(onOpenChange).toHaveBeenCalledWith('worker', root.children![0]);
  });

  it('shares Option across SelectField, RadioGroup, and SegmentedControl', () => {
    const options: Option[] = [
      { value: 'fast', label: 'Fast' },
      { value: 'balanced', label: 'Balanced' },
    ];
    render(
      <div>
        <SelectField label="Mode" options={options} defaultValue="fast" onChange={() => {}} />
        <RadioGroup label="Speed" options={options} value="fast" onChange={() => {}} />
        <SegmentedControl ariaLabel="Preset" options={options} value="fast" onChange={() => {}} />
      </div>,
    );
    expect(screen.getByRole('combobox', { name: 'Mode' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Speed' })).toBeTruthy();
    expect(screen.getByRole('radiogroup', { name: 'Preset' })).toBeTruthy();
  });
});
