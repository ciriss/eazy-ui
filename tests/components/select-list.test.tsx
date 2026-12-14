import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState, SelectList, TextArea, type SelectListItem } from '../../src/index';

const ITEMS: SelectListItem[] = [
  { id: 'a', title: 'Rotate key', description: 'secrets.rotate', meta: '4 min ago' },
  { id: 'b', title: 'Drop table', disabled: true },
  { id: 'c', title: 'Send email' },
];

function Harness({ onChange }: { onChange: (id: string) => void }) {
  const [value, setValue] = useState<string | null>('a');
  return (
    <SelectList
      label="Queue"
      items={ITEMS}
      value={value}
      onChange={(id) => {
        setValue(id);
        onChange(id);
      }}
    />
  );
}

describe('SelectList', () => {
  it('exposes listbox semantics with one tab stop on the selection', () => {
    render(<Harness onChange={() => {}} />);
    const options = screen.getAllByRole('option');
    expect(screen.getByRole('listbox', { name: 'Queue' })).toBeTruthy();
    expect(options[0]!.getAttribute('aria-selected')).toBe('true');
    expect(options.map((option) => option.tabIndex)).toEqual([0, -1, -1]);
  });

  it('skips disabled rows when moving with the keyboard', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    screen.getAllByRole('option')[0]!.focus();
    await user.keyboard('{ArrowDown}');
    expect(onChange).toHaveBeenLastCalledWith('c');
    expect(document.activeElement).toBe(screen.getAllByRole('option')[2]);
  });

  it('ignores clicks on disabled rows', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByText('Drop table'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('renders the empty slot when there are no items', () => {
    render(<SelectList label="Queue" items={[]} value={null} onChange={() => {}} empty={<EmptyState title="Queue clear" />} />);
    expect(screen.getByRole('status').textContent).toContain('Queue clear');
  });
});

describe('TextArea onSubmit', () => {
  it('submits on Enter and keeps Shift+Enter as a newline', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TextArea label="Ask" onSubmit={onSubmit} />);
    const field = screen.getByRole('textbox', { name: 'Ask' }) as HTMLTextAreaElement;
    await user.type(field, 'one{Shift>}{Enter}{/Shift}two');
    expect(field.value).toBe('one\ntwo');
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
