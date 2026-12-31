import {
  forwardRef,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Daylight } from '../layout/Daylight';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import { X } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { mergeRefs, useMachinedRim } from '../hooks/useTactilePhysics';

/** Unified machined keycap badge. */
export function Kbd({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <kbd className={`kbd ${className}`}>{children}</kbd>;
}

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  shortcut?: string;
  /** A sun and moon track for a dark mode preference. */
  variant?: 'standard' | 'theme';
  disabled?: boolean;
}

const CHANNEL_INNER_WIDTH = 36; // 42px track - 2 * 3px inset
const THUMB_REST_WIDTH = 18;
const THUMB_ENGAGED_WIDTH = 22;
const SWITCH_DRAG_THRESHOLD_PX = 3;

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Drag or press to toggle. The thumb widens while pressed. */
export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  shortcut,
  variant = 'standard',
  disabled = false,
}: ToggleSwitchProps) {
  const forcedState = useForcedState();
  const switchId = useId();
  const labelId = `${switchId}-label`;
  const descriptionId = `${switchId}-description`;
  const reducedMotion = useStudioReducedMotion();

  const [pressed, setPressed] = useState(false);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const suppressClickRef = useRef(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startChecked: boolean;
    captured: boolean;
    lastRatio: number;
    travel: number;
  } | null>(null);

  const isDisabled = disabled || forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const isDragging = dragRatio !== null;
  const elongated = !reducedMotion && (pressed || isDragging || simulateActive);
  const thumbWidth = elongated ? THUMB_ENGAGED_WIDTH : THUMB_REST_WIDTH;
  const maxTravel = CHANNEL_INNER_WIDTH - thumbWidth;

  const theme = variant === 'theme';
  const visualChecked = dragRatio !== null ? dragRatio >= 0.5 : checked;
  const targetX =
    dragRatio !== null ? dragRatio * maxTravel : checked ? maxTravel : 0;

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (isDisabled || isLoading) return;
    if (!e.isPrimary || e.button !== 0 || dragStateRef.current) return;

    const button = e.currentTarget;
    const rect = button.getBoundingClientRect();
    button.setPointerCapture?.(e.pointerId);
    setPressed(true);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      travel: Math.max(1, theme ? rect.width - rect.height : CHANNEL_INNER_WIDTH - THUMB_ENGAGED_WIDTH),
      startChecked: checked,
      captured: false,
      lastRatio: checked ? 1 : 0,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId || isDisabled || isLoading) return;

    const dx = e.clientX - st.startX;
    if (!st.captured) {
      if (Math.abs(dx) <= SWITCH_DRAG_THRESHOLD_PX) return;
      st.captured = true;
    }

    const nextRatio = clamp01((st.startChecked ? 1 : 0) + dx / st.travel);
    st.lastRatio = nextRatio;
    setDragRatio(nextRatio);
  };

  const handlePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    setPressed(false);
    setDragRatio(null);
    dragStateRef.current = null;

    if (st.captured) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      suppressClickRef.current = true;
      requestAnimationFrame(() => {
        suppressClickRef.current = false;
      });
      const nextChecked = st.lastRatio >= 0.5;
      if (nextChecked !== checked && !isDisabled && !isLoading) {
        onChange(nextChecked);
      }
    }
  };

  const handlePointerCancel = (e: PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    setPressed(false);
    setDragRatio(null);
  };

  return (
    <div
      data-state={forcedState}
      className={theme ? 'theme-switch' : `flex items-center justify-between gap-4 rounded-[var(--r-md)] px-3 py-2.5 transition-colors duration-[var(--dur-fast)] ${
        simulateHover && !isDisabled ? 'bg-[var(--bg-raised)]/55' : 'hover:bg-[var(--bg-surface)]/55'
      } ${isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''}`}
    >
      <label
        htmlFor={switchId}
        className={theme ? 'sr-only' : `min-w-0 flex-1 ${isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span className="flex items-center gap-2">
          <span
            id={labelId}
            className="truncate text-[length:var(--t-small)] font-medium text-[var(--ink-1)]"
          >
            {label}
          </span>
          {Boolean(shortcut?.trim()) && <Kbd>{shortcut}</Kbd>}
        </span>
        {Boolean(description?.trim()) && (
          <span
            id={descriptionId}
            className="mt-0.5 block truncate text-[length:var(--t-meta)] text-[var(--ink-4)]"
          >
            {description}
          </span>
        )}
      </label>

      {isLoading ? (
        <span
          aria-busy="true"
          aria-label="Loading"
          className={theme ? 'skeleton-sweep theme-track' : 'skeleton-sweep well inline-block h-6 w-[42px] shrink-0 rounded-full'}
        />
      ) : (
        <button
          id={switchId}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={labelId}
          aria-describedby={description?.trim() ? descriptionId : undefined}
          aria-keyshortcuts={shortcut?.trim() || undefined}
          disabled={isDisabled}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={handlePointerCancel}
          onClick={() => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              return;
            }
            if (!isDisabled) {
              onChange(!checked);
            }
          }}
          data-forced-state={
            simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
          }
          className={theme ? 'theme-track focus-ring' : `tactile-press focus-ring relative inline-flex shadow-[var(--rim-sunken)] h-6 w-[42px] shrink-0 cursor-pointer touch-pan-y select-none items-center rounded-full border-0 p-[3px] transition-colors duration-[var(--dur-fast)] after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] ${
            isDragging ? '!cursor-grabbing' : ''
          } ${visualChecked ? 'bg-[var(--accent)]' : 'bg-[var(--bg-track)]'}`}
        >
          {theme ? (
            <Daylight value={dragRatio ?? Number(checked)} dragging={isDragging} />
          ) : (
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{
                x: targetX,
                width: thumbWidth,
              }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : isDragging
                    ? { type: 'spring', stiffness: 720, damping: 42, mass: 0.4 }
                    : { type: 'spring', stiffness: 520, damping: 34, mass: 0.55 }
              }
              className="block h-[18px] rounded-full bg-[var(--ink-on-accent)] shadow-[var(--rim-top),var(--shadow-thumb)]"
            />
          )}
        </button>
      )}
    </div>
  );
}

export interface SunkenFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix' | 'size'> {
  label: string;
  prefix?: ReactNode;
  suffix?: ReactNode;
  hint?: string;
  clearable?: boolean;
  onClear?: () => void;
  mono?: boolean;
}

/**
 * Recessed well input with optional prefix/suffix slots, pointer-steered rim sheen,
 * static-footprint spring-pinched clear button (preserving caret focus + Escape-to-clear),
 * tabular counter and crisp focus hairline.
 */
export const SunkenField = forwardRef<HTMLInputElement, SunkenFieldProps>(function SunkenField(
  {
    label,
    prefix,
    suffix,
    hint,
    clearable = false,
    onClear,
    mono = false,
    disabled = false,
    value,
    maxLength,
    className = '',
    onFocus,
    onBlur,
    onKeyDown,
    ...rest
  },
  ref,
) {
    const forcedState = useForcedState();
  const inputId = useId();
  const reducedMotion = useStudioReducedMotion();
  const internalInputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  const isDisabled = disabled || forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateFocus = forcedState === 'focus-visible';

  const { ref: wellRef, rimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled || isLoading,
  });

  const activeRing = focused || simulateFocus;
  const textValue = typeof value === 'string' ? value : value !== undefined ? String(value) : '';
  const showClear = clearable && textValue.length > 0 && !isDisabled;

  const triggerClear = () => {
    if (isDisabled || !onClear) return;
    onClear();
    internalInputRef.current?.focus();
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Escape' && showClear && onClear) {
      e.preventDefault();
      e.stopPropagation();
      triggerClear();
    }
  };

  return (
    <div
      data-state={forcedState}
      className={`flex flex-col gap-1.5 ${isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''} ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="field-label">
          {label}
        </label>
        {maxLength !== undefined && !isLoading && (
          <span
            className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {textValue.length}/{maxLength}
          </span>
        )}
      </div>

      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading"
          className="skeleton-sweep well h-10 w-full rounded-[var(--r-sm)]"
        />
      ) : (
        <div
          ref={wellRef}
          {...rimProps}
          className="field-well machined-sheen flex h-10 items-center gap-2 rounded-[var(--r-sm)] px-2.5 transition-[box-shadow,background-color] duration-[var(--dur-fast)]"
          data-focus={activeRing || undefined}
          data-forced-state={forcedState === 'default' ? undefined : forcedState}
        >
          {prefix && (
            <span
              className="inline-flex shrink-0 items-center text-[length:var(--t-meta)] text-[var(--ink-4)]"
              style={mono ? { fontFamily: 'var(--font-mono)' } : undefined}
            >
              {prefix}
            </span>
          )}

          <input
            ref={mergeRefs(internalInputRef, ref)}
            id={inputId}
            value={value}
            maxLength={maxLength}
            disabled={isDisabled}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            onKeyDown={handleInputKeyDown}
            className="h-7 min-w-0 flex-1 border-0 bg-transparent text-[length:var(--t-small)] text-[var(--ink-1)] placeholder:text-[var(--ink-4)] focus:outline-none disabled:cursor-not-allowed"
            style={mono ? { fontFamily: 'var(--font-mono)' } : undefined}
            {...rest}
          />

          {clearable && (
            <span className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center">
              <AnimatePresence initial={false}>
                {showClear && (
                  <motion.button
                    key="clear"
                    type="button"
                    initial={reducedMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.75 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={reducedMotion ? { opacity: 0, scale: 1 } : { opacity: 0, scale: 0.75 }}
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 540, damping: 32 }
                    }
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={triggerClear}
                    aria-label={`Clear ${label}`}
                    className="focus-ring -m-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] text-[var(--ink-4)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)] sm:m-0 sm:size-6"
                  >
                    <X size={11} weight="bold" />
                  </motion.button>
                )}
              </AnimatePresence>
            </span>
          )}

          {suffix && (
            <span
              className="inline-flex shrink-0 items-center text-[length:var(--t-micro)] text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {suffix}
            </span>
          )}
        </div>
      )}

      {Boolean(hint?.trim()) && (
        <p className="text-[length:var(--t-micro)] text-[var(--ink-4)]">{hint}</p>
      )}
    </div>
  );
});
