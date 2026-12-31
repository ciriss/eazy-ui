import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CaretDown, Check, MagnifyingGlass } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import type { Option } from '../types/option';

export interface ComboboxProps {
  label: string;
  options: Option[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function Combobox({ label, options, value, defaultValue, onChange, placeholder = 'Search…', disabled }: ComboboxProps) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const [picked, setPicked] = useState(defaultValue);
  const [query, setQuery] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string>();
  const selected = options.find(item => item.value === (value ?? picked));
  const open = query !== null && !loading && !off;
  const needle = query?.trim().toLowerCase();
  const matches = needle ? options.filter(item =>
    `${item.label} ${item.description ?? ''}`.toLowerCase().includes(needle)) : options;
  const enabled = matches.filter(item => !item.disabled);
  const active = enabled.find(item => item.value === highlight) ?? enabled[0];
  const activeId = open && active ? `${id}-option-${matches.indexOf(active)}` : undefined;

  function expand() {
    if (open || off || loading) return;
    setQuery('');
    setHighlight(selected?.value);
  }
  function select(item: Option) {
    if (item.disabled || !open) return;
    if (value === undefined) setPicked(item.value);
    setQuery(null);
    if (selected !== item) onChange?.(item.value);
  }
  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setQuery(null);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (active) select(active);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) {
        expand();
        if (!selected) setHighlight(enabled[direction > 0 ? 0 : enabled.length - 1]?.value);
      } else if (active) {
        setHighlight(enabled[(enabled.indexOf(active) + direction + enabled.length) % enabled.length].value);
      }
    }
  }

  useLayoutEffect(() => {
    if (off || loading) setQuery(null);
    const input = field.current!;
    if (!open) {
      if (document.activeElement === input) input.select();
      return;
    }
    const list = menu.current!;
    let clip = input.parentElement;
    while (clip && getComputedStyle(clip).overflowY === 'visible') clip = clip.parentElement;
    function place(event?: Event) {
      if (event?.target === list) return;
      const rect = input.getBoundingClientRect();
      const viewport = window.visualViewport;
      const box = clip?.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const above = rect.top - Math.max(top, box?.top ?? top) - 12;
      const below = Math.min(bottom, box?.bottom ?? bottom) - rect.bottom - 12;
      const flip = below < 220 && above > below;
      list.style.top = flip ? 'auto' : 'calc(100% + 6px)';
      list.style.bottom = flip ? 'calc(100% + 6px)' : 'auto';
      list.style.maxHeight = `${Math.max(52, Math.min(232, flip ? above : below))}px`;
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    window.visualViewport?.addEventListener('scroll', place);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('scroll', place);
    };
  }, [open, off, loading]);

  useLayoutEffect(() => {
    if (!activeId || !menu.current) return;
    const item = document.getElementById(activeId);
    if (!item) return;
    const list = menu.current;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
    }
  }, [activeId, query]);

  return (
    <div className={`control-group ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`} data-state={forced} aria-busy={loading || undefined} aria-disabled={off || undefined}>
      <label id={id + '-label'} htmlFor={id} className="field-label mb-2 block">{label}</label>
      <div className={`field-well relative flex h-11 items-center gap-2.5 rounded-[var(--r-sm)] ${
        forced === 'hover' && !off ? 'bg-[var(--bg-surface)]' : ''
      } ${forced === 'active' ? 'scale-[0.992]' : ''}`}
        data-forced-state={forced === 'default' ? undefined : forced} data-focus={open || forced === 'focus-visible' || undefined}>
        <span aria-hidden="true" className="field-icon pointer-events-none absolute left-3 text-[var(--ink-4)]">
          {open || !selected?.icon ? <MagnifyingGlass size={16} /> : selected.icon}
        </span>
        <input ref={field} id={id} type="text" role="combobox" autoComplete="off" disabled={loading || off}
          className="h-full w-full min-w-0 truncate border-0 bg-transparent pl-11 pr-9 text-[length:var(--t-small)] text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)] disabled:cursor-not-allowed"
          aria-haspopup="listbox" aria-autocomplete="list" aria-expanded={open} aria-activedescendant={activeId}
          aria-controls={open ? id + '-list' : undefined}
          value={open ? query : selected?.label ?? ''} placeholder={placeholder}
          onClick={expand} onFocus={expand} onBlur={() => setQuery(null)} onKeyDown={navigate}
          onChange={event => { setQuery(event.target.value); setHighlight(undefined); }} />
        <CaretDown className="pointer-events-none absolute right-3 text-[var(--ink-3)]" size={14} aria-hidden="true" />
        {open && (
          <ul ref={menu} role="listbox" id={id + '-list'} aria-labelledby={id + '-label'}
            onMouseDown={event => event.preventDefault()}
            className="combo-options absolute inset-x-0 z-30 overflow-auto overscroll-contain rounded-[var(--r-md)] bg-[var(--bg-raised)] p-1 shadow-[var(--rim-full),var(--shadow-popover)]">
            {matches.map((item, index) => (
              <li role="option" key={item.value} id={`${id}-option-${index}`}
                aria-selected={selected === item} aria-disabled={item.disabled || undefined}
                onPointerMove={event => { if (!item.disabled && event.pointerType === 'mouse') setHighlight(item.value); }}
                onClick={() => select(item)}
                className={`combo-option tactile-press flex min-h-11 items-center gap-2.5 rounded-[var(--r-sm)] px-2.5 py-2 text-[length:var(--t-small)] ${active === item ? 'bg-[var(--accent-tint)]' : ''} ${item.disabled ? 'opacity-[var(--opacity-disabled)]' : 'cursor-pointer'}`}>
                {item.icon && <span aria-hidden="true" className="shrink-0">{item.icon}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{item.label}</span>
                  {item.description && <span className="block truncate text-[length:var(--t-meta)] text-[var(--ink-3)]">{item.description}</span>}
                </span>
                {selected === item && <Check size={16} aria-hidden="true" className="shrink-0 text-[var(--accent-ink)]" />}
              </li>
            ))}
            {!matches.length && <li role="option" aria-selected="false" aria-disabled="true" className="p-3 text-[length:var(--t-small)] text-[var(--ink-3)]">No matches</li>}
          </ul>
        )}
      </div>
    </div>
  );
}
