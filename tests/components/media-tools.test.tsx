import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AspectRatioPicker, CopyButton, FocalPoint, GradientEditor, ImagePalette, SketchPad } from '../../src';
import { extractColors } from '../../src/utils/palette';

it('does not sample transparent pixels or manufacture missing colors', () => {
  const data = new Uint8ClampedArray([255, 0, 0, 0, 10, 10, 10, 255, 12, 12, 12, 255, 255, 255, 255, 255]);
  expect(extractColors(data, 5)).toEqual(['#0B0B0B', '#FFFFFF']);
  expect(extractColors(data, 1)).toEqual(['#0B0B0B']);
  expect(extractColors(new Uint8ClampedArray(16), 5)).toEqual([]);
});

it('recovers from a file that cannot be sampled', () => {
  const { rerender } = render(<ImagePalette src="broken" alt="Cover" />);
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByText('No colors available')).toBeTruthy();
  rerender(<ImagePalette src="new" alt="Cover" />);
  expect(screen.queryByText('No colors available')).toBeNull();
});

it('maps arrow adjustments to CSS object position without mutating controlled inputs', async () => {
  const change = vi.fn();
  const user = userEvent.setup();
  render(<FocalPoint value={[10, 20]} onChange={change} src="cover" alt="Frame" />);
  await user.tab();
  await user.keyboard('{ArrowUp}{Shift>}{ArrowLeft}{/Shift}');
  expect(change.mock.calls).toEqual([[[10, 19]], [[0, 20]]]);
  expect((screen.getAllByRole('slider')[0] as HTMLInputElement).value).toBe('10');
});

it('uses native exclusive ratio choices and ignores invalid or duplicate ratios', async () => {
  const change = vi.fn();
  render(<AspectRatioPicker label="Canvas" options={['4:5', '4:5', '0:9', '3:2']} onChange={change} />);
  expect(screen.getAllByRole('radio')).toHaveLength(2);
  await userEvent.click(screen.getByRole('radio', { name: '3:2' }));
  expect(change).toHaveBeenLastCalledWith('3:2');
});

it('emits the exact gradient copied to the clipboard and keeps at least two colors', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(<GradientEditor onChange={change} />);
  await user.click(screen.getByLabelText('Remove last color'));
  expect((screen.getByLabelText('Remove last color') as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByRole('slider'), { target: { value: '38' } });
  await user.click(screen.getByRole('button', { name: 'Copy CSS' }));
  expect(await navigator.clipboard.readText()).toBe(change.mock.lastCall![1]);
  expect(change.mock.lastCall![1]).toMatch(/^linear-gradient\(38deg/);
});

it('clears stale copy feedback and permits a retry', async () => {
  const user = userEvent.setup();
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('Denied'));
  const { rerender } = render(<CopyButton text="first" />);
  await user.click(screen.getByRole('button'));
  expect(await screen.findByText('Copy failed')).toBeTruthy();
  rerender(<CopyButton text="second" />);
  expect(screen.queryByText('Copy failed')).toBeNull();
  await user.click(screen.getByRole('button'));
  expect(await screen.findByText('Copied')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
  expect(write).toHaveBeenLastCalledWith('second');
  write.mockRestore();
});

it('reports copy results through the optional callback', async () => {
  const user = userEvent.setup();
  const onCopyResult = vi.fn();
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('Denied'));
  render(<CopyButton text="token" onCopyResult={onCopyResult} />);
  await user.click(screen.getByRole('button', { name: 'Copy' }));
  expect(await screen.findByRole('button', { name: 'Copy failed, try again' })).toBeTruthy();
  expect(onCopyResult).toHaveBeenLastCalledWith(false);
  await user.click(screen.getByRole('button', { name: 'Copy failed, try again' }));
  expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
  expect(onCopyResult).toHaveBeenLastCalledWith(true);
  write.mockRestore();
});

it('retries a palette after a failed sample and keeps the empty-state copy', async () => {
  const user = userEvent.setup();
  render(<ImagePalette src="broken" alt="Cover" />);
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByText('No colors available')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  expect(screen.getByRole('img')).toBeTruthy();
});

it('shows live focal coordinates and a retry after the image fails', async () => {
  const user = userEvent.setup();
  const { rerender } = render(<FocalPoint src="cover" alt="Frame" defaultValue={[34, 52]} />);
  expect(screen.getByText('34% 52%')).toBeTruthy();
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByRole('alert').textContent).toContain('Image unavailable');
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  rerender(<FocalPoint src="cover" alt="Frame" defaultValue={[34, 52]} />);
  expect(screen.getByRole('img')).toBeTruthy();
});

it('commits, cancels and undoes keyboard sketches', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(<SketchPad label="Sketch" onChange={change} />);
  screen.getByRole('group').focus();
  await user.keyboard(' {ArrowDown}{Escape}');
  expect(change).not.toHaveBeenCalled();
  await user.keyboard(' {ArrowRight} ');
  expect(change).toHaveBeenLastCalledWith(['M300 156l0.1 0L306 156']);
  await user.click(screen.getByLabelText('Undo stroke'));
  expect(change).toHaveBeenLastCalledWith([]);
});
