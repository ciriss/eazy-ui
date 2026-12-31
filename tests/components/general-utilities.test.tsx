import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CodeBlock, FileTree, ImageCropper, MultiSelect, PasswordField, Rating, SplitPane, TimeRange } from '../../src';

it('keeps filtered selections and never toggles unavailable choices', async () => {
  const user = userEvent.setup();
  const options = ['Film', 'Photo', 'Voice', 'Music', 'Text', 'Music video', 'Other']
    .map(label => ({ label, value: label, disabled: label === 'Music video' }));
  const change = vi.fn();
  render(<MultiSelect label="Type" options={options} defaultValue={['Film']} onChange={change} />);
  const filter = screen.getByRole('searchbox');
  await user.type(filter, 'MUSIC');
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  await user.tab();
  await user.keyboard(' ');
  expect(change).toHaveBeenLastCalledWith(['Film', 'Music']);
  await user.click(screen.getByRole('checkbox', { name: 'Music video' }));
  expect(change).toHaveBeenCalledTimes(1);
  await user.type(filter, 'x');
  expect(screen.getByText('No matches')).toBeTruthy();
  await user.clear(filter);
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2);
  await user.click(screen.getByRole('checkbox', { name: 'Film' }));
  expect(change).toHaveBeenLastCalledWith(['Music']);
  await user.click(screen.getByRole('button', { name: 'Select all' }));
  expect(change).toHaveBeenLastCalledWith(['Music', 'Film', 'Photo', 'Voice', 'Text', 'Other']);
  await user.click(screen.getByRole('button', { name: 'Clear all' }));
  expect(change).toHaveBeenLastCalledWith([]);
});

it('calculates overnight, zero and incomplete local time intervals', () => {
  const change = vi.fn();
  const { container } = render(<TimeRange label="Shift" defaultValue={['23:45', '01:00']} onChange={change} />);
  const duration = screen.getByRole('status');
  expect(duration.textContent).toBe('Next day · 1h 15m');
  expect(container.querySelectorAll('.time-span')).toHaveLength(2);
  const end = screen.getByLabelText('End time');
  fireEvent.change(end, { target: { value: '00:05' } });
  expect(duration.textContent).toBe('Next day · 20m');
  fireEvent.change(end, { target: { value: '00:00' } });
  expect(container.querySelectorAll('.time-span')).toHaveLength(1);
  expect(container.querySelectorAll<HTMLElement>('.time-marker')[1].style.left).toBe('100%');
  fireEvent.change(end, { target: { value: '23:45' } });
  expect(duration.textContent).toBe('0m');
  expect(container.querySelector('.time-span')).toBeNull();
  fireEvent.change(end, { target: { value: '' } });
  expect(duration.textContent).toBe('');
  expect(container.querySelector('.time-marker')).toBeNull();
  expect(change).toHaveBeenLastCalledWith(['23:45', '']);
});

it('masks the same password input when focus leaves and keeps the original form value', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(<form><PasswordField label="Password" name="pass" onChange={change} /><button>Save</button></form>);
  const input = screen.getByLabelText<HTMLInputElement>('Password');
  expect(input.type).toBe('password');
  await user.type(input, 'draft');
  expect(change).toHaveBeenLastCalledWith('draft');
  await user.tab();
  await user.keyboard('{Enter}');
  expect(input.type).toBe('text');
  await user.tab();
  expect(input.type).toBe('password');
  expect(new FormData(input.form!).get('pass')).toBe('draft');
});

it('only commits ratings on selection, including native arrow changes', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(<form><Rating label="Rate" name="rating" defaultValue={2} onChange={change} /></form>);
  await user.hover(screen.getByRole('radio', { name: '5 stars' }));
  expect(change).not.toHaveBeenCalled();
  await user.tab();
  await user.keyboard('{ArrowRight}');
  const score = screen.getByRole<HTMLInputElement>('radio', { checked: true });
  expect(new FormData(score.form!).get('rating')).toBe('3');
  expect(change).toHaveBeenLastCalledWith(3);
  await user.click(screen.getByRole('radio', { name: '3 stars' }));
  expect(change).toHaveBeenLastCalledWith(0);
});

it('keeps a read-only rating visible without accepting edits', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(<Rating label="Rate" defaultValue={4} onChange={change} readOnly />);
  expect(screen.getByRole<HTMLInputElement>('radio', { name: '4 stars' }).checked).toBe(true);
  await user.click(screen.getByRole('radio', { name: '5 stars' }));
  expect(change).not.toHaveBeenCalled();
});

it('keeps navigation independent from file selection and skips collapsed descendants', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(<FileTree label="Files" onChange={change} items={[
    { id: 'a', label: 'src', children: [{ id: 'b', label: 'main.ts' }] },
    { id: 'c', label: 'Notes' },
  ]} />);
  const root = screen.getByRole('treeitem', { name: 'src' });
  await user.tab();
  await user.keyboard('{ArrowRight}{ArrowRight}');
  const file = screen.getByRole('treeitem', { name: 'main.ts' });
  expect(document.activeElement).toBe(file);
  expect(change).not.toHaveBeenCalled();
  await user.keyboard('{Enter}{ArrowLeft}{ArrowLeft}');
  expect(change).toHaveBeenCalledWith('b');
  expect(document.activeElement).toBe(root);
  expect(screen.queryByText('main.ts')).toBeNull();
  await user.keyboard('{ArrowDown} ');
  expect(change).toHaveBeenLastCalledWith('c');
  await user.keyboard('{Home}');
  expect(document.activeElement).toBe(root);
  expect(screen.getAllByRole('treeitem').filter(node => node.tabIndex === 0)).toEqual([root]);
});

it('clamps both panes and respects the controlled width', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const props = { label: 'Editor', first: 'Text', second: 'Preview', onChange: change };
  const { rerender } = render(<SplitPane {...props} defaultValue={95} />);
  const divider = screen.getByRole('separator');
  expect(divider.getAttribute('aria-valuenow')).toBe('80');
  await user.tab();
  await user.keyboard('{Home}{ArrowLeft}{Shift>}{ArrowRight}{/Shift}');
  expect(change.mock.calls).toEqual([[20], [30]]);
  rerender(<SplitPane {...props} value={41} />);
  await user.keyboard('{End}');
  expect(change).toHaveBeenLastCalledWith(80);
  expect(divider.getAttribute('aria-valuenow')).toBe('41');
});

it('renders code as inert text and reports both clipboard outcomes', async () => {
  const user = userEvent.setup();
  const code = '<button>Save</button>\n  /* ok */\n';
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('Denied'));
  try {
    const { container } = render(<CodeBlock code={code} />);
    const source = () => [...container.querySelectorAll('.code-source')].map(node => node.textContent).join('\n');
    expect(source()).toBe(code);
    const copy = screen.getByRole('button', { name: 'Copy code' });
    await user.click(copy);
    expect(screen.getByRole('status').textContent).toBe('Copy failed');
    await user.click(copy);
    expect(write).toHaveBeenLastCalledWith(code);
    expect(screen.getByRole('status').textContent).toBe('Copied');
    await user.click(screen.getByRole('button', { name: 'Show line numbers' }));
    expect([...container.querySelectorAll('.code-gutter')].map(node => node.textContent).join('')).toBe('123');
    expect(source()).toBe(code);
    expect(container.querySelectorAll('.code-row')).toHaveLength(3);
  } finally { write.mockRestore(); }
});

it('keeps collapsed blocks at twelve complete lines and expands the rest', async () => {
  const user = userEvent.setup();
  const lines = Array.from({ length: 18 }, (_, index) =>
    index === 2 ? '  background: linear-gradient(180deg, var(--bg-stage), var(--bg-panel) 42%, var(--bg-sunken));' : `line ${index + 1}`);
  const { container } = render(<CodeBlock code={lines.join('\n')} lineNumbers />);
  expect(container.querySelectorAll('.code-row')).toHaveLength(12);
  expect(container.querySelectorAll('.code-gutter')).toHaveLength(12);
  expect(container.querySelector('.code-block pre')?.getAttribute('data-collapsed')).toBe('true');
  expect(container.textContent).toContain('line 12');
  expect(container.textContent).not.toContain('line 13');
  await user.click(screen.getByRole('button', { name: 'Expand code' }));
  expect(container.querySelectorAll('.code-row')).toHaveLength(18);
  expect(container.textContent).toContain('line 18');
});

it('reports image-space coordinates, clamps a zoomed edge and clears a failed replacement', () => {
  const change = vi.fn();
  const { rerender } = render(<ImageCropper alt="View" src="view.png" onChange={change} />);
  const zoom = screen.getByLabelText<HTMLInputElement>('Zoom');
  expect(zoom.disabled).toBe(true);
  const image = screen.getByRole('img', { hidden: true });
  Object.defineProperties(image, { naturalWidth: { value: 1200 }, naturalHeight: { value: 800 } });
  fireEvent.load(image);
  expect(change).toHaveBeenLastCalledWith({ x: 280, y: 80, size: 640 });
  fireEvent.change(zoom, { target: { value: '2' } });
  expect(change).toHaveBeenLastCalledWith({ x: 400, y: 200, size: 400 });
  fireEvent.change(screen.getByLabelText('Crop left'), { target: { value: '800' } });
  fireEvent.change(zoom, { target: { value: '1' } });
  expect(change).toHaveBeenLastCalledWith({ x: 400, y: 0, size: 800 });
  rerender(<ImageCropper src="bad.png" alt="View" onChange={change} />);
  expect(zoom.disabled).toBe(true);
  fireEvent.error(screen.getByRole('img', { hidden: true }));
  expect(change).toHaveBeenLastCalledWith(null);
  expect(screen.getByRole('alert').textContent).toContain('Image unavailable');
  const retry = screen.getByRole('button', { name: 'Retry' });
  expect(retry).toBeTruthy();
  expect(retry.closest('[aria-disabled="true"]')).toBeNull();
});
