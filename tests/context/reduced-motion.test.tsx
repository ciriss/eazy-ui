// Reduced-motion contract: one provider, one hook, OS preference OR Studio
// toggle feed the same boolean.
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  MotionPreferenceProvider,
  useMotionPreference,
  useStudioReducedMotion,
} from '../../src/context/MotionPreferenceContext';

function MotionProbe() {
  const { reducedMotion, forcedReducedMotion, onToggleForcedReducedMotion } = useMotionPreference();
  return (
    <div>
      <span data-testid="probe" data-reduced={String(reducedMotion)} data-forced={String(forcedReducedMotion)} />
      <button type="button" onClick={onToggleForcedReducedMotion}>
        toggle
      </button>
    </div>
  );
}

describe('MotionPreferenceProvider', () => {
  it('defaults to motion enabled when no preference is expressed', () => {
    render(
      <MotionPreferenceProvider>
        <MotionProbe />
      </MotionPreferenceProvider>,
    );
    expect(screen.getByTestId('probe').getAttribute('data-reduced')).toBe('false');
    expect(screen.getByTestId('probe').getAttribute('data-forced')).toBe('false');
  });

  it('exposes useStudioReducedMotion as the single boolean consumers read', () => {
    function ReducedProbe() {
      return <span data-testid="reduced">{String(useStudioReducedMotion())}</span>;
    }
    render(
      <MotionPreferenceProvider forcedReducedMotion>
        <ReducedProbe />
      </MotionPreferenceProvider>,
    );
    expect(screen.getByTestId('reduced').textContent).toBe('true');
  });

  it('forcedReducedMotion wins even when the OS reports motion enabled', () => {
    render(
      <MotionPreferenceProvider forcedReducedMotion>
        <MotionProbe />
      </MotionPreferenceProvider>,
    );
    const probe = screen.getByTestId('probe');
    expect(probe.getAttribute('data-reduced')).toBe('true');
    expect(probe.getAttribute('data-forced')).toBe('true');
  });

  it('forwards the Studio toggle callback', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(
      <MotionPreferenceProvider onToggleForcedReducedMotion={onToggle}>
        <MotionProbe />
      </MotionPreferenceProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'toggle' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

});
