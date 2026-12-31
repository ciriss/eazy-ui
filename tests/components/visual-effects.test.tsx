import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ForcedState } from '../../src/context/ForcedStateContext';
import { AsciiImage } from '../../src/components/AsciiImage';
import { AsciiOrb } from '../../src/components/AsciiOrb';
import { ParticleText } from '../../src/components/ParticleText';
import type { InteractiveState } from '../../src/types/studio';

const ROOT = path.resolve(__dirname, '../..');
const SLICE_B_FILES = [
  'src/components/ParticleText.tsx',
  'src/components/AsciiOrb.tsx',
  'src/components/AsciiImage.tsx',
  'src/artwork/particles.ts',
];
const FORBIDDEN = /--viz-[1-5]|--sky-|--media-ice|--media-rose|#(?:[0-9a-fA-F]{3,8})\b|rgba?\(|hsla?\(/;
const STATES: InteractiveState[] = ['default', 'hover', 'focus-visible', 'active', 'loading', 'disabled'];

function source(file: string) {
  return readFileSync(path.join(ROOT, file), 'utf8');
}

describe('visual effects design language', () => {
  it('keeps Slice B sources on theme tokens without decorative viz, sky, or media accent paint', () => {
    for (const file of SLICE_B_FILES) {
      expect(source(file), file).not.toMatch(FORBIDDEN);
    }
    const css = source('src/styles/creative.css');
    const sliceCss = css.slice(0, css.indexOf('.control-group'));
    expect(sliceCss).not.toMatch(/--viz-[1-5]|--sky-|--media-ice|--media-rose/);
    expect(sliceCss).toMatch(/\.particle-text[\s\S]*--bg-sunken/);
    expect(sliceCss).toMatch(/\.ascii-orb[\s\S]*--bg-sunken/);
    expect(sliceCss).toMatch(/\.ascii-image[\s\S]*--bg-panel/);
  });

  it('stamps ParticleText and AsciiOrb as square grains on theme surfaces', () => {
    expect(source('src/components/ParticleText.tsx')).toMatch(/'square'/);
    expect(source('src/components/AsciiOrb.tsx')).toMatch(/'square'/);
    expect(source('src/components/AsciiImage.tsx')).toMatch(/'square'/);
    expect(source('src/artwork/particles.ts')).not.toMatch(/from '\.\/optics'/);
  });

  it.each(STATES)('exposes ParticleText forced state %s', state => {
    render(<ForcedState state={state}><ParticleText text="Hello" /></ForcedState>);
    const canvas = screen.getByRole('img', { name: 'Hello' });
    expect(canvas.getAttribute('data-state')).toBe(state);
    expect(canvas.classList.contains('particle-text')).toBe(true);
    expect(canvas.classList.contains('tactile-press')).toBe(true);
    if (state === 'loading') expect(canvas.getAttribute('aria-busy')).toBe('true');
    if (state === 'disabled') expect(canvas.getAttribute('aria-disabled')).toBe('true');
  });

  it.each(STATES)('exposes AsciiOrb forced state %s', state => {
    render(<ForcedState state={state}><AsciiOrb /></ForcedState>);
    const canvas = screen.getByRole('img', { name: 'Voice · idle' });
    expect(canvas.getAttribute('data-state')).toBe(state);
    expect(canvas.classList.contains('ascii-orb')).toBe(true);
    expect(canvas.classList.contains('tactile-press')).toBe(true);
    if (state === 'loading') expect(canvas.getAttribute('aria-busy')).toBe('true');
    if (state === 'disabled') expect(canvas.getAttribute('aria-disabled')).toBe('true');
  });

  it.each(STATES)('exposes AsciiImage forced state %s', state => {
    render(<ForcedState state={state}><AsciiImage src="/sample.png" alt="Sketch" /></ForcedState>);
    const image = screen.getByRole('img', { name: /Sketch/ });
    expect(image.getAttribute('data-state')).toBe(state);
    expect(image.classList.contains('ascii-image')).toBe(true);
    expect(image.classList.contains('focus-ring')).toBe(true);
    if (state === 'loading') expect(image.getAttribute('aria-busy')).toBe('true');
    if (state === 'disabled') expect(image.getAttribute('aria-disabled')).toBe('true');
  });
});
