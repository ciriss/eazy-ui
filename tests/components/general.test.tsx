import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Breadcrumbs, ColorPicker, Combobox, DateRangePicker, FileDropzone, PinInput, RangeSlider } from '../../src';
import { fromHex, toHex } from '../../src/utils/color';

const button = (name: string | RegExp) => screen.getByRole('button', { name });

it('Combobox skips disabled matches and leaves Enter to IME composition', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Combobox label="Owner" defaultValue="a" onChange={onChange} options={[
    { label: 'Alice', value: 'a' }, { label: 'Bob', value: 'b', disabled: true },
    { label: 'Chloe', value: 'c', description: 'QA' },
  ]} />);
  const field = screen.getByRole<HTMLInputElement>('combobox');
  await user.click(field);
  await user.keyboard('{ArrowDown}');
  expect(field.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: /Chloe/ }).id);
  fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
  expect(onChange).not.toHaveBeenCalled();
  await user.keyboard('{Enter}');
  expect(onChange).toHaveBeenCalledWith('c');
  expect(field.value).toBe('Chloe');
  await user.keyboard('unknown');
  expect(screen.getByRole('option').textContent).toBe('No matches');
  await user.keyboard('{Escape}');
  expect(field.value).toBe('Chloe');
  await user.keyboard('ali{Enter}');
  expect(field.value).toBe('Alice');
});

it('DateRangePicker handles leap days, min/max, reverse selection and clearing', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<DateRangePicker defaultValue={{ start: '2024-01-31', end: '2024-02-02' }}
    min="2024-01-30" max="2024-03-01" onChange={onChange} />);
  expect((button('Previous month') as HTMLButtonElement).disabled).toBe(true);
  button(/January 31,/).focus();
  await user.keyboard('{PageDown}');
  expect(document.activeElement).toBe(button(/February 29,/));
  await user.keyboard('{ArrowDown}{ArrowRight}{Enter}');
  expect(onChange).toHaveBeenLastCalledWith({ start: '2024-03-01' });
  await user.keyboard('{ArrowLeft}{Enter}');
  expect(onChange).toHaveBeenLastCalledWith({ start: '2024-02-29', end: '2024-03-01' });
  expect(screen.getAllByRole('gridcell', { selected: true })).toHaveLength(2);
  await user.click(button('Clear dates'));
  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(document.activeElement).toBe(button(/February 29,/));
});

it('DateRangePicker follows a new controlled month and keeps a single day in the tab order', () => {
  const onChange = vi.fn();
  const view = render(<DateRangePicker value={{ start: '2025-02-13' }} onChange={onChange} />);
  view.rerender(<DateRangePicker value={{ start: '2026-03-09' }} onChange={onChange} />);
  expect(screen.getByRole('grid').querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  expect(button(/March 9, 2026/).tabIndex).toBe(0);
});

it('PinInput normalizes full-width paste, preserves leading zeros and allows replacement', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  render(<PinInput label="Code" defaultValue="9" onComplete={onComplete} />);
  const field = screen.getByRole<HTMLInputElement>('textbox');
  await user.tab();
  await user.paste('０12-345');
  expect(field.value).toBe('012345');
  expect(onComplete).toHaveBeenCalledWith('012345');
  field.setSelectionRange(2, 4);
  await user.paste('98');
  expect(field.value).toBe('019845');
  expect(field.selectionStart).toBe(4);
  await user.keyboard('{Backspace}');
  expect(field.value).toBe('01945');
  await user.keyboard('{Home}');
  expect(field.selectionStart).toBe(0);
  await user.keyboard('{End}{Backspace}');
  expect(field.value).toBe('0194');
  expect(onComplete).toHaveBeenCalledTimes(2);
});

it('FileDropzone retains the last valid file after rejected drops and returns focus on removal', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<FileDropzone label="Import" accept=".TXT, audio/*" maxBytes={4} onChange={onChange} />);
  const drop = (...files: File[]) => fireEvent.drop(screen.getByRole('button', { name: /Import|Replace/ }), { dataTransfer: { files } });
  const first = new File(['ok'], 'a.txt');
  drop(first);
  drop(first, first);
  expect(screen.getByRole('alert').textContent).toContain('one file');
  drop(new File(['ok'], 'b.png'));
  expect(screen.getByRole('alert').textContent).toContain('.TXT');
  drop(new File(['12345'], 'c.wav', { type: 'audio/wav' }));
  expect(screen.getByRole('alert').textContent).toContain('4 B');
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(button(/^Replace\s*a\.txt\s*2 B$/)).toBeTruthy();
  await user.click(button('Remove file'));
  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(document.activeElement).toBe(button('Import'));
});

it('Breadcrumbs keeps the current page static and exposes hidden parents by keyboard', async () => {
  const user = userEvent.setup();
  const onNavigate = vi.fn();
  const items = ['Home', 'Books', 'Fiction', 'Dune'].map(label => ({ id: label.toLowerCase(), label }));
  render(<Breadcrumbs items={items} onNavigate={onNavigate} />);
  expect(screen.getByText('Dune').getAttribute('aria-current')).toBe('page');
  await user.click(button('Show parent folders'));
  const books = await screen.findByRole('menuitem', { name: 'Books' });
  const fiction = screen.getByRole('menuitem', { name: 'Fiction' });
  await waitFor(() => expect(document.activeElement).toBe(books));
  await user.keyboard('{ArrowDown}');
  await waitFor(() => expect(document.activeElement).toBe(fiction));
  await user.keyboard('{Enter}');
  expect(onNavigate).toHaveBeenCalledWith('fiction');
});

it('Breadcrumbs disables parent navigation and can render href links', async () => {
  const user = userEvent.setup();
  const onNavigate = vi.fn();
  const items = [
    { id: 'home', label: 'Home', href: '/home' },
    { id: 'books', label: 'Books', href: '/books' },
    { id: 'dune', label: 'Dune' },
  ];
  const view = render(<Breadcrumbs items={items} />);
  expect(screen.getByRole('link', { name: 'Home' }).getAttribute('href')).toBe('/home');
  view.rerender(<Breadcrumbs items={items} onNavigate={onNavigate} disabled />);
  expect(screen.queryByRole('link', { name: 'Home' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Home' }));
  expect(onNavigate).not.toHaveBeenCalled();
});

it('RangeSlider snaps keyboard input to the grid at a partial end step and keeps handles ordered', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<RangeSlider label="Time" min={-1} max={1} step={0.3} onChange={onChange} />);
  const [low, high] = screen.getAllByRole('slider');
  high.focus();
  await user.keyboard('{ArrowLeft}');
  expect(onChange).toHaveBeenLastCalledWith([-1, 0.8]);
  low.focus();
  await user.keyboard('{End}{ArrowRight}');
  expect(onChange).toHaveBeenLastCalledWith([0.8, 0.8]);
  expect(high.getAttribute('aria-valuemin')).toBe('0.8');
  expect(low.getAttribute('aria-valuemax')).toBe('0.8');
});

it('ColorPicker validates typed values, cancels invalid edits and preserves hue through black', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<ColorPicker label="Tone" defaultValue="#f00" onChange={onChange} />);
  const field = screen.getByRole<HTMLInputElement>('textbox');
  await user.click(field);
  await user.clear(field);
  await user.keyboard('invalid{Enter}');
  expect(field.getAttribute('aria-invalid')).toBe('true');
  expect(onChange).not.toHaveBeenCalled();
  await user.keyboard('{Escape}');
  expect(field.value).toBe('#FF0000');
  await user.clear(field);
  await user.keyboard('0f0{Enter}');
  expect(onChange).toHaveBeenLastCalledWith('#00FF00');
  const brightness = screen.getByRole('slider', { name: 'Brightness' });
  fireEvent.change(brightness, { target: { value: '0' } });
  expect(field.value).toBe('#000000');
  fireEvent.change(brightness, { target: { value: '100' } });
  expect(field.value).toBe('#00FF00');
  for (const hex of ['#FFFFFF', '#262626', '#7365EC', '#DD013B', '#42BE71', '#020100']) {
    expect(toHex(fromHex(hex)!)).toBe(hex);
  }
});
