import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DIAGRAM_PAINT, DIAGRAM_STROKE, GRAPHITE, INK, threshold } from '../src/artwork/optics';
import { AgentTeam } from '../src/illustrations/AgentTeam';
import { InspectComposer } from '../src/illustrations/InspectComposer';
import { IntegrationFlow } from '../src/illustrations/IntegrationFlow';
import { LayerStack } from '../src/illustrations/LayerStack';
import { ModelWheel } from '../src/illustrations/ModelWheel';
import { VoiceCapture } from '../src/illustrations/VoiceCapture';

const ILLUSTRATION_FILES = [
  'src/illustrations/AgentTeam.tsx',
  'src/illustrations/IntegrationFlow.tsx',
  'src/illustrations/LayerStack.tsx',
  'src/illustrations/InspectComposer.tsx',
  'src/illustrations/VoiceCapture.tsx',
  'src/illustrations/ModelWheel.tsx',
  'src/illustrations/plate.tsx',
];

function read(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), 'utf8');
}

describe('illustration diagram language', () => {
  it('keeps canvas INK exports for non-illustration artwork and adds token paints', () => {
    expect(INK.cobalt).toMatch(/^#/);
    expect(GRAPHITE.night).toMatch(/^#/);
    expect(threshold(0, 0)).toBeGreaterThan(0);
    expect(DIAGRAM_PAINT.panel).toBe('var(--bg-panel)');
    expect(DIAGRAM_STROKE.vectorEffect).toBe('non-scaling-stroke');
    expect(DIAGRAM_STROKE.primary).toBe(1);
    expect(DIAGRAM_STROKE.emphasis).toBe(1.5);
  });

  it.each(ILLUSTRATION_FILES)('%s uses theme tokens and engineering strokes', (file) => {
    const source = read(file);
    expect(source).not.toMatch(/token-lint-allow/);
    expect(source).not.toMatch(/from ['"]\.\.\/artwork\/optics['"].*\bINK\b|\bINK\./);
    expect(source).not.toMatch(/--viz-[1-5]|--sky-/);
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    if (file.endsWith('plate.tsx')) {
      expect(source).toMatch(/non-scaling-stroke|DIAGRAM_STROKE/);
      return;
    }
    expect(source).toMatch(/non-scaling-stroke|DIAGRAM_STROKE\.vectorEffect|vectorEffect=/);
    expect(source).toMatch(/strokeLinecap(?:=|:)\s*['"]butt['"]|DIAGRAM_STROKE\.strokeLinecap/);
  });

  it('drops the marketing drop-shadow from diagram paper', () => {
    const css = read('src/styles/plates.css');
    expect(css).not.toMatch(/drop-shadow\(0 10px 12px/);
    expect(css).toMatch(/vector-effect:\s*non-scaling-stroke/);
  });

  it('renders square send, record and selection keys', () => {
    const { container: team } = render(<AgentTeam />);
    expect(team.querySelector('circle')).toBeNull();
    expect(team.querySelector('rect[fill="var(--accent)"]')).not.toBeNull();

    const { container: composer } = render(<InspectComposer />);
    expect(composer.querySelector('rect[rx="16"]')).toBeNull();
    expect(composer.querySelector('rect[fill="var(--accent)"]')).not.toBeNull();

    const { container: voice } = render(<VoiceCapture />);
    expect(voice.querySelector('circle')).toBeNull();

    const { container: wheel } = render(<ModelWheel />);
    expect(wheel.querySelector('circle')).toBeNull();
  });

  it('keeps illustration keyboard contracts', () => {
    render(<IntegrationFlow />);
    const flow = screen.getByRole('group', { name: /Integration flow/ });
    fireEvent.keyDown(flow, { key: 'ArrowRight' });
    expect(flow.getAttribute('aria-label')).toMatch(/Linear/);

    render(<LayerStack />);
    const stack = screen.getByRole('group', { name: /Layer stack/ });
    fireEvent.keyDown(stack, { key: 'ArrowDown' });
    expect(stack.getAttribute('aria-label')).toMatch(/Grounded in context/);

    render(<InspectComposer />);
    const composer = screen.getByRole('group', { name: /Composer/ });
    fireEvent.keyDown(composer, { key: 'ArrowDown' });
    expect(composer.getAttribute('aria-label')).toMatch(/Toolbar row/);

    render(<ModelWheel />);
    const wheel = screen.getByRole('slider', { name: 'Model wheel' });
    fireEvent.keyDown(wheel, { key: 'End' });
    expect(wheel.getAttribute('aria-valuenow')).toBe(wheel.getAttribute('aria-valuemax'));
  });
});
