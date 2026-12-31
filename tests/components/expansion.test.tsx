import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchField } from '../../src/components/SearchField';
import { DatePicker } from '../../src/components/DatePicker';
import { Heatmap } from '../../src/components/Heatmap';
import { Sparkline } from '../../src/components/Sparkline';
import { SuggestionRow } from '../../src/components/SuggestionRow';
import { CitationChip } from '../../src/components/CitationChip';
import { AttachmentTray } from '../../src/components/AttachmentTray';
import { Stepper } from '../../src/components/Stepper';
import { TokenMeter } from '../../src/components/TokenMeter';
import { VoiceMeter } from '../../src/components/VoiceMeter';

describe('expansion primitives', () => {
  it('clears a search query with Escape and submits with Enter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    render(<SearchField label="Find a run" defaultValue="key" onChange={onChange} onSubmit={onSubmit} />);
    const field = screen.getByRole('searchbox', { name: 'Find a run' });
    await user.click(field);
    await user.keyboard('{Escape}');
    expect(onChange).toHaveBeenLastCalledWith('');
    await user.type(field, 'rotate{Enter}');
    expect(onSubmit).toHaveBeenCalled();
  });

  it('leaves Escape and submit to IME composition', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    render(<SearchField label="Find a run" defaultValue="key" onChange={onChange} onSubmit={onSubmit} />);
    const field = screen.getByRole('searchbox', { name: 'Find a run' });
    await user.click(field);
    fireEvent.keyDown(field, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(field, { key: 'Escape', keyCode: 229 });
    fireEvent.compositionStart(field);
    fireEvent.submit(field.closest('form')!);
    expect(onChange).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.compositionEnd(field);
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('selects a calendar day and reports the ISO date', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DatePicker defaultValue="2026-03-12" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Friday, March 13, 2026' }));
    expect(onChange).toHaveBeenCalledWith('2026-03-13');
  });

  it('moves the heatmap readout with arrow keys', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Heatmap
        label="Daily runs"
        cells={Array.from({ length: 14 }, (_, index) => ({
          date: new Date(Date.UTC(2026, 2, 2) + index * 86400000).toISOString().slice(0, 10),
          value: index + 1,
        }))}
        onChange={onChange}
      />,
    );
    const start = screen.getByRole('gridcell', { name: /Mar 2, 2026/ });
    start.focus();
    await user.keyboard('{ArrowDown}');
    expect(onChange).toHaveBeenCalledWith('2026-03-03');
    expect(document.activeElement).toBe(screen.getByRole('gridcell', { name: /Mar 3, 2026/ }));
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('2026-03-10');
    expect(document.activeElement).toBe(screen.getByRole('gridcell', { name: /Mar 10, 2026/ }));
  });

  it('moves the sparkline readout with arrow keys', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Sparkline label="Latency" values={[3, 5, 4]} labels={['Mon', 'Tue', 'Wed']} value={0} onChange={onChange} />);
    screen.getByRole('slider', { name: 'Latency' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('selects a follow-up chip', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<SuggestionRow label="Follow up" items={[{ id: 'short', label: 'Make it shorter' }]} onSelect={onSelect} />);
    await user.click(screen.getByRole('button', { name: 'Make it shorter' }));
    expect(onSelect).toHaveBeenCalledWith('short');
    expect(screen.getByRole('button', { name: 'Make it shorter' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('keeps a controlled suggestion in sync and reports an empty row', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { rerender } = render(
      <SuggestionRow
        label="Follow up"
        items={[{ id: 'short', label: 'Make it shorter' }, { id: 'cite', label: 'Add sources' }]}
        value="short"
        onSelect={onSelect}
      />,
    );
    expect(screen.getByRole('button', { name: 'Make it shorter' }).getAttribute('aria-pressed')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Add sources' }));
    expect(onSelect).toHaveBeenCalledWith('cite');
    expect(screen.getByRole('button', { name: 'Make it shorter' }).getAttribute('aria-pressed')).toBe('true');
    rerender(<SuggestionRow label="Follow up" items={[]} value={null} onSelect={onSelect} />);
    expect(screen.getByText('No suggestions')).toBeTruthy();
  });

  it('expands a citation to its snippet', async () => {
    const user = userEvent.setup();
    render(<CitationChip index={1} title="Runbook" source="Docs" snippet="Keep both keys active." href="https://example.com/runbook" />);
    await user.click(screen.getByRole('button', { name: /Runbook/ }));
    expect(screen.getByText('Keep both keys active.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open Docs/ }).getAttribute('href')).toBe('https://example.com/runbook');
  });

  it('removes an attachment', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    render(<AttachmentTray label="Attachments" items={[{ id: 'brief', name: 'brief.md' }]} onRemove={onRemove} />);
    await user.click(screen.getByRole('button', { name: 'Remove brief.md' }));
    expect(onRemove).toHaveBeenCalledWith('brief');
  });

  it('exposes upload progress and retries a failed file', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <AttachmentTray
        label="Attachments"
        items={[
          { id: 'cover', name: 'cover.png', status: 'uploading', progress: 0.42 },
          { id: 'brief', name: 'brief.md', status: 'error' },
        ]}
        onRetry={onRetry}
      />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Uploading cover.png' });
    expect(bar.getAttribute('aria-valuemin')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect(bar.getAttribute('aria-valuenow')).toBe('42');
    await user.click(screen.getByRole('button', { name: 'Retry brief.md' }));
    expect(onRetry).toHaveBeenCalledWith('brief');
  });

  it('chooses a later step', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Stepper
        label="Draft steps"
        steps={[{ id: 'brief', label: 'Read the brief' }, { id: 'draft', label: 'Draft the page' }]}
        value="brief"
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Draft the page/ }));
    expect(onChange).toHaveBeenCalledWith('draft');
  });

  it('switches an uncontrolled stepper from defaultValue', async () => {
    const user = userEvent.setup();
    render(
      <Stepper
        label="Draft steps"
        steps={[{ id: 'brief', label: 'Read the brief' }, { id: 'draft', label: 'Draft the page' }]}
        defaultValue="brief"
      />,
    );
    await user.click(screen.getByRole('button', { name: /Draft the page/ }));
    expect(screen.getByRole('button', { name: /Draft the page/ }).getAttribute('aria-current')).toBe('step');
  });

  it('exposes token and voice meters with numeric values', () => {
    render(
      <>
        <TokenMeter label="Context budget" used={8} limit={16} />
        <VoiceMeter label="Input level" level={0.5} state="listening" />
      </>,
    );
    expect(screen.getByRole('meter', { name: 'Context budget' }).getAttribute('aria-valuenow')).toBe('8');
    expect(screen.getByRole('meter', { name: 'Input level' }).getAttribute('aria-valuenow')).toBe('50');
  });

  it('warns when the token budget is near the limit', () => {
    render(<TokenMeter label="Context budget" used={28} limit={32} />);
    expect(screen.getByText('Approaching the token limit')).toBeTruthy();
  });

  it('starts voice capture from the meter control', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<VoiceMeter label="Input level" level={0.2} state="idle" onToggle={onToggle} />);
    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
