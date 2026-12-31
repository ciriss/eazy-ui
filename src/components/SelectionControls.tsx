import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type InputHTMLAttributes,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { Check, Minus } from '@phosphor-icons/react';
import { PixelRing } from './Spinner';
import { AnimatePresence, motion } from 'motion/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { mergeRefs } from '../hooks/useTactilePhysics';
import type { Option } from '../types/option';

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'checked'> {
  label: string;
  description?: string;
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(
    {
      id: providedId,
      label,
      description,
      checked,
      indeterminate = false,
      onChange,
      disabled = false,
      className = '',
      ...inputProps
    },
    forwardedRef,
  ) {
    const forcedState = useForcedState();
    const autoId = useId();
    const id = providedId ?? `checkbox-${autoId}`;
    const descriptionId = `${id}-description`;
    const localRef = useRef<HTMLInputElement>(null);
    const reducedMotion = useStudioReducedMotion();
    const isDisabled = disabled || forcedState === 'disabled';
    const isLoading = forcedState === 'loading';

    useEffect(() => {
      if (localRef.current) localRef.current.indeterminate = indeterminate;
    }, [indeterminate]);

    return (
      <label
        htmlFor={id}
        data-state={forcedState}
        className={`choice-row group relative flex items-start gap-3 rounded-[var(--r-sm)] py-2 transition-[background-color,color] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
          isDisabled ? 'cursor-not-allowed opacity-[var(--opacity-disabled)]' : 'cursor-pointer'
        } ${forcedState === 'hover' ? 'bg-[var(--bg-surface)]/65' : 'hover:bg-[var(--bg-surface)]/45'} ${className}`}
      >
        <input
          {...inputProps}
          ref={mergeRefs(localRef, forwardedRef)}
          id={id}
          type="checkbox"
          checked={checked}
          disabled={isDisabled || isLoading}
          aria-busy={isLoading || undefined}
          aria-label={inputProps['aria-label'] ?? label}
          aria-describedby={
            [description ? descriptionId : null, inputProps['aria-describedby']]
              .filter(Boolean)
              .join(' ') || undefined
          }
          onChange={(event) => onChange(event.target.checked)}
          className="peer absolute -left-0.5 top-2 z-10 size-6 cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
        <span
          aria-hidden="true"
          data-forced-state={forcedState === 'focus-visible' || forcedState === 'active' ? forcedState : undefined}
          className={`tactile-press focus-ring mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[var(--r-xs)] text-[var(--ink-on-accent)] transition-[background-color,box-shadow,transform,border-color] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
            checked || indeterminate
              ? 'bg-[var(--accent)] shadow-[var(--rim-top),var(--shadow-1)]'
              : 'bg-[var(--bg-stage)] shadow-[inset_0_0_0_1px_var(--ink-4)] group-hover:bg-[var(--bg-surface)]'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isLoading ? (
              <motion.span
                key="loading"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: reducedMotion ? 0 : 0.12 }}
              >
                <PixelRing size={12} className="text-[var(--ink-3)]" />
              </motion.span>
            ) : indeterminate ? (
              <motion.span
                key="minus"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: reducedMotion ? 0 : 0.14, ease: [0.23, 1, 0.32, 1] }}
              >
                <Minus size={12} weight="bold" />
              </motion.span>
            ) : checked ? (
              <motion.span
                key="check"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: reducedMotion ? 0 : 0.14, ease: [0.23, 1, 0.32, 1] }}
              >
                <Check size={12} weight="bold" />
              </motion.span>
            ) : null}
          </AnimatePresence>
        </span>
        <span className="min-w-0">
          <span className="block text-[length:var(--t-small)] font-medium text-[var(--ink-2)] transition-colors duration-[var(--dur-base)] group-hover:text-[var(--ink-1)]">
            {label}
          </span>
          {description ? (
            <span
              id={descriptionId}
              className="mt-0.5 block text-[length:var(--t-meta)] leading-relaxed text-[var(--ink-3)] transition-colors duration-[var(--dur-base)]"
            >
              {description}
            </span>
          ) : null}
        </span>
      </label>
    );
  },
);

export type RadioOption = Option;

export interface RadioGroupProps {
  label: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  orientation?: 'vertical' | 'horizontal';
  disabled?: boolean;
}

export function RadioGroup({
  label,
  options,
  value,
  onChange,
  orientation = 'vertical',
  disabled = false,
}: RadioGroupProps) {
  const forcedState = useForcedState();
  const autoName = useId();
  const name = `radio-${autoName}`;
  const reducedMotion = useStudioReducedMotion();
  const isDisabled = disabled || forcedState === 'disabled';
  const isLoading = forcedState === 'loading';

  return (
    <fieldset
      disabled={isDisabled || isLoading}
      aria-busy={isLoading || undefined}
      data-state={forcedState}
      className={`min-w-0 border-0 p-0 ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''}`}
    >
      <legend className="mb-2 p-0 text-[length:var(--t-small)] font-medium text-[var(--ink-2)]">
        {label}
      </legend>
      <div className={orientation === 'horizontal' ? 'flex flex-wrap gap-x-5 gap-y-2' : 'space-y-1'}>
        {options.map((option) => {
          const checked = option.value === value;
          const optionDisabled = isDisabled || option.disabled;
          return (
            <label
              key={option.value}
              className={`choice-row group relative flex items-start gap-2.5 rounded-[var(--r-sm)] py-1.5 transition-[background-color,color] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
                optionDisabled ? 'cursor-not-allowed opacity-[var(--opacity-disabled)]' : 'cursor-pointer'
              } ${forcedState === 'hover' && checked ? 'bg-[var(--bg-surface)]/60' : 'hover:bg-[var(--bg-surface)]/40'}`}
            >
              <input
                id={`${name}-${option.value}`}
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                disabled={optionDisabled || isLoading}
                onChange={() => onChange(option.value)}
                aria-label={option.label}
                aria-describedby={option.description ? `${name}-${option.value}-description` : undefined}
                className="peer absolute -left-[3px] top-[5px] z-10 size-6 cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
              <span
                aria-hidden="true"
                data-forced-state={
                  (forcedState === 'focus-visible' && checked) || (forcedState === 'active' && checked)
                    ? forcedState
                    : undefined
                }
                className={`tactile-press focus-ring mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full transition-[background-color,box-shadow,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] ${checked ? 'bg-[var(--accent)] shadow-[var(--rim-top),var(--shadow-1)]' : 'bg-[var(--bg-stage)] shadow-[inset_0_0_0_1px_var(--ink-4)]'}`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {isLoading && checked ? (
                    <motion.span
                      key="loading"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: reducedMotion ? 0 : 0.1 }}
                    >
                      <PixelRing size={10} className="text-[var(--ink-3)]" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="dot"
                      initial={{ scale: 0 }}
                      animate={{ scale: checked ? 1 : 0 }}
                      exit={{ scale: 0 }}
                      transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1.15, 0.36, 1] }}
                      className="size-2 rounded-full bg-[var(--ink-on-accent)]"
                    />
                  )}
                </AnimatePresence>
              </span>
              <span>
                <span className="block text-[length:var(--t-small)] text-[var(--ink-2)] transition-colors duration-[var(--dur-base)] group-hover:text-[var(--ink-1)]">
                  {option.label}
                </span>
                {option.description ? (
                  <span
                    id={`${name}-${option.value}-description`}
                    className="mt-0.5 block text-[length:var(--t-meta)] text-[var(--ink-3)] transition-colors duration-[var(--dur-base)]"
                  >
                    {option.description}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
