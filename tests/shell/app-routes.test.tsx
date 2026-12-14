// Initial-load hash routing for the studio shell.
//
// `readRoute()` runs once when App's module loads, so every scenario here resets
// the module registry, sets the hash, then imports the providers and App
// together. Both modules must come from the same fresh graph: the dynamic
// ThemeProvider and the App's own `useTheme` import then share one context.
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { LIBRARY_TOTAL } from '../../src/data/library';

// The shell imports the whole studio and mounts the full catalog; give these tests
// room when the suite runs with every worker busy.
vi.setConfig({ testTimeout: 20_000 });

function setHash(hash: string): void {
  window.history.replaceState(null, '', hash === '' ? '/' : `/${hash}`);
}

async function renderAppAt(hash: string) {
  setHash(hash);
  window.localStorage.clear();
  vi.resetModules();
  const [appModule, themeModule] = await Promise.all([
    import('../../src/App'),
    import('../../src/context/ThemeContext'),
  ]);
  return render(
    <themeModule.ThemeProvider>
      <appModule.App />
    </themeModule.ThemeProvider>,
  );
}

async function expectLibraryIndex(): Promise<void> {
  const search = await screen.findByLabelText('Search the library');
  expect(search).toBeTruthy();
  await waitFor(() => {
    expect(document.querySelectorAll('[data-library-card]').length).toBe(LIBRARY_TOTAL);
  });
  expect(document.querySelector('[data-stage-component]')).toBeNull();
  expect(document.querySelector('[data-spec-section]')).toBeNull();
}

describe('initial hash route', () => {
  it('opens the library index on an empty hash', async () => {
    await renderAppAt('');
    await expectLibraryIndex();
    await waitFor(() => expect(window.location.hash).toBe('#view=library'));
  });

  it('opens the library index for #view=library', async () => {
    await renderAppAt('#view=library');
    await expectLibraryIndex();
  });

  it('opens a screens plate stage from #section/item/view', async () => {
    await renderAppAt('#section=screens&item=agent-run&view=stage');
    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="agent-run"]')).not.toBeNull(),
    );
    expect(document.querySelector('[data-plate="agent-run"]')).not.toBeNull();
    expect(screen.getAllByRole('button', { name: /Switch .* theme/ }).length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(window.location.hash).toBe('#section=screens&item=agent-run&view=stage'),
    );
  });

  it('opens an illustrations spec from #section/item/view', async () => {
    await renderAppAt('#section=illustrations&item=layer-stack&view=spec');
    await waitFor(() =>
      expect(document.querySelector('[data-spec-section="layer-stack"]')).not.toBeNull(),
    );
    expect(document.querySelectorAll('[data-spec-section]').length).toBe(1);
    expect(screen.getByText('Build notes')).toBeTruthy();
  });

  it('keeps the legacy #component route working', async () => {
    await renderAppAt('#component=text-field&view=stage');
    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="text-field"]')).not.toBeNull(),
    );
    expect(
      screen.getByRole('group', { name: 'Component interactive state preset' }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(window.location.hash).toBe('#section=components&item=text-field&view=stage'),
    );
  });

  it('falls back to the library for an invalid item id', async () => {
    await renderAppAt('#section=screens&item=not-a-screen&view=stage');
    await expectLibraryIndex();
  });

  it('falls back to the library for an unknown section', async () => {
    await renderAppAt('#section=not-a-section&item=agent-run&view=stage');
    await expectLibraryIndex();
  });

  it('falls back to the library when an item id is not valid for its section', async () => {
    await renderAppAt('#section=components&item=agent-run&view=stage');
    await expectLibraryIndex();
  });

  it('opens the composed view for a component', async () => {
    await renderAppAt('#section=components&item=prompt-box&view=composed');
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Compose' })).toBeTruthy(),
    );
    expect(document.querySelector('[data-spec-section]')).toBeNull();
    expect(document.querySelector('[data-stage-component]')).toBeNull();
  });
});
