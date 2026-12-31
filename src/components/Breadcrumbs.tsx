import { CaretRight } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { ActionPopover } from './ActionPopover';

export interface BreadcrumbItem {
  id: string;
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  onNavigate?: (id: string) => void;
  label?: string;
  disabled?: boolean;
}

export function Breadcrumbs({ items, onNavigate, label = 'Breadcrumbs', disabled }: BreadcrumbsProps) {
  const state = useForcedState();
  const loading = state === 'loading';
  const off = Boolean(disabled) || state === 'disabled';
  const blocked = off || loading;
  if (!items.length) return null;
  const collapsed = items.length > 3;
  const parents = collapsed ? items.slice(1, -1) : [];
  const visible = collapsed ? [items[0], null, items[items.length - 1]] : items;

  function go(id: string) {
    if (blocked) return;
    onNavigate?.(id);
  }

  return (
    <nav aria-label={label} data-state={state} aria-busy={loading || undefined} aria-disabled={off || undefined}
      className={`control-group ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`}>
      <ol className="crumbs">
        {visible.map((item, index) => (
          <li key={item ? 'item-' + item.id : 'menu'} className="flex items-center gap-1">
            {index > 0 && <CaretRight className="shrink-0 text-[var(--ink-4)]" size={12} aria-hidden="true" />}
            {!item ? (
              blocked ? (
                <button type="button" className="crumb focus-ring truncate" disabled aria-label="Show parent folders">
                  …
                </button>
              ) : (
                <ActionPopover triggerLabel="Show parent folders" iconOnly items={parents} onSelect={parent => go(parent.id)} />
              )
            ) : index === visible.length - 1 ? (
              <span className="truncate px-1 font-medium" title={item.label} aria-current="page" tabIndex={-1}>{item.label}</span>
            ) : item.href && !blocked ? (
              <a href={item.href} className="crumb focus-ring tactile-press truncate" title={item.label}
                data-forced-state={index === 0 ? state : undefined}
                onClick={event => {
                  if (!onNavigate) return;
                  event.preventDefault();
                  go(item.id);
                }}>
                {item.label}
              </a>
            ) : (
              <button type="button" className="crumb focus-ring tactile-press truncate" data-forced-state={index === 0 ? state : undefined}
                title={item.label} onClick={() => go(item.id)} disabled={blocked}>
                {item.label}
              </button>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
