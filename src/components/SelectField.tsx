import {
  forwardRef,
  useId,
  useState,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { CaretDown, Warning } from '@phosphor-icons/react';
import { PixelRing } from './Spinner';
import type { Option } from '../types/option';

export type SelectOption = Option;

export interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label: string;
  options: Option[];
  description?: string;
  error?: string;
  placeholder?: string;
  leadingIcon?: ReactNode;
}

/** Native select with shared recessed surface and smooth state transitions. */
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(
  function SelectField(
    {
      id: providedId,
      label,
      options,
      description,
      error,
      placeholder,
      leadingIcon,
      className = '',
      disabled = false,
      ...selectProps
    },
    ref,
  ) {
      const forcedState = useForcedState();
    const autoId = useId();
    const id = providedId ?? `select-field-${autoId}`;
    const [isFocused, setIsFocused] = useState(false);
    const messageId = `${id}-message`;
    const isLoading = forcedState === 'loading';
    const isDisabled = disabled || forcedState === 'disabled' || isLoading;

    return (
      <div
        data-state={forcedState}
        className={`w-full ${isDisabled && !isLoading ? 'opacity-[var(--opacity-disabled)]' : ''}`}
      >
        <label
          htmlFor={id}
          className="mb-2 block field-label"
        >
          {label}
        </label>
        <div
          data-forced-state={forcedState === 'default' ? undefined : forcedState}
          data-focus={isFocused || (forcedState === 'focus-visible' && !isDisabled) ? 'true' : undefined}
          className={`field-well relative flex h-11 items-center gap-2.5 rounded-[var(--r-sm)] px-3 ${forcedState === 'hover' && !isDisabled ? 'bg-[var(--bg-surface)]' : ''} ${forcedState === 'active' ? 'scale-[0.992]' : ''}`}
        >
          {leadingIcon ? (
            <span
              className="pointer-events-none field-icon shrink-0 text-[var(--ink-4)] transition-colors duration-[var(--dur-base)]"
              aria-hidden="true"
            >
              {leadingIcon}
            </span>
          ) : null}
          <select
            {...selectProps}
            ref={ref}
            id={id}
            disabled={isDisabled}
            aria-invalid={error ? true : selectProps['aria-invalid']}
            aria-describedby={
              [description || error ? messageId : null, selectProps['aria-describedby']]
                .filter(Boolean)
                .join(' ') || undefined
            }
            aria-busy={isLoading || undefined}
            className={`h-full min-w-0 flex-1 cursor-pointer appearance-none border-0 bg-transparent py-0 pr-6 text-[length:var(--t-small)] text-[var(--ink-1)] outline-none transition-[color,opacity] duration-[var(--dur-base)] disabled:cursor-not-allowed ${className}`}
            onFocus={(event) => {
              setIsFocused(true);
              selectProps.onFocus?.(event);
            }}
            onBlur={(event) => {
              setIsFocused(false);
              selectProps.onBlur?.(event);
            }}
          >
            {placeholder ? (
              <option value="" disabled>
                {placeholder}
              </option>
            ) : null}
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
          <span
            className="pointer-events-none absolute right-3 text-[var(--ink-3)] transition-[transform,color] duration-[var(--dur-base)]"
            aria-hidden="true"
          >
            {isLoading ? (
              <PixelRing size={14} />
            ) : (
              <CaretDown size={13} weight="bold" />
            )}
          </span>
        </div>
        {description || error ? (
          <p
            id={messageId}
            role={error ? 'alert' : undefined}
            className={`mt-2 flex items-center gap-1.5 text-[length:var(--t-meta)] leading-relaxed transition-[color,opacity] duration-[var(--dur-base)] ${
              error ? 'text-[var(--danger-ink)]' : 'text-[var(--ink-3)]'
            }`}
          >
            {error ? <Warning size={13} aria-hidden="true" /> : null}
            {error ?? description}
          </p>
        ) : null}
      </div>
    );
  },
);
