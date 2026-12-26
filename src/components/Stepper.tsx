import { Check } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface StepperStep {
  id: string;
  label: string;
  description?: string;
}

export interface StepperProps {
  label: string;
  steps: readonly StepperStep[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  disabled?: boolean;
}

export function Stepper({ label, steps, value, defaultValue, onChange, disabled }: StepperProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const currentId = value ?? defaultValue ?? steps[0]?.id;
  const currentIndex = Math.max(0, steps.findIndex(step => step.id === currentId));

  function choose(id: string) {
    if (off || loading) return;
    onChange?.(id);
  }

  return (
    <nav
      className={`w-full ${off ? 'opacity-45' : ''}`}
      aria-label={label}
      data-state={forced}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {steps.map((step, index) => {
          const current = index === currentIndex;
          const done = index < currentIndex;
          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={off || loading}
                aria-current={current ? 'step' : undefined}
                data-forced-state={current ? forced : undefined}
                className="stepper-step focus-ring tactile-press flex w-full items-start gap-3 px-3 py-2 text-left"
                onClick={() => choose(step.id)}
              >
                <span className="grain-dot mt-0.5 grid size-5 shrink-0 place-items-center bg-[color-mix(in_srgb,currentColor_16%,transparent)] font-mono text-[length:var(--t-micro)]">
                  {loading && current ? <PixelRing size={10} /> : done ? <Check size={12} weight="bold" aria-hidden="true" /> : index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-[length:var(--t-small)] font-medium">{step.label}</span>
                  {step.description ? (
                    <span className={`mt-0.5 block text-[length:var(--t-meta)] ${current ? 'text-[color-mix(in_srgb,var(--ink-on-accent)_78%,transparent)]' : 'text-[var(--ink-3)]'}`}>
                      {step.description}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
