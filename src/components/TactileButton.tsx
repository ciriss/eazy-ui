import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import { WarningCircle } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

export type TactileButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
export type TactileButtonSize = 'sm' | 'md' | 'lg';

export interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  iconOnly?: boolean;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  shortcut?: string;
  /** Optional sync/async action enabling zero-jump idle -> pending -> success morph. */
  onAction?: () => void | Promise<unknown>;
  /** Optional failure caption; icon-only buttons render an accessible warning by default. */
  errorLabel?: ReactNode;
  /** Receives sync throws and async rejections from onAction. */
  onActionError?: (error: unknown) => void;
  /** Milliseconds before resolved `onAction` resets to idle (`0` latches success). Defaults to `1800`. */
  resetAfterMs?: number;
}

const SIZE_CLASSES: Record<TactileButtonSize, string> = {
  sm: 'h-8 px-3 text-[length:var(--t-meta)] gap-1.5 rounded-[7px]',
  md: 'h-9 px-3.5 text-[length:var(--t-small)] gap-2 rounded-[var(--r-sm)]',
  lg: 'h-11 px-5 text-[length:var(--t-body)] gap-2 rounded-[11px]',
};

const ICON_ONLY_SIZE_CLASSES: Record<TactileButtonSize, string> = {
  sm: 'h-8 w-8 !px-0 text-[length:var(--t-meta)] rounded-[7px]',
  md: 'h-9 w-9 !px-0 text-[length:var(--t-small)] rounded-[var(--r-sm)]',
  lg: 'h-11 w-11 !px-0 text-[length:var(--t-body)] rounded-[11px]',
};

const ICON_SIZE_CLASSES: Record<TactileButtonSize, string> = {
  sm: 'h-8 w-8 rounded-[7px]',
  md: 'h-9 w-9 rounded-[var(--r-sm)]',
  lg: 'h-11 w-11 rounded-[11px]',
};

function HairlineSpinner({ inverse }: { inverse?: boolean }) {
  const reducedMotion = useStudioReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      animate={reducedMotion ? {} : { rotate: 360 }}
      transition={{ duration: 0.95, repeat: Infinity, ease: 'linear' }}
      className={`block h-3.5 w-3.5 rounded-full border-[1.5px] border-t-transparent ${
        inverse ? 'border-[var(--ink-on-accent)]/85' : 'border-[var(--ink-3)]'
      }`}
    />
  );
}

function DrawnCheckmark({ inverse }: { inverse?: boolean }) {
  const reducedMotion = useStudioReducedMotion();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 14 14"
      fill="none"
      className={`h-3.5 w-3.5 shrink-0 ${
        inverse ? 'text-[var(--ink-on-accent)]' : 'text-[var(--accent-ink)]'
      }`}
    >
      <motion.path
        d="M2.75 7.35L5.65 10.25L11.25 4.25"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { duration: 0.22, ease: [0.23, 1, 0.32, 1] }
        }
      />
    </svg>
  );
}

function getVariantSurface(
  variant: TactileButtonVariant,
  hover: boolean,
  interactive: boolean,
) {
  if (variant === 'primary') return { className: 'primary-action' };
  if (variant === 'danger') {
    return {
      className: hover
        ? 'bg-[var(--danger-surface-hover)] text-[var(--danger-surface-ink)]'
        : interactive
          ? 'bg-[var(--danger-surface)] text-[var(--danger-surface-ink)] hover:bg-[var(--danger-surface-hover)]'
          : 'bg-[var(--danger-surface)] text-[var(--danger-surface-ink)]',
      style: {
        boxShadow:
          'inset 0 0 0 1px color-mix(in srgb, var(--danger) 30%, transparent), inset 0 1px 0 color-mix(in srgb, var(--danger-ink) 12%, transparent), var(--shadow-1)',
      },
    };
  }
  if (variant === 'quiet') {
    return {
      className: hover
        ? 'bg-[var(--bg-raised)] text-[var(--ink-1)]'
        : interactive
          ? 'bg-transparent text-[var(--ink-3)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)]'
          : 'bg-transparent text-[var(--ink-3)]',
      style: hover ? { boxShadow: 'var(--rim-top)' } : undefined,
    };
  }
  return {
    className: hover
      ? 'bg-[var(--bg-hover)] text-[var(--ink-1)]'
      : interactive
        ? 'bg-[var(--bg-raised)] text-[var(--ink-2)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-1)]'
        : 'bg-[var(--bg-raised)] text-[var(--ink-2)]',
    style: { boxShadow: 'var(--rim-full), var(--shadow-1)' },
  };
}

/**
 * Machined hardware button with pointer-steered rim highlight, damped micro-pull,
 * tactile scale(0.972) press, width-locked async completion morph and unified
 * forced-state inspection support.
 */
export const TactileButton = forwardRef<HTMLButtonElement, TactileButtonProps>(
  function TactileButton(
    {
      variant = 'secondary',
      size = 'md',
      iconOnly = false,
      loading = false,
      disabled = false,
      leadingIcon,
      trailingIcon,
      shortcut,
      onAction,
      errorLabel = 'Try again',
      onActionError,
      resetAfterMs = 1800,
      className = '',
      children,
      type = 'button',
      style,
      onClick,
      ...rest
    },
    ref,
  ) {
      const forcedState = useForcedState();
    const reducedMotion = useStudioReducedMotion();
    const [actionPhase, setActionPhase] = useState<'idle' | 'pending' | 'success'>('idle');
    const [actionError, setActionError] = useState(false);
    const mountedRef = useRef(true);
    const resetTimerRef = useRef<number | null>(null);

    useEffect(() => {
      mountedRef.current = true;
      return () => {
        mountedRef.current = false;
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
      };
    }, []);

    const isDisabled = disabled || forcedState === 'disabled';
    const isPending = loading || forcedState === 'loading' || actionPhase === 'pending';
    const isSuccess = !isPending && !isDisabled && actionPhase === 'success';
    const isLocked = isPending || isSuccess;
    const interactive = !isDisabled && !isLocked;

    const simulateHover = forcedState === 'hover' && interactive;
    const simulateFocus = forcedState === 'focus-visible' && !isDisabled;
    const simulateActive = forcedState === 'active' && interactive;

    const { attachRef, getRimProps } = useMachinedRim<HTMLButtonElement>({
      disabled: !interactive,
      pullPx: 1.5,
    });

    const surface = getVariantSurface(variant, simulateHover, interactive);

    const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
      if (isDisabled || isLocked) {
        e.preventDefault();
        return;
      }

      onClick?.(e);
      if (e.defaultPrevented || !onAction) return;

      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
      setActionError(false);

      const scheduleReset = () => {
        if (resetAfterMs > 0) {
          resetTimerRef.current = window.setTimeout(() => {
            if (mountedRef.current) {
              setActionPhase('idle');
              setActionError(false);
            }
            resetTimerRef.current = null;
          }, resetAfterMs);
        }
      };

      try {
        const result = onAction();
        if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
          setActionPhase('pending');
          Promise.resolve(result).then(
            () => {
              if (!mountedRef.current) return;
              setActionPhase('success');
              scheduleReset();
            },
            (error) => {
              if (!mountedRef.current) return;
              setActionPhase('idle');
              setActionError(true);
              onActionError?.(error);
              scheduleReset();
            },
          );
        } else {
          setActionPhase('success');
          scheduleReset();
        }
      } catch (error) {
        setActionPhase('idle');
        setActionError(true);
        onActionError?.(error);
        scheduleReset();
      }
    };

    const resolvedSuccessText = children;
    const contentGapClass = size === 'sm' ? 'gap-1.5' : 'gap-2';

    return (
      <button
        ref={attachRef(ref)}
        type={type}
        disabled={isDisabled}
        aria-disabled={isDisabled || isLocked || undefined}
        aria-busy={isPending || undefined}
        data-state={forcedState}
        data-phase={actionError ? 'error' : actionPhase !== 'idle' ? actionPhase : undefined}
        data-forced-state={
          simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
        }
        onClick={handleClick}
        className={`tactile-press machined-sheen machined-pull focus-ring relative inline-flex shrink-0 select-none items-center justify-center border-0 font-medium tracking-[-0.015em] whitespace-nowrap disabled:cursor-not-allowed aria-disabled:cursor-default ${
          iconOnly ? ICON_ONLY_SIZE_CLASSES[size] : SIZE_CLASSES[size]
        } ${surface.className} ${isDisabled ? 'opacity-40' : ''} ${className}`}
        style={{ ...surface.style, ...style }}
        {...getRimProps(rest)}
      >
        <span className="relative inline-grid place-items-center gap-[inherit]">
          <span
            aria-hidden={isLocked || actionError || undefined}
            className={`col-start-1 row-start-1 inline-flex items-center ${contentGapClass} transition-opacity duration-120 ${
              isLocked || actionError ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {leadingIcon && <span className="inline-flex shrink-0">{leadingIcon}</span>}
            {children !== undefined && children !== null && children !== '' && (
              <span>{children}</span>
            )}
            {trailingIcon && <span className="inline-flex shrink-0">{trailingIcon}</span>}
            {Boolean(shortcut?.trim()) && (
              <kbd
                className={`ml-0.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-[4px] px-1 text-[length:var(--t-micro)] leading-none ${
                  variant === 'primary'
                    ? 'bg-[var(--bg-media)]/20 text-[var(--ink-on-accent)]'
                    : 'bg-[var(--bg-sunken)] text-[var(--ink-3)] shadow-[var(--rim-sunken)]'
                }`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {shortcut}
              </kbd>
            )}
          </span>
        </span>

        <AnimatePresence initial={false}>
          {isPending && (
            <motion.span
              key="pending"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
              transition={{ duration: reducedMotion ? 0 : 0.14, ease: [0.23, 1, 0.32, 1] }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <HairlineSpinner inverse={variant === 'primary'} />
            </motion.span>
          )}

          {isSuccess && (
            <motion.span
              key="success"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
              transition={{ duration: reducedMotion ? 0 : 0.16, ease: [0.23, 1, 0.32, 1] }}
              className={`pointer-events-none absolute inset-0 flex items-center justify-center ${contentGapClass} px-2.5`}
            >
              <DrawnCheckmark inverse={variant === 'primary'} />
              {resolvedSuccessText && <span className="truncate">{resolvedSuccessText}</span>}
            </motion.span>
          )}

          {actionError && (
            <motion.span
              key="action-error"
              role="alert"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1.5 rounded-[inherit] bg-[var(--danger-surface)] px-2.5 text-[var(--danger-surface-ink)]"
            >
              <WarningCircle size={14} weight="bold" aria-hidden="true" />
              {errorLabel ? <span className="truncate">{errorLabel}</span> : null}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    );
  },
);

export interface IconButtonProps
  extends Omit<TactileButtonProps, 'leadingIcon' | 'trailingIcon' | 'shortcut' | 'iconOnly'> {
  'aria-label': string;
  pull?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    variant = 'quiet',
    size = 'md',
    loading = false,
    disabled = false,
    pull = true,
    onAction,
    errorLabel,
    onActionError,
    resetAfterMs = 1600,
    className = '',
    children,
    type = 'button',
    style,
    onClick,
    ...rest
  },
  ref,
) {
    const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [actionPhase, setActionPhase] = useState<'idle' | 'pending' | 'success'>('idle');
  const [actionError, setActionError] = useState(false);
  const mountedRef = useRef(true);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const isDisabled = disabled || forcedState === 'disabled';
  const isPending = loading || forcedState === 'loading' || actionPhase === 'pending';
  const isSuccess = !isPending && !isDisabled && actionPhase === 'success';
  const isLocked = isPending || isSuccess;
  const interactive = !isDisabled && !isLocked;

  const simulateHover = forcedState === 'hover' && interactive;
  const simulateFocus = forcedState === 'focus-visible' && !isDisabled;
  const simulateActive = forcedState === 'active' && interactive;

  const { attachRef, getRimProps } = useMachinedRim<HTMLButtonElement>({
    disabled: !interactive,
    pullPx: pull ? 1.5 : 0,
  });

  const surface = getVariantSurface(variant, simulateHover, interactive);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (isDisabled || isLocked) {
      e.preventDefault();
      return;
    }

    onClick?.(e);
    if (e.defaultPrevented || !onAction) return;

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    setActionError(false);

    const scheduleReset = () => {
      if (resetAfterMs > 0) {
        resetTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) {
            setActionPhase('idle');
            setActionError(false);
          }
          resetTimerRef.current = null;
        }, resetAfterMs);
      }
    };

    try {
      const result = onAction();
      if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
        setActionPhase('pending');
        Promise.resolve(result).then(
          () => {
            if (!mountedRef.current) return;
            setActionPhase('success');
            scheduleReset();
          },
          (error) => {
            if (!mountedRef.current) return;
            setActionPhase('idle');
            setActionError(true);
            onActionError?.(error);
            scheduleReset();
          },
        );
      } else {
        setActionPhase('success');
        scheduleReset();
      }
    } catch (error) {
      setActionPhase('idle');
      setActionError(true);
      onActionError?.(error);
      scheduleReset();
    }
  };

  return (
    <button
      ref={attachRef(ref)}
      type={type}
      disabled={isDisabled}
      aria-disabled={isDisabled || isLocked || undefined}
      aria-busy={isPending || undefined}
      data-state={forcedState}
      data-phase={actionPhase !== 'idle' ? actionPhase : undefined}
      data-forced-state={
        simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
      }
      onClick={handleClick}
      className={`tactile-press machined-sheen ${pull ? 'machined-pull' : ''} focus-ring relative inline-flex shrink-0 select-none items-center justify-center border-0 p-0 disabled:cursor-not-allowed aria-disabled:cursor-default ${
        ICON_SIZE_CLASSES[size]
      } ${surface.className} ${isDisabled ? 'opacity-40' : ''} ${className}`}
      style={{ ...surface.style, ...style }}
      {...getRimProps(rest)}
    >
      <span
        aria-hidden={isLocked || actionError || undefined}
        className={`inline-flex transition-opacity duration-120 ${
          isLocked || actionError ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {children}
      </span>

      <AnimatePresence initial={false}>
        {isPending && (
          <motion.span
            key="pending"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
            transition={{ duration: reducedMotion ? 0 : 0.14, ease: [0.23, 1, 0.32, 1] }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <HairlineSpinner inverse={variant === 'primary'} />
          </motion.span>
        )}

        {isSuccess && (
          <motion.span
            key="success"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            transition={{ duration: reducedMotion ? 0 : 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <DrawnCheckmark inverse={variant === 'primary'} />
          </motion.span>
        )}

        {actionError && (
          <motion.span
            key="action-error"
            role="alert"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1.5 rounded-[inherit] bg-[var(--danger-surface)] px-1 text-[var(--danger-surface-ink)]"
          >
            <WarningCircle size={14} weight="bold" aria-hidden="true" />
            {errorLabel ? <span className="truncate">{errorLabel}</span> : <span className="sr-only">Action failed. Try again.</span>}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
});

/**
 * Single-housing hairline-divided action toolbar — eliminates loose pill clusters,
 * steers a shared rim specular across the housing, and supports ArrowLeft/ArrowRight/Home/End
 * roving keyboard focus across child buttons.
 */
export function TactileButtonGroup({
  children,
  label,
  className = '',
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  const { ref: groupRef, rimProps } = useMachinedRim<HTMLDivElement>();
  const activeIdxRef = useRef(0);

  const getFocusableButtons = useCallback((): HTMLButtonElement[] => {
    const root = groupRef.current;
    if (!root) return [];
    const direct = Array.from(root.querySelectorAll<HTMLButtonElement>(':scope > button'));
    const pool =
      direct.length > 0
        ? direct
        : Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
    return pool.filter((btn) => !btn.disabled);
  }, [groupRef]);

  const syncRovingTabIndex = useCallback(
    (preferredIdx?: number) => {
      const buttons = getFocusableButtons();
      if (buttons.length === 0) return;
      const targetIdx = Math.max(
        0,
        Math.min(preferredIdx ?? activeIdxRef.current, buttons.length - 1),
      );
      activeIdxRef.current = targetIdx;
      buttons.forEach((btn, idx) => {
        btn.tabIndex = idx === targetIdx ? 0 : -1;
      });
    },
    [getFocusableButtons],
  );

  useEffect(() => {
    syncRovingTabIndex();
  });

  const handleFocusCapture = (e: FocusEvent<HTMLDivElement>) => {
    const target = e.target;
    if (!(target instanceof HTMLButtonElement)) return;
    const buttons = getFocusableButtons();
    const idx = buttons.indexOf(target);
    if (idx >= 0) {
      syncRovingTabIndex(idx);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (
      e.key !== 'ArrowRight' &&
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowDown' &&
      e.key !== 'ArrowUp' &&
      e.key !== 'Home' &&
      e.key !== 'End'
    ) {
      return;
    }

    const buttons = getFocusableButtons();
    if (buttons.length === 0) return;

    const currentEl = document.activeElement as HTMLButtonElement | null;
    const currentIdx = currentEl ? buttons.indexOf(currentEl) : -1;
    const baseIdx = currentIdx >= 0 ? currentIdx : activeIdxRef.current;

    let nextIdx = baseIdx;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (baseIdx + 1) % buttons.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (baseIdx - 1 + buttons.length) % buttons.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = buttons.length - 1;
    }

    e.preventDefault();
    syncRovingTabIndex(nextIdx);
    buttons[nextIdx]?.focus();
  };

  return (
    <div
      ref={groupRef}
      role="toolbar"
      aria-label={label}
      onFocusCapture={handleFocusCapture}
      onKeyDown={handleKeyDown}
      {...rimProps}
      className={`machined-sheen inline-flex items-center divide-x divide-[var(--line)] overflow-hidden rounded-[var(--r-sm)] bg-[var(--bg-raised)] shadow-[var(--rim-full),var(--shadow-1)] [&:has(>button):not(:has(>button:not(:disabled)))]:[--rim-opacity:0!important] [&>.machined-pull]:!translate-none [&>.machined-sheen::before]:hidden [&>button]:rounded-none [&>button]:shadow-none [&>button:focus-visible]:z-10 [&>button:focus-visible]:shadow-[inset_0_0_0_1.5px_var(--focus-ring-soft)] [&>button[data-forced-state=focus-visible]]:z-10 [&>button[data-forced-state=focus-visible]]:shadow-[inset_0_0_0_1.5px_var(--focus-ring-soft)] ${className}`}
    >
      {children}
    </div>
  );
}
