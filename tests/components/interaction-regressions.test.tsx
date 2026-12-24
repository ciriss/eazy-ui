import { useState } from 'react';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioTrackChip } from '../../src/components/AudioTrackChip';
import { AiAnswer } from '../../src/components/AiAnswer';
import { MotionPreferenceProvider } from '../../src/context/MotionPreferenceContext';
import { PixelLoader } from '../../src/components/PixelLoader';
import { ThinkingTrace } from '../../src/components/ThinkingTrace';
import { ThinkingLoader } from '../../src/components/ThinkingLoader';
import { AgentPlan } from '../../src/components/AgentPlan';
import { AgentRun } from '../../src/screens/AgentRun';
import { ApprovalInbox } from '../../src/screens/ApprovalInbox';
import { Accordion } from '../../src/components/Accordion';
import { ActionPopover, ConfirmDialog } from '../../src/components/ActionPopover';
import { ChatStream } from '../../src/components/ChatStream';
import { CommandPalette } from '../../src/components/CommandPalette';
import { ContactSheet } from '../../src/components/ContactSheet';
import { ContextWindow } from '../../src/components/ContextWindow';
import { DataTable, type DataColumn } from '../../src/components/DataTable';
import { ExportSheet } from '../../src/components/ExportSheet';
import { InlineAlert } from '../../src/components/InlineAlert';
import { MessageActions } from '../../src/components/MessageActions';
import { ModelPicker } from '../../src/components/ModelPicker';
import { NotificationStack, type Notice } from '../../src/components/NotificationStack';
import { PrecisionSlider } from '../../src/components/PrecisionSlider';
import { PromptBox } from '../../src/components/PromptBox';
import { NumberInput } from '../../src/components/NumberInput';
import { RecoveryState } from '../../src/components/RecoveryState';
import { RevisionStack } from '../../src/components/RevisionStack';
import { UndoToastSpecimen } from '../../src/components/SpecimenStage';
import { UndoToast } from '../../src/components/UndoToast';
import { RunControls } from '../../src/components/RunControls';
import { REEL_PRESETS } from '../../src/data/primitives';
import { SquircleReelCard } from '../../src/components/SquircleReelCard';
import { TagInput } from '../../src/components/TagInput';
import { IconButton, TactileButton } from '../../src/components/TactileButton';
import { TextField } from '../../src/components/TextField';
import { Tooltip } from '../../src/components/Tooltip';
import { ForcedState } from '../../src/context/ForcedStateContext';

function rejectClipboard() {
  const writeText = vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
  return writeText;
}

function resolveClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
  return writeText;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(URL, 'createObjectURL');
  Reflect.deleteProperty(URL, 'revokeObjectURL');
});

it('stays still under reduced motion and phases a wave by diagonal', () => {
  const { rerender } = render(<PixelLoader grid={4} pattern="wave" />);
  const cells = screen.getByRole('status').children;
  expect(cells).toHaveLength(16);
  const delay = (i: number) => (cells[i] as HTMLElement).style.animationDelay;
  expect(delay(1)).toBe(delay(4));
  expect(delay(1)).not.toBe(delay(0));
  rerender(<PixelLoader grid={4} pattern="scan" />);
  expect(delay(1)).not.toBe(delay(4));
  rerender(<MotionPreferenceProvider forcedReducedMotion><ThinkingTrace /></MotionPreferenceProvider>);
  expect(document.querySelector('[data-pixel-pattern]')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Replay' })).toBeNull();
});

it('shows actual elapsed time and leaves a completed loader out of the tab order', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const { rerender } = render(<ThinkingLoader phase={1} />);
  expect(screen.queryByRole('button')).toBeNull();
  vi.setSystemTime(Date.now() + 4300);
  rerender(<ThinkingLoader done />);
  expect(screen.getAllByText('Thought for 4s').length).toBeGreaterThan(0);
  expect(screen.queryByRole('button')).toBeNull();
});

it('excludes the retry wait from both the step and the run duration', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const plan = (status: 'active' | 'failed' | 'done') => (
    <AgentPlan status={status === 'done' ? 'done' : 'running'} onRun={() => {}}
      steps={[{ id: 'one', title: 'Review', status }]} />
  );
  const { rerender } = render(plan('active'));
  vi.setSystemTime(Date.now() + 800);
  rerender(plan('failed'));
  expect(screen.getByText('Paused · 0/1')).toBeTruthy();
  vi.setSystemTime(Date.now() + 5000);
  rerender(plan('active'));
  vi.setSystemTime(Date.now() + 1400);
  rerender(plan('done'));
  expect(screen.getByText('1.4s')).toBeTruthy();
  expect(screen.getByText('Done in 2.2s')).toBeTruthy();
});

it('stops repeating at the limit even when pointerup never reaches the disabled stepper', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  const change = vi.fn();
  render(<NumberInput label="Count" min={0} defaultValue={1} max={3} onValueChange={change} />);
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Increase Count' }), { button: 0 });
  act(() => vi.advanceTimersByTime(900));
  fireEvent.click(screen.getByRole('button', { name: 'Decrease Count' }));
  act(() => vi.advanceTimersByTime(300));
  expect(change.mock.calls.flat()).toEqual([2, 3, 2]);
});

it('omits empty source controls and exposes a failed answer copy', async () => {
  const write = rejectClipboard();
  render(<AiAnswer answer="Plain answer" sources={[]} followUps={['Next?']} />);
  expect(screen.queryByRole('group', { name: 'Follow-ups' })).toBeNull();
  expect(screen.queryByRole('region', { name: 'Source preview' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Copy answer' }));
  expect(await screen.findByRole('button', { name: 'Retry copy' })).toBeTruthy();
  expect(write).toHaveBeenCalledWith('Plain answer');
});

it('opens every source in a grouped citation and keeps uncited sources reachable', () => {
  const sources = ['One', 'Two', 'Three'].map(name => ({ id: name, name, title: name, snippet: name + ' excerpt' }));
  const onSourceOpen = vi.fn();
  render(<AiAnswer answer="See [1,2]." sources={sources} onSourceOpen={onSourceOpen} />);
  const [first, second, third] = screen.getAllByRole('button', { name: /^Preview source/ });
  fireEvent.keyDown(first, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(second);
  fireEvent.click(second);
  expect(onSourceOpen).toHaveBeenLastCalledWith(sources[1]);
  fireEvent.mouseEnter(third);
  expect(screen.getByText('Three excerpt')).toBeTruthy();
  fireEvent.mouseLeave(third);
  expect(screen.getByText('Two excerpt')).toBeTruthy();
  fireEvent.keyDown(second, { key: 'Escape' });
  expect(screen.getByText('One excerpt')).toBeTruthy();
});

it('prefers direct command names and only matches abbreviations in names', () => {
  const close = vi.fn();
  const run = vi.fn();
  render(<CommandPalette open onClose={close} onRun={run} commands={[
    { id: 'a', label: 'Spinner', group: 'Controls', keywords: 'running loading indicator' },
    { id: 'b', label: 'Agent Run', group: 'Screens' },
    { id: 'c', label: 'RunControls', group: 'Controls' },
    { id: 'd', label: 'SquircleReelCard', group: 'Video' },
  ]} />);
  const query = screen.getByRole('combobox');
  fireEvent.change(query, { target: { value: ' Run ' } });
  expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['RunControls', 'Agent Run']);
  fireEvent.change(query, { target: { value: 'loading' } });
  expect(screen.getByRole('option').textContent).toBe('Spinner');
  fireEvent.change(query, { target: { value: 'sqrc' } });
  fireEvent.keyDown(query, { key: 'Escape', isComposing: true });
  expect(close).not.toHaveBeenCalled();
  fireEvent.keyDown(query, { key: 'Enter' });
  expect(run).toHaveBeenCalledWith(expect.objectContaining({ id: 'd' }));
});

it('preserves fractional starting positions on an integer scale', () => {
  render(<PrecisionSlider label="Blend" min={0} max={10} defaultValue={2.5} />);
  expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('2.5');
});

it('keeps slider steps precise and restores the original value between steps', () => {
  const change = vi.fn();
  render(<PrecisionSlider label="Gain" min={0.05} max={0.98} step={0.1} defaultValue={0.37} onChange={change} />);
  const slider = screen.getByRole('slider', { name: 'Gain' });
  fireEvent.keyDown(slider, { key: 'Home' });
  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  expect(slider.getAttribute('aria-valuetext')).toBe('0.15');
  fireEvent.keyDown(slider, { key: 'End' });
  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  fireEvent.keyDown(slider, { key: 'r', metaKey: true });
  expect(slider.getAttribute('aria-valuenow')).toBe('0.98');
  fireEvent.keyDown(slider, { key: 'ArrowLeft' });
  fireEvent.keyDown(slider, { key: 'r' });
  expect(change.mock.calls.flat()).toEqual([0.05, 0.15, 0.98, 0.95, 0.37]);
  expect(screen.queryByRole('button', { name: 'Reset Gain' })).toBeNull();
});

it('lets the keyboard walk back from a partial step and returns focus after a reset', () => {
  const change = vi.fn();
  render(<>
    <NumberInput min={0.05} max={0.98} step={0.1} defaultValue={0.98} onValueChange={change} />
    <PrecisionSlider label="Gain" min={0} max={10} defaultValue={2.5} />
  </>);
  const input = screen.getByRole('spinbutton');
  fireEvent.focus(input);
  fireEvent.blur(input);
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'ArrowUp' });
  expect(change.mock.calls.flat()).toEqual([0.95, 0.98]);
  const slider = screen.getByRole('slider');
  fireEvent.keyDown(slider, { key: 'ArrowLeft' });
  expect(slider.getAttribute('aria-valuenow')).toBe('2');
  fireEvent.click(screen.getByRole('button', { name: 'Reset Gain' }));
  expect(document.activeElement).toBe(slider);
});

it('shows transport only for playable tracks and keeps manual waveform seeking', () => {
  const onSeekSec = vi.fn();
  const { rerender } = render(<AudioTrackChip track={{ name: 'Intro', durationSec: 60 }} onSeekSec={onSeekSec} />);
  expect(screen.queryByRole('button')).toBeNull();
  fireEvent.keyDown(screen.getByRole('slider'), { key: 'End' });
  expect(onSeekSec).toHaveBeenCalledWith(60);
  rerender(<AudioTrackChip />);
  expect(screen.getByRole('button', { name: 'Play soundtrack preview' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Replace soundtrack file' })).toBeNull();
});

it('shows the decoded video duration and restores the animation clock on fallback', () => {
  const videoPreset = { ...REEL_PRESETS[0], videoSrc: '/demo-reel.mp4' };
  const { container, rerender } = render(<SquircleReelCard preset={videoPreset} durationMs={8000} />);
  const video = container.querySelector('video')!;
  vi.spyOn(video, 'pause').mockImplementation(() => {});
  Object.defineProperty(video, 'duration', { value: 62.3 });
  fireEvent.loadedData(video);
  expect(screen.getByText('01:02')).toBeTruthy();
  fireEvent.error(video);
  expect(screen.getByText('00:08')).toBeTruthy();
  rerender(<SquircleReelCard preset={videoPreset} preferProcedural />);
  expect(screen.getByText('00:06')).toBeTruthy();
  rerender(<SquircleReelCard preset={videoPreset} />);
  expect(container.querySelector('video')).toBeTruthy();
});

describe('keyboard and disabled-state regressions', () => {
  it('keeps the selected plan step, trace and run controls in sync', async () => {
    const user = userEvent.setup();
    render(<AgentRun />);
    const step = screen.getByRole('button', { name: 'Inspect Map the checkout entry points' });
    step.focus();
    await user.keyboard('{Enter}');
    expect(step.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('treeitem', { selected: true }).textContent).toContain('Map checkout');
    await user.keyboard(' ');
    expect(step.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(/\$0\.31 ·/)).toBeTruthy();

    const chat = screen.getByRole('radio', { name: 'Chat' });
    await user.click(chat);
    expect(chat.getAttribute('aria-checked')).toBe('true');
    await user.click(screen.getByRole('radio', { name: 'Act' }));
    await user.click(screen.getByRole('button', { name: 'Permissions: Ask first' }));
    await user.click(screen.getByText('Edits only'));
    expect(screen.getByRole('button', { name: 'Permissions: Edits only' })).toBeTruthy();

    await user.type(screen.getByRole('textbox'), 'Keep the footer{Enter}');
    expect(screen.getByText('Keep the footer')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Stop/ }));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('stopped')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    await user.click(screen.getByRole('button', { name: 'Deny' }));
    expect(screen.getByText('failed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.queryByText('Keep the footer')).toBeNull();
    await user.click(screen.getByRole('button', { name: /Approve/ }));
    expect(await screen.findByText('Pull request opened')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Run plan' })).toBeNull();
  });

  it('keeps the filtered queue selection when a decision has a pending advance', () => {
    vi.useFakeTimers();
    render(<ApprovalInbox />);
    fireEvent.click(screen.getByRole('button', { name: /Merge release/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Deny' }));
    fireEvent.click(screen.getByRole('radio', { name: /Waiting/ }));
    const first = screen.getByRole('button', { name: /Send the October/ });
    expect(first.getAttribute('aria-pressed')).toBe('true');
    act(() => vi.advanceTimersByTime(1000));
    expect(first.getAttribute('aria-pressed')).toBe('true');
  });

  it('Accordion skips disabled headers in every direction', async () => {
    const user = userEvent.setup();
    render(
      <Accordion
        items={[
          { id: 'plan', title: 'Plan', content: 'Plan body' },
          { id: 'render', title: 'Render', content: 'Render body', disabled: true },
          { id: 'export', title: 'Export', content: 'Export body' },
          { id: 'archive', title: 'Archive', content: 'Archive body' },
        ]}
      />,
    );

    const plan = screen.getByRole('button', { name: 'Plan' });
    plan.focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Export' }));
    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(plan);
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Archive' }));
  });

  it('NumberInput readOnly disables both steppers and Home/End commits the displayed value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container, rerender } = render(
      <NumberInput label="Tokens" defaultValue={2} min={0} max={10} readOnly name="tokens" />,
    );
    expect(screen.getByRole('button', { name: 'Decrease Tokens' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Increase Tokens' }).hasAttribute('disabled')).toBe(true);
    const readOnlyInput = screen.getByRole('spinbutton', { name: 'Tokens' }) as HTMLInputElement;
    readOnlyInput.focus();
    await user.keyboard('{ArrowUp}');
    expect(readOnlyInput.value).toBe('2');

    rerender(
      <NumberInput
        label="Tokens"
        defaultValue={2}
        min={0}
        max={10}
        name="tokens"
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole('spinbutton', { name: 'Tokens' });
    input.focus();
    await user.keyboard('{End}');
    expect((input as HTMLInputElement).value).toBe('10');
    expect(onValueChange).toHaveBeenLastCalledWith(10);
    await user.keyboard('{Home}');
    expect((input as HTMLInputElement).value).toBe('0');
    expect(onValueChange).toHaveBeenLastCalledWith(0);

    rerender(<NumberInput label="Tokens" defaultValue={2} disabled name="tokens" />);
    expect(container.querySelector('input[type="hidden"]')?.hasAttribute('disabled')).toBe(true);
  });

  it('TextField supports clear on an uncontrolled value without losing focus', async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    render(<TextField label="Name" clearable onClear={onClear} />);
    const input = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
    expect(screen.queryByRole('button', { name: 'Clear Name' })).toBeNull();
    await user.type(input, 'Atlas');
    await user.click(screen.getByRole('button', { name: 'Clear Name' }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });

  it('leaves tag separators and numeric arrow keys to an active input method', () => {
    const onTags = vi.fn();
    const onNumber = vi.fn();
    render(<>
      <TagInput label="Topics" onChange={onTags} splitOnSpace />
      <NumberInput label="Count" defaultValue={2} onValueChange={onNumber} />
    </>);
    const field = screen.getByRole('textbox', { name: 'Topics' });
    fireEvent.change(field, { target: { value: 'Design' } });
    for (const key of [',', ' ', 'Enter']) fireEvent.keyDown(field, { key, isComposing: true });
    fireEvent.keyDown(field, { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'ArrowDown', isComposing: true });
    expect(onTags).not.toHaveBeenCalled();
    expect(onNumber).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onTags).toHaveBeenCalledWith(['Design']);
  });

  it('TagInput removes hidden form values when disabled', () => {
    const { container } = render(
      <TagInput label="Reviewers" defaultValue={['mira@example.com']} name="reviewers" disabled />,
    );
    expect(container.querySelector('input[type="hidden"]')?.hasAttribute('disabled')).toBe(true);
  });

  it('field descriptions never reference helper text replaced by an error', () => {
    render(
      <>
        <span id="external-note">External note</span>
        <TextField
          label="Workspace"
          description="Visible on the intranet"
          error="Use at least three characters"
          aria-describedby="external-note"
        />
      </>,
    );
    const input = screen.getByRole('textbox', { name: 'Workspace' });
    const ids = input.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids).toHaveLength(2);
    for (const id of ids) expect(document.getElementById(id)).not.toBeNull();
    expect(ids.some((id) => id.endsWith('-description'))).toBe(false);
  });

  it('ContactSheet blocks card selection while loading', () => {
    render(
      <ForcedState state="loading">
        <ContactSheet />
      </ForcedState>,
    );
    for (const button of screen.getAllByRole('button')) {
      expect(button.hasAttribute('disabled')).toBe(true);
    }
  });

  it('RevisionStack uses sibling buttons and preserves focus after restore', async () => {
    const user = userEvent.setup();
    const onRestore = vi.fn();
    render(<RevisionStack onRestore={onRestore} />);
    expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull();
    const revision3 = screen.getByRole('button', { name: /Select revision 3:/ });
    expect(revision3.querySelector('button')).toBeNull();

    revision3.focus();
    await user.keyboard('{ArrowDown}');
    expect(
      screen.getByRole('button', { name: /Select revision 2:/ }).getAttribute('aria-current'),
    ).toBe('true');

    expect(onRestore).not.toHaveBeenCalled();
    const applied = () => screen.getByText('Current').closest('li')?.textContent;
    expect(applied()).toContain('v4');
    await user.click(screen.getByRole('button', { name: 'Restore' }));
    expect(onRestore).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ rev: 2 }));
    expect(applied()).toContain('v2');
    expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull();
    await waitFor(() => {
      const selected = document.activeElement;
      expect(selected?.getAttribute('aria-label')?.startsWith('Select revision')).toBe(true);
      expect(selected?.getAttribute('aria-current')).toBe('true');
    });
  });

  it('does not offer restoration for a controlled selection with no restore handler', () => {
    render(<RevisionStack activeRev={2} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Backdrop contrast')).toBeTruthy();
  });

  it('restores a clip on undo and keeps it removed on dismiss', async () => {
    const user = userEvent.setup();
    render(<UndoToastSpecimen preview={false} forcedState="default" />);
    await user.click(screen.getByRole('button', { name: /^Undo/ }));
    expect(screen.getByAltText('Restored clip')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull());
    await user.click(screen.getByRole('button', { name: /Remove clip/ }));
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByAltText('Restored clip')).toBeNull();
    expect(screen.getByRole('button', { name: 'Replay' })).toBeTruthy();
  });

  it('pauses undo on focus and expires exactly once after focus leaves', () => {
    vi.useFakeTimers();
    const expire = vi.fn();
    render(<UndoToast item={{ id: 'clip', label: 'Removed', durationMs: 200 }} onUndo={vi.fn()} onDismiss={vi.fn()} onExpire={expire} />);
    const button = screen.getByRole('button', { name: /^Undo/ });
    fireEvent.focus(button);
    act(() => vi.advanceTimersByTime(600));
    expect(expire).not.toHaveBeenCalled();
    fireEvent.blur(button);
    act(() => vi.advanceTimersByTime(600));
    expect(expire).toHaveBeenCalledTimes(1);
  });

  it('ModelPicker moves the visible effort and keyboard focus together', async () => {
    const user = userEvent.setup();
    const onEffortChange = vi.fn();
    render(<ModelPicker defaultOpen defaultThinking defaultEffort="low" onEffortChange={onEffortChange} />);
    screen.getByRole('radio', { name: 'Low' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(onEffortChange).toHaveBeenCalledWith('medium');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Medium', checked: true }));
  });

  it('ModelPicker keeps inspected details in sync with Home and End', async () => {
    const user = userEvent.setup();
    const { container } = render(<ModelPicker defaultOpen />);
    const listbox = screen.getByRole('listbox', { name: 'Models' });
    listbox.focus();

    await user.keyboard('{End}');
    expect(listbox.getAttribute('aria-activedescendant')).toMatch(/haiku$/);
    expect(container.textContent).toContain('$4 / M in');
    await user.keyboard('{Home}');
    expect(listbox.getAttribute('aria-activedescendant')).toMatch(/sonnet$/);
    expect(container.textContent).toContain('$15 / M in');
  });

  it('ActionPopover closes on Tab and restores a predictable navigation point', async () => {
    const user = userEvent.setup();
    render(
      <ActionPopover
        triggerLabel="Open actions"
        items={[{ id: 'edit', label: 'Edit' }]}
        onSelect={() => {}}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Open actions' });
    await user.click(trigger);
    expect(await screen.findByRole('menu')).toBeTruthy();
    const item = screen.getByRole('menuitem', { name: 'Edit' });
    await waitFor(() => expect(document.activeElement).toBe(item));
    await user.keyboard('{Tab}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});

describe('overlay and transient-focus regressions', () => {
  it('Tooltip remains available when the pointer moves onto its content', () => {
    vi.useFakeTimers();
    render(
      <Tooltip content="Persistent explanation" delayMs={0}>
        <button type="button">Show help</button>
      </Tooltip>,
    );
    const wrapper = screen.getByRole('button', { name: 'Show help' }).parentElement!;
    fireEvent.mouseEnter(wrapper);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    const tooltip = screen.getByRole('tooltip');
    fireEvent.mouseLeave(wrapper);
    fireEvent.mouseEnter(tooltip);
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(screen.getByRole('tooltip')).toBe(tooltip);
    expect(tooltip.className).toContain('pointer-events-auto');
  });

  it('ConfirmDialog isolates the background, locks scroll and restores focus', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open confirmation
          </button>
          <ConfirmDialog
            open={open}
            title="Delete draft"
            onClose={() => setOpen(false)}
            onConfirm={() => {}}
          />
        </>
      );
    }

    const user = userEvent.setup();
    const { container } = render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Open confirmation' });
    await user.click(trigger);
    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    await waitFor(() => expect(document.activeElement).toBe(cancel));
    expect(container.hasAttribute('inert')).toBe(true);
    expect(container.getAttribute('aria-hidden')).toBe('true');
    expect(document.body.style.overflow).toBe('hidden');

    await user.click(cancel);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(container.hasAttribute('inert')).toBe(false);
    expect(container.hasAttribute('aria-hidden')).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);
  });

  it('ConfirmDialog restores focus when unmounted directly', async () => {
    const view = render(
      <>
        <button type="button">Return target</button>
        <ConfirmDialog open={false} title="Delete draft" onClose={() => {}} onConfirm={() => {}} />
      </>,
    );
    const target = screen.getByRole('button', { name: 'Return target' });
    target.focus();
    view.rerender(
      <>
        <button type="button">Return target</button>
        <ConfirmDialog open title="Delete draft" onClose={() => {}} onConfirm={() => {}} />
      </>,
    );
    await screen.findByRole('button', { name: 'Cancel' });
    target.focus();
    view.rerender(<button type="button">Return target</button>);
    await waitFor(() => expect(document.activeElement).toBe(target));
  });

  it('NotificationStack moves focus to the next front notice after dismissal', async () => {
    const notices: Notice[] = [
      { id: 'first', title: 'First notice', text: 'First body' },
      { id: 'second', title: 'Second notice', text: 'Second body' },
    ];
    const user = userEvent.setup();
    render(<NotificationStack notices={notices} />);
    await user.click(screen.getByRole('button', { name: 'Dismiss First notice' }));
    const next = await screen.findByRole('button', { name: 'Dismiss Second notice' });
    await waitFor(() => expect(document.activeElement).toBe(next));
  });
});

describe('honest async outcomes and optional actions', () => {
  it('offers real local speech only on request and cancels it when the text changes', () => {
    const local = { localService: true, default: false };
    const synth = Object.assign(new EventTarget(), {
      getVoices: vi.fn().mockReturnValue([{ localService: false, default: true }]),
      speak: vi.fn(),
      cancel: vi.fn(),
    });
    vi.stubGlobal('speechSynthesis', synth);
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
    const { rerender } = render(<MessageActions text="One" />);
    expect(screen.queryByRole('button', { name: 'Regenerate response' })).toBeNull();
    rerender(<MessageActions text="One" actions={['speak']} />);
    expect(screen.queryByRole('button', { name: 'Read aloud' })).toBeNull();
    synth.getVoices.mockReturnValue([local]);
    act(() => { synth.dispatchEvent(new Event('voiceschanged')); });
    fireEvent.click(screen.getByRole('button', { name: 'Read aloud' }));
    expect(synth.speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'One', voice: local }));
    rerender(<MessageActions text="Two" actions={['speak']} />);
    expect(synth.cancel).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Read aloud' })).toBeTruthy();
  });

  it('hides disconnected actions and only submits a downvote after a reason', () => {
    const feedback = vi.fn();
    const { rerender } = render(<MessageActions text="Answer" versions={3} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Copy message' })).toBeTruthy();
    rerender(<MessageActions text="Answer" onFeedback={feedback} />);
    const down = screen.getByRole('button', { name: 'Bad response' });
    fireEvent.click(down);
    fireEvent.click(screen.getByRole('button', { name: 'Other' }));
    const input = screen.getByRole('textbox', { name: 'Feedback reason' });
    fireEvent.change(input, { target: { value: '信息不全' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(feedback).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(feedback).toHaveBeenCalledWith('down', '信息不全');
    expect(down.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(down);
    expect(feedback).toHaveBeenLastCalledWith(null);
  });

  it('MessageActions reports clipboard failure without invoking onCopy', async () => {
    const user = userEvent.setup();
    const writeText = rejectClipboard();
    const onCopy = vi.fn();
    const { container } = render(<MessageActions text="A message" onCopy={onCopy} />);
    await user.click(screen.getByRole('button', { name: 'Copy message' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('A message'));
    expect(onCopy).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Copied' })).toBeNull();
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Copy failed');
    expect(screen.getByRole('button', { name: 'Retry copy' })).toBeTruthy();
  });

  it('MessageActions implements the Ctrl/Cmd+C shortcut', async () => {
    const user = userEvent.setup();
    const writeText = resolveClipboard();
    render(<MessageActions text="Keyboard copy" />);
    screen.getByRole('button', { name: 'Copy message' }).focus();
    await user.keyboard('{Control>}c{/Control}');
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Keyboard copy'));
  });

  it('ChatStream keeps the draft on Enter while composing with an IME', () => {
    const onDispatch = vi.fn();
    render(<ChatStream onDispatch={onDispatch} />);
    const composer = screen.getByLabelText('Ask for a change');
    fireEvent.change(composer, { target: { value: '改成深色' } });
    fireEvent.keyDown(composer, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(composer, { key: 'Enter', keyCode: 229 });
    expect(onDispatch).not.toHaveBeenCalled();
    fireEvent.keyDown(composer, { key: 'Enter' });
    expect(onDispatch).toHaveBeenCalledWith('改成深色');
  });

  it('ChatStream exposes a retry after clipboard failure', async () => {
    const user = userEvent.setup();
    rejectClipboard();
    const onCopyTurn = vi.fn();
    render(<ChatStream onCopyTurn={onCopyTurn} />);
    await user.click(screen.getAllByRole('button', { name: 'Copy turn' })[0]);
    expect(await screen.findByRole('button', { name: 'Copy failed, try again' })).toBeTruthy();
    expect(onCopyTurn).not.toHaveBeenCalled();
  });

  it('ExportSheet labels its local sequence as a preview, not a downloaded file', async () => {
    const user = userEvent.setup();
    render(<ExportSheet />);
    const preview = screen.getByRole('button', { name: 'Preview export' });
    expect(screen.queryByRole('button', { name: 'Download MP4' })).toBeNull();
    await user.click(preview);
    expect(screen.getByText(/Previewing the export sequence/).textContent).toContain(
      'No file is created',
    );
  });

  it('ExportSheet surfaces a rejected exporter and a rejected clipboard write', async () => {
    const user = userEvent.setup();
    rejectClipboard();
    const onExportMp4 = vi.fn().mockRejectedValue(new Error('Renderer unavailable'));
    render(<ExportSheet onExportMp4={onExportMp4} />);
    await user.click(screen.getByRole('button', { name: 'Export MP4' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Export failed. Try again.');

    await user.click(screen.getByRole('radio', { name: 'Link' }));
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await screen.findByRole('button', { name: 'Retry copy' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Copied' })).toBeNull();
  });

  it('ContextWindow keeps the original conversation after a rejected compaction', async () => {
    const user = userEvent.setup();
    const onCompact = vi.fn().mockRejectedValue(new Error('Compaction unavailable'));
    render(<ContextWindow onCompact={onCompact} />);
    await user.click(screen.getByRole('button', { name: 'Compact conversation' }));
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Compaction failed. The conversation is unchanged.',
    );
    expect(screen.getByRole('button', { name: 'Compact conversation' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Compacted' })).toBeNull();
  });

  it('PromptBox surfaces a rejected submission and permits a retry', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockRejectedValue(new Error('Dispatch unavailable'));
    render(<PromptBox onSubmit={onSubmit} />);
    await user.click(screen.getByRole('button', { name: 'Dispatch prompt' }));
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Prompt could not be dispatched. Try again.',
    );
    expect(screen.getByRole('button', { name: 'Dispatch prompt' }).hasAttribute('disabled')).toBe(
      false,
    );
    expect(screen.queryByRole('button', { name: 'Prompt dispatched' })).toBeNull();
  });

  it('PromptBox labels callback-free submission as validation', async () => {
    const user = userEvent.setup();
    render(<PromptBox />);
    await user.click(screen.getByRole('button', { name: 'Dispatch prompt' }));
    expect(await screen.findByRole('button', { name: 'Prompt validated' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Prompt dispatched' })).toBeNull();
  });

  it('PromptBox keeps the dispatch button primary while the check is showing', async () => {
    const user = userEvent.setup();
    render(<PromptBox />);
    await user.click(screen.getByRole('button', { name: 'Dispatch prompt' }));
    const validated = await screen.findByRole('button', { name: 'Prompt validated' });
    expect(validated.className).toContain('primary-action');
  });

  it('uses one disclosure for the whole stack and keeps removal available for the last image', async () => {
    const user = userEvent.setup();
    const { container } = render(<PromptBox />);
    const stack = screen.getByRole('button', { name: '2 images' });
    expect(stack.getAttribute('aria-expanded')).toBe('false');
    await user.click(stack);
    const remove = screen.getAllByRole('button', { name: /^Remove / });
    expect(remove).toHaveLength(2);
    await user.click(remove[0]);
    expect(screen.queryByRole('button', { name: /\d+ images?/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(1);
    fireEvent.drop(container.firstChild!, { dataTransfer: { files: [new File(['x'], 'note.txt', { type: 'text/plain' })] } });
    expect(screen.getByRole('alert').textContent).toMatch(/only images/i);
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });

  it('PromptBox revokes upload URLs on removal and unmount', async () => {
    const user = userEvent.setup();
    let nextUrl = 0;
    const createObjectURL = vi.fn(() => `blob:upload-${++nextUrl}`);
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    const { container, unmount } = render(<PromptBox initialAttachments={[]} />);
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const upload = () =>
      fireEvent.change(fileInput, {
        target: { files: [new File(['pixels'], 'frame.png', { type: 'image/png' })] },
      });

    upload();
    await user.click(await screen.findByRole('button', { name: 'Remove frame.png' }));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:upload-1');
    upload();
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:upload-2');
  });

  it('TactileButton keeps the success label intact on text-only actions', async () => {
    const user = userEvent.setup();
    render(
      <TactileButton onAction={() => undefined} resetAfterMs={0}>
        Preview
      </TactileButton>,
    );
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    const button = await screen.findByRole('button', { name: 'Preview' });
    expect(button.getAttribute('data-phase')).toBe('success');
    expect(button.textContent).toContain('Preview');
    expect(button.querySelector('.truncate')).toBeNull();
  });

  it('TactileButton and IconButton expose rejected actions as retryable errors', async () => {
    const user = userEvent.setup();
    const error = new Error('Action unavailable');
    const onAction = vi.fn().mockRejectedValue(error);
    const onActionError = vi.fn();
    const { container } = render(
      <>
        <TactileButton
          onAction={onAction}
          onActionError={onActionError}
          errorLabel="Retry export"
          resetAfterMs={0}
        >
          Export
        </TactileButton>
        <IconButton aria-label="Export icon" onAction={onAction} resetAfterMs={0}>
          <span aria-hidden="true">+</span>
        </IconButton>
      </>,
    );

    await user.click(screen.getByRole('button', { name: 'Export' }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Retry export');
    expect(onActionError).toHaveBeenCalledWith(error);
    expect(container.querySelector('[data-phase="error"]')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Retry export' }));
    expect(onAction).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: 'Export icon' }));
    expect(onAction).toHaveBeenCalledTimes(3);
  });

  it('controlled ChatStream without onDispatch is read-only and never drops a draft', () => {
    render(
      <ChatStream
        messages={[{ id: 'only', role: 'assistant', body: 'Read this turn' }]}
      />,
    );
    const composer = screen.getByLabelText('Ask for a change') as HTMLTextAreaElement;
    expect(composer.hasAttribute('disabled')).toBe(true);
    expect(composer.placeholder).toBe('Read-only transcript');
  });

  it('does not render run controls whose callbacks are absent', () => {
    const { rerender } = render(<RunControls status="running" />);
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    rerender(<RunControls status="stopped" />);
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Dismiss the run' })).toBeNull();
  });

  it('supports a queue-only composer without a dead send button or premature IME submission', () => {
    const onQueue = vi.fn();
    render(<RunControls status="running" onQueue={onQueue} />);
    const input = screen.getByRole('textbox', { name: 'Queue a message' });
    expect(screen.queryByRole('button', { name: 'Steer the running agent' })).toBeNull();
    fireEvent.change(input, { target: { value: 'Keep this' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(onQueue).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onQueue).toHaveBeenCalledWith('Keep this');
  });

  it('RecoveryState does not render dead actions without handlers', () => {
    render(<RecoveryState />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('does not render alert actions whose handlers are absent', () => {
    render(<InlineAlert title="Request failed" actionLabel="Retry" />);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});

describe('DataTable selection and paging', () => {
  const rows = [
    { id: 'a', name: 'Alpha' },
    { id: 'b', name: 'Beta' },
  ];
  const columns: Array<DataColumn<(typeof rows)[number]>> = [
    { id: 'name', header: 'Name', cell: (row) => row.name, sortValue: (row) => row.name },
  ];

  it('exposes mixed selection through the native indeterminate property', async () => {
    const user = userEvent.setup();
    render(<DataTable data={rows} columns={columns} caption="Rows" selectable />);
    const selectAll = screen.getByRole('checkbox', {
      name: 'Select visible rows',
    }) as HTMLInputElement;
    await user.click(screen.getByRole('checkbox', { name: 'Select row a' }));
    expect(selectAll.indeterminate).toBe(true);
    await user.click(selectAll);
    expect(selectAll.indeterminate).toBe(false);
    expect(selectAll.checked).toBe(true);
  });

  it('returns to page one when sorting changes', async () => {
    const user = userEvent.setup();
    render(<DataTable data={rows} columns={columns} caption="Rows" pageSize={1} />);
    await user.click(screen.getByRole('button', { name: 'Page 2' }));
    expect(screen.getByText('2–2 of 2')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Name' }));
    expect(screen.getByText('1–1 of 2')).toBeTruthy();
  });
});
