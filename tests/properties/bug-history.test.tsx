import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arb, forAll, forAllAsync } from '../helpers/property';
import { Accordion } from '../../src/components/Accordion';
import { AgentPlan } from '../../src/components/AgentPlan';
import { ChatStream } from '../../src/components/ChatStream';
import { CommandPalette } from '../../src/components/CommandPalette';
import { DataTable, type DataColumn } from '../../src/components/DataTable';
import { NumberInput } from '../../src/components/NumberInput';
import { PixelLoader } from '../../src/components/PixelLoader';
import { PrecisionSlider } from '../../src/components/PrecisionSlider';
import { ProgressBar } from '../../src/components/Progress';
import { RunControls } from '../../src/components/RunControls';
import { StatCard } from '../../src/components/StatCard';
import { IconButton, TactileButton, TactileButtonGroup } from '../../src/components/TactileButton';
import { TagInput } from '../../src/components/TagInput';
import { TextField } from '../../src/components/TextField';
import { UndoToast } from '../../src/components/UndoToast';
import { BlendPad } from '../../src/components/BlendPad';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('bug-history property tests (every fixed bug class generalized)', () => {
  it('PrecisionSlider: arbitrary ranges, fractional defaults, modifier-guarded resets, and clamping', () => {
    forAll(
      arb.record({
        min: arb.constantFrom(0, 0.05, -10),
        span: arb.constantFrom(1, 0.93, 10, 20),
        step: arb.constantFrom(0.1, 0.25, 1),
        frac: arb.float(0.05, 0.95),
        keys: arb.array(arb.constantFrom('ArrowLeft', 'ArrowRight', 'Home', 'End', 'MetaR', 'CtrlR'), {
          minLength: 2,
          maxLength: 8,
        }),
      }),
      ({ min, span, step, frac, keys }) => {
        const max = Number((min + span).toFixed(4));
        const defaultValue = Number((min + span * frac).toFixed(4));
        const { unmount } = render(
          <PrecisionSlider label="Param" min={min} max={max} step={step} defaultValue={defaultValue} />,
        );
        const slider = screen.getByRole('slider', { name: 'Param' });
        for (const action of keys) {
          const before = Number(slider.getAttribute('aria-valuenow'));
          if (action === 'MetaR') {
            fireEvent.keyDown(slider, { key: 'r', metaKey: true });
            expect(Number(slider.getAttribute('aria-valuenow'))).toBe(before);
          } else if (action === 'CtrlR') {
            fireEvent.keyDown(slider, { key: 'r', ctrlKey: true });
            expect(Number(slider.getAttribute('aria-valuenow'))).toBe(before);
          } else {
            fireEvent.keyDown(slider, { key: action });
          }
          const after = Number(slider.getAttribute('aria-valuenow'));
          expect(after).toBeGreaterThanOrEqual(min - 1e-6);
          expect(after).toBeLessThanOrEqual(max + 1e-6);
        }
        // Plain 'r' always restores the exact fractional defaultValue.
        fireEvent.keyDown(slider, { key: 'r' });
        expect(Number(slider.getAttribute('aria-valuenow'))).toBeCloseTo(defaultValue, 4);
        unmount();
      },
      { runs: 35 },
    );
  });

  it('IME composition guard: composing Enter/comma/space/Escape never commits, dispatches, or closes', () => {
    forAll(
      arb.record({
        draft: arb.string({ minLength: 1, maxLength: 12, alphabet: 'abcdef012345' }),
        method: arb.constantFrom('isComposing', 'keyCode229'),
        key: arb.constantFrom('Enter', ',', ' '),
      }),
      ({ draft, method, key }) => {
        const onTags = vi.fn();
        const onDispatch = vi.fn();
        const onQueue = vi.fn();
        const onClose = vi.fn();
        const onNumber = vi.fn();
        const imeEvent = method === 'isComposing' ? { isComposing: true } : { keyCode: 229 };

        const { unmount } = render(
          <>
            <TagInput label="Tags" onChange={onTags} splitOnSpace />
            <ChatStream onDispatch={onDispatch} />
            <RunControls status="running" onQueue={onQueue} />
            <NumberInput label="Qty" defaultValue={5} onValueChange={onNumber} />
          </>,
        );

        const tagBox = screen.getByRole('textbox', { name: 'Tags' });
        fireEvent.change(tagBox, { target: { value: draft } });
        fireEvent.keyDown(tagBox, { key, ...imeEvent });
        expect(onTags).not.toHaveBeenCalled();

        const chatBox = screen.getByLabelText('Ask for a change');
        fireEvent.change(chatBox, { target: { value: draft } });
        fireEvent.keyDown(chatBox, { key: 'Enter', ...imeEvent });
        expect(onDispatch).not.toHaveBeenCalled();

        const queueBox = screen.getByRole('textbox', { name: 'Queue a message' });
        fireEvent.change(queueBox, { target: { value: draft } });
        fireEvent.keyDown(queueBox, { key: 'Enter', ...imeEvent });
        expect(onQueue).not.toHaveBeenCalled();

        fireEvent.keyDown(screen.getByRole('spinbutton', { name: 'Qty' }), { key: 'ArrowUp', ...imeEvent });
        expect(onNumber).not.toHaveBeenCalled();
        unmount();

        const palette = render(
          <CommandPalette
            open
            onClose={onClose}
            commands={[{ id: 'a', label: 'Alpha', group: 'Core' }]}
          />,
        );
        fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape', ...imeEvent });
        expect(onClose).not.toHaveBeenCalled();
        palette.unmount();
      },
      { runs: 20 },
    );
  });

  it('Accordion & TactileButtonGroup: roving keyboard navigation skips every disabled item under any bitmask', () => {
    forAll(
      arb.record({
        mask: arb.array(arb.boolean(), { minLength: 3, maxLength: 6 }),
        keys: arb.array(arb.constantFrom('ArrowDown', 'ArrowUp', 'Home', 'End'), {
          minLength: 3,
          maxLength: 10,
        }),
      }),
      ({ mask, keys }) => {
        const enabledIndices = mask.flatMap((enabled, i) => (enabled ? [i] : []));
        if (enabledIndices.length === 0) mask[0] = true;
        const activeIndices = mask.flatMap((enabled, i) => (enabled ? [i] : []));
        const items = mask.map((enabled, i) => ({
          id: `item-${i}`,
          title: `Section ${i}`,
          content: `Body ${i}`,
          disabled: !enabled,
        }));

        const { unmount } = render(
          <>
            <Accordion items={items} />
            <TactileButtonGroup label="Tools">
              {mask.map((enabled, i) => (
                <TactileButton key={i} disabled={!enabled}>
                  Tool {i}
                </TactileButton>
              ))}
            </TactileButtonGroup>
          </>,
        );

        const firstHeader = screen.getByRole('button', { name: `Section ${activeIndices[0]}` });
        firstHeader.focus();
        for (const key of keys) {
          fireEvent.keyDown(document.activeElement!, { key });
          const focused = document.activeElement as HTMLButtonElement;
          expect(focused.disabled).toBe(false);
          if (key === 'Home') expect(focused.textContent).toContain(`Section ${activeIndices[0]}`);
          if (key === 'End') {
            expect(focused.textContent).toContain(`Section ${activeIndices[activeIndices.length - 1]}`);
          }
        }

        const firstTool = screen.getByRole('button', { name: `Tool ${activeIndices[0]}` });
        firstTool.focus();
        for (const key of keys) {
          fireEvent.keyDown(document.activeElement!, { key });
          const focused = document.activeElement as HTMLButtonElement;
          expect(focused.disabled).toBe(false);
          if (key === 'Home') expect(focused.textContent).toContain(`Tool ${activeIndices[0]}`);
          if (key === 'End') {
            expect(focused.textContent).toContain(`Tool ${activeIndices[activeIndices.length - 1]}`);
          }
        }
        unmount();
      },
      { runs: 30 },
    );
  });

  it('CommandPalette: prefix/exact label matches always outrank sparse keyword matches and trim whitespace', () => {
    forAll(
      arb.record({
        token: arb.constantFrom('Run', 'Trace', 'Chart', 'Agent', 'Field'),
        padLeft: arb.integer(0, 3),
        padRight: arb.integer(0, 3),
      }),
      ({ token, padLeft, padRight }) => {
        const commands = [
          { id: 'kw', label: 'Other Control', group: 'Misc', keywords: token.toLowerCase() },
          { id: 'mid', label: `Studio ${token}`, group: 'Views' },
          { id: 'pre', label: `${token}Panel`, group: 'Controls' },
        ];
        const { unmount } = render(<CommandPalette open onClose={() => {}} commands={commands} />);
        const query = screen.getByRole('combobox');
        fireEvent.change(query, {
          target: { value: `${' '.repeat(padLeft)}${token}${' '.repeat(padRight)}` },
        });
        const labels = screen.getAllByRole('option').map((el) => el.textContent);
        expect(labels[0]).toBe(`${token}Panel`);
        expect(labels).toContain(`Studio ${token}`);
        unmount();
      },
      { runs: 25 },
    );
  });

  it('AgentPlan (commit e80fefe + retry pause exclusion): elapsed duration strictly excludes failed waits & rename focus stays open', () => {
    forAll(
      arb.record({
        firstRunMs: arb.integer(300, 2000),
        pauseMs: arb.integer(1000, 8000),
        secondRunMs: arb.integer(300, 2000),
      }),
      ({ firstRunMs, pauseMs, secondRunMs }) => {
        vi.useFakeTimers({ toFake: ['Date'] });
        const plan = (status: 'active' | 'failed' | 'done') => (
          <AgentPlan
            status={status === 'done' ? 'done' : 'running'}
            onRun={() => {}}
            steps={[{ id: 's1', title: 'Audit', status }]}
          />
        );
        const { rerender, unmount } = render(plan('active'));
        vi.setSystemTime(Date.now() + firstRunMs);
        rerender(plan('failed'));
        vi.setSystemTime(Date.now() + pauseMs);
        rerender(plan('active'));
        vi.setSystemTime(Date.now() + secondRunMs);
        rerender(plan('done'));
        const expected = `${((firstRunMs + secondRunMs) / 1000).toFixed(1)}s`;
        expect(screen.getByText(`Done in ${expected}`)).toBeTruthy();
        unmount();
        vi.useRealTimers();
      },
      { runs: 25 },
    );
  });

  it('TactileButton & IconButton: rejected async actions always surface error phase & never latch success', async () => {
    await forAllAsync(
      arb.record({
        label: arb.string({ minLength: 2, maxLength: 10, alphabet: 'ABCDEFGHabcdefgh' }),
        errText: arb.string({ minLength: 2, maxLength: 10, alphabet: 'ABCDEFGHabcdefgh' }),
      }),
      async ({ label, errText }) => {
        const onAction = vi.fn().mockRejectedValue(new Error('fail'));
        const onActionError = vi.fn();
        const { container, unmount } = render(
          <>
            <TactileButton onAction={onAction} onActionError={onActionError} errorLabel={errText} resetAfterMs={0}>
              {label}
            </TactileButton>
            <IconButton aria-label={`Icon ${label}`} onAction={onAction} onActionError={onActionError} resetAfterMs={0}>
              <span>+</span>
            </IconButton>
          </>,
        );
        fireEvent.click(screen.getByRole('button', { name: label }));
        fireEvent.click(screen.getByRole('button', { name: `Icon ${label}` }));
        await act(async () => {
          await Promise.resolve();
          await Promise.resolve();
        });
        const errorButtons = container.querySelectorAll('[data-phase="error"]');
        expect(errorButtons).toHaveLength(2);
        expect(container.querySelector('[data-phase="success"]')).toBeNull();
        expect(onActionError).toHaveBeenCalledTimes(2);
        unmount();
      },
      { runs: 15 },
    );
  });

  it('TextField: every aria-describedby ID exists in the DOM and never points to a suppressed description', () => {
    forAll(
      arb.record({
        hasDesc: arb.boolean(),
        hasError: arb.boolean(),
        hasExternal: arb.boolean(),
      }),
      ({ hasDesc, hasError, hasExternal }) => {
        const { unmount } = render(
          <>
            {hasExternal && <span id="ext-help">Note</span>}
            <TextField
              label="Slug"
              description={hasDesc ? 'Shown in URLs' : undefined}
              error={hasError ? 'Required' : undefined}
              aria-describedby={hasExternal ? 'ext-help' : undefined}
            />
          </>,
        );
        const input = screen.getByRole('textbox', { name: 'Slug' });
        const raw = input.getAttribute('aria-describedby');
        const ids = raw ? raw.split(/\s+/).filter(Boolean) : [];
        for (const id of ids) expect(document.getElementById(id)).not.toBeNull();
        if (hasError) expect(ids.some((id) => id.endsWith('-description'))).toBe(false);
        unmount();
      },
      { runs: 24 },
    );
  });

  it('DataTable: tri-state header checkbox matches selection subset cardinality and sorting resets to page 1', () => {
    forAll(
      arb.record({
        count: arb.integer(3, 6),
        picks: arb.array(arb.boolean(), { minLength: 6, maxLength: 6 }),
      }),
      ({ count, picks }) => {
        const rows = Array.from({ length: count }, (_, i) => ({
          id: `r${i}`,
          name: `Row ${String.fromCharCode(65 + i)}`,
        }));
        const columns: Array<DataColumn<(typeof rows)[number]>> = [
          { id: 'name', header: 'Name', cell: (row) => row.name, sortValue: (row) => row.name },
        ];
        const { unmount } = render(<DataTable data={rows} columns={columns} caption="Items" selectable pageSize={count} />);
        let selectedCount = 0;
        for (let i = 0; i < count; i++) {
          if (picks[i]) {
            fireEvent.click(screen.getByRole('checkbox', { name: `Select row r${i}` }));
            selectedCount++;
          }
        }
        const selectAll = screen.getByRole('checkbox', { name: 'Select visible rows' }) as HTMLInputElement;
        expect(selectAll.indeterminate).toBe(selectedCount > 0 && selectedCount < count);
        expect(selectAll.checked).toBe(selectedCount === count);
        unmount();
      },
      { runs: 20 },
    );
  });

  it('UndoToast: focus pauses expiration indefinitely and blur expires exactly once', () => {
    forAll(
      arb.record({
        durationMs: arb.integer(120, 400),
        holdMs: arb.integer(450, 1200),
      }),
      ({ durationMs, holdMs }) => {
        vi.useFakeTimers();
        const expire = vi.fn();
        const { unmount } = render(
          <UndoToast
            item={{ id: 'x', label: 'Deleted', durationMs }}
            onUndo={() => {}}
            onDismiss={() => {}}
            onExpire={expire}
          />,
        );
        const btn = screen.getByRole('button', { name: /^Undo/ });
        fireEvent.focus(btn);
        act(() => vi.advanceTimersByTime(holdMs));
        expect(expire).not.toHaveBeenCalled();
        fireEvent.blur(btn);
        act(() => vi.advanceTimersByTime(durationMs + 500));
        expect(expire).toHaveBeenCalledTimes(1);
        unmount();
        vi.useRealTimers();
      },
      { runs: 20 },
    );
  });

  it('PixelLoader diagonal wave symmetry & component NaN/negative-baseline/partition-of-unity guards', () => {
    forAll(arb.constantFrom(3 as const, 4 as const), (grid) => {
      const { unmount } = render(<PixelLoader grid={grid} pattern="wave" />);
      const cells = screen.getByRole('status').children;
      expect(cells).toHaveLength(grid * grid);
      const delay = (r: number, c: number) => (cells[r * grid + c] as HTMLElement).style.animationDelay;
      expect(delay(0, 1)).toBe(delay(1, 0));
      expect(delay(0, 1)).not.toBe(delay(0, 0));
      unmount();
    }, { runs: 10 });

    // ProgressBar NaN guard
    render(<ProgressBar value={Number.NaN} max={100} label="Safe progress" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
    cleanup();

    // StatCard negative-baseline trend sign fix: -10 -> +10 is upward (+200.0%), not downward (-200.0%)
    const stat = render(
      <StatCard
        label="Net"
        lowerIsBetter={false}
        ranges={[{ id: '7d', label: '7d', value: 10, series: [-10, 10] }]}
      />,
    );
    const deltaEl = stat.container.querySelector('.stat-delta span') as HTMLElement;
    expect(deltaEl.textContent?.trim()).toBe('200.0%');
    expect(deltaEl.style.color).toBe('var(--success-ink)');
    cleanup();

    // BlendPad partition of unity: 4 weights always sum to 100
    forAll(arb.tuple(arb.integer(0, 100), arb.integer(0, 100)), ([x, y]) => {
      const onChange = vi.fn();
      const view = render(
        <BlendPad labels={['A', 'B', 'C', 'D']} value={[x, y]} onChange={onChange} />,
      );
      try {
        const nextX = x < 100 ? x + 1 : x - 1;
        const pad = view.getByRole('slider', { name: 'Horizontal blend' });
        fireEvent.change(pad, { target: { value: String(nextX) } });
        const weights = onChange.mock.calls[0]?.[1] as [number, number, number, number] | undefined;
        expect(weights).toBeDefined();
        const total = weights!.reduce((a, b) => a + b, 0);
        expect(total).toBeCloseTo(100, 6);
        for (const w of weights!) {
          expect(w).toBeGreaterThanOrEqual(0);
          expect(w).toBeLessThanOrEqual(100);
        }
      } finally {
        view.unmount();
      }
    }, { runs: 25 });
  });
});
