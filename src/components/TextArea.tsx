import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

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
  /** Caps input length and shows a live character count. */
  maxLength?: number;
  /** Grows the well with the content instead of a fixed row count. */
  autoResize?: boolean;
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
  maxLength,
  autoResize = false,
  disabled = false,
}: TextAreaProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const autoId = useId();
  const id = `text-area-${autoId}`;
  const field = useRef<HTMLTextAreaElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [uncontrolledValue, setUncontrolledValue] = useState(String(defaultValue ?? ''));
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const countId = `${id}-count`;
  const isDisabled = disabled || forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const text = value === undefined ? uncontrolledValue : String(value);
  const describedBy = [
    error ? errorId : description ? descriptionId : null,
    maxLength ? countId : null,
  ].filter(Boolean).join(' ') || undefined;

  useLayoutEffect(() => {
    const node = field.current;
    if (!node || !autoResize) return;
    node.style.height = 'auto';
    node.style.height = `${node.scrollHeight}px`;
  }, [autoResize, text, rows]);

  return (
    <div data-state={forcedState} aria-busy={isLoading || undefined} aria-disabled={isDisabled || undefined} className={`w-full ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''}`}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label
          htmlFor={id}
          className="field-label"
        >
          {label}
        </label>
        {maxLength ? (
          <span id={countId} className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)]">
            {text.length}/{maxLength}
          </span>
        ) : null}
      </div>

      <div
        data-forced-state={forcedState === 'default' ? undefined : forcedState}
        data-focus={isFocused || (forcedState === 'focus-visible' && !isDisabled) ? 'true' : undefined}
        className={`field-well relative rounded-[var(--r-sm)] px-3 py-2.5 ${forcedState === 'hover' && !isDisabled ? 'bg-[var(--bg-surface)]' : ''} ${forcedState === 'active' ? 'scale-[0.992]' : ''}`}
      >
        <textarea
          ref={field}
          id={id}
          value={value}
          defaultValue={defaultValue}
          placeholder={placeholder}
          rows={rows}
          maxLength={maxLength}
          disabled={isDisabled}
          readOnly={isLoading}
          aria-busy={isLoading || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`block w-full border-0 bg-transparent p-0 text-[length:var(--t-small)] leading-relaxed text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)] disabled:cursor-not-allowed ${
            autoResize ? 'resize-none overflow-hidden' : 'resize-y'
          }`}
          style={reducedMotion || !autoResize ? undefined : { transition: 'height var(--dur-fast) var(--ease-out)' }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
            if (onSubmit && event.key === 'Enter' && !event.shiftKey) {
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
