// Studio shell behaviour through the real app: library index filtering and
// navigation, rail navigation, spec detail routes and the theme switch.
//
// One module import is reused across the file; routes change the way a browser
// does it (a new hash + a hashchange event), so the shell's listener is the code
// under test rather than a mocked router.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { findLibraryEntry, LIBRARY_ENTRIES, LIBRARY_TOTAL } from '../../src/data/library';
import { resolveSourceInfo } from '../../src/studio/SpecDetail';

// The shell imports the whole studio and mounts the full catalog; give these tests
// room when the suite runs with every worker busy.
vi.setConfig({ testTimeout: 20_000 });

let AppComponent: typeof import('../../src/App').App;
let ThemeProviderComponent: typeof import('../../src/context/ThemeContext').ThemeProvider;

const LIBRARY_HASH = '#view=library';

beforeAll(async () => {
  window.history.replaceState(null, '', `/${LIBRARY_HASH}`);
  vi.resetModules();
  const [appModule, themeModule] = await Promise.all([
    import('../../src/App'),
    import('../../src/context/ThemeContext'),
  ]);
  AppComponent = appModule.App;
  ThemeProviderComponent = themeModule.ThemeProvider;
}, 30_000);

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.dataset.theme = 'dark';
  document.documentElement.style.colorScheme = '';
  window.history.replaceState(null, '', `/${LIBRARY_HASH}`);
});

afterEach(() => {
  cleanup();
});

function renderShell() {
  return render(
    <ThemeProviderComponent>
      <AppComponent />
    </ThemeProviderComponent>,
  );
}

async function openLibrary(): Promise<HTMLElement> {
  renderShell();
  return screen.findByLabelText('Search the library');
}

/** Change the hash the way a shared link / back button does. */
async function navigate(hash: string): Promise<void> {
  window.location.hash = hash;
  window.dispatchEvent(new Event('hashchange'));
}

async function waitForLibraryCards(): Promise<NodeListOf<Element>> {
  let cards: NodeListOf<Element> = document.querySelectorAll('[data-library-card]');
  await waitFor(() => {
    cards = document.querySelectorAll('[data-library-card]');
    expect(cards.length).toBe(LIBRARY_TOTAL);
  });
  return cards;
}

function rail(): HTMLElement {
  return screen.getByRole('complementary', { name: 'Library navigation' });
}

describe('library index through the app route', () => {
  it('renders one card per library entry, grouped by the five sections', async () => {
    await openLibrary();
    await waitForLibraryCards();
    const sections = document.querySelectorAll('[data-library-section]');
    expect(sections.length).toBe(5);
    expect(document.body.textContent).toContain(`${LIBRARY_TOTAL} library items`);
  });

  it('narrows the catalog to one section from the filter radiogroup', async () => {
    const user = userEvent.setup();
    await openLibrary();
    await waitForLibraryCards();

    const group = screen.getByRole('radiogroup', { name: 'Filter by library section' });
    await user.click(within(group).getByRole('radio', { name: 'Screens' }));

    await waitFor(() => {
      expect(document.querySelectorAll('[data-library-card]').length).toBe(3);
    });
    for (const card of Array.from(document.querySelectorAll('[data-library-card]'))) {
      expect(card.getAttribute('data-library-card')).toMatch(/^screens\//);
    }
    expect(document.querySelectorAll('[data-library-section]').length).toBe(1);
    expect(document.body.textContent).toContain(`03 / ${LIBRARY_TOTAL} items · filtered`);
  });

  it('restores a shared section and category and drops invalid filters', async () => {
    await openLibrary();
    const filteredHash = '#view=library&filter=components&category=DATA+%26+STATUS';
    await navigate(filteredHash);
    const category = await screen.findByLabelText('Filter by component category');
    expect((category as HTMLSelectElement).value).toBe('DATA & STATUS');
    expect(document.querySelector('[data-library-card="components/trend-chart"]')).not.toBeNull();
    expect(document.querySelector('[data-library-card="components/switch-field"]')).toBeNull();
    expect(window.location.hash).toBe(filteredHash);
    await navigate('#view=library&filter=unknown&category=DATA+%26+STATUS');
    await waitForLibraryCards();
    expect(window.location.hash).toBe(LIBRARY_HASH);
  });

  it('returns to the selected card without adding the search text to the link', async () => {
    const user = userEvent.setup();
    const search = await openLibrary();
    await user.click(screen.getByRole('radio', { name: 'Screens' }));
    await user.type(search, 'usage');
    const card = screen.getByRole('button', { name: 'Open Usage Dashboard, Screens' });
    expect(window.location.hash).toBe('#view=library&filter=screens');
    await user.click(card);
    await user.click(await screen.findByLabelText('Back to the library index'));
    expect((await screen.findByLabelText('Search the library') as HTMLInputElement).value).toBe('usage');
    expect(window.location.hash).toBe('#view=library&filter=screens');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open Usage Dashboard, Screens' }));
  });

  it('opens the first search result only after composition has finished', async () => {
    const search = await openLibrary();
    fireEvent.change(search, { target: { value: 'TrendChart' } });
    expect(document.querySelector('[data-library-card="components/trend-chart"]')).not.toBeNull();
    fireEvent.keyDown(search, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(search, { key: 'Enter', keyCode: 229 });
    expect(window.location.hash).toBe(LIBRARY_HASH);
    fireEvent.keyDown(search, { key: 'Enter' });
    await waitFor(() => expect(window.location.hash).toBe('#section=components&item=trend-chart&view=stage'));
  });

  it('narrows by search and restores the catalog from the empty state', async () => {
    const user = userEvent.setup();
    const search = await openLibrary();
    await waitForLibraryCards();

    await user.type(search, 'zzzz');
    await waitFor(() =>
      expect(document.querySelectorAll('[data-library-card]').length).toBe(0),
    );
    expect(await screen.findByText(/No items match/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() =>
      expect(document.querySelectorAll('[data-library-card]').length).toBe(LIBRARY_TOTAL),
    );
    expect((screen.getByLabelText('Search the library') as HTMLInputElement).value).toBe('');
  });

  it('filters by a real search term without emptying the grid', async () => {
    const user = userEvent.setup();
    const search = await openLibrary();
    await waitForLibraryCards();

    await user.type(search, 'agent');
    await waitFor(() => {
      const count = document.querySelectorAll('[data-library-card]').length;
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThan(LIBRARY_TOTAL);
    });
  });

  it('opens the stage of a clicked card', async () => {
    const user = userEvent.setup();
    await openLibrary();
    await waitForLibraryCards();

    const card = document.querySelector<HTMLElement>('[data-library-card="screens/agent-run"]');
    expect(card).not.toBeNull();
    // The card is a div with one full-bleed overlay button; the preview inside
    // is inert, so the overlay is the only keyboard/pointer target.
    const openCard = within(card as HTMLElement).getByRole('button', {
      name: 'Open Agent Run, Screens',
    });
    await user.click(openCard);

    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="agent-run"]')).not.toBeNull(),
    );
    expect(document.querySelector('[data-plate="agent-run"]')).not.toBeNull();
    await waitFor(() =>
      expect(window.location.hash).toBe('#section=screens&item=agent-run&view=stage'),
    );
  });

  it('flips the theme through ThemeProvider and persists it', async () => {
    const user = userEvent.setup();
    await openLibrary();

    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(window.localStorage.getItem('eazy-ui.theme')).toBe('light');
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect(window.localStorage.getItem('eazy-ui.theme')).toBe('dark');
  });
});

describe('rail navigation', () => {
  it('switches section and opens that section first item', async () => {
    const user = userEvent.setup();
    renderShell();
    await navigate('#section=components&item=prompt-box&view=stage');
    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="prompt-box"]')).not.toBeNull(),
    );

    const screens = within(rail()).getByRole('button', { name: 'Screens section, 3 items' });
    await user.click(screens);

    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="agent-run"]')).not.toBeNull(),
    );
    expect(screens.getAttribute('aria-pressed')).toBe('true');
    const items = within(rail()).getByRole('navigation', { name: 'Screens items' });
    expect(within(items).getByRole('button', { name: 'Agent Run' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('navigates to another item from the rail', async () => {
    const user = userEvent.setup();
    renderShell();
    await navigate('#section=screens&item=agent-run&view=stage');
    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="agent-run"]')).not.toBeNull(),
    );

    const items = within(rail()).getByRole('navigation', { name: 'Screens items' });
    await user.click(within(items).getByRole('button', { name: 'Usage Dashboard' }));

    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="usage-dashboard"]')).not.toBeNull(),
    );
    await waitFor(() =>
      expect(window.location.hash).toBe('#section=screens&item=usage-dashboard&view=stage'),
    );
  });

  it('marks only the open item with aria-current', async () => {
    renderShell();
    await navigate('#section=blocks&item=kpi-board&view=stage');
    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="kpi-board"]')).not.toBeNull(),
    );

    const items = within(rail()).getByRole('navigation', { name: 'Blocks items' });
    const current = within(items)
      .getAllByRole('button')
      .filter((button) => button.getAttribute('aria-current') === 'page');
    expect(current.length).toBe(1);
    expect(current[0].textContent).toContain('KPI Board');
  });
});

describe('spec detail routes', () => {
  it('renders one spec sheet with the props of a component', async () => {
    renderShell();
    await navigate('#section=components&item=stat-card&view=spec');

    await waitFor(() =>
      expect(document.querySelector('[data-spec-section="stat-card"]')).not.toBeNull(),
    );
    expect(document.querySelectorAll('[data-spec-section]').length).toBe(1);
    expect(screen.getByText('Props')).toBeTruthy();
    const codeTexts = Array.from(document.querySelectorAll('code')).map((code) => code.textContent);
    expect(codeTexts).not.toContain('forcedState');
    expect(codeTexts).toContain('lowerIsBetter');
    expect(codeTexts).toContain('src/components/StatCard.tsx');
    expect(document.title).toBe('StatCard Spec — eazy-ui');
  });

  it('updates document.title across catalog, stage and notes routes and ships synchronized SEO assets', async () => {
    renderShell();
    await waitFor(() => expect(document.title).toBe('eazy-ui — Component Studio'));

    await navigate('#section=components&item=approval-card&view=stage');
    await waitFor(() => expect(document.title).toBe('ApprovalCard — eazy-ui'));

    await navigate('#section=screens&item=agent-run&view=spec');
    await waitFor(() => expect(document.title).toBe('Agent Run Notes — eazy-ui'));

    const root = path.resolve(__dirname, '../..');
    for (const asset of ['public/og-image.png', 'public/robots.txt', 'public/sitemap.xml', 'public/llms.txt']) {
      expect(fs.existsSync(path.join(root, asset)), asset).toBe(true);
    }
    const llms = fs.readFileSync(path.join(root, 'public/llms.txt'), 'utf8');
    for (const entry of LIBRARY_ENTRIES) {
      expect(llms.includes(`**${entry.name}**`), entry.name).toBe(true);
    }
  });

  it('maps every library entry to an existing source file and matches src/index.ts exports', () => {
    const root = path.resolve(__dirname, '../..');
    const indexSource = fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8');
    const exportsByModule = new Map<string, string[]>();
    for (const match of indexSource.matchAll(/export\s*\{([^}]+)\}\s*from\s*'\.\/components\/([^']+)'/g)) {
      const valueNames = match[1]
        .split(',')
        .map((token) => token.trim())
        .filter((token) => token.length > 0 && !token.startsWith('type '));
      exportsByModule.set(`src/components/${match[2]}.tsx`, valueNames);
    }

    for (const entry of LIBRARY_ENTRIES) {
      const info = resolveSourceInfo(entry.section, entry.id);
      expect(fs.existsSync(path.join(root, info.sourcePath)), info.sourcePath).toBe(true);
      if (entry.section === 'components') {
        const expected = exportsByModule.get(info.sourcePath) ?? null;
        expect(info.exportedSymbols, entry.id).toEqual(expected);
      } else {
        expect(info.exportedSymbols, entry.id).toBeNull();
      }
    }
  });

  it('renders build notes for a plate', async () => {
    renderShell();
    await navigate('#section=illustrations&item=layer-stack&view=spec');

    await waitFor(() =>
      expect(document.querySelector('[data-spec-section="layer-stack"]')).not.toBeNull(),
    );
    expect(screen.getByText('Build notes')).toBeTruthy();
    const layer = findLibraryEntry('illustrations', 'layer-stack')!;
    expect(screen.getByText(layer.notes!)).toBeTruthy();
  });

  it('moves a plate between Stage and Notes from the view segment', async () => {
    const user = userEvent.setup();
    renderShell();
    await navigate('#section=screens&item=agent-run&view=stage');
    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="agent-run"]')).not.toBeNull(),
    );

    const viewGroup = screen.getByRole('group', { name: 'Item view' });
    await user.click(within(viewGroup).getByRole('button', { name: 'Notes' }));

    await waitFor(() =>
      expect(document.querySelector('[data-spec-section="agent-run"]')).not.toBeNull(),
    );
    expect(document.querySelectorAll('[data-spec-section]').length).toBe(1);
    expect(screen.getByText('Build notes')).toBeTruthy();

    await user.click(within(viewGroup).getByRole('button', { name: 'Stage' }));
    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="agent-run"]')).not.toBeNull(),
    );
    expect(document.querySelector('[data-spec-section]')).toBeNull();
  });

  it('keeps the theme toggle in the stage header working', async () => {
    const user = userEvent.setup();
    renderShell();
    await navigate('#section=components&item=prompt-box&view=stage');
    await waitFor(() =>
      expect(document.querySelector('[data-stage-component="prompt-box"]')).not.toBeNull(),
    );

    const toggles = screen.getAllByRole('button', { name: 'Switch to light theme' });
    expect(toggles.length).toBeGreaterThan(0);
    await user.click(toggles[0]);
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
    expect(window.localStorage.getItem('eazy-ui.theme')).toBe('light');
  });
});
