import { Check, Warning } from '@phosphor-icons/react';
import { useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface StepperStep {
  id: string;
  label: string;
  description?: string;
  status?: 'error';
}

export interface StepperProps {
  label: string;
  steps: readonly StepperStep[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  orientation?: 'horizontal' | 'vertical';
  disabled?: boolean;
}

export function Stepper({
  label,
  steps,
  value,
  defaultValue,
  onChange,
  orientation = 'vertical',
  disabled,
}: StepperProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const locked = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const [local, setLocal] = useState(defaultValue ?? steps[0]?.id);
  const currentId = value ?? local ?? steps[0]?.id;
  const currentIndex = Math.max(0, steps.findIndex(step => step.id === currentId));
  const horizontal = orientation === 'horizontal';

  function choose(id: string) {
    if (locked || loading) return;
    if (value === undefined) setLocal(id);
    onChange?.(id);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta = event.key === (horizontal ? 'ArrowRight' : 'ArrowDown') ? 1
      : event.key === (horizontal ? 'ArrowLeft' : 'ArrowUp') ? -1
      : event.key === 'Home' ? -index
      : event.key === 'End' ? steps.length - 1 - index
      : 0;
    if (!delta && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const next = steps[Math.max(0, Math.min(steps.length - 1, index + delta))];
    if (!next) return;
    choose(next.id);
    const buttons = event.currentTarget.closest('ol')?.querySelectorAll('button');
    const target = buttons?.[Math.max(0, Math.min(steps.length - 1, index + delta))];
    if (target instanceof HTMLButtonElement) target.focus();
  }

  return (
    <nav
      className={`w-full ${locked && (disabled || forced === 'disabled') ? 'opacity-45' : ''}`}
      aria-label={label}
      data-state={forced}
      aria-disabled={locked || undefined}
      aria-busy={loading || undefined}
    >
      <ol className={`m-0 flex list-none p-0 ${horizontal ? 'flex-row flex-wrap gap-2' : 'flex-col gap-2'}`}>
        {steps.map((step, index) => {
          const current = index === currentIndex;
          const done = index < currentIndex && step.status !== 'error';
          const error = step.status === 'error';
          return (
            <li key={step.id} className={horizontal ? 'min-w-0 flex-1' : undefined}>
              <button
                type="button"
                disabled={locked || loading}
                aria-current={current ? 'step' : undefined}
                aria-invalid={error || undefined}
                data-status={error ? 'error' : undefined}
                data-forced-state={current ? forced : undefined}
                className="stepper-step focus-ring tactile-press flex w-full items-start gap-3 px-3 py-2 text-left"
                onClick={() => choose(step.id)}
                onKeyDown={event => onKeyDown(event, index)}
              >
                <span className={`grain-dot mt-0.5 grid size-5 shrink-0 place-items-center font-mono text-[length:var(--t-micro)] ${
                  error
                    ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                    : current
                      ? 'bg-[color-mix(in_srgb,var(--accent)_22%,transparent)] text-[var(--accent-ink)]'
                      : 'bg-[color-mix(in_srgb,currentColor_16%,transparent)]'
                }`}>
                  {loading && current ? <PixelRing size={10} /> : error ? <Warning size={12} weight="bold" aria-hidden="true" /> : done ? <Check size={12} weight="bold" aria-hidden="true" /> : index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">{step.label}</span>
                  {step.description ? (
                    <span className={`mt-0.5 block text-[length:var(--t-meta)] ${error ? 'text-[var(--danger-ink)]' : 'text-[var(--ink-3)]'}`}>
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
