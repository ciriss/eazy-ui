import {
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface TabItem {
  value: string;
  label: string;
  content: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
}

/** Line-based tabs with hidden-scrollbar track, smooth sliding indicator,
 *  arrow-key activation and panel cross-fade. */
export function Tabs({
  items,
  value,
  onChange,
  ariaLabel,
}: TabsProps) {
  const forcedState = useForcedState();
  const baseId = useId();
  const reducedMotion = useStudioReducedMotion();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const activeItem = items.find((item) => item.value === value) ?? items[0];

  const selectAt = (index: number) => {
    const enabled = items
      .map((item, itemIndex) => ({ item, itemIndex }))
      .filter(({ item }) => !item.disabled);
    if (!enabled.length) return;
    const current = enabled.findIndex(({ itemIndex }) => itemIndex === index);
    const next = enabled[(current + enabled.length) % enabled.length];
    if (!next) return;
    onChange(next.item.value);
    tabRefs.current[next.itemIndex]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (isDisabled || isLoading) return;
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (direction) {
      event.preventDefault();
      let next = index;
      for (let count = 0; count < items.length; count += 1) {
        next = (next + direction + items.length) % items.length;
        if (!items[next]?.disabled) {
          selectAt(next);
          break;
        }
      }
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const enabledIndexes = items
        .map((item, itemIndex) => (item.disabled ? -1 : itemIndex))
        .filter((itemIndex) => itemIndex >= 0);
      const next = event.key === 'Home' ? enabledIndexes[0] : enabledIndexes.at(-1);
      if (next !== undefined) selectAt(next);
    }
  };

  return (
    <div
      data-state={forcedState}
      aria-busy={isLoading || undefined}
      className={`w-full ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''}`}
    >
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="relative flex gap-1 overflow-x-auto border-b border-[var(--line)] scrollbar-hide pb-px"
      >
        {items.map((item, index) => {
          const active = item.value === activeItem?.value;
          const disabled = isDisabled || isLoading || item.disabled;
          return (
            <button
              key={item.value}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              id={`${baseId}-tab-${item.value}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={active && !isLoading ? `${baseId}-panel-${item.value}` : undefined}
              disabled={disabled}
              tabIndex={active ? 0 : -1}
              data-forced-state={
                active && forcedState === 'focus-visible'
                  ? 'focus-visible'
                  : active && forcedState === 'active'
                    ? 'active'
                    : undefined
              }
              onClick={() => onChange(item.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`tactile-press focus-ring relative z-10 flex h-10 pointer-coarse:h-11 shrink-0 items-center gap-2 rounded-t-[var(--r-sm)] px-3 text-[length:var(--t-small)] font-medium transition-colors duration-[var(--dur-base)] ease-[var(--ease-out)] ${
                active
                  ? 'bg-[var(--accent-tint)] text-[var(--accent-ink)]'
                  : 'text-[var(--ink-3)] hover:bg-[var(--bg-surface)]/55 hover:text-[var(--ink-2)]'
              } ${forcedState === 'hover' && active ? 'bg-[var(--bg-surface)]/65 text-[var(--ink-1)]' : ''} ${
                forcedState === 'active' && active ? 'scale-[0.985]' : ''
              }`}
            >
              {item.icon ? <span aria-hidden="true" className="transition-transform duration-[var(--dur-base)]">{item.icon}</span> : null}
              <span className="whitespace-nowrap">{item.label}</span>
              {active && (
                <motion.span
                  layoutId={`${baseId}-indicator`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 rounded-[1px] bg-[var(--accent)]"
                  transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 540, damping: 38 }}
                />
              )}
            </button>
          );
        })}
      </div>
      {isLoading ? (
        <div className="space-y-3 py-5" aria-label="Loading tab content">
          <div className="skeleton-sweep h-3 w-2/5 rounded bg-[var(--bg-raised)]" />
          <div className="skeleton-sweep h-3 w-full rounded bg-[var(--bg-surface)]" />
          <div className="skeleton-sweep h-3 w-4/5 rounded bg-[var(--bg-surface)]" />
        </div>
      ) : activeItem ? (
        <motion.div
          key={activeItem.value}
          id={`${baseId}-panel-${activeItem.value}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${activeItem.value}`}
          tabIndex={0}
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0.55, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.15, ease: [0.23, 1, 0.32, 1] }}
          className="focus-ring rounded-b-[var(--r-sm)] py-5 outline-none"
        >
          {activeItem.content}
        </motion.div>
      ) : null}
    </div>
  );
}
