import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { ForcedState, useForcedState } from '../context/ForcedStateContext';
import { X } from '@phosphor-icons/react';

import { Spinner } from './Spinner';

export interface TagInputProps {
  /** Shown above the field and tied to its input. */
  label: string;
  /** Controlled chips. */
  value?: string[];
  /** Starting chips when the field keeps its own. */
  defaultValue?: string[];
  /** Called when a chip is added or removed. */
  onChange?: (tags: string[]) => void;
  /** Checks a value before it becomes a chip; a message keeps it in the draft. */
  validate?: (tag: string) => true | string;
  /** Cleans a value first, for example lowercases an email. */
  normalize?: (tag: string) => string;
  /** Also split on spaces. Right for emails and single words, wrong for labels. */
  splitOnSpace?: boolean;
  /** At most this many chips; the field shows the count while a max is set. */
  max?: number;
  /** Shown while there are no chips. */
  placeholder?: string;
  /** A quiet line under the field; a message takes its place while there is one. */
  hint?: string;
  /** Marks the field invalid from outside and shows the message. */
  error?: string;
  /** A small first-letter circle on every chip, for people. */
  avatar?: boolean;
  disabled?: boolean;
  /** Sends the chips with a form, one hidden input per chip. */
  name?: string;
}

const FLASH_MS = 900;

/**
 * Several values in one field as chips.
 *
 * Enter or comma turns the draft into a chip; paste splits a whole list at once;
 * a duplicate flashes the chip it repeats instead of adding it twice; Backspace
 * on an empty draft marks the last chip and removes it on the second press;
 * the arrows walk the chips while the input keeps its single Tab stop.
 *
 * States: hover and focus firm the recessed field, active presses it in,
 * loading turns the field read-only with a grain ring while the values are
 * checked, disabled removes it from the form and drops it to 45%.
 */
export function TagInput({
  label,
  value,
  defaultValue = [],
  onChange,
  validate,
  normalize,
  splitOnSpace = false,
  max,
  placeholder = 'Add a value',
  hint,
  error,
  avatar = false,
  disabled = false,
  name,
}: TagInputProps) {
  const forcedState = useForcedState();
  const autoId = useId();
  const inputId = `tag-input-${autoId}`;
  const labelId = `${inputId}-label`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  const isDisabled = disabled || forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const isInert = isDisabled || isLoading;

  const isControlled = value !== undefined;
  const [innerTags, setInnerTags] = useState<string[]>(defaultValue);
  const tags = isControlled ? value : innerTags;

  const inputRef = useRef<HTMLInputElement>(null);
  const chipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const flashTimer = useRef<number | null>(null);

  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [flashedIndex, setFlashedIndex] = useState<number | null>(null);
  const [armedIndex, setArmedIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');

  useEffect(
    () => () => {
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    },
    [],
  );

  const commit = useCallback(
    (next: string[]) => {
      if (!isControlled) setInnerTags(next);
      onChange?.(next);
    },
    [isControlled, onChange],
  );

  const clean = useCallback(
    (raw: string) => (normalize ? normalize(raw) : raw).trim(),
    [normalize],
  );

  const flash = useCallback((index: number) => {
    setFlashedIndex(index);
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlashedIndex(null), FLASH_MS);
  }, []);

  const addTag = useCallback(
    (raw: string): boolean => {
      if (isInert) return false;
      const next = clean(raw);
      if (!next) return false;
      const existing = tags.findIndex((tag) => tag.toLocaleLowerCase() === next.toLocaleLowerCase());
      if (existing !== -1) {
        flash(existing);
        setDraft('');
        setAnnouncement(`${next} is already added`);
        return false;
      }
      if (max !== undefined && tags.length >= max) {
        setMessage(`At most ${max} values`);
        setDraft('');
        return false;
      }
      const verdict = validate?.(next);
      if (verdict !== undefined && verdict !== true) {
        setMessage(typeof verdict === 'string' ? verdict : 'That value is not allowed');
        return false;
      }
      commit([...tags, next]);
      setDraft('');
      setMessage(null);
      setArmedIndex(null);
      setAnnouncement(`Added ${next}`);
      return true;
    },
    [clean, commit, flash, isInert, max, tags, validate],
  );

  const addMany = useCallback(
    (raws: string[]) => {
      if (isInert) return;
      const next = [...tags];
      let added = 0;
      let repeated = -1;
      let lastMessage: string | null = null;
      for (const raw of raws) {
        const candidate = clean(raw);
        if (!candidate) continue;
        const existing = next.findIndex(
          (tag) => tag.toLocaleLowerCase() === candidate.toLocaleLowerCase(),
        );
        if (existing !== -1) {
          repeated = existing;
          continue;
        }
        if (max !== undefined && next.length >= max) {
          lastMessage = `At most ${max} values`;
          break;
        }
        const verdict = validate?.(candidate);
        if (verdict !== undefined && verdict !== true) {
          lastMessage = typeof verdict === 'string' ? verdict : 'That value is not allowed';
          continue;
        }
        next.push(candidate);
        added += 1;
      }
      if (added > 0) commit(next);
      if (repeated !== -1) flash(repeated);
      setMessage(lastMessage);
      setDraft('');
      setArmedIndex(null);
      setAnnouncement(
        added > 0 ? `Added ${added} ${added === 1 ? 'value' : 'values'}` : 'No values added',
      );
    },
    [clean, commit, flash, isInert, max, tags, validate],
  );

  const focusInput = useCallback(() => {
    setArmedIndex(null);
    inputRef.current?.focus();
  }, []);

  const removeAt = useCallback(
    (index: number) => {
      if (isInert) return;
      const removed = tags[index];
      if (removed === undefined) return;
      commit(tags.filter((_, position) => position !== index));
      setMessage(null);
      setArmedIndex(null);
      setAnnouncement(`Removed ${removed}`);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    },
    [commit, isInert, tags],
  );

  const moveChip = useCallback((index: number) => {
    if (index < 0) {
      inputRef.current?.focus();
      return;
    }
    chipRefs.current[index]?.focus();
  }, []);

  const handleChipKeyDown =
    (index: number) => (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault();
          moveChip(index - 1);
          break;
        case 'ArrowRight':
          event.preventDefault();
          if (index + 1 >= tags.length) focusInput();
          else moveChip(index + 1);
          break;
        case 'Home':
          event.preventDefault();
          moveChip(0);
          break;
        case 'End':
          event.preventDefault();
          moveChip(tags.length - 1);
          break;
        case 'Backspace':
        case 'Delete':
          event.preventDefault();
          removeAt(index);
          break;
        case 'Escape':
          event.preventDefault();
          focusInput();
          break;
        default:
          break;
      }
    };

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isInert || event.nativeEvent.isComposing || event.keyCode === 229) return;
    const { key } = event;
    if (key === 'Enter') {
      if (draft.trim() !== '') {
        event.preventDefault();
        addTag(draft);
      }
      return;
    }
    if (key === ',') {
      event.preventDefault();
      addTag(draft);
      return;
    }
    if (key === ' ' && splitOnSpace) {
      event.preventDefault();
      addTag(draft);
      return;
    }
    if (key === 'Backspace' && draft === '' && tags.length > 0) {
      event.preventDefault();
      if (armedIndex === null) {
        setArmedIndex(tags.length - 1);
      } else {
        removeAt(armedIndex);
      }
      return;
    }
    if (key === 'ArrowLeft' && draft === '' && tags.length > 0) {
      event.preventDefault();
      moveChip(tags.length - 1);
      return;
    }
    if (key === 'Escape') {
      setDraft('');
      setMessage(null);
      setArmedIndex(null);
      return;
    }
    if (key === 'Tab') {
      if (draft.trim() !== '') addTag(draft);
      return;
    }
    if (key.length === 1) {
      setArmedIndex(null);
    }
  };

  const handlePaste = (event: ReactClipboardEvent<HTMLInputElement>) => {
    if (isInert) return;
    const text = event.clipboardData.getData('text');
    if (!text) return;
    const separator = splitOnSpace ? /[\s,;\n\r]+/ : /[,;\n\r]+/;
    const parts = text
      .split(separator)
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 1) {
      event.preventDefault();
      addMany(parts);
    }
  };

  const handleFieldMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('button') || target === inputRef.current) return;
    inputRef.current?.focus();
  };

  const shownMessage = message ?? error ?? null;
  const describedBy =
    [shownMessage ? errorId : hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  const focusLike = (focused || forcedState === 'focus-visible') && !isInert;

  return (
    <div
      data-state={forcedState}
      data-forced-state={forcedState === 'default' ? undefined : forcedState}
      aria-disabled={isDisabled || undefined}
      aria-busy={isLoading || undefined}
      className={`w-full ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''}`}
    >
      <div className="mb-2 flex min-h-[21px] items-center justify-between gap-3">
        <label
          id={labelId}
          htmlFor={inputId}
          className="text-[length:var(--t-small)] font-medium tracking-[-0.01em] text-[var(--ink-2)]"
        >
          {label}
        </label>
        <span className="flex items-center gap-2">
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 text-[var(--ink-3)]">
              <ForcedState state="default">
                <Spinner size={11} label="Checking values" tone="muted" />
              </ForcedState>
              <span
                className="text-[length:var(--t-micro)] uppercase tracking-[0.08em]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                checking
              </span>
            </span>
          ) : null}
          {max !== undefined ? (
            <span
              className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {tags.length}/{max}
            </span>
          ) : null}
        </span>
      </div>

      <div
        data-forced-state={forcedState === 'default' ? undefined : forcedState}
        data-focus={focusLike ? 'true' : undefined}
        onMouseDown={handleFieldMouseDown}
        className={`field-well flex min-h-11 w-full flex-wrap items-center gap-1.5 rounded-[var(--r-sm)] px-2 py-1.5 transition-[background-color,box-shadow,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
          forcedState === 'active' && !isInert ? 'scale-[0.994]' : ''
        }`}
      >
        {tags.map((tag, index) => {
          const isFlashed = flashedIndex === index;
          const isArmed = armedIndex === index;
          return (
            <span
              key={`${tag}-${index}`}
              data-chip={tag}
              className={`group inline-flex max-w-full items-center gap-1 py-0.5 ${avatar ? 'rounded-full' : 'rounded-[var(--r-inset)]'} text-[length:var(--t-meta)] transition-[background-color,box-shadow,color,opacity,transform] duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                avatar ? 'pl-0.5 pr-1' : 'pl-2 pr-1'
              } ${isFlashed ? 'skeleton-sweep' : ''} ${isLoading ? 'opacity-55' : ''}`}
              style={{
                backgroundColor: isFlashed
                  ? 'var(--warning-soft)'
                  : isArmed
                    ? 'var(--accent-tint)'
                    : 'var(--bg-raised)',
                color: isFlashed ? 'var(--warning-ink)' : isArmed ? 'var(--accent-ink)' : 'var(--ink-2)',
                boxShadow: `inset 0 0 0 1px ${
                  isArmed
                    ? 'color-mix(in srgb, var(--accent) 55%, transparent)'
                    : isFlashed
                      ? 'color-mix(in srgb, var(--warning) 48%, transparent)'
                      : 'var(--line)'
                }`,
              }}
            >
              {avatar ? (
                <span
                  aria-hidden="true"
                  className="flex size-5 shrink-0 items-center justify-center rounded-[var(--r-xs)] bg-[var(--accent-tint)] text-[length:var(--t-micro)] font-semibold uppercase text-[var(--accent-ink)]"
                >
                  {Array.from(tag)[0] ?? '?'}
                </span>
              ) : null}
              <span className="max-w-[16ch] truncate" title={tag}>
                {tag}
              </span>
              <button
                ref={(element) => {
                  chipRefs.current[index] = element;
                }}
                type="button"
                tabIndex={-1}
                aria-label={`Remove ${tag}`}
                disabled={isInert}
                onClick={(event) => {
                  event.stopPropagation();
                  removeAt(index);
                }}
                onKeyDown={handleChipKeyDown(index)}
                className="focus-ring -m-1 grid h-7 w-7 shrink-0 place-items-center rounded-[var(--r-xs)] text-[var(--ink-4)] transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-1)] disabled:pointer-events-none sm:size-6"
              >
                <X size={9} weight="bold" aria-hidden="true" />
              </button>
            </span>
          );
        })}

        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={draft}
          disabled={isDisabled}
          readOnly={isLoading}
          autoComplete="off"
          spellCheck={false}
          placeholder={
            tags.length === 0 ? placeholder : draft.length === 0 ? 'Add more' : undefined
          }
          aria-labelledby={labelId}
          aria-invalid={shownMessage ? true : undefined}
          aria-describedby={describedBy}
          aria-busy={isLoading || undefined}
          aria-readonly={isLoading || undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleInputKeyDown}
          onPaste={handlePaste}
          className={`h-7 min-w-[8ch] flex-1 border-0 bg-transparent px-1 text-[length:var(--t-small)] tabular-nums text-[var(--ink-1)] caret-[var(--accent)] outline-none transition-opacity duration-[var(--dur-fast)] ease-[var(--ease-out)] placeholder:text-[var(--ink-3)] disabled:cursor-not-allowed sm:h-6 ${
            isLoading ? 'opacity-55' : ''
          }`}
        />

      </div>

      {shownMessage ? (
        <p id={errorId} role="alert" className="mt-2 text-[length:var(--t-meta)] text-[var(--danger-ink)]">
          {shownMessage}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-2 text-[length:var(--t-meta)] leading-relaxed text-[var(--ink-3)]">
          {hint}
        </p>
      ) : null}

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {name
        ? tags.map((tag, index) => (
            <input key={`${tag}-${index}`} type="hidden" name={name} value={tag} disabled={isDisabled} />
          ))
        : null}
    </div>
  );
}
