import { expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BeatGrid, BlendPad, BranchMap, DepthGallery, EditReview, FlipClock, FoilCard, ModelDuel, type BeatPattern } from '../../src';

const button = (name: string | RegExp) => screen.getByRole('button', { name });

it('BlendPad moves on both axes with fine and coarse steps, showing four weights that total 100%', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<BlendPad labels={['A', 'B', 'C', 'D']} onChange={onChange} />);
  await user.tab();
  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}{ArrowUp}');
  expect(onChange).toHaveBeenLastCalledWith([40, 51], [30.6, 20.4, 29.4, 19.6]);
  const weights = screen.getAllByText(/%$/).map(el => parseInt(el.textContent!, 10));
  expect(weights).toHaveLength(4);
  expect(weights.reduce((a, b) => a + b)).toBe(100);
});

it('BeatGrid keeps one pad in the tab order, wraps both axes and edits without mutating its input', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const pattern: BeatPattern = [[], [], [], [2]];
  const view = render(<BeatGrid defaultValue={pattern} onChange={onChange} />);
  await user.tab();
  await user.tab();
  expect(document.activeElement).toBe(button('Kick 1'));
  await user.keyboard('{ArrowLeft}{ArrowUp} ');
  expect(document.activeElement).toBe(button('Tom 8'));
  expect(button('Tom 8').getAttribute('aria-pressed')).toBe('true');
  expect(screen.getAllByRole('button').filter(el => el.tabIndex === 0)).toHaveLength(2);
  expect(pattern[3]).toEqual([2]);
  expect(onChange).toHaveBeenLastCalledWith([[], [], [], [2, 7]]);
  view.rerender(<BeatGrid value={pattern} />);
  expect((button('Kick 1') as HTMLButtonElement).disabled).toBe(true);
  expect((button('Play') as HTMLButtonElement).disabled).toBe(false);
});

it('EditReview applies decisions to the original text, supports undo and resets when a draft changes', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const view = render(<EditReview title="Draft" onChange={onChange}
    parts={['A ', { before: 'long', after: 'short' }, ' walk', { before: '.', after: '!' }]} />);
  await user.click(button('Accept'));
  expect(onChange).toHaveBeenLastCalledWith(['accept'], 'A short walk.');
  await user.click(button('Reject'));
  expect(onChange).toHaveBeenLastCalledWith(['accept', 'reject'], 'A short walk.');
  expect(document.activeElement).toBe(button('Undo last edit decision'));
  await user.keyboard('{Enter}');
  await user.click(button('Accept'));
  expect(onChange).toHaveBeenLastCalledWith(['accept', 'accept'], 'A short walk!');
  view.rerender(<EditReview title="Draft" parts={[{ before: 'One', after: 'Two' }]} />);
  expect(screen.queryByRole('button', { name: /Undo/ })).toBe(null);
  expect(screen.getByText('One').tagName).toBe('DEL');
});

it('ModelDuel hides the two sources until a choice, then clears and restores keyboard focus', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<ModelDuel prompt="Which line?" answers={[
    { text: 'First line', source: 'Brief' }, { text: 'Second line', source: 'Long' },
  ]} onChange={onChange} />);
  expect(screen.queryByText('Long')).toBe(null);
  await user.click(button(/Second line/));
  expect(onChange).toHaveBeenLastCalledWith(1);
  expect(button(/Long/).getAttribute('aria-pressed')).toBe('true');
  await user.click(button(/Hide sources/));
  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(document.activeElement).toBe(button(/First line/));
  expect(screen.queryByText('Brief')).toBe(null);
});

it('BranchMap navigates between parents, children and peers while updating the active path', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const root = { id: 'a', label: 'Root', text: 'Start here', children: [
    { id: 'b', label: 'One', text: 'First' },
    { id: 'c', label: 'Two', text: 'Second', children: [{ id: 'd', label: 'End', text: 'Final' }] },
  ] };
  render(<BranchMap root={root} onChange={onChange} />);
  button('Root').focus();
  await user.keyboard('{ArrowRight}{ArrowDown}{ArrowRight}');
  expect(document.activeElement).toBe(button('End'));
  expect(button('End').getAttribute('aria-describedby')).toBe(screen.getByText('Final').id);
  expect(button('One').hasAttribute('data-on-path')).toBe(false);
  expect(button('Two').hasAttribute('data-on-path')).toBe(true);
  await user.keyboard('{ArrowLeft}{Home}');
  expect(document.activeElement).toBe(button('Root'));
  expect(onChange.mock.calls.flat()).toEqual(['b', 'c', 'd', 'c', 'a']);
});

it('DepthGallery keeps one selected image and one tab stop across wraps and jumps', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const items = ['Blue', 'Dawn', 'Red', 'Green', 'Moon', 'Dusk'].map(label => ({ src: label + '.webp', label }));
  const view = render(<DepthGallery label="Lake" items={items} onChange={onChange} />);
  const list = screen.getByRole('listbox', { name: 'Lake' });
  await user.tab();
  expect(document.activeElement).toBe(list);
  await user.keyboard('{ArrowLeft}');
  expect(screen.getByRole('option', { selected: true }).getAttribute('aria-label')).toBe('Dusk');
  expect(list.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { selected: true }).id);
  await user.keyboard('{ArrowRight}{End}{Home}');
  await user.click(screen.getByRole('option', { name: 'Red' }));
  expect(onChange.mock.calls.flat()).toEqual([5, 0, 5, 0, 2]);
  expect(screen.getByRole('option', { selected: true }).getAttribute('aria-posinset')).toBe('3');
  view.rerender(<DepthGallery label="Lake" items={items} onChange={onChange} disabled />);
  await user.click(screen.getByRole('option', { name: 'Dawn' }));
  expect(onChange).toHaveBeenCalledTimes(5);
  view.rerender(<DepthGallery label="Lake" items={items.slice(0, 1)} />);
  expect(screen.getAllByRole('option')).toHaveLength(1);
  expect(list.tabIndex).toBe(-1);
  view.rerender(<DepthGallery label="Lake" items={[]} />);
  expect(screen.queryByRole('listbox')).toBeNull();
});

it('FoilCard exposes only the visible side and flips with native keyboard input', async () => {
  const user = userEvent.setup();
  const props = { title: 'Moon', subtitle: 'Entry', details: 'East hall' };
  const view = render(<FoilCard {...props} />);
  await user.tab();
  expect(document.activeElement).toBe(button('Moon Entry'));
  await user.keyboard(' ');
  expect(button('Moon East hall').getAttribute('aria-pressed')).toBe('true');
  await user.keyboard('{Enter}');
  expect(button('Moon Entry').getAttribute('aria-pressed')).toBe('false');
  view.rerender(<FoilCard {...props} disabled />);
  await user.click(button('Moon Entry'));
  expect(button('Moon Entry').getAttribute('aria-pressed')).toBe('false');
});

it('FlipClock turns only changed digits, pads local time, and accepts an invalid date safely', () => {
  const view = render(<FlipClock time={new Date(2026, 8, 2, 8, 9, 59)} />);
  const clock = screen.getByRole('timer');
  expect(clock.getAttribute('aria-label')).toBe('08:09:59');
  expect(clock.querySelectorAll('.clock-fall')).toHaveLength(0);
  view.rerender(<FlipClock time={new Date(2026, 8, 2, 8, 10)} />);
  expect(clock.querySelectorAll('.clock-fall')).toHaveLength(4);
  view.rerender(<FlipClock time={new Date(2026, 8, 2, 8, 10)} showSeconds={false} />);
  expect(clock.getAttribute('aria-label')).toBe('08:10');
  view.rerender(<FlipClock time={new Date(NaN)} />);
  expect(clock.getAttribute('aria-label')).toBe('--:--:--');
});

it('FlipClock ticks at the minute boundary and clears its timer when unmounted', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 8, 2, 23, 59, 59, 890));
    const view = render(<FlipClock showSeconds={false} />);
    const clock = screen.getByRole('timer');
    act(() => vi.advanceTimersByTime(109));
    expect(clock.getAttribute('aria-label')).toBe('23:59');
    act(() => vi.advanceTimersByTime(1));
    expect(clock.getAttribute('aria-label')).toBe('00:00');
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
