import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { preload } from 'react-dom';
import saturn from '../assets/saturn.webp';
import {
  ArrowUpRight, CaretDown, Command, Waveform, Funnel, ListDashes,
  MagnifyingGlass, Moon, SquaresFour, Sun, X,
} from '@phosphor-icons/react';
import { useTheme } from '../context/ThemeContext';
import { useMotionPreference } from '../context/MotionPreferenceContext';
import {
  COMPONENT_CATEGORY_ORDER,
  LIBRARY_SECTION_COUNTS,
  LIBRARY_TOTAL,
  SECTION_LABELS,
  SECTION_ORDER,
} from '../data/library';
import { CATEGORY_LABELS } from '../data/primitives';
import { SegmentedControl } from '../components/SegmentedControl';
import { SECTION_ICONS } from './section-icons';
import { browseCatalog, type CatalogSection } from './catalog';
import { BrandMark } from './BrandMark';
import { PrimitiveStage } from './PrimitiveStage';
import { LibraryStage } from './LibraryStage';
import type { LibraryEntry, LibrarySection, SectionItemId } from '../types/library';
import type { PrimitiveCategory, PrimitiveId } from '../types/studio';

export interface LibraryIndexProps {
  onOpenItem: (section: LibrarySection, id: string) => void;
  onOpenPalette: () => void;
}

type SectionFilter = LibrarySection | 'all';

const SECTION_FILTER_OPTIONS = [
  { value: 'all' as const, label: 'All', description: 'All', icon: <SquaresFour size={16} aria-hidden="true" /> },
  ...SECTION_ORDER.map((section) => {
    const Icon = SECTION_ICONS[section];
    return { value: section, label: SECTION_LABELS[section], description: SECTION_LABELS[section], icon: <Icon size={16} aria-hidden="true" /> };
  }),
];

function readCatalog() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const section = SECTION_FILTER_OPTIONS.find(({ value }) => value === params.get('filter'))?.value ?? 'all';
  const category = section === 'components'
    ? COMPONENT_CATEGORY_ORDER.find((id) => id === params.get('category')) ?? 'all'
    : 'all';
  const query = window.history.state?.catalog?.query;
  return { section, category, query: typeof query === 'string' ? query : '' };
}

// Previews that lay out their own content to fill the card.
const ARTWORK = [
  'ascii-orb', 'particle-text', 'flip-clock', 'ascii-image',
];
const PREVIEW_WIDTH: Partial<Record<PrimitiveId, number>> = {
  'trend-chart': 760, 'usage-meter': 390, 'agent-plan': 380, 'prompt-box': 410, 'audio-track-chip': 360, 'thinking-loader': 390,
  'segmented-control': 390, 'command-palette': 420, 'precision-slider': 420, 'source-map': 720,
  'combobox': 395, 'date-range-picker': 364, 'file-dropzone': 400, 'pin-input': 360,
  'breadcrumbs': 415, 'color-picker': 360, 'range-slider': 420, 'dialog': 410,
  'image-cropper': 364, 'time-range': 398, 'file-tree': 365, 'multi-select': 370,
  'split-pane': 528, 'password-field': 395, 'code-block': 437, 'rating': 304,
  'blend-pad': 395,
  'image-palette': 389,
  'gradient-editor': 412,
  'focal-point': 414,
  'aspect-ratio-picker': 418,
  'sketch-pad': 478,
  'copy-button': 390,
  'search-field': 400, 'text-area': 400, 'date-picker': 364, heatmap: 520, sparkline: 420,
  'suggestion-row': 460, 'citation-chip': 440, 'attachment-tray': 420, 'voice-meter': 420,
  stepper: 420, drawer: 360, 'memory-note': 440, 'token-meter': 420, 'empty-state': 440, 'select-list': 440,
  'beat-grid': 495, 'model-duel': 552, 'edit-review': 420, 'branch-map': 470,
  'ai-answer': 500, 'message-actions': 390, 'spinner': 380, 'undo-toast': 440,
  'filmstrip-scrubber': 620, 'stage-capsule': 520, 'chat-stream': 610, 'trace-sidebar': 340,
};
const NOOP = () => {};

function StagePreview({ entry }: { entry: LibraryEntry }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const width = ARTWORK.includes(entry.id) ? undefined : entry.section === 'components'
    ? PREVIEW_WIDTH[entry.id as PrimitiveId] ?? 510
    : entry.section === 'screens' || entry.section === 'blocks' ? 1100 : 680;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Unmount distant previews, including their timers and canvas loops.
    const observer = new IntersectionObserver(
      ([item]) => setMounted(item.isIntersecting),
      { rootMargin: '240px' },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const content = contentRef.current;
    if (!host || !content || !width) return;
    // Account for lazy stages and changes to a specimen's height after it mounts.
    const resize = new ResizeObserver(() => {
      const scale = Math.min(host.clientWidth / Math.max(1, content.offsetWidth), host.clientHeight / Math.max(1, content.offsetHeight), 1);
      content.style.transform = `scale(${scale})`;
    });
    resize.observe(host);
    resize.observe(content);
    return () => resize.disconnect();
  }, [mounted, width]);

  // Start the image alongside the lazy renderer, only once its card is near the viewport.
  if (mounted && entry.id === 'ascii-image') preload(saturn, { as: 'image', crossOrigin: 'anonymous' });

  return (
    <div ref={hostRef} inert className="preview-host">
      {mounted && (
        <div ref={contentRef} className="preview-content" style={{ width }}>
          {entry.section === 'components' ? (
            <PrimitiveStage
              id={entry.id as PrimitiveId}
              forcedState="default"
              aspectRatio="16:9"
              stagePlaying={false}
              onTogglePlay={NOOP}
              viewMode="stage"
              onViewModeChange={NOOP}
              isExpandedStage={false}
              onToggleExpandedStage={NOOP}
              onOpenPalette={NOOP}
              onSelectPrimitive={NOOP}
              preview
            />
          ) : (
            <LibraryStage section={entry.section} id={entry.id as SectionItemId} preview />
          )}
        </div>
      )}
    </div>
  );
}

function EntryCard({
  entry,
  onOpen,
  nested,
}: {
  entry: LibraryEntry;
  nested: boolean;
  onOpen: LibraryIndexProps['onOpenItem'];
}) {
  const sectionLabel = SECTION_LABELS[entry.section];
  const Heading = nested ? 'h4' : 'h3';
  return (
    <article
      data-library-card={`${entry.section}/${entry.id}`}
      data-artwork={ARTWORK.includes(entry.id) || undefined}
      className="catalog-item"
      onPointerEnter={({ currentTarget, pointerType }) => {
        if (pointerType !== 'mouse') return;
        const artwork = currentTarget.querySelector('.plot-drawing, .usage-sweep, .precision-dots, .progress-value');
        artwork?.getAnimations?.({ subtree: true }).forEach((effect) => {
          if (effect.playState === 'finished') effect.play();
        });
      }}
    >
      <div className="preview-field">
        <StagePreview entry={entry} />
      </div>
      <div className="flex items-center gap-2.5 px-1 pb-1 pt-3">
        <Heading className="min-w-0 truncate text-[length:var(--t-body)] font-medium tracking-[-0.025em]">
          {entry.name}
        </Heading>
        <ArrowUpRight size={16} aria-hidden="true" className="ml-auto shrink-0" />
      </div>
      <p className="sr-only" id={`summary-${entry.id}`}>{entry.summary}</p>
      <button
        type="button"
        id={`open-${entry.id}`}
        onClick={() => onOpen(entry.section, entry.id)}
        aria-label={`Open ${entry.name}, ${sectionLabel}${entry.category ? `: ${entry.category}` : ''}`}
        aria-describedby={`summary-${entry.id}`}
        className="focus-ring absolute inset-0 z-10 rounded-[inherit]"
      />
    </article>
  );
}

function SectionBlock({ section, entries, groups, titled, onOpen }: CatalogSection & {
  onOpen: LibraryIndexProps['onOpenItem'];
}) {
  const grid = (cards: LibraryEntry[]) => {
    // At three columns, finish with one or two pairs instead of a lone card.
    const widePlot = cards[0]?.id === 'trend-chart' && cards.length % 3 !== 0;
    const slots = cards.length + Number(widePlot);
    const pairs = slots % 3 === 2 ? 1 : slots % 3 === 1 && slots > 1 ? 2 : 0;
    return (
      <div className="catalog-grid" data-pairs={pairs || undefined} data-plot={widePlot || undefined}>
        {cards.map(entry => (
          <EntryCard key={entry.id} entry={entry} onOpen={onOpen} nested={titled} />
        ))}
      </div>
    );
  };

  return (
    <section
      id={`library-block-${section}`}
      aria-labelledby={`library-${section}`}
      data-library-section={section}
      className="catalog-section"
    >
      <h2 id={`library-${section}`} className="mb-5 flex items-center gap-3">
        {SECTION_LABELS[section]}
        <span className="catalog-count">{entries.length}</span>
      </h2>
      {groups.map(group => (
        <div key={group.id} id={titled ? `library-block-${group.id}` : undefined}
          data-collection={group.id} className={titled ? 'catalog-collection' : 'catalog-results'}>
          {titled && <h3 className="catalog-label">{group.label}</h3>}
          {grid(group.entries)}
        </div>
      ))}
    </section>
  );
}

export function LibraryIndex({ onOpenItem, onOpenPalette }: LibraryIndexProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { reducedMotion, forcedReducedMotion, onToggleForcedReducedMotion } = useMotionPreference();
  const themeActionLabel =
    resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  const [initial] = useState(readCatalog);
  const [section, setSection] = useState<SectionFilter>(initial.section);
  const [category, setCategory] = useState<string>(initial.category);
  const [query, setQuery] = useState(initial.query);
  const searchRef = useRef<HTMLInputElement>(null);

  // The filter select stores the registry category id (for example
  // "AGENTS & RUNS") while library entries carry its display label ("Agents").
  const categoryLabel =
    category === 'all' ? null : CATEGORY_LABELS[category as PrimitiveCategory] ?? null;

  const sections = useMemo(() => browseCatalog(section, categoryLabel, query), [section, categoryLabel, query]);
  const firstResult = sections[0]?.entries[0];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229 || event.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.scrollIntoView?.({ block: 'center' });
        return;
      }
      if (event.key === 'Escape') {
        if (query) {
          event.preventDefault();
          setQuery('');
          return;
        }
        if (target === searchRef.current) searchRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [query]);

  // Only public filters belong in shared links. Search and focus stay on this history entry.
  useLayoutEffect(() => {
    const params = new URLSearchParams({ view: 'library' });
    if (section !== 'all') params.set('filter', section);
    if (section === 'components' && category !== 'all') params.set('category', category);
    const next = `#${params}`;
    const saved = window.history.state?.catalog;
    if (window.location.hash === next && saved?.query === query) {
      const card = document.getElementById(`open-${saved.id}`);
      // A column change can move this card thousands of pixels down the page.
      if (card && saved.width && (saved.width !== window.innerWidth || saved.height !== window.innerHeight)) {
        card.scrollIntoView({ block: 'center' });
      } else {
        window.scrollTo({ top: saved.top });
      }
      card?.focus({ preventScroll: true });
    } else {
      window.history.replaceState(null, '', next);
      window.scrollTo({ top: 0 });
    }
  }, [section, category, query]);

  const openCard = (source: LibrarySection, id: string) => {
    const catalog = { query, id, top: window.scrollY, width: window.innerWidth, height: window.innerHeight };
    window.history.replaceState({ catalog }, '');
    onOpenItem(source, id);
  };

  const jumpToSection = (target: string) => {
    const element = document.getElementById(`library-block-${target}`);
    if (!element) return;
    // Short hops ease; a jump across the whole catalog is instant instead of a
    // multi-second smooth-scroll marathon.
    const distance = Math.abs(element.getBoundingClientRect().top);
    const smooth = !reducedMotion && distance < window.innerHeight * 3;
    element.querySelector<HTMLElement>('.catalog-item > button')?.focus({ preventScroll: true });
    element.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  };

  const showCategoryFilter = section === 'components' && LIBRARY_SECTION_COUNTS.components > 0;
  const filtersActive = section !== 'all' || category !== 'all' || query.trim().length > 0;
  const visibleCount = sections.reduce((total, item) => total + item.entries.length, 0);

  const clearFilters = () => {
    setSection('all');
    setCategory('all');
    setQuery('');
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="library-field min-h-[100dvh] text-[var(--ink-1)]">
      <header className="catalog-bar">
        <div className="catalog-width catalog-tools">
          <button
            type="button"
            onClick={clearFilters}
            className="focus-ring flex shrink-0 items-center gap-2 rounded-[var(--r-sm)] text-[length:var(--t-subtitle)] font-semibold tracking-[-0.05em]"
            aria-description="Library index, reset filters" title="Reset library filters"
          >
            <BrandMark />
            <span>{section === 'all' ? 'Studio' : 'EazyUI'}</span>
          </button>
          <div className="catalog-filters scrollbar-hide">
            <SegmentedControl<SectionFilter>
              ariaLabel="Filter by library section"
              value={section}
              mono={false}
              onChange={(next) => {
                setSection(next);
                if (next !== 'components') setCategory('all');
              }}
              options={SECTION_FILTER_OPTIONS}
            />
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleForcedReducedMotion}
              aria-pressed={forcedReducedMotion}
              aria-label="Reduce motion"
              title="Reduce motion"
              className="btn-quiet shrink-0 aria-pressed:!bg-[var(--accent-tint)] aria-pressed:!text-[var(--accent-ink)]"
            >
              <Waveform size={18} />
            </button>
            <button type="button" onClick={onOpenPalette} aria-label="Open command palette" title="Command palette (⌘ K)" className="btn-quiet shrink-0">
              <Command size={18} />
            </button>
            <button type="button" onClick={toggleTheme} aria-label={themeActionLabel} title={themeActionLabel} className="btn-quiet shrink-0">
              {resolvedTheme === 'dark' ? <Sun size={19} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>

      <main className="catalog-width pb-12">
        <div className="catalog-heading" data-cover={section === 'all' || undefined}>
          {section === 'all' && <div className="catalog-cover" aria-hidden="true">EazyUI</div>}
          <div className="catalog-search">
            <MagnifyingGlass size={16} className="shrink-0" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={section === 'all' ? 'Search the library' : 'Search'}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                if (event.key === 'Enter' && query.trim() && firstResult) {
                  event.preventDefault();
                  openCard(firstResult.section, firstResult.id);
                }
              }}
              aria-label="Search the library"
              className="h-full min-w-0 flex-1 text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)] [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className="focus-ring grid size-6 shrink-0 place-items-center rounded-[var(--r-xs)] hover:text-[var(--ink-1)]"
              >
                <X size={12} weight="bold" />
              </button>
            ) : (
              <kbd className="kbd shrink-0" aria-hidden="true">/</kbd>
            )}
          </div>
          <div className="catalog-intro">
            <h1 className="flex items-center gap-3 text-[length:var(--t-title)] font-semibold leading-tight tracking-[-0.045em] sm:text-[length:var(--t-display)]">
              {section !== 'all' ? SECTION_LABELS[section] : query.trim() ? 'Results' : 'Components'}
              <span aria-hidden="true" className="catalog-count">{section === 'all' && !query.trim() ? LIBRARY_SECTION_COUNTS.components : visibleCount}</span>
            </h1>
            <span role="status" className="sr-only">
              {String(visibleCount).padStart(2, '0')} / {LIBRARY_TOTAL} items{filtersActive ? ' · filtered' : ''}
            </span>
            <div className="flex items-center gap-2">
              {showCategoryFilter && (
                <label className="catalog-select">
                  <Funnel size={15} aria-hidden="true" />
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    aria-label="Filter by component category"
                  >
                    <option value="all">All categories</option>
                    {COMPONENT_CATEGORY_ORDER.map((categoryId) => (
                      <option key={categoryId} value={categoryId}>{CATEGORY_LABELS[categoryId]}</option>
                    ))}
                  </select>
                  <CaretDown size={12} aria-hidden="true" />
                </label>
              )}
              {sections.length > 1 && (
                <label className="catalog-select catalog-jump">
                  <ListDashes size={17} aria-hidden="true" />
                  <select
                    aria-label="Jump to section"
                    value=""
                    onChange={(event) => jumpToSection(event.target.value)}
                  >
                    <option value="" disabled>Jump to</option>
                    {sections.map(item => item.titled ? (
                      <optgroup key={item.section} label={SECTION_LABELS[item.section]}>
                        {item.groups.map(group => (
                          <option key={group.id} value={group.id}>
                            {group.label} ({group.entries.length})
                          </option>
                        ))}
                      </optgroup>
                    ) : (
                      <option value={item.section} key={item.section}>
                        {SECTION_LABELS[item.section]} ({item.entries.length})
                      </option>
                    ))}
                  </select>
                  <CaretDown size={12} aria-hidden="true" />
                </label>
              )}
            </div>
          </div>
        </div>
        {sections.length > 0 ? (
          <div className="catalog-sections" data-searching={section === 'all' && query.trim() ? true : undefined}>
            {sections.map(item => (
              <SectionBlock key={item.section} {...item} onOpen={openCard} />
            ))}
          </div>
        ) : (
          <div className="well flex min-h-[280px] flex-col items-center justify-center gap-4 rounded-[var(--r-lg)] px-6 text-center">
            <p className="text-[length:var(--t-subtitle)] font-medium text-[var(--ink-1)] [overflow-wrap:anywhere]">
              No items match “{query.trim()}”
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="btn focus-ring !h-8"
            >
              Clear filters
            </button>
          </div>
        )}

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-5 text-[length:var(--t-meta)] text-[var(--ink-4)]">
          <p>eazy-ui · {LIBRARY_TOTAL} library items</p>
          <p className="hidden sm:block">/ Search　 ⌘ K Commands　 Esc Clear</p>
        </footer>
      </main>
    </div>
  );
}
