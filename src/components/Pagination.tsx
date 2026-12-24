import { useId } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { Spinner } from './Spinner';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function getPaginationItems(page: number, totalPages: number): Array<number | 'ellipsis'> {
  const total = Number.isFinite(totalPages) ? Math.max(1, Math.floor(totalPages)) : 1;
  const current = Number.isFinite(page) ? Math.max(1, Math.min(total, Math.floor(page))) : 1;
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = Array.from(new Set([1, total, current - 1, current, current + 1]))
    .filter((item) => item >= 1 && item <= total)
    .sort((a, b) => a - b);
  const result: Array<number | 'ellipsis'> = [];
  pages.forEach((item, index) => {
    const previous = pages[index - 1];
    if (previous !== undefined && item - previous > 1) result.push('ellipsis');
    result.push(item);
  });
  return result;
}

export function Pagination({
  page,
  totalPages,
  onChange,
  ariaLabel = 'Pagination',
  disabled = false,
  className = '',
}: PaginationProps) {
  const forcedState = useForcedState();
  const baseId = useId();
  const reducedMotion = useStudioReducedMotion();
  const total = Number.isFinite(totalPages) ? Math.max(1, Math.floor(totalPages)) : 1;
  const current = Number.isFinite(page) ? Math.max(1, Math.min(total, Math.floor(page))) : 1;
  const isLoading = forcedState === 'loading';
  const isDisabled = disabled || forcedState === 'disabled' || isLoading;
  const items = getPaginationItems(current, total);
  const goTo = (next: number) => {
    if (!isDisabled && next >= 1 && next <= total && next !== current) onChange(next);
  };

  return (
    <nav
      aria-label={ariaLabel}
      aria-busy={isLoading || undefined}
      data-state={forcedState}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          goTo(current - 1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          goTo(current + 1);
        } else if (event.key === 'Home') {
          event.preventDefault();
          goTo(1);
        } else if (event.key === 'End') {
          event.preventDefault();
          goTo(total);
        }
      }}
      className={`inline-flex max-w-full items-center gap-2 ${isDisabled && !isLoading ? 'opacity-45' : ''} ${className}`}
    >
      <div className="scrollbar-hide relative flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[var(--r-md)] p-1 scrollbar-hide">
        <button
          type="button"
          aria-label="Previous page"
          disabled={isDisabled || current === 1}
          onClick={() => goTo(current - 1)}
          className="btn-quiet focus-ring !h-8 !w-8 !shrink-0 !px-0 transition-transform duration-150 active:scale-90"
        >
          <CaretLeft size={13} weight="bold" />
        </button>
        {items.map((item, index) =>
          item === 'ellipsis' ? (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="flex h-8 w-5 shrink-0 items-center justify-center text-[length:var(--t-meta)] text-[var(--ink-4)]"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              aria-label={`Page ${item}`}
              aria-current={item === current ? 'page' : undefined}
              disabled={isDisabled}
              data-forced-state={
                item === current && forcedState === 'focus-visible'
                  ? 'focus-visible'
                  : item === current && forcedState === 'active'
                    ? 'active'
                    : undefined
              }
              onClick={() => goTo(item)}
              className={`tactile-press focus-ring relative h-8 w-8 shrink-0 rounded-[var(--r-sm)] font-medium tabular-nums text-[length:var(--t-small)] transition-[background-color,color,transform,box-shadow] duration-200 ease-out ${
                item === current
                  ? 'z-10 text-[var(--ink-on-accent)]'
                  : item === current + 1 && forcedState === 'hover'
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-1)]'
                    : 'text-[var(--ink-3)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-1)]'
              } disabled:cursor-not-allowed`}
            >
              <span className="relative z-10">{item}</span>
              {item === current ? (
                <motion.span
                  layoutId={`${baseId}-pagination-thumb`}
                  aria-hidden="true"
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 520, damping: 36, mass: 0.6 }
                  }
                  className="absolute inset-0 z-0 rounded-[var(--r-sm)] bg-[var(--accent)] shadow-[var(--rim-top),var(--shadow-1)]"
                />
              ) : null}
            </button>
          ),
        )}
        <button
          type="button"
          aria-label="Next page"
          disabled={isDisabled || current === total}
          onClick={() => goTo(current + 1)}
          className="btn-quiet focus-ring !h-8 !w-8 !shrink-0 !px-0 transition-transform duration-150 active:scale-90"
        >
          <CaretRight size={13} weight="bold" />
        </button>
      </div>
      {isLoading ? (
        <Spinner size={14} label="Loading pages" tone="muted" />
      ) : null}
    </nav>
  );
}
