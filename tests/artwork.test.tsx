import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { comparisonPrint, filmstripPrint } from '../src/artwork/film';
import { threshold } from '../src/artwork/optics';
import { Avatar } from '../src/components/Avatar';
import { ContactSheet, DEFAULT_CONTACT_FRAMES } from '../src/components/ContactSheet';
import { FILMSTRIP_FRAMES, SAMPLE_PROMPT_ATTACHMENTS } from '../src/data/primitives';

function parseFrame(url: string) {
  expect(url).toMatch(/^data:image\/svg\+xml/);
  const markup = decodeURIComponent(url.slice(url.indexOf(',') + 1));
  expect(markup).not.toMatch(/NaN|Infinity|undefined/);
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  expect(doc.querySelector('parsererror')).toBeNull();
  return doc;
}

function decodeFrame(url: string) {
  const doc = parseFrame(url);
  const leaf = doc.querySelector('#leaf')!;
  return {
    box: doc.documentElement.getAttribute('viewBox'),
    paint: leaf.getAttribute('fill'),
    shape: leaf.getAttribute('d'),
    projection: doc.querySelector('g')!.getAttribute('transform'),
    positions: Array.from(doc.querySelectorAll('use'), el => el.getAttribute('transform')),
  };
}

describe('studio artwork', () => {
  it('resolves all 64 coverage steps exactly once in a repeating screen', () => {
    const cell = Array.from({ length: 64 }, (_, n) => threshold(n % 8, Math.floor(n / 8)));
    expect(cell).toEqual(cell.map((_, n) => threshold(n % 8 + 8, Math.floor(n / 8) + 8)));
    expect(cell.sort((a, b) => a - b)).toEqual(cell.map((_, n) => (n + 0.5) / 64));
  });

  it.each(['curtain', 'thumbnail'] as const)('registers the %s proof and final print on the same edges', kind => {
    const { paint: draft, ...before } = decodeFrame(comparisonPrint(kind, true));
    const { paint: final, ...after } = decodeFrame(comparisonPrint(kind, false));
    expect(draft).not.toBe(final);
    expect(before).toEqual(after);
    expect(new Set(after.positions).size).toBeGreaterThan(1);
  });

  it('carries distinct engraved rows on the moving blades at each scale', () => {
    const texture = (url: string) => {
      const doc = parseFrame(url);
      const surfaces = doc.querySelectorAll('[fill="url(#weave)"]');
      expect(surfaces).toHaveLength(1);
      expect(surfaces[0].id).toBe('leaf');
      const rows = [...doc.querySelectorAll('pattern#weave path')];
      expect(new Set(rows.map(row => row.getAttribute('stroke-width'))).size).toBeGreaterThan(1);
      return rows.map(row => row.getAttribute('d')).join(' ');
    };
    const fan = texture(filmstripPrint(0, 'wide'));
    expect(texture(filmstripPrint(0.75, 'portrait'))).toEqual(fan);
    expect(texture(filmstripPrint(1, 'square'))).toEqual(fan);
    expect(new Set([fan, texture(comparisonPrint('curtain', false)), texture(comparisonPrint('thumbnail', false))]).size)
      .toBe(3);
  });

  it('reveals an already decoded avatar even if no later load event arrives', () => {
    const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    const width = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(192);
    try {
      const { container } = render(<Avatar name="Mara Lindqvist" src="/cached.webp" />);
      expect(container.querySelector('img')?.classList.contains('opacity-100')).toBe(true);
    } finally {
      width.mockRestore();
      complete.mockRestore();
    }
  });

  it('holds focus and keeps initials available while a replacement portrait loads or fails', () => {
    const person = (src: string) => <Avatar name="Mara Lindqvist" src={src} onClick={() => {}} />;
    const { container, rerender, getByRole, getByText } = render(person('/a.webp'));
    const control = getByRole('button');
    control.focus();
    fireEvent.load(container.querySelector('img')!);
    expect(getByText('ML').classList.contains('opacity-0')).toBe(true);
    rerender(person('/missing.webp'));
    expect(getByText('ML').classList.contains('opacity-100')).toBe(true);
    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toBeNull();
    rerender(person('/b.webp'));
    fireEvent.load(container.querySelector('img')!);
    expect(getByText('ML').classList.contains('opacity-0')).toBe(true);
    expect(document.activeElement).toBe(control);
  });

  it('keeps reference attachments distinct and each reel sample at its own position', () => {
    const images = SAMPLE_PROMPT_ATTACHMENTS.map(attachment => attachment.previewUrl);
    expect(new Set(images).size).toBe(3);
    const positions = FILMSTRIP_FRAMES.map(frame => decodeFrame(frame.thumbUrl).positions);
    expect(new Set(positions.map(p => p.join(' '))).size).toBe(48);
  });

  it('reframes the same six moments for portrait without replacing supplied images', () => {
    const { container, rerender } = render(<ContactSheet />);
    const frames = () => Array.from(container.querySelectorAll('img'), el => el.src);
    const wide = frames();
    expect(wide).toEqual([0, 9, 19, 28, 38, 47].map(i => FILMSTRIP_FRAMES[i].thumbUrl));
    rerender(<ContactSheet aspectRatio="9:16" />);
    const tall = frames();
    expect(tall).toHaveLength(6);
    tall.forEach((url, index) => {
      const portrait = decodeFrame(url);
      expect(portrait.box).toBe('0 0 360 640');
      expect(portrait.positions).toEqual(decodeFrame(wide[index]).positions);
    });
    const custom = [{ ...DEFAULT_CONTACT_FRAMES[0], thumbUrl: 'https://example.test/own.webp' }];
    rerender(<ContactSheet aspectRatio="9:16" frames={custom} />);
    expect(frames()).toEqual([custom[0].thumbUrl]);
  });

  it('keeps the fan pose when the folder uses a smaller square rendering', () => {
    const square = decodeFrame(filmstripPrint(0.5, 'square'));
    const wide = decodeFrame(filmstripPrint(0.5, 'wide'));
    expect(square.box).toBe('140 0 360 360');
    expect(square.shape).toBe(wide.shape);
    expect(square.positions.at(-1)).toEqual(wide.positions.at(-1));
    expect(square.positions[0]).toEqual(wide.positions[0]);
  });
});
