import {
  forwardRef,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { SpinnerGap, WarningCircle, X } from '@phosphor-icons/react';

import { mergeRefs } from '../hooks/useTactilePhysics';

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  description?: string;
  error?: string;
  leadingIcon?: ReactNode;
  clearable?: boolean;
  onClear?: () => void;
  mono?: boolean;
}

/** A labelled text input with a recessed mechanical surface, smooth state
 *  transitions, and inline validation. */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  function TextField(
    {
      id: providedId,
      label,
      description,
      error,
      leadingIcon,
      clearable = false,
      onClear,
      mono = false,
      className = '',
      disabled = false,
      value,
      defaultValue,
      readOnly,
      maxLength,
      ...inputProps
    },
    ref,
  ) {
      const forcedState = useForcedState();
    const autoId = useId();
    const id = providedId ?? `text-field-${autoId}`;
    const localRef = useRef<HTMLInputElement | null>(null);
    const [isFocused, setIsFocused] = useState(false);
    const [uncontrolledValue, setUncontrolledValue] = useState(String(defaultValue ?? ''));
    const descriptionId = `${id}-description`;
    const errorId = `${id}-error`;
    const isDisabled = disabled || forcedState === 'disabled';
    const isLoading = forcedState === 'loading';
    const hasValue =
      value !== undefined ? String(value).length > 0 : uncontrolledValue.length > 0;
    const describedBy =
      [
        error ? errorId : description ? descriptionId : null,
        inputProps['aria-describedby'],
      ]
        .filter(Boolean)
        .join(' ') || undefined;

    return (
      <div
        data-state={forcedState}
        className={`w-full ${isDisabled ? 'opacity-45' : ''}`}
      >
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <label
            htmlFor={id}
            className="field-label"
          >
            {label}
          </label>
          {maxLength && value !== undefined ? (
            <span className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)] transition-colors duration-200">
              {String(value).length}/{maxLength}
            </span>
          ) : null}
        </div>

        <div
          data-forced-state={forcedState === 'default' ? undefined : forcedState}
          data-focus={isFocused || (forcedState === 'focus-visible' && !isDisabled) ? 'true' : undefined}
          className={`field-well relative flex h-11 items-center gap-2.5 rounded-[var(--r-sm)] px-3 ${forcedState === 'hover' && !isDisabled ? 'bg-[var(--bg-surface)]' : ''} ${forcedState === 'active' ? 'scale-[0.992]' : ''}`}
        >
          {leadingIcon ? (
            <span
              className="field-icon shrink-0 text-[var(--ink-4)] transition-colors duration-200"
              aria-hidden="true"
            >
              {leadingIcon}
            </span>
          ) : null}
          <input
            {...inputProps}
            ref={mergeRefs(localRef, ref)}
            id={id}
            value={value}
            defaultValue={defaultValue}
            maxLength={maxLength}
            disabled={isDisabled}
            readOnly={readOnly || isLoading}
            aria-invalid={error ? true : inputProps['aria-invalid']}
            aria-describedby={describedBy}
            aria-busy={isLoading || undefined}
            className={`h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[length:var(--t-small)] text-[var(--ink-1)] outline-none transition-[color,opacity] duration-200 placeholder:text-[var(--ink-4)] placeholder:transition-colors placeholder:duration-200 disabled:cursor-not-allowed ${mono ? 'font-mono' : ''} ${className}`}
            onFocus={(event) => {
              setIsFocused(true);
              inputProps.onFocus?.(event);
            }}
            onBlur={(event) => {
              setIsFocused(false);
              inputProps.onBlur?.(event);
            }}
            onChange={(event) => {
              if (value === undefined) setUncontrolledValue(event.target.value);
              inputProps.onChange?.(event);
            }}
          />
          {isLoading ? (
            <SpinnerGap
              size={15}
              className="shrink-0 animate-spin text-[var(--ink-3)]"
              aria-label="Loading"
            />
          ) : (
            <>
              {clearable && onClear && hasValue && !readOnly ? (
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    if (value === undefined) {
                      setUncontrolledValue('');
                      if (localRef.current) localRef.current.value = '';
                    }
                    localRef.current?.focus();
                  }}
                  disabled={isDisabled || isLoading}
                  aria-label={`Clear ${label}`}
                  className="btn-quiet focus-ring -mr-1 !h-7 !w-7 !shrink-0 !px-0 transition-transform duration-150 active:scale-90"
                >
                  <X size={12} weight="bold" />
                </button>
              ) : null}
            </>
          )}
        </div>

        {error ? (
          <p
            id={errorId}
            role="alert"
            className="mt-2 flex items-center gap-1.5 text-[length:var(--t-meta)] text-[var(--danger-ink)] transition-[color,opacity] duration-200"
          >
            <WarningCircle size={13} aria-hidden="true" />
            {error}
          </p>
        ) : description ? (
          <p
            id={descriptionId}
            className="mt-2 text-[length:var(--t-meta)] leading-relaxed text-[var(--ink-3)] transition-[color,opacity] duration-200"
          >
            {description}
          </p>
        ) : null}
      </div>
    );
  },
);
