import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ForcedState, useForcedState } from '../context/ForcedStateContext';
import { Minus, Plus } from '@phosphor-icons/react';

import { advanceStep } from '../utils/step';
import { Spinner } from './Spinner';

export type NumberInputSize = 'sm' | 'md';

const FIELD_SIZE_CLASS: Record<NumberInputSize, { field: string; value: string }> = {
  sm: { field: 'h-9', value: 'text-[length:var(--t-small)]' },
  md: { field: 'h-10', value: 'text-[length:var(--t-body)]' },
};

/** Decimal places implied by a step, capped so a float step cannot leak noise. */
function decimalsOf(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const text = String(value);
  const dot = text.indexOf('.');
  return dot === -1 ? 0 : Math.min(6, text.length - dot - 1);
}

function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Strips grouping separators and stray characters from a typed draft. */
function parseDraft(text: string): number | null {
  const cleaned = text.replace(/[,\s\u00a0]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') return null;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export interface NumberInputProps {
  /** Shown above the field; clicking it focuses the input. */
  label?: string;
  /** Controlled value. null is an empty field. */
  value?: number | null;
  /** Starting value when the field keeps its own. */
  defaultValue?: number | null;
  /** Called after a step and when typing is committed (blur or Enter). */
  onValueChange?: (value: number | null) => void;
  /** Lowest value; typing lower raises it to min. */
  min?: number;
  /** Highest value; typing higher lowers it to max. */
  max?: number;
  /** What minus, plus and the arrow keys add or take away. */
  step?: number;
  /** Quiet text right after the value, for example tokens or ms. */
  unit?: string;
  /** A quiet line under the field; the error takes its place while there is one. */
  hint?: string;
  /** Marks the field invalid and shows the message where the hint was. */
  error?: string;
  /** Sends the plain number with the form through a hidden input. */
  name?: string;
  disabled?: boolean;
  readOnly?: boolean;
}

/**
 * A field for one number.
 *
 * Minus and plus step once, then repeat while held (after a short pause); the
 * keyboard steps with arrows, Page Up and Page Down, jumps to the limits with
 * Home and End, commits on Enter or blur and reverts on Escape. Typed values are
 * clamped to min and max; display is locale-formatted with tabular figures and
 * an aria-valuetext that includes the unit.
 *
 * States: hover lifts the step buttons, focus-visible firms the field edge and
 * outlines the buttons, active presses the field in, loading turns the steppers
 * inert and read-only with a grain ring, disabled removes the field from the
 * form and drops it to 45%.
 */
export function NumberInput({
  label,
  value,
  defaultValue = null,
  onValueChange,
  min,
  max,
  step = 1,
  unit,
  hint,
  error,
  name,
  disabled = false,
  readOnly = false,
}: NumberInputProps) {
  const forcedState = useForcedState();
  const autoId = useId();
  const inputId = `number-input-${autoId}`;
  const labelId = `${inputId}-label`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const size: NumberInputSize = 'md';

  const isDisabled = disabled || forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const isInert = isDisabled || isLoading;
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
  const stepDecimals = Math.max(decimalsOf(safeStep), decimalsOf(min ?? 0), decimalsOf(max ?? 0));

  const isControlled = value !== undefined;
  const [innerValue, setInnerValue] = useState<number | null>(defaultValue);
  const current = isControlled ? value : innerValue;
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);

  const numberFormatter = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        maximumFractionDigits: Math.max(stepDecimals, 0),
      }),
    [stepDecimals],
  );

  const emit = useCallback(
    (next: number | null) => {
      if (!isControlled) setInnerValue(next);
      onValueChange?.(next);
    },
    [isControlled, onValueChange],
  );

  const clamp = useCallback(
    (raw: number) => {
      let next = raw;
      if (min !== undefined && next < min) next = min;
      if (max !== undefined && next > max) next = max;
      return roundTo(next, stepDecimals);
    },
    [min, max, stepDecimals],
  );

  // A ref mirrors the last emitted value so a hold-to-repeat interval, which
  // captures its callback once, keeps stepping from the current value.
  const currentRef = useRef<number | null>(current);
  const draftRef = useRef<string | null>(null);
  currentRef.current = current;
  draftRef.current = draft;

  const atMin = current !== null && min !== undefined && current <= min;
  const atMax = current !== null && max !== undefined && current >= max;

  const applyDelta = useCallback(
    (count: number) => {
      if (readOnly) return;
      const typed = focused && draftRef.current !== null ? parseDraft(draftRef.current) : null;
      const live = currentRef.current;
      const start = typed ?? live ?? (count > 0 ? (min ?? 0) : (max ?? min ?? 0));
      const next = clamp(advanceStep(start, min ?? 0, safeStep, count));
      currentRef.current = next;
      setDraft(null);
      if (next !== live) emit(next);
    },
    [clamp, emit, focused, max, min, readOnly, safeStep],
  );

  const commitDraft = useCallback(
    (rawDraft: string | null) => {
      setDraft(null);
      if (rawDraft === null || readOnly) return;
      const parsed = parseDraft(rawDraft);
      if (parsed === null) {
        if (rawDraft.trim() === '' && currentRef.current !== null) emit(null);
        return;
      }
      const next = clamp(parsed);
      if (next === currentRef.current) return;
      currentRef.current = next;
      emit(next);
    },
    [clamp, emit, readOnly],
  );

  // Hold-to-repeat: one step at pointer down, then a pause, then a steady repeat.
  const holdRef = useRef<{ delay: number | null; repeat: number | null }>({
    delay: null,
    repeat: null,
  });

  const stopHold = useCallback(() => {
    if (holdRef.current.delay !== null) {
      window.clearTimeout(holdRef.current.delay);
      holdRef.current.delay = null;
    }
    if (holdRef.current.repeat !== null) {
      window.clearInterval(holdRef.current.repeat);
      holdRef.current.repeat = null;
    }
  }, []);

  useEffect(() => {
    if (isInert || readOnly || atMin || atMax) stopHold();
  }, [atMin, atMax, isInert, readOnly, stopHold]);

  useEffect(() => stopHold, [stopHold]);

  const startHold = (direction: 1 | -1) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (isInert || readOnly || (direction < 0 ? atMin : atMax) || event.button !== 0) return;
    applyDelta(direction);
    stopHold();
    holdRef.current.delay = window.setTimeout(() => {
      holdRef.current.repeat = window.setInterval(() => {
        applyDelta(direction);
      }, 70);
    }, 380);
  };

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isInert || event.nativeEvent.isComposing || event.keyCode === 229) return;
    switch (event.key) {
      case 'ArrowUp':
        event.preventDefault();
        applyDelta(event.shiftKey ? 10 : 1);
        break;
      case 'ArrowDown':
        event.preventDefault();
        applyDelta(event.shiftKey ? -10 : -1);
        break;
      case 'PageUp':
        event.preventDefault();
        applyDelta(10);
        break;
      case 'PageDown':
        event.preventDefault();
        applyDelta(-10);
        break;
      case 'Home':
        if (min !== undefined && !readOnly) {
          event.preventDefault();
          setDraft(null);
          currentRef.current = clamp(min);
          emit(clamp(min));
        }
        break;
      case 'End':
        if (max !== undefined && !readOnly) {
          event.preventDefault();
          setDraft(null);
          currentRef.current = clamp(max);
          emit(clamp(max));
        }
        break;
      case 'Enter':
        commitDraft(draft);
        break;
      case 'Escape':
        event.preventDefault();
        setDraft(current === null ? '' : String(current));
        break;
      default:
        break;
    }
  };

  const formatted = current === null ? '' : numberFormatter.format(current);
  const displayValue = focused && draft !== null ? draft : formatted;
  const unitSuffix = unit ? (unit === '%' ? '%' : ` ${unit}`) : '';
  const ariaValueText = current === null ? undefined : `${numberFormatter.format(current)}${unitSuffix}`;
  const describedBy = [error ? errorId : hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  const inputMode =
    stepDecimals === 0 && (min === undefined || min >= 0) ? ('numeric' as const) : ('decimal' as const);
  const sizeClass = FIELD_SIZE_CLASS[size];
  const focusLike = (focused || forcedState === 'focus-visible') && !isInert;
  const pressLike = forcedState === 'active' && !isInert;

  // Every forced state is its own complete class string, so two background
  // paints never race in the generated stylesheet.
  const stepperFill = isInert
    ? 'pointer-events-none opacity-[var(--opacity-disabled)]'
    : forcedState === 'hover'
      ? 'bg-[var(--accent-tint)] text-[var(--accent-ink)]'
      : forcedState === 'active'
        ? 'bg-[var(--bg-sunken)] text-[var(--ink-1)]'
        : 'text-[var(--ink-2)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent-ink)] active:bg-[var(--bg-sunken)] active:text-[var(--ink-1)]';
  const stepperClass = `tactile-press relative inline-flex w-9 shrink-0 pointer-coarse:w-11 items-center justify-center transition-[background-color,color,transform,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out)] focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--focus-ring)] ${stepperFill}`;
  const limitClass = (limited: boolean) => (limited && !isInert ? '!text-[var(--ink-4)]' : '');

  return (
    <div
      data-state={forcedState}
      aria-disabled={isDisabled || undefined}
      aria-busy={isLoading || undefined}
      className={`w-full ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''}`}
    >
      {label ? (
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <label
            id={labelId}
            htmlFor={inputId}
            className="text-[length:var(--t-small)] font-medium tracking-[-0.01em] text-[var(--ink-2)]"
          >
            {label}
          </label>
        </div>
      ) : null}

      <div
        data-forced-state={forcedState === 'default' ? undefined : forcedState}
        data-focus={focusLike ? 'true' : undefined}
        className={`field-well flex ${sizeClass.field} pointer-coarse:h-12 items-stretch overflow-hidden rounded-[var(--r-sm)] transition-[background-color,border-color,box-shadow,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
          pressLike ? 'scale-[0.992]' : ''
        }`}
      >
        <input
          id={inputId}
          role="spinbutton"
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          spellCheck={false}
          value={displayValue}
          placeholder={focused ? '' : undefined}
          disabled={isDisabled}
          readOnly={readOnly || isLoading}
          aria-labelledby={label ? labelId : undefined}
          aria-label={label ? undefined : 'Number value'}
          aria-valuenow={current ?? undefined}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={ariaValueText}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-busy={isLoading || undefined}
          aria-readonly={readOnly || isLoading || undefined}
          className={`h-full min-w-0 flex-1 border-0 bg-transparent px-2 pl-3 text-right tabular-nums text-[var(--ink-1)] caret-[var(--accent)] outline-none placeholder:text-[var(--ink-3)] disabled:cursor-not-allowed ${sizeClass.value}`}
          onFocus={() => {
            setFocused(true);
            setDraft(current === null ? '' : String(current));
          }}
          onBlur={() => {
            commitDraft(draft);
            setFocused(false);
          }}
          onChange={(event) => {
            const next = event.target.value;
            if (/^-?\d*\.?\d*$/.test(next.replace(/[,\s\u00a0]/g, '')) || next === '') {
              setDraft(next);
            }
          }}
          onKeyDown={handleInputKeyDown}
        />

        {unit ? (
          <span
            className="flex shrink-0 items-center self-center border-l border-[var(--line)] pl-2 pr-2 text-[length:var(--t-meta)] text-[var(--ink-3)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {unit}
          </span>
        ) : null}

        {isLoading ? (
          <span className="flex shrink-0 items-center pr-2">
            <ForcedState state="default">
              <Spinner size={12} label="Syncing value" tone="muted" />
            </ForcedState>
          </span>
        ) : null}

        <div
          className="my-1 mr-1 flex shrink-0 items-stretch pointer-coarse:my-0.5 overflow-hidden rounded-[var(--r-xs)] bg-[var(--bg-surface)] shadow-[var(--rim-full),var(--shadow-1)]"
        >
          <button
            type="button"
            aria-label={label ? `Decrease ${label}` : 'Decrease value'}
            aria-controls={inputId}
            aria-disabled={atMin || isInert || readOnly || undefined}
            disabled={atMin || isInert || readOnly}
            data-forced-state={forcedState === 'active' || forcedState === 'hover' ? forcedState : undefined}
            onPointerDown={startHold(-1)}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onLostPointerCapture={stopHold}
            onClick={(event) => {
              if (event.detail === 0 && !isInert && !readOnly && !atMin) applyDelta(-1);
            }}
            className={`${stepperClass} ${limitClass(atMin)}`}
          >
            <Minus size={13} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={label ? `Increase ${label}` : 'Increase value'}
            aria-controls={inputId}
            aria-disabled={atMax || isInert || readOnly || undefined}
            disabled={atMax || isInert || readOnly}
            data-forced-state={forcedState === 'active' || forcedState === 'hover' ? forcedState : undefined}
            onPointerDown={startHold(1)}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onLostPointerCapture={stopHold}
            onClick={(event) => {
              if (event.detail === 0 && !isInert && !readOnly && !atMax) applyDelta(1);
            }}
            className={`${stepperClass} border-l border-[var(--line)] ${limitClass(atMax)}`}
          >
            <Plus size={13} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>

      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-[length:var(--t-meta)] text-[var(--danger-ink)]">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-2 text-[length:var(--t-meta)] leading-relaxed text-[var(--ink-3)]">
          {hint}
        </p>
      ) : null}

      {name ? <input type="hidden" name={name} value={current ?? ''} disabled={isDisabled} /> : null}
    </div>
  );
}
