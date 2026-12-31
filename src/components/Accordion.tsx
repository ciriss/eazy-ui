import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import { CaretRight } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface AccordionItem {
  id: string;
  title: string;
  content: ReactNode;
  description?: string;
  disabled?: boolean;
}

export interface AccordionProps {
  items: AccordionItem[];
  defaultOpenIds?: string[];
  multiple?: boolean;
}

export function Accordion({
  items,
  defaultOpenIds = [],
  multiple = false,
}: AccordionProps) {
  const forcedState = useForcedState();
  const baseId = useId();
  const reducedMotion = useStudioReducedMotion();
  const [openIds, setOpenIds] = useState(defaultOpenIds);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';

  const toggle = (id: string) => {
    const isOpen = openIds.includes(id);
    const next = multiple
      ? isOpen
        ? openIds.filter((itemId) => itemId !== id)
        : [...openIds, id]
      : isOpen
        ? []
        : [id];
    setOpenIds(next);
  };

  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const enabled = items
      .map((item, itemIndex) => ({ item, itemIndex }))
      .filter(({ item }) => !item.disabled && !isDisabled && !isLoading);
    if (enabled.length === 0) return;

    const current = Math.max(0, enabled.findIndex(({ itemIndex }) => itemIndex === index));
    let position: number | undefined;
    if (event.key === 'ArrowDown') position = (current + 1) % enabled.length;
    if (event.key === 'ArrowUp') position = (current - 1 + enabled.length) % enabled.length;
    if (event.key === 'Home') position = 0;
    if (event.key === 'End') position = enabled.length - 1;
    if (position === undefined) return;
    event.preventDefault();
    buttonRefs.current[enabled[position].itemIndex]?.focus();
  };

  return (
    <div
      data-state={forcedState}
      aria-busy={isLoading || undefined}
      className={`panel w-full overflow-hidden rounded-[var(--r-lg)] ${
        isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''
      }`}
    >
      {items.map((item, index) => {
        const isOpen = openIds.includes(item.id);
        const disabled = isDisabled || isLoading || item.disabled;
        return (
          <div key={item.id} className="border-b border-[var(--line)] last:border-b-0">
            <h3 className="m-0">
              <button
                ref={(element) => {
                  buttonRefs.current[index] = element;
                }}
                id={`${baseId}-trigger-${item.id}`}
                type="button"
                disabled={disabled}
                aria-expanded={isOpen}
                aria-controls={`${baseId}-panel-${item.id}`}
                data-forced-state={
                  index === 0 && forcedState === 'focus-visible'
                    ? 'focus-visible'
                    : index === 0 && forcedState === 'active'
                      ? 'active'
                      : undefined
                }
                onClick={() => toggle(item.id)}
                onKeyDown={(event) => moveFocus(event, index)}
                className={`tactile-press focus-ring flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-[background-color,color,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
                  index === 0 && forcedState === 'hover'
                    ? 'bg-[var(--bg-raised)]/60'
                    : 'hover:bg-[var(--bg-surface)]/65'
                } ${forcedState === 'active' && index === 0 ? 'scale-[0.995]' : ''}`}
              >
                <span className="min-w-0">
                  <span className="block text-[length:var(--t-body)] font-medium tracking-[-0.02em] text-[var(--ink-1)]">
                    {item.title}
                  </span>
                  {item.description ? (
                    <span className="mt-1 block text-[length:var(--t-meta)] text-[var(--ink-3)]">
                      {item.description}
                    </span>
                  ) : null}
                </span>
                <motion.span
                  aria-hidden="true"
                  animate={{ rotate: isOpen ? 90 : 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.17, ease: [0.23, 1, 0.32, 1] }}
                  className={`grid size-7 shrink-0 place-items-center rounded-[var(--r-xs)] transition-colors duration-[var(--dur-base)] ${
                    isOpen ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-3)]'
                  }`}
                >
                  <CaretRight size={16} weight="bold" />
                </motion.span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && !isLoading ? (
                <motion.div
                  id={`${baseId}-panel-${item.id}`}
                  role="region"
                  aria-labelledby={`${baseId}-trigger-${item.id}`}
                  initial={reducedMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.17, ease: [0.23, 1, 0.32, 1] }}
                  className="overflow-hidden"
                >
                  <motion.div
                    initial={reducedMotion ? { opacity: 1 } : { y: -6 }}
                    animate={{ y: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { y: -6 }}
                    transition={{ duration: reducedMotion ? 0 : 0.14, ease: [0.23, 1, 0.32, 1] }}
                    className="px-4 pb-5 pt-0 text-[length:var(--t-small)] leading-[1.7] text-[var(--ink-3)]"
                  >
                    {item.content}
                  </motion.div>
                </motion.div>
              ) : null}
            </AnimatePresence>
            {isLoading && index === 0 ? (
              <div className="space-y-2 px-4 pb-5">
                <div className="skeleton-sweep h-3 w-full rounded bg-[var(--bg-surface)]" />
                <div className="skeleton-sweep h-3 w-3/5 rounded bg-[var(--bg-surface)]" />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
