// Theme contract: one provider, three modes, a pre-paint data-theme mirror and
// persistence across reloads. The light theme is a first-class surface, so its
// resolution rules are tested like the reduced-motion preference is.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  THEME_STORAGE_KEY,
  ThemeProvider,
  useTheme,
} from '../src/context/ThemeContext';

type MediaListener = (event: MediaQueryListEvent) => void;

function mockSystemTheme(theme: 'light' | 'dark') {
  const listeners = new Set<MediaListener>();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: theme === 'light' ? query.includes('light') : !query.includes('light'),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn((type: string, listener: MediaListener) => {
      if (type === 'change') listeners.add(listener);
    }),
    removeEventListener: vi.fn((type: string, listener: MediaListener) => {
      if (type === 'change') listeners.delete(listener);
    }),
    dispatchEvent: vi.fn(),
    emit(next: 'light' | 'dark') {
      for (const listener of listeners) {
        listener({ matches: next === 'light' } as MediaQueryListEvent);
      }
    },
    listeners,
  })) as unknown as typeof window.matchMedia;
  return listeners;
}

function ThemeProbe() {
  const { mode, resolvedTheme, setMode, toggleTheme } = useTheme();
  return (
    <div>
      <span data-testid="probe" data-mode={mode} data-resolved={resolvedTheme} />
      <span data-testid="html-theme">{document.documentElement.dataset.theme ?? ''}</span>
      <button type="button" onClick={() => setMode('light')}>
        pin light
      </button>
      <button type="button" onClick={() => setMode('system')}>
        follow system
      </button>
      <button type="button" onClick={toggleTheme}>
        toggle
      </button>
    </div>
  );
}

function renderProvider() {
  return render(
    <ThemeProvider>
      <ThemeProbe />
    </ThemeProvider>,
  );
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
    mockSystemTheme('dark');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('follows the system dark preference when nothing is stored', () => {
    renderProvider();
    const probe = screen.getByTestId('probe');
    expect(probe.getAttribute('data-mode')).toBe('system');
    expect(probe.getAttribute('data-resolved')).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('follows the system light preference when nothing is stored', () => {
    mockSystemTheme('light');
    renderProvider();
    expect(screen.getByTestId('probe').getAttribute('data-resolved')).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('pins an explicit theme, mirrors it on <html> and persists it', async () => {
    const user = userEvent.setup();
    renderProvider();
    await user.click(screen.getByRole('button', { name: 'pin light' }));
    expect(screen.getByTestId('probe').getAttribute('data-mode')).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('reads a stored explicit preference on mount, over the system default', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    mockSystemTheme('dark');
    renderProvider();
    expect(screen.getByTestId('probe').getAttribute('data-mode')).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('toggles between the two resolved themes and stores the choice', async () => {
    const user = userEvent.setup();
    renderProvider();
    await user.click(screen.getByRole('button', { name: 'toggle' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    await user.click(screen.getByRole('button', { name: 'toggle' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('clears the pinned choice when the user returns to system', async () => {
    const user = userEvent.setup();
    renderProvider();
    await user.click(screen.getByRole('button', { name: 'pin light' }));
    await user.click(screen.getByRole('button', { name: 'follow system' }));
    expect(screen.getByTestId('probe').getAttribute('data-mode')).toBe('system');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
  });

  it('follows OS preference changes while in system mode', async () => {
    const listeners = mockSystemTheme('dark');
    renderProvider();
    expect(screen.getByTestId('probe').getAttribute('data-resolved')).toBe('dark');
    for (const listener of listeners) {
      listener({ matches: true } as MediaQueryListEvent);
    }
    await waitFor(() => {
      expect(screen.getByTestId('probe').getAttribute('data-resolved')).toBe('light');
    });
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('follows a preference change made in another tab', async () => {
    renderProvider();
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    window.dispatchEvent(
      new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'light' }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('probe').getAttribute('data-mode')).toBe('light');
    });
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('throws when useTheme is used outside the provider', () => {
    function Orphan() {
      useTheme();
      return null;
    }
    expect(() => render(<Orphan />)).toThrow(/ThemeProvider/);
  });
});
