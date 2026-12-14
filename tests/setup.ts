// Shared jsdom shims for the component tests.
//
// The studio runs in real Chrome; jsdom is only used to assert DOM/ARIA/state
// contracts. These shims cover browser APIs jsdom does not implement (media
// queries, ResizeObserver, matchMedia) without changing component behavior.

import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// `motion`'s useReducedMotion checks `window.matchMedia`; jsdom has no media
// query engine, so provide the standard double used by Testing Library.
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

// Tabs measures its sliding indicator through ResizeObserver.
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverStub {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
  Object.defineProperty(globalThis, 'ResizeObserver', {
    writable: true,
    value: ResizeObserverStub,
  });
}

// The library index mounts card previews only when they approach the viewport.
// jsdom has no intersection engine, so the observer never reports: cards keep
// their static headers and the lazy previews stay unmounted, which is exactly
// the DOM contract the shell tests assert.
if (!('IntersectionObserver' in globalThis)) {
  class IntersectionObserverStub {
    readonly root = null;
    readonly rootMargin = '0px';
    readonly thresholds = [0];
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
    takeRecords = vi.fn(() => []);
  }
  Object.defineProperty(globalThis, 'IntersectionObserver', {
    writable: true,
    value: IntersectionObserverStub,
  });
}

// jsdom has no layout engine; components only need the calls to exist.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = vi.fn();
}
if (!Element.prototype.scrollTo) {
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
}
window.scrollTo = vi.fn() as typeof window.scrollTo;

// jsdom exposes getContext even without a renderer. Real Chrome exercises drawing.
if (typeof CanvasRenderingContext2D === 'undefined') {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as typeof HTMLCanvasElement.prototype.getContext;
}

afterEach(() => {
  cleanup();
});
