import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TextArea } from '../../src/index';

describe('TextArea', () => {
  it('associates the label and reports edits', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TextArea label="Notes" onChange={onChange} />);
    const field = screen.getByRole('textbox', { name: 'Notes' });
    await user.type(field, 'hello');
    expect(onChange).toHaveBeenCalled();
    expect((field as HTMLTextAreaElement).value).toBe('hello');
  });

  it('shows the error copy and marks the field invalid', () => {
    render(<TextArea label="Notes" error="Required" />);
    expect(screen.getByRole('textbox', { name: 'Notes' }).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Required')).toBeTruthy();
  });

  it('shows a character count when maxLength is set', async () => {
    const user = userEvent.setup();
    render(<TextArea label="Notes" maxLength={12} />);
    const field = screen.getByRole('textbox', { name: 'Notes' });
    expect(screen.getByText('0/12')).toBeTruthy();
    await user.type(field, 'hello');
    expect(screen.getByText('5/12')).toBeTruthy();
  });
});
