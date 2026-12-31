// Six forced states must be real for every primitive family surfaced in the
// Studio toolbar. These tests render each state on representative primitives and
// assert the state reaches the DOM plus the behavior that state implies —
// without snapshotting whole markup.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { InteractiveState } from '../../src/types/studio';
import { ForcedState } from '../../src/context/ForcedStateContext';
import { InlineAlert } from '../../src/components/InlineAlert';
import { TactileButton } from '../../src/components/TactileButton';
import { TextField } from '../../src/components/TextField';
import { Pagination } from '../../src/components/Pagination';
import { Tabs, type TabItem } from '../../src/components/Tabs';
import { ProgressBar } from '../../src/components/Progress';
import { Accordion } from '../../src/components/Accordion';
import { DataTable, type DataColumn } from '../../src/components/DataTable';

const FORCED_STATES: readonly InteractiveState[] = [
  'default',
  'hover',
  'focus-visible',
  'active',
  'loading',
  'disabled',
];

const TAB_ITEMS: TabItem[] = [
  { value: 'overview', label: 'Overview', content: <p>Overview panel</p> },
  { value: 'activity', label: 'Activity', content: <p>Activity panel</p> },
];

const ROWS = [
  { id: 'row-a', name: 'Alpha', status: 'ready' },
  { id: 'row-b', name: 'Beta', status: 'draft' },
];

const COLUMNS: Array<DataColumn<(typeof ROWS)[number]>> = [
  { id: 'name', header: 'Name', cell: (row) => row.name, sortValue: (row) => row.name },
  { id: 'status', header: 'Status', cell: (row) => row.status, sortValue: (row) => row.status },
];

/** Native <button>/<input> disabled or aria-disabled contract (no jest-dom dependency). */
function expectDisabled(element: HTMLElement): void {
  const nativeDisabled = 'disabled' in element && (element as HTMLButtonElement).disabled === true;
  const ariaDisabled = element.getAttribute('aria-disabled') === 'true';
  expect(nativeDisabled || ariaDisabled, `expected ${element.tagName} to be disabled`).toBe(true);
}

function rootWithState(container: HTMLElement, state: InteractiveState): HTMLElement {
  const root = container.querySelector<HTMLElement>(`[data-state="${state}"]`);
  expect(root, `expected a [data-state="${state}"] root`).not.toBeNull();
  return root as HTMLElement;
}

describe('InlineAlert six forced states', () => {
  const renderAlert = (forcedState: InteractiveState) =>
    render(
      <ForcedState state={forcedState}>
        <InlineAlert
          title="Render interrupted"
          tone="warning"
          actionLabel="Resume"
          onAction={() => {}}
          onDismiss={() => {}}
        >
          Progress was saved.
        </InlineAlert>
      </ForcedState>,
    );

  it.each(FORCED_STATES)('renders state %s as a distinct DOM state', (state) => {
    const { container } = renderAlert(state);
    const root = rootWithState(container, state);
    expect(root.getAttribute('role')).toBe('alert');
  });

  it('loading exposes a busy region and disabled dismiss control', () => {
    renderAlert('loading');
    expect(screen.getByRole('alert').getAttribute('aria-busy')).toBe('true');
    expectDisabled(screen.getByRole('button', { name: 'Dismiss notification' }));
    expectDisabled(screen.getByRole('button', { name: 'Resume' }));
  });

  it('disabled blocks the action and dismiss controls', () => {
    renderAlert('disabled');
    expectDisabled(screen.getByRole('button', { name: 'Resume' }));
    expectDisabled(screen.getByRole('button', { name: 'Dismiss notification' }));
  });

  it('focus-visible forwards the forced ring to its dismiss trigger', () => {
    const { container } = renderAlert('focus-visible');
    const target = container.querySelector('[data-forced-state="focus-visible"]');
    expect(target).not.toBeNull();
  });

  it('hover changes the surface class without changing the role', () => {
    const { container } = renderAlert('hover');
    expect(rootWithState(container, 'hover').className).toContain('bg-[var(--bg-surface)]');
  });
});

describe('TactileButton six forced states', () => {
  const renderButton = (forcedState: InteractiveState) =>
    render(
      <ForcedState state={forcedState}>
        <TactileButton variant="secondary" onClick={() => {}}>
          Export clip
        </TactileButton>
      </ForcedState>,
    );

  it.each(FORCED_STATES)('renders state %s on the real button element', (state) => {
    const { container } = renderButton(state);
    const button = container.querySelector('button');
    expect(button).not.toBeNull();
    expect(button?.getAttribute('data-state')).toBe(state);
  });

  it('loading is busy and aria-disabled while blocking activation', () => {
    renderButton('loading');
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expectDisabled(button);
  });

  it('disabled sets the native disabled attribute', () => {
    renderButton('disabled');
    expectDisabled(screen.getByRole('button'));
  });

  it('focus-visible and active forward their forced-state hooks', () => {
    const focus = render(<ForcedState state="focus-visible"><TactileButton>Focus</TactileButton></ForcedState>);
    expect(focus.container.querySelector('[data-forced-state="focus-visible"]')).not.toBeNull();
    focus.unmount();
    const active = render(<ForcedState state="active"><TactileButton>Active</TactileButton></ForcedState>);
    expect(active.container.querySelector('[data-forced-state="active"]')).not.toBeNull();
  });
});

describe('TextField six forced states', () => {
  const renderField = (forcedState: InteractiveState) =>
    render(
      <ForcedState state={forcedState}>
        <TextField
          label="Workspace name"
          value="Orbit Studio"
          onChange={() => {}}
          description="Used for exported project metadata."
          clearable
        />
      </ForcedState>,
    );

  it.each(FORCED_STATES)('renders state %s and keeps the input labelled', (state) => {
    const { container } = renderField(state);
    rootWithState(container, state);
    expect(screen.getByLabelText('Workspace name')).toBeTruthy();
  });

  it('loading is read-only with a busy indicator', () => {
    renderField('loading');
    const input = screen.getByLabelText<HTMLInputElement>('Workspace name');
    expect(input.readOnly).toBe(true);
    expect(input.getAttribute('aria-busy')).toBe('true');
  });

  it('disabled blocks typing', () => {
    renderField('disabled');
    expectDisabled(screen.getByLabelText('Workspace name'));
  });

  it('focus-visible forces the recessed field focus surface', () => {
    const { container } = renderField('focus-visible');
    expect(container.querySelector('[data-forced-state="focus-visible"]')).not.toBeNull();
  });

  it('hover raises the well surface', () => {
    const { container } = renderField('hover');
    expect(container.querySelector('.field-well')?.className).toContain('bg-[var(--bg-surface)]');
  });
});

describe('Pagination six forced states', () => {
  const renderPagination = (forcedState: InteractiveState) =>
    render(
      <ForcedState state={forcedState}>
        <Pagination page={3} totalPages={10} onChange={() => {}} />
      </ForcedState>,
    );

  it.each(FORCED_STATES)('renders state %s on the navigation landmark', (state) => {
    const { container } = renderPagination(state);
    rootWithState(container, state);
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeTruthy();
  });

  it('loading is busy and blocks page changes', () => {
    renderPagination('loading');
    const nav = screen.getByRole('navigation');
    expect(nav.getAttribute('aria-busy')).toBe('true');
    for (const button of screen.getAllByRole('button')) {
      expectDisabled(button);
    }
  });

  it('disabled blocks page changes', () => {
    renderPagination('disabled');
    expectDisabled(screen.getByRole('button', { name: 'Page 3' }));
  });

  it('focus-visible and active forward to the current page button', () => {
    for (const state of ['focus-visible', 'active'] as const) {
      const { container, unmount } = renderPagination(state);
      const forced = container.querySelector(`[data-forced-state="${state}"]`);
      expect(forced, `current page should carry data-forced-state="${state}"`).not.toBeNull();
      unmount();
    }
  });
});

describe('Tabs six forced states', () => {
  const renderTabs = (forcedState: InteractiveState) =>
    render(
      <ForcedState state={forcedState}>
        <Tabs items={TAB_ITEMS} value="overview" onChange={() => {}} ariaLabel="Sections" />
      </ForcedState>,
    );

  it.each(FORCED_STATES)('renders state %s with a stable tablist', (state) => {
    const { container } = renderTabs(state);
    rootWithState(container, state);
    expect(screen.getByRole('tablist', { name: 'Sections' })).toBeTruthy();
  });

  it('loading shows a busy tablist and a content skeleton', () => {
    const { container } = renderTabs('loading');
    expect(screen.getByRole('tablist').closest('[data-state]')?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('[aria-label="Loading tab content"]')).not.toBeNull();
    expectDisabled(screen.getByRole('tab', { name: 'Overview' }));
  });

  it('disabled locks every tab', () => {
    renderTabs('disabled');
    for (const tab of screen.getAllByRole('tab')) expectDisabled(tab);
  });

  it('forwards focus-visible and active to the selected tab', () => {
    for (const state of ['focus-visible', 'active'] as const) {
      const { container, unmount } = renderTabs(state);
      expect(container.querySelector(`[data-forced-state="${state}"]`)).not.toBeNull();
      unmount();
    }
  });
});

describe('Progress six forced states', () => {
  const renderProgress = (forcedState: InteractiveState) =>
    render(
      <ForcedState state={forcedState}>
        <ProgressBar value={40} max={100} label="Render progress" />
      </ForcedState>,
    );

  it.each(FORCED_STATES)('renders state %s and keeps the progressbar contract', (state) => {
    const { container } = renderProgress(state);
    rootWithState(container, state);
    expect(screen.getByRole('progressbar', { name: 'Render progress' })).toBeTruthy();
  });

  it('loading becomes indeterminate but still announces busy', () => {
    renderProgress('loading');
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-busy')).toBe('true');
    expect(bar.getAttribute('aria-valuenow')).toBeNull();
  });

  it('disabled keeps the value exposed while lowering opacity', () => {
    renderProgress('disabled');
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
    expect(bar.closest('[data-state="disabled"]')?.className).toContain('opacity-[var(--opacity-disabled)]');
  });
});

describe('Accordion six forced states', () => {
  const renderAccordion = (forcedState: InteractiveState) =>
    render(
      <ForcedState state={forcedState}>
        <Accordion
          items={[
            { id: 'a', title: 'Plan', content: <p>Plan details</p> },
            { id: 'b', title: 'Render', content: <p>Render details</p> },
          ]}
          defaultOpenIds={[]}
        />
      </ForcedState>,
    );

  it.each(FORCED_STATES)('renders state %s on the disclosure group', (state) => {
    const { container } = renderAccordion(state);
    rootWithState(container, state);
    expect(screen.getByRole('button', { name: 'Plan' })).toBeTruthy();
  });

  it('loading marks the group busy and locks the headers', () => {
    renderAccordion('loading');
    const root = screen.getByRole('button', { name: 'Plan' }).closest('[data-state]');
    expect(root?.getAttribute('aria-busy')).toBe('true');
    for (const header of screen.getAllByRole('button')) expectDisabled(header);
  });

  it('disabled locks the headers', () => {
    renderAccordion('disabled');
    expectDisabled(screen.getByRole('button', { name: 'Render' }));
  });

  it('hover and active alter the first header surface', () => {
    const hover = renderAccordion('hover');
    expect(screen.getByRole('button', { name: 'Plan' }).className).toContain('bg-[var(--bg-raised)]');
    hover.unmount();
    renderAccordion('active');
    expect(screen.getByRole('button', { name: 'Plan' }).className).toContain('scale-[0.995]');
  });
});

describe('DataTable six forced states', () => {
  const renderTable = (forcedState: InteractiveState) =>
    render(
      <ForcedState state={forcedState}>
        <DataTable
          data={ROWS}
          columns={COLUMNS}
          caption="Render queue"
          selectable
        />
      </ForcedState>,
    );

  it.each(FORCED_STATES)('renders state %s with the table accessible name', (state) => {
    const { container } = renderTable(state);
    rootWithState(container, state);
    expect(screen.getByRole('table', { name: 'Render queue' })).toBeTruthy();
  });

  it('loading swaps rows for busy skeleton state', () => {
    renderTable('loading');
    const root = screen.getByRole('table').closest('[data-state]');
    expect(root?.getAttribute('aria-busy')).toBe('true');
    expectDisabled(screen.getByLabelText('Select visible rows'));
    expect(screen.queryByLabelText('Select row row-a')).toBeNull();
  });

  it('disabled locks every selection control', () => {
    renderTable('disabled');
    expectDisabled(screen.getByLabelText('Select visible rows'));
    expectDisabled(screen.getByLabelText('Select row row-a'));
  });

  it('hover and active alter the first data row', () => {
    const hover = renderTable('hover');
    const firstName = screen.getByText('Alpha');
    expect(firstName.closest('tr')?.className).toContain('bg-[var(--bg-surface)]/70');
    hover.unmount();
    renderTable('active');
    const activeRow = screen.getByText('Alpha').closest('tr');
    expect(activeRow?.className).toContain('scale-[0.995]');
  });
});
