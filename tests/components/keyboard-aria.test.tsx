// Keyboard and ARIA contract tests for the interactive primitives that carry
// roving focus or live-region semantics.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tabs, type TabItem } from '../../src/components/Tabs';
import { Accordion } from '../../src/components/Accordion';
import { Pagination } from '../../src/components/Pagination';
import { ProgressBar } from '../../src/components/Progress';
import { InlineAlert } from '../../src/components/InlineAlert';
import { DataTable, type DataColumn } from '../../src/components/DataTable';

const TAB_ITEMS: TabItem[] = [
  { value: 'overview', label: 'Overview', content: <p>Overview panel</p> },
  { value: 'activity', label: 'Activity', content: <p>Activity panel</p> },
  { value: 'access', label: 'Access', content: <p>Access panel</p>, disabled: true },
  { value: 'billing', label: 'Billing', content: <p>Billing panel</p> },
];

function ControlledTabs() {
  const [value, setValue] = useState('overview');
  return <Tabs items={TAB_ITEMS} value={value} onChange={setValue} ariaLabel="Workspace sections" />;
}

describe('Tabs keyboard + ARIA', () => {
  it('links tablist, tabs and tabpanel and activates on click', async () => {
    const user = userEvent.setup();
    render(<ControlledTabs />);
    const tablist = screen.getByRole('tablist', { name: 'Workspace sections' });
    expect(tablist).toBeTruthy();

    const overview = screen.getByRole('tab', { name: 'Overview' });
    expect(overview.getAttribute('aria-selected')).toBe('true');
    expect(overview.getAttribute('tabindex')).toBe('0');
    expect(screen.getByRole('tabpanel').textContent).toContain('Overview panel');

    await user.click(screen.getByRole('tab', { name: 'Activity' }));
    expect(screen.getByRole('tab', { name: 'Activity' }).getAttribute('aria-selected')).toBe('true');
    await waitFor(() => expect(screen.getByRole('tabpanel').textContent).toContain('Activity panel'));
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('tabindex')).toBe('-1');
  });

  it('ArrowRight / ArrowLeft move selection and skip disabled tabs', async () => {
    const user = userEvent.setup();
    render(<ControlledTabs />);
    const overview = screen.getByRole('tab', { name: 'Overview' });
    overview.focus();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Activity' }).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Activity' }));

    // Access is disabled, so ArrowRight lands on Billing.
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Billing' }).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Billing' }));

    // Left wraps backwards past the disabled tab.
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Activity' }).getAttribute('aria-selected')).toBe('true');
  });

  it('Home and End jump to the first and last enabled tabs', async () => {
    const user = userEvent.setup();
    render(<ControlledTabs />);
    screen.getByRole('tab', { name: 'Overview' }).focus();

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Billing' }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
  });

  it('keeps a stable tabpanel id that references the selected tab', async () => {
    const user = userEvent.setup();
    render(<ControlledTabs />);
    await user.click(screen.getByRole('tab', { name: 'Billing' }));
    await waitFor(() => {
      const panel = screen.getByRole('tabpanel');
      const tab = screen.getByRole('tab', { name: 'Billing' });
      expect(tab.getAttribute('aria-controls')).toBe(panel.id);
      expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
    });
  });
});

describe('Accordion keyboard + ARIA', () => {
  const items = [
    { id: 'plan', title: 'Plan', description: 'Plan summary', content: <p>Plan details</p> },
    { id: 'render', title: 'Render', content: <p>Render details</p> },
    { id: 'export', title: 'Export', content: <p>Export details</p> },
  ];

  it('exposes disclosure semantics and toggles aria-expanded', async () => {
    const user = userEvent.setup();
    render(<Accordion items={items} defaultOpenIds={['plan']} />);

    const plan = screen.getByRole('button', { name: /Plan/ });
    expect(plan.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('region').textContent).toContain('Plan details');

    await user.click(plan);
    expect(plan.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(screen.queryByText('Plan details')).toBeNull());
  });

  it('ArrowDown / ArrowUp / Home / End move focus between headers', async () => {
    const user = userEvent.setup();
    render(<Accordion items={items} />);
    const plan = screen.getByRole('button', { name: /^Plan/ });
    const renderHeader = screen.getByRole('button', { name: /^Render/ });
    const exportHeader = screen.getByRole('button', { name: /^Export/ });

    plan.focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(renderHeader);
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(exportHeader);
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(plan);
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(exportHeader);
    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(renderHeader);
  });

  it('single mode keeps only one panel open; multiple mode allows many', async () => {
    const user = userEvent.setup();
    const single = render(<Accordion items={items} />);
    await user.click(screen.getByRole('button', { name: /^Plan/ }));
    expect(screen.getByText('Plan details')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /^Render/ }));
    await waitFor(() => expect(screen.queryByText('Plan details')).toBeNull());
    expect(screen.getByText('Render details')).toBeTruthy();
    single.unmount();

    render(<Accordion items={items} multiple />);
    await user.click(screen.getByRole('button', { name: /^Plan/ }));
    await user.click(screen.getByRole('button', { name: /^Render/ }));
    expect(screen.getByText('Plan details')).toBeTruthy();
    expect(screen.getByText('Render details')).toBeTruthy();
  });
});

describe('Pagination keyboard + ARIA', () => {
  it('marks the current page and disables boundary navigation', () => {
    render(<Pagination page={1} totalPages={10} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page');
    expect(screen.queryByRole('button', { name: 'Page 2' })).not.toBeNull();
    const prev = screen.getByRole('button', { name: 'Previous page' });
    expect(prev.hasAttribute('disabled')).toBe(true);
  });

  it('ArrowLeft / ArrowRight / Home / End request the expected pages', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination page={5} totalPages={10} onChange={onChange} />);
    screen.getByRole('button', { name: 'Page 5' }).focus();

    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith(6);
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith(4);
    await user.keyboard('{Home}');
    expect(onChange).toHaveBeenLastCalledWith(1);
    await user.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it('does not emit an out-of-range change from keyboard edges', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination page={1} totalPages={3} onChange={onChange} />);
    screen.getByRole('button', { name: 'Page 1' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Progress ARIA contract', () => {
  it('exposes a labelled determinate progressbar', () => {
    render(<ProgressBar value={42} max={120} label="Render progress" />);
    const bar = screen.getByRole('progressbar', { name: 'Render progress' });
    expect(bar.getAttribute('aria-valuemin')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('120');
    expect(bar.getAttribute('aria-valuenow')).toBe('42');
    expect(bar.getAttribute('aria-busy')).toBeNull();
  });

  it('clamps displayed ARIA values to the valid range', () => {
    render(<ProgressBar value={500} max={100} label="Clamped" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });

  it('indeterminate mode drops value attributes and announces busy', () => {
    render(<ProgressBar indeterminate label="Waiting" />);
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBeNull();
    expect(bar.getAttribute('aria-busy')).toBe('true');
  });
});

describe('InlineAlert role by tone', () => {
  it.each([
    ['info', 'status'],
    ['success', 'status'],
    ['warning', 'alert'],
    ['danger', 'alert'],
  ] as const)('tone %s maps to role %s', (tone, role) => {
    render(<InlineAlert title={`${tone} title`} tone={tone} />);
    expect(screen.getByRole(role).textContent).toContain(`${tone} title`);
  });
});

describe('DataTable sorting + selection ARIA', () => {
  const rows = [
    { id: 'a', name: 'Alpha', status: 'ready' },
    { id: 'b', name: 'Beta', status: 'draft' },
  ];
  const columns: Array<DataColumn<(typeof rows)[number]>> = [
    { id: 'name', header: 'Name', cell: (row) => row.name, sortValue: (row) => row.name },
    { id: 'status', header: 'Status', cell: (row) => row.status },
  ];

  it('cycles aria-sort ascending → descending → none on sortable columns', async () => {
    const user = userEvent.setup();
    render(<DataTable data={rows} columns={columns} caption="Render queue" />);
    const header = screen.getByRole('button', { name: 'Name' });
    await user.click(header);
    expect(header.closest('th')?.getAttribute('aria-sort')).toBe('ascending');
    await user.click(header);
    expect(header.closest('th')?.getAttribute('aria-sort')).toBe('descending');
    await user.click(header);
    expect(header.closest('th')?.getAttribute('aria-sort')).toBeNull();
  });

  it('reflects row selection through aria-selected', async () => {
    const user = userEvent.setup();
    render(<DataTable data={rows} columns={columns} caption="Render queue" selectable />);
    const rowA = screen.getByLabelText('Select row a');
    await user.click(rowA);
    expect(screen.getByText('Alpha').closest('tr')?.getAttribute('aria-selected')).toBe('true');
  });
});
