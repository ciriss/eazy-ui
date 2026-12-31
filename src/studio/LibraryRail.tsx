import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import { MagnifyingGlass, Waveform, SquaresFour, X } from '@phosphor-icons/react';
import { SECTION_ICONS } from './section-icons';
import { BrandMark } from './BrandMark';
import { CATEGORY_LABELS } from '../data/primitives';
import {
  COMPONENT_CATEGORY_ORDER,
  LIBRARY_SECTION_COUNTS,
  LIBRARY_TOTAL,
  SECTION_LABELS,
  SECTION_ORDER,
  entriesForSection,
} from '../data/library';
import { useMotionPreference } from '../context/MotionPreferenceContext';
import type { LibrarySection } from '../types/library';

export interface LibraryRailProps {
  section: LibrarySection;
  activeId: string | null;
  onSelectSection: (section: LibrarySection) => void;
  onSelectItem: (id: string) => void;
  onHome: () => void;
  onOpenPalette?: () => void;
  onCloseDrawer?: () => void;
}

/**
 * The studio navigation: library entry, the four sections, and the current
 * section's items grouped by category. Everything lives in one rail so the
 * stage keeps the remaining width; on mobile the same rail becomes the drawer.
 *
 * Keyboard: arrows move focus inside the section list and the item list,
 * Home/End jump to the ends, and the active item is kept scrolled into view.
 */
export function LibraryRail({
  section,
  activeId,
  onSelectSection,
  onSelectItem,
  onHome,
  onOpenPalette,
  onCloseDrawer,
}: LibraryRailProps) {
  const { forcedReducedMotion, onToggleForcedReducedMotion } = useMotionPreference();
  const entries = useMemo(() => entriesForSection(section), [section]);
  const listRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const sectionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const groups = useMemo(() => {
    if (section !== 'components') {
      return [{ category: null as string | null, label: null as string | null, items: entries }];
    }
    return COMPONENT_CATEGORY_ORDER.map((category) => ({
      category: category as string,
      label: CATEGORY_LABELS[category],
      items: entries.filter((entry) => entry.category === CATEGORY_LABELS[category]),
    })).filter((group) => group.items.length > 0);
  }, [entries, section]);

  const flatItems = useMemo(() => groups.flatMap((group) => group.items), [groups]);

  // Keep the active row visible without scrolling the page around the rail.
  useEffect(() => {
    if (!activeId) return;
    const row = itemRefs.current.get(activeId);
    const scroller = listRef.current;
    if (!row || !scroller) return;
    const rowRect = row.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    const padding = 42;
    if (rowRect.top < scrollerRect.top + padding || rowRect.bottom > scrollerRect.bottom - padding) {
      scroller.scrollTop += rowRect.top - scrollerRect.top - (scroller.clientHeight - rowRect.height) / 2;
    }
  }, [activeId, section]);

  const focusItem = (index: number) => {
    const entry = flatItems[index];
    if (!entry) return;
    itemRefs.current.get(entry.id)?.focus();
  };

  const handleItemKeyDown = (event: KeyboardEvent<HTMLButtonElement>, id: string) => {
    const index = flatItems.findIndex((entry) => entry.id === id);
    if (index === -1) return;
    let next = -1;
    if (event.key === 'ArrowDown') next = (index + 1) % flatItems.length;
    else if (event.key === 'ArrowUp') next = (index - 1 + flatItems.length) % flatItems.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = flatItems.length - 1;
    if (next === -1) return;
    event.preventDefault();
    focusItem(next);
  };

  const handleSectionKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1;
    if (event.key === 'ArrowDown') next = (index + 1) % SECTION_ORDER.length;
    else if (event.key === 'ArrowUp') next = (index - 1 + SECTION_ORDER.length) % SECTION_ORDER.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = SECTION_ORDER.length - 1;
    if (next === -1) return;
    event.preventDefault();
    sectionRefs.current[next]?.focus();
  };

  const container = onCloseDrawer ? 'flex w-full' : 'hidden w-[228px] md:flex xl:w-[258px]';

  return (
    <aside
      aria-label="Library navigation"
      className={`library-rail ${container} h-full shrink-0 flex-col gap-2 bg-[var(--bg-shell)] px-3 pb-3`}
    >
      <div className="flex h-16 shrink-0 items-center justify-between px-1">
        <div className="flex min-w-0 items-center gap-2">
          <BrandMark />
          <span className="text-[length:var(--t-subtitle)] font-semibold tracking-[-0.05em]">EazyUI</span>
        </div>
        {onCloseDrawer ? (
          <button type="button" onClick={onCloseDrawer} aria-label="Close navigation drawer" className="btn-quiet !size-11 !px-0">
            <X size={16} weight="bold" />
          </button>
        ) : onOpenPalette && (
          <button type="button" onClick={onOpenPalette} aria-label="Open command palette" className="btn-quiet !size-8 !px-0">
            <MagnifyingGlass size={17} />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={onHome}
        className="btn-quiet !h-9 w-full !justify-between !px-3"
      >
        <span className="flex items-center gap-2">
          <SquaresFour size={17} className="text-[var(--ink-3)]" />
          <span className="text-[length:var(--t-small)]">Library index</span>
        </span>
        <span
          className="text-[length:var(--t-micro)] text-[var(--ink-4)]"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {LIBRARY_TOTAL}
        </span>
      </button>

      <nav aria-label="Library sections" className="flex flex-col gap-0.5">
        {SECTION_ORDER.map((sectionId, index) => {
          const active = sectionId === section;
          const Icon = SECTION_ICONS[sectionId];
          const count = LIBRARY_SECTION_COUNTS[sectionId];
          return (
            <div className="relative" key={sectionId}>
              <button
                ref={(element) => {
                  sectionRefs.current[index] = element;
                }}
                type="button"
                onClick={() => onSelectSection(sectionId)}
                onKeyDown={(event) => handleSectionKeyDown(event, index)}
                aria-pressed={active}
                aria-label={`${SECTION_LABELS[sectionId]} section, ${count} ${
                  count === 1 ? 'item' : 'items'
                }`}
                className={`focus-ring group relative flex h-9 w-full items-center gap-2.5 rounded-[var(--r-sm)] px-3 text-left transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                  active
                    ? 'bg-[var(--bg-panel)] text-[var(--ink-1)] shadow-[var(--rim-full),var(--shadow-1)]'
                    : 'text-[var(--ink-3)] hover:bg-[var(--bg-panel)] hover:text-[var(--ink-1)]'
                }`}
              >
                <Icon size={17} weight={active ? 'fill' : 'regular'} className={active ? 'text-[var(--accent-ink)]' : ''} aria-hidden="true" />
                <span className="text-[length:var(--t-small)] font-medium">{SECTION_LABELS[sectionId]}</span>
              </button>
              <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)]">
                {count}
              </span>
            </div>
          );
        })}
      </nav>

      <div className="mx-1 my-1 h-px shrink-0 bg-[var(--line)]" aria-hidden="true" />

      <nav aria-label={`${SECTION_LABELS[section]} items`} className="min-h-0 flex-1">
        <div ref={listRef} className="scrollbar-hide flex h-full flex-col overflow-y-auto px-1">
          <div className="flex flex-col gap-2 pb-8">
            {groups.map((group) => (
              <div key={group.label ?? 'items'} className="flex flex-col gap-0.5">
                {group.label && (
                  <h2 className="sticky top-0 z-10 bg-[var(--bg-shell)] px-2 py-2 text-[length:var(--t-meta)] font-medium text-[var(--ink-4)]">
                    {group.label}
                    <span className="sr-only">, {group.items.length} {group.items.length === 1 ? 'item' : 'items'}</span>
                  </h2>
                )}
                {group.items.map((entry) => {
                  const active = entry.id === activeId;
                  return (
                    <button
                      key={`${entry.section}-${entry.id}`}
                      ref={(element) => {
                        if (element) itemRefs.current.set(entry.id, element);
                        else itemRefs.current.delete(entry.id);
                      }}
                      type="button"
                      onClick={() => onSelectItem(entry.id)}
                      onKeyDown={(event) => handleItemKeyDown(event, entry.id)}
                      aria-current={active ? 'page' : undefined}
                      data-rail-active={active ? 'true' : undefined}
                      className={`focus-ring relative flex min-h-8 items-center gap-2 rounded-[var(--r-inset)] px-3 py-1 text-left transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] scroll-m-10 ${
                        active
                          ? 'bg-[var(--accent-tint)] font-medium text-[var(--accent-ink)]'
                          : 'text-[var(--ink-3)] hover:bg-[var(--bg-panel)] hover:text-[var(--ink-1)]'
                      }`}
                    >
                      <span aria-hidden="true" className={`grain-dot size-1.5 shrink-0 ${active ? 'bg-current' : 'bg-[var(--line-strong)]'}`} />
                      <span className="min-w-0 truncate text-[length:var(--t-small)]">{entry.name}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </nav>

      {onCloseDrawer && onToggleForcedReducedMotion && (
        <div className="mt-auto shrink-0 border-t border-[var(--line)] pt-3">
          <button
            type="button"
            onClick={onToggleForcedReducedMotion}
            aria-pressed={forcedReducedMotion}
            aria-label="Simulate reduced motion (rail)"
            className="btn-quiet !h-9 w-full !justify-start !gap-2.5 !px-3"
          >
            <Waveform size={17} />
            Reduce motion
            <span aria-hidden="true" className={`ml-auto h-4 w-7 rounded-full p-0.5 ${forcedReducedMotion ? 'bg-[var(--accent)]' : 'bg-[var(--bg-track)] shadow-[var(--rim-sunken)]'}`}>
              <span className={`block size-3 rounded-full shadow-[var(--shadow-thumb)] transition-transform ${forcedReducedMotion ? 'translate-x-3 bg-[var(--ink-on-accent)]' : 'bg-[var(--ink-3)]'}`} />
            </span>
          </button>
        </div>
      )}
    </aside>
  );
}
