import { CaretRight } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { ActionPopover } from './ActionPopover';

export interface BreadcrumbItem {
  id: string;
  label: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  onNavigate: (id: string) => void;
  label?: string;
}

export function Breadcrumbs({ items, onNavigate, label = 'Breadcrumbs' }: BreadcrumbsProps) {
  const state = useForcedState();
  const disabled = state === 'disabled';
  const loading = state === 'loading';
  if (!items.length) return null;
  const collapsed = items.length > 3;
  const parents = collapsed ? items.slice(1, -1) : [];
  const visible = collapsed ? [items[0], null, items[items.length - 1]] : items;
  return (
    <nav aria-label={label} data-state={state} aria-busy={loading || undefined} aria-disabled={disabled || undefined}
      className="control-group">
      <ol className="crumbs">
        {visible.map((item, index) => (
          <li key={item ? 'item-' + item.id : 'menu'} className="flex items-center gap-1">
            {index > 0 && <CaretRight className="shrink-0 text-[var(--ink-4)]" size={12} aria-hidden="true" />}
            {!item ? (
              <ActionPopover triggerLabel="Show parent folders" iconOnly items={parents} onSelect={parent => onNavigate(parent.id)} />
            ) : index === visible.length - 1 ? (
              <span className="truncate px-1 font-medium" title={item.label} aria-current="page" tabIndex={-1}>{item.label}</span>
            ) : (
              <button type="button" className="crumb focus-ring tactile-press truncate" data-forced-state={index === 0 ? state : undefined}
                title={item.label} onClick={() => onNavigate(item.id)} disabled={disabled || loading}>
                {item.label}
              </button>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
