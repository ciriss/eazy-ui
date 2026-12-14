// System-level reduced-motion path: the provider ORs motion's OS preference
// with the Studio toggle. motion/react is mocked here because jsdom has no media
// query engine and motion caches the preference at module init.
import { describe, expect, it, vi } from 'vitest';

vi.mock('motion/react', () => ({
  useReducedMotion: () => true,
}));

import { render, screen } from '@testing-library/react';
import {
  MotionPreferenceProvider,
  useMotionPreference,
} from '../../src/context/MotionPreferenceContext';

function Probe() {
  const { reducedMotion, forcedReducedMotion } = useMotionPreference();
  return (
    <span
      data-testid="probe"
      data-reduced={String(reducedMotion)}
      data-forced={String(forcedReducedMotion)}
    />
  );
}

describe('MotionPreferenceProvider with an OS reduce preference', () => {
  it('follows the OS when components are mounted without Studio', () => {
    render(<Probe />);
    const probe = screen.getByTestId('probe');
    expect(probe.getAttribute('data-reduced')).toBe('true');
    expect(probe.getAttribute('data-forced')).toBe('false');
  });

  it('reports reduced motion even when the Studio toggle is off', () => {
    render(
      <MotionPreferenceProvider forcedReducedMotion={false}>
        <Probe />
      </MotionPreferenceProvider>,
    );
    const probe = screen.getByTestId('probe');
    expect(probe.getAttribute('data-reduced')).toBe('true');
    expect(probe.getAttribute('data-forced')).toBe('false');
  });
});
