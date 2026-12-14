import { useState, type KeyboardEvent } from 'react';
import { CaretRight, FileText, Folder, FolderOpen } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface FileTreeItem {
  id: string;
  label: string;
  children?: readonly FileTreeItem[];
}

export interface FileTreeProps {
  label: string;
  items: readonly FileTreeItem[];
  defaultExpanded?: readonly string[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  disabled?: boolean;
}

export function FileTree({ label, items, defaultExpanded = [], value, defaultValue, onChange, disabled }: FileTreeProps) {
  const state = useForcedState();
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const loading = state === 'loading';
  const [expanded, setExpanded] = useState(() => new Set(defaultExpanded));
  const [local, setLocal] = useState(defaultValue);
  const [focused, setFocused] = useState<string>();
  const selected = value ?? local;
  const rows: { item: FileTreeItem; parent: number; level: number; pos: number; size: number; open: boolean }[] = [];

  function visit(list: readonly FileTreeItem[], parent: number, level: number) {
    list.forEach((item, index) => {
      const open = Boolean(item.children?.length && expanded.has(item.id));
      const row = rows.length;
      rows.push({ item, parent, level, pos: index + 1, size: list.length, open });
      if (open && item.children) visit(item.children, row, level + 1);
    });
  }
  visit(items, -1, 1);
  const stop = rows.find(row => row.item.id === focused) ?? rows.find(row => row.item.id === selected) ?? rows[0];

  function activate(item: FileTreeItem) {
    if (off || loading) return;
    if (item.children) {
      if (!item.children.length) return;
      const next = new Set(expanded);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      setExpanded(next);
    } else if (item.id !== selected) {
      if (value === undefined) setLocal(item.id);
      onChange?.(item.id);
    }
  }

  function navigate(event: KeyboardEvent<HTMLLIElement>, index: number) {
    if (loading || off) return;
    const { item, open, parent } = rows[index];
    let next = -1;
    switch (event.key) {
      case 'ArrowDown': next = index + 1; break;
      case 'ArrowUp': next = index - 1; break;
      case 'Home': next = 0; break;
      case 'End': next = rows.length - 1; break;
      case 'ArrowRight':
        if (open) next = index + 1;
        else if (item.children) activate(item);
        break;
      case 'ArrowLeft':
        if (open) activate(item);
        else next = parent;
        break;
      case 'Enter':
      case ' ': activate(item); break;
      default: return;
    }
    event.preventDefault();
    if (rows[next]) event.currentTarget.parentElement?.querySelectorAll('li')[next]?.focus();
  }

  return (
    <div className="control-group" data-state={state} aria-busy={loading || undefined} aria-disabled={off || undefined}>
      {rows.length ? (
        <ul role="tree" aria-label={label} className="file-tree">
          {rows.map((row, i) => {
            const { item, level, open } = row;
            const Icon = item.children ? open ? FolderOpen : Folder : FileText;
            const empty = item.children?.length === 0;
            return (
              <li key={item.id} role="treeitem" className="focus-ring" aria-level={level}
                aria-posinset={row.pos} aria-setsize={row.size} aria-expanded={item.children?.length ? open : undefined}
                aria-selected={item.children ? undefined : item.id === selected} aria-disabled={off || loading || empty || undefined}
                style={{ paddingInlineStart: `min(${10 + (level - 1) * 18}px, 35%)` }} tabIndex={!loading && !off && row === stop ? 0 : -1}
                data-forced-state={row === stop ? state : undefined} onFocus={() => setFocused(item.id)}
                onClick={event => {
                  if (off || loading) return;
                  event.currentTarget.focus();
                  activate(item);
                }}
                onKeyDown={event => navigate(event, i)}>
                <CaretRight size={12} weight="bold" aria-hidden="true" visibility={item.children?.length ? 'visible' : 'hidden'} />
                <Icon size={18} weight={item.children ? 'duotone' : 'regular'} aria-hidden="true" />
                <span className="truncate" title={item.label}>{item.label}</span>
              </li>
            );
          })}
        </ul>
      ) : <p role="status" className="py-3 text-center text-[var(--ink-3)]">No files</p>}
    </div>
  );
}
