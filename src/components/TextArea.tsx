import { useId, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';

export interface TextAreaProps {
  /** Visible label above the field. */
  label: string;
  /** Quiet helper line under the field. */
  description?: string;
  /** Error copy; when present the field is marked invalid. */
  error?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Enter submits, Shift+Enter inserts a newline. */
  onSubmit?: () => void;
  placeholder?: string;
  /** Visible height in text rows. */
  rows?: number;
  disabled?: boolean;
}

/** A labelled multi-line text input sharing the TextField well treatment. */
export function TextArea({
  label,
  description,
  error,
  value,
  defaultValue,
  onChange,
  onSubmit,
  placeholder,
  rows = 3,
  disabled = false,
}: TextAreaProps) {
  const forcedState = useForcedState();
  const autoId = useId();
  const id = `text-area-${autoId}`;
  const [isFocused, setIsFocused] = useState(false);
  const [, setUncontrolledValue] = useState(String(defaultValue ?? ''));
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const isDisabled = disabled || forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const describedBy = (error ? errorId : description ? descriptionId : null) ?? undefined;

  return (
    <div data-state={forcedState} aria-busy={isLoading || undefined} aria-disabled={isDisabled || undefined} className={`w-full ${isDisabled ? 'opacity-45' : ''}`}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label
          htmlFor={id}
          className="field-label"
        >
          {label}
        </label>
      </div>

      <div
        data-forced-state={forcedState === 'default' ? undefined : forcedState}
        data-focus={isFocused || (forcedState === 'focus-visible' && !isDisabled) ? 'true' : undefined}
        className={`field-well relative rounded-[var(--r-sm)] px-3 py-2.5 ${forcedState === 'hover' && !isDisabled ? 'bg-[var(--bg-surface)]' : ''} ${forcedState === 'active' ? 'scale-[0.992]' : ''}`}
      >
        <textarea
          id={id}
          value={value}
          defaultValue={defaultValue}
          placeholder={placeholder}
          rows={rows}
          disabled={isDisabled}
          readOnly={isLoading}
          aria-busy={isLoading || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="block w-full resize-y border-0 bg-transparent p-0 text-[length:var(--t-small)] leading-relaxed text-[var(--ink-1)] outline-none transition-[color,opacity] duration-200 placeholder:text-[var(--ink-4)] disabled:cursor-not-allowed"
          onKeyDown={(event) => {
            if (onSubmit && event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSubmit();
            }
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onChange={(event) => {
            if (value === undefined) setUncontrolledValue(event.target.value);
            onChange?.(event.target.value);
          }}
        />
      </div>

      {error ? (
        <p id={errorId} className="m-0 mt-2 text-[length:var(--t-meta)] text-[var(--danger-ink)]">
          {error}
        </p>
      ) : description ? (
        <p id={descriptionId} className="m-0 mt-2 text-[length:var(--t-meta)] text-[var(--ink-3)]">
          {description}
        </p>
      ) : null}
    </div>
  );
}
