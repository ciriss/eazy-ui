import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface SelectListItem {
  id: string;
  title: string;
  description?: string;
  meta?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  disabled?: boolean;
}

export interface SelectListProps {
  label: string;
  items: readonly SelectListItem[];
  value: string | null;
  onChange: (id: string) => void;
  empty?: ReactNode;
}

export function SelectList({ label, items, value, onChange, empty }: SelectListProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = forced === 'disabled';
  const refs = useRef<Array<HTMLLIElement | null>>([]);
  const enabled = items.map((item, index) => (item.disabled || off || loading ? -1 : index)).filter((index) => index >= 0);
  const selectedIndex = items.findIndex((item) => item.id === value);
  const tabStop = selectedIndex >= 0 && !items[selectedIndex]?.disabled ? selectedIndex : (enabled[0] ?? -1);

  const focusAt = (index: number) => {
    const item = items[index];
    if (!item || item.disabled || off || loading) return;
    refs.current[index]?.focus();
    onChange(item.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>, index: number) => {
    const position = enabled.indexOf(index);
    const target =
      event.key === 'ArrowDown' ? enabled[Math.min(enabled.length - 1, position + 1)]
      : event.key === 'ArrowUp' ? enabled[Math.max(0, position - 1)]
      : event.key === 'Home' ? enabled[0]
      : event.key === 'End' ? enabled[enabled.length - 1]
      : undefined;
    if (target !== undefined) {
      event.preventDefault();
      focusAt(target);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!items[index]?.disabled && !off && !loading) onChange(items[index]!.id);
    }
  };

  return (
    <div
      className={`select-list w-full ${off ? 'opacity-45' : ''}`}
      data-state={forced}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      {loading ? (
        <div className="mb-2 flex justify-end"><PixelRing size={14} /></div>
      ) : null}
      {items.length === 0 ? (empty ?? null) : (
        <ul role="listbox" aria-label={label} aria-disabled={off || loading || undefined} className="m-0 flex min-w-0 list-none flex-col gap-1 p-0">
          {items.map((item, index) => {
            const selected = item.id === value;
            const blocked = item.disabled || off || loading;
            return (
              <li
                key={item.id}
                ref={(element) => {
                  refs.current[index] = element;
                }}
                role="option"
                aria-selected={selected}
                aria-disabled={blocked || undefined}
                data-forced-state={index === tabStop ? forced : undefined}
                tabIndex={index === tabStop && !blocked ? 0 : -1}
                onClick={() => {
                  if (!blocked) onChange(item.id);
                }}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={`focus-ring relative flex min-h-11 min-w-0 cursor-pointer items-start gap-3 rounded-[var(--r-md)] px-3 py-2.5 outline-none transition-[background-color,box-shadow] duration-150 ease-[var(--ease-out)] ${
                  selected
                    ? 'bg-[var(--accent-tint)] shadow-[inset_0_0_0_1px_var(--accent-glow)]'
                    : (forced === 'hover' && index === tabStop) || !blocked ? `${forced === 'hover' && index === tabStop ? 'bg-[var(--bg-hover)]' : ''} hover:bg-[var(--bg-hover)]` : ''
                } ${blocked ? 'cursor-not-allowed opacity-45' : ''}`}
              >
                {selected ? (
                  <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[2px] rounded-[1px] bg-[var(--accent)]" />
                ) : null}
                {item.leading ? <span className="mt-0.5 shrink-0">{item.leading}</span> : null}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="break-words text-[length:var(--t-small)] font-medium leading-5 text-[var(--ink-1)]">
                    {item.title}
                  </span>
                  {item.description ? (
                    <span className="[overflow-wrap:anywhere] text-[length:var(--t-meta)] leading-5 text-[var(--ink-3)]">
                      {item.description}
                    </span>
                  ) : null}
                  {item.meta ? (
                    <span className="break-words text-[length:var(--t-meta)] leading-5 tabular-nums text-[var(--ink-3)]">
                      {item.meta}
                    </span>
                  ) : null}
                </span>
                {item.trailing ? <span className="shrink-0">{item.trailing}</span> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
