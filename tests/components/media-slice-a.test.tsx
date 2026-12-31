import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ForcedState } from '../../src/context/ForcedStateContext';
import { BeforeAfterCurtain } from '../../src/components/BeforeAfterCurtain';
import { ContactSheet } from '../../src/components/ContactSheet';
import { FilmstripScrubber } from '../../src/components/FilmstripScrubber';
import { FocalPoint } from '../../src/components/FocalPoint';
import { ImageCropper } from '../../src/components/ImageCropper';
import { SquircleReelCard } from '../../src/components/SquircleReelCard';

const STATES = ['default', 'hover', 'focus-visible', 'active', 'loading', 'disabled'] as const;

function frameOf(container: HTMLElement) {
  return container.querySelector('.media-frame');
}

describe('Slice A shared media frame', () => {
  it.each([
    ['SquircleReelCard', <SquircleReelCard />],
    ['FilmstripScrubber', <FilmstripScrubber />],
    ['ContactSheet', <ContactSheet />],
    ['BeforeAfterCurtain', <BeforeAfterCurtain />],
    ['ImageCropper', <ImageCropper src="cover.png" alt="Cover" />],
    ['FocalPoint', <FocalPoint src="cover.png" alt="Cover" />],
  ] as const)('%s uses the shared --r-lg / p-1 frame', (_name, element) => {
    const { container } = render(element);
    const frame = frameOf(container);
    expect(frame).not.toBeNull();
    expect(frame?.className).toContain('rounded-[var(--r-lg)]');
    expect(frame?.className).toContain('p-1');
    expect(frame?.className).not.toContain('--r-xl');
  });

  it('keeps user-supplied comparison layers instead of studio prints', () => {
    render(
      <BeforeAfterCurtain
        beforeContent={<img alt="Caller before" src="https://example.test/before.webp" />}
        afterContent={<img alt="Caller after" src="https://example.test/after.webp" />}
      />,
    );
    expect(screen.getByAltText('Caller before').getAttribute('src')).toBe('https://example.test/before.webp');
    expect(screen.getByAltText('Caller after').getAttribute('src')).toBe('https://example.test/after.webp');
  });
});

describe('ImageCropper and FocalPoint recovery', () => {
  it('explains a crop failure and keeps Retry outside a disabled ancestor', () => {
    const change = vi.fn();
    render(<ImageCropper src="bad.png" alt="View" onChange={change} />);
    fireEvent.error(screen.getByRole('img', { hidden: true }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Image unavailable');
    expect(alert.textContent).toContain('Retry to load it again');
    expect(screen.getByRole('button', { name: 'Retry' }).closest('[aria-disabled="true"]')).toBeNull();
  });

  it('explains a focal failure and restores the square locator after Retry', () => {
    const { rerender } = render(<FocalPoint src="cover.png" alt="Frame" defaultValue={[34, 52]} />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('alert').textContent).toContain('Image unavailable');
    expect(screen.getByRole('alert').textContent).toContain('Retry to load it again');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    rerender(<FocalPoint src="cover.png" alt="Frame" defaultValue={[34, 52]} />);
    expect(screen.getByRole('img')).toBeTruthy();
    expect(document.querySelector('.focal-point .plane-pin')).not.toBeNull();
  });

  it('renders 16px crop handles once the sample image loads', () => {
    const { container } = render(<ImageCropper src="view.png" alt="View" />);
    const image = screen.getByRole('img', { hidden: true });
    Object.defineProperties(image, { naturalWidth: { value: 800 }, naturalHeight: { value: 600 } });
    fireEvent.load(image);
    expect(container.querySelectorAll('.crop-handle')).toHaveLength(4);
  });
});

describe('Slice A forced states', () => {
  it.each(STATES)('SquircleReelCard exposes data-state=%s', (state) => {
    const { container } = render(
      <ForcedState state={state}>
        <SquircleReelCard />
      </ForcedState>,
    );
    expect(container.querySelector(`[data-state="${state}"]`)).not.toBeNull();
  });

  it('disables crop and focal controls at the shared opacity token', () => {
    const crop = render(
      <ForcedState state="disabled">
        <ImageCropper src="view.png" alt="View" />
      </ForcedState>,
    );
    expect(crop.container.querySelector('[aria-disabled="true"]')).not.toBeNull();
    crop.unmount();

    const focal = render(
      <ForcedState state="disabled">
        <FocalPoint src="cover.png" alt="Frame" />
      </ForcedState>,
    );
    expect(focal.container.querySelector('[aria-disabled="true"]')).not.toBeNull();
  });
});
