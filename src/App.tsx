import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, CaretUpDown, Command, List, Moon, Sun, Waveform } from '@phosphor-icons/react';
import {
  MotionPreferenceProvider,
  useMotionPreference,
  useStudioReducedMotion,
} from './context/MotionPreferenceContext';
import { useTheme } from './context/ThemeContext';
import { STUDIO_PRIMITIVES } from './data/primitives';
import {
  LIBRARY_SECTION_COUNTS,
  LIBRARY_TOTAL,
  SECTION_LABELS,
  entriesForSection,
  findLibraryEntry,
  isSectionItemId,
} from './data/library';
import { CommandPalette, type PaletteCommand } from './components/CommandPalette';
import { ComposedShowcase } from './components/ComposedShowcase';
import { ForcedState } from './context/ForcedStateContext';
import { StageCapsule } from './components/StageCapsule';
import { writeToClipboard } from './utils/clipboard';
import { PrimitiveStage } from './studio/PrimitiveStage';
import { LibraryStage } from './studio/LibraryStage';
import { BrandMark } from './studio/BrandMark';
import { LibraryIndex } from './studio/LibraryIndex';
import { LibraryRail } from './studio/LibraryRail';
import { SECTION_ICONS } from './studio/section-icons';
import { SpecDetail } from './studio/SpecDetail';
import type { LibrarySection, SectionItemId } from './types/library';
import {
  STATE_OPTIONS,
  type AspectRatioMode,
  type InteractiveState,
  type PrimitiveId,
  type StudioViewMode,
} from './types/studio';

type RouteView = 'library' | 'stage' | 'spec' | 'composed';

interface StudioRoute {
  view: RouteView;
  section: LibrarySection;
  itemId: string | null;
}

/**
 * The Studio state preset bar is derived from the typed STATE_OPTIONS record so
 * the toolbar can never drift out of sync with the InteractiveState union.
 */
const STATE_CONTROLS: Array<{ id: InteractiveState; label: string }> = (
  Object.keys(STATE_OPTIONS) as InteractiveState[]
).map((id) => ({ id, label: STATE_OPTIONS[id] }));

const LIBRARY_SECTIONS: LibrarySection[] = [
  'components',
  'screens',
  'blocks',
  'illustrations',
  'motion',
];

function isPrimitiveId(value: string | null): value is PrimitiveId {
  return !!value && STUDIO_PRIMITIVES.some((primitive) => primitive.id === value);
}

function firstItemId(section: LibrarySection): string | null {
  return entriesForSection(section)[0]?.id ?? null;
}

function routeHash(route: StudioRoute): string {
  if (route.view === 'library' || !route.itemId) return '#view=library';
  return `#section=${route.section}&item=${route.itemId}&view=${route.view}`;
}

/** Parse the hash into a validated route; unknown ids fall back to the index. */
function readRoute(): StudioRoute {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const sectionParam = params.get('section');
  const legacyComponent = params.get('component');
  const itemParam = params.get('item') ?? legacyComponent;
  const viewParam = params.get('view');
  const section: LibrarySection =
    sectionParam && (LIBRARY_SECTIONS as string[]).includes(sectionParam)
      ? (sectionParam as LibrarySection)
      : 'components';
  const fallback: StudioRoute = { view: 'library', section, itemId: null };

  if (viewParam === 'library') return fallback;

  if (legacyComponent && isPrimitiveId(legacyComponent)) {
    const view: RouteView =
      viewParam === 'spec' || viewParam === 'composed' ? viewParam : 'stage';
    return { view, section: 'components', itemId: legacyComponent };
  }
  if (!itemParam) return fallback;
  const valid =
    section === 'components' ? isPrimitiveId(itemParam) : isSectionItemId(section, itemParam);
  if (!valid) return fallback;
  const view: RouteView =
    viewParam === 'spec'
      ? 'spec'
      : viewParam === 'composed' && section === 'components'
        ? 'composed'
        : 'stage';
  return { view, section, itemId: itemParam };
}

function StudioShell() {
  const { forcedReducedMotion, onToggleForcedReducedMotion } = useMotionPreference();
  const { resolvedTheme, toggleTheme } = useTheme();
  const reducedMotion = useStudioReducedMotion();
  const themeActionLabel =
    resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  const [route, setRoute] = useState(readRoute);
  const catalogRef = useRef<{ hash: string; state: unknown } | null>(null);
  const routeRef = useRef(route);
  routeRef.current = route;
  const [forcedState, setForcedState] = useState<InteractiveState>('default');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('16:9');
  const [stagePlaying, setStagePlaying] = useState(false);
  const [isExpandedStage, setIsExpandedStage] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sectionMenuOpen, setSectionMenuOpen] = useState(false);
  const [libraryNonce, setLibraryNonce] = useState(0);
  const [stateAnnouncement, setStateAnnouncement] = useState('');
  const [actionAnnouncement, setActionAnnouncement] = useState('');
  const lastAnnouncedStateRef = useRef<InteractiveState | null>(null);

  const hamburgerRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const sectionMenuRef = useRef<HTMLDivElement | null>(null);
  const sectionTriggerRef = useRef<HTMLButtonElement | null>(null);
  const sectionMenuItemsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);


  const isComponent = route.section === 'components';
  const componentId = isComponent ? (route.itemId as PrimitiveId | null) : null;
  const currentEntry = route.itemId ? findLibraryEntry(route.section, route.itemId) : undefined;
  const sectionEntries = useMemo(() => entriesForSection(route.section), [route.section]);
  const activeIndex = route.itemId
    ? sectionEntries.findIndex((entry) => entry.id === route.itemId)
    : -1;

  const navigate = useCallback(
    (next: StudioRoute | ((previous: StudioRoute) => StudioRoute)) => {
      const resolved = typeof next === 'function' ? next(routeRef.current) : next;
      if (routeRef.current.view === 'library') {
        catalogRef.current = { hash: window.location.hash, state: window.history.state };
      }
      routeRef.current = resolved;
      const catalog = resolved.view === 'library' ? catalogRef.current : null;
      const nextHash = catalog?.hash ?? routeHash(resolved);
      // Commit user history before child effects can canonicalize the new URL.
      // pushState does not fire hashchange, so React state is updated explicitly.
      if (window.location.hash !== nextHash) {
        window.history.pushState(catalog?.state ?? null, '', nextHash);
      }
      setRoute(resolved);
    },
    [],
  );

  const openItem = useCallback((section: LibrarySection, id: string) => {
    navigate({ view: 'stage', section, itemId: id });
    setMobileDrawerOpen(false);
  }, [navigate]);

  const openLibrary = useCallback(() => {
    navigate((previous) => ({ view: 'library', section: previous.section, itemId: null }));
    setMobileDrawerOpen(false);
  }, [navigate]);

  const selectSection = useCallback((section: LibrarySection) => {
    const first = firstItemId(section);
    navigate({ view: first ? 'stage' : 'library', section, itemId: first });
    setMobileDrawerOpen(false);
  }, [navigate]);

  const selectItem = useCallback((id: string) => {
    navigate((previous) => ({ ...previous, view: 'stage', itemId: id }));
    setMobileDrawerOpen(false);
  }, [navigate]);

  const setView = useCallback((view: RouteView) => {
    navigate((previous) => ({ ...previous, view }));
  }, [navigate]);

  // The breadcrumb section switch is a real menu: one trigger, roving focus
  // inside, Escape returns to the trigger, outside pointer closes it.
  const activeSectionIndex = LIBRARY_SECTIONS.indexOf(route.section);

  const openSectionMenu = useCallback(
    (index = activeSectionIndex) => {
      setSectionMenuOpen(true);
      window.requestAnimationFrame(() => {
        sectionMenuItemsRef.current[Math.max(0, index)]?.focus();
      });
    },
    [activeSectionIndex],
  );

  const closeSectionMenu = useCallback((restoreFocus: boolean) => {
    setSectionMenuOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => sectionTriggerRef.current?.focus());
    }
  }, []);

  const handleSectionMenuKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeSectionMenu(true);
        return;
      }
      if (event.key === 'Tab') {
        setSectionMenuOpen(false);
        return;
      }
      if (
        event.key !== 'ArrowDown' &&
        event.key !== 'ArrowUp' &&
        event.key !== 'Home' &&
        event.key !== 'End'
      ) {
        return;
      }
      event.preventDefault();
      const items = sectionMenuItemsRef.current.filter(
        (element): element is HTMLButtonElement => element !== null,
      );
      if (items.length === 0) return;
      const current = items.findIndex((element) => element === document.activeElement);
      let next = 0;
      if (event.key === 'ArrowDown') next = (current + 1) % items.length;
      else if (event.key === 'ArrowUp') next = (current - 1 + items.length) % items.length;
      else if (event.key === 'End') next = items.length - 1;
      items[next]?.focus();
    },
    [closeSectionMenu],
  );

  const cycleItem = useCallback(
    (delta: 1 | -1) => {
      if (activeIndex === -1 || sectionEntries.length === 0) return;
      const next =
        sectionEntries[(activeIndex + delta + sectionEntries.length) % sectionEntries.length];
      navigate((previous) => ({ ...previous, view: 'stage', itemId: next.id }));
    },
    [activeIndex, navigate, sectionEntries],
  );

  // This effect only canonicalizes initial/legacy URLs. User navigation writes
  // history in navigate(); back/forward never creates a duplicate entry.
  useEffect(() => {
    if (route.view === 'library') return; // LibraryIndex owns the filter parameters.
    const next = routeHash(route);
    if (window.location.hash !== next) {
      window.history.replaceState(null, '', next);
    }
  }, [route]);

  // A shared link pasted into an already-open tab only fires hashchange.
  useEffect(() => {
    const onHashChange = () => {
      const next = readRoute();
      setRoute(next);
      // A bare #view=library entry is a fresh catalog visit: remount the index
      // so section, category and search filters start clean.
      if (next.view === 'library') setLibraryNonce((nonce) => nonce + 1);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Stage and spec switches start at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, left: 0 });
  }, [route.itemId, route.section, route.view]);

  useEffect(() => {
    if (route.view === 'library' || !currentEntry) {
      document.title = 'eazy-ui — Component Studio';
      return;
    }
    if (route.view === 'composed') {
      document.title = 'Compose — eazy-ui';
      return;
    }
    const suffix = route.view === 'spec' ? (isComponent ? ' Spec' : ' Notes') : '';
    document.title = `${currentEntry.name}${suffix} — eazy-ui`;
  }, [currentEntry, isComponent, route.view]);

  // ===== Mobile drawer: dialog focus management =====
  // Focus moves into the drawer on open (the active rail row first), Tab stays
  // inside, Escape closes and focus returns to the hamburger that opened it.
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const drawer = drawerRef.current;
    if (!drawer) return;
    const restoreTarget = hamburgerRef.current;

    const focusable = () =>
      Array.from(
        drawer.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);

    const activeRow = drawer.querySelector<HTMLElement>('[data-rail-active="true"]');
    const initialTarget = activeRow ?? focusable()[0] ?? drawer;
    window.requestAnimationFrame(() => initialTarget.focus());

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (drawer.closest('[inert]') || event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileDrawerOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (restoreTarget && document.contains(restoreTarget)) {
        window.requestAnimationFrame(() => restoreTarget.focus());
      }
    };
  }, [mobileDrawerOpen]);

  // Forced states are a preview, not a real interaction: announce the change so
  // keyboard and screen-reader users know which style they are inspecting.
  useEffect(() => {
    if (!isComponent || route.view !== 'stage') {
      lastAnnouncedStateRef.current = null;
      setStateAnnouncement('');
      return;
    }
    const previous = lastAnnouncedStateRef.current;
    lastAnnouncedStateRef.current = forcedState;
    if (previous === null || previous === forcedState) return;
    setStateAnnouncement(`State preview: ${STATE_OPTIONS[forcedState]}`);
  }, [forcedState, isComponent, route.view]);

  useEffect(() => {
    setStagePlaying(false);
    setIsExpandedStage(false);
  }, [route.itemId]);

  // The drawer only exists at mobile widths; grow past md and it closes so the
  // desktop shell is never left behind an inert background.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(min-width: 768px)');
    const onChange = () => {
      if (media.matches) setMobileDrawerOpen(false);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  // Opening the command palette dismisses the breadcrumb menu underneath it.
  useEffect(() => {
    if (paletteOpen) setSectionMenuOpen(false);
  }, [paletteOpen]);

  // Outside click closes the breadcrumb section menu.
  useEffect(() => {
    if (!sectionMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (sectionMenuRef.current?.contains(target)) return;
      setSectionMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [sectionMenuOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((previous) => !previous);
        return;
      }
      if (typing || paletteOpen || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'Escape' && !sectionMenuOpen && !mobileDrawerOpen) {
        setIsExpandedStage(false);
      } else if (event.key === ']') {
        event.preventDefault();
        cycleItem(1);
      } else if (event.key === '[') {
        event.preventDefault();
        cycleItem(-1);
      } else if (event.key === '\\' && isComponent && route.itemId) {
        event.preventDefault();
        setView('composed');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cycleItem, isComponent, mobileDrawerOpen, paletteOpen, route.itemId, sectionMenuOpen, setView]);

  const paletteCommands = useMemo<PaletteCommand[]>(() => {
    const entryCommands = (
      ['components', 'screens', 'blocks', 'illustrations', 'motion'] as LibrarySection[]
    ).flatMap((section) =>
      entriesForSection(section).map((entry) => ({
        id: `open::${section}::${entry.id}`,
        label: entry.name,
        group: SECTION_LABELS[section],
        hint: entry.category ?? undefined,
        keywords: `${entry.summary} ${entry.category ?? ''} ${SECTION_LABELS[section]}`,
      })),
    );
    const viewCommands: PaletteCommand[] = [
      { id: 'view-library', label: 'Library index', group: 'View' },
      ...(componentId
        ? [
            { id: 'view-stage', label: 'Stage view', group: 'View' },
            { id: 'view-spec', label: 'Spec view', group: 'View' },
            { id: 'view-composed', label: 'Compose view', group: 'View', shortcut: '\\' },
          ]
        : []),
      { id: 'toggle-theme', label: 'Toggle theme', group: 'Actions' },
      { id: 'toggle-motion', label: 'Reduced motion', group: 'Actions' },
      { id: 'copy-link', label: 'Copy link', group: 'Actions' },
    ];
    return [...entryCommands, ...viewCommands];
  }, [componentId]);

  const copyCurrentLink = useCallback(async () => {
    try {
      await writeToClipboard(window.location.href);
      setActionAnnouncement('Link copied.');
    } catch {
      setActionAnnouncement('Copy failed. Check clipboard permissions and try again.');
    }
  }, []);

  const handlePaletteRun = useCallback(
    (command: PaletteCommand) => {
      setMobileDrawerOpen(false);
      if (command.id.startsWith('open::')) {
        const [, section, id] = command.id.split('::');
        if ((LIBRARY_SECTIONS as string[]).includes(section) && id) {
          openItem(section as LibrarySection, id);
        }
        return;
      }
      const map: Record<string, () => void> = {
        'view-library': openLibrary,
        'view-stage': () => setView('stage'),
        'view-spec': () => setView('spec'),
        'view-composed': () => setView('composed'),
        'toggle-theme': toggleTheme,
        'toggle-motion': () => onToggleForcedReducedMotion?.(),
        'copy-link': () => void copyCurrentLink(),
      };
      map[command.id]?.();
    },
    [copyCurrentLink, onToggleForcedReducedMotion, openItem, openLibrary, setView, toggleTheme],
  );

  if (route.view === 'library') {
    return (
      <div
        data-reduced-motion={forcedReducedMotion ? 'true' : undefined}
        className="min-h-[100dvh] w-full bg-[var(--bg-shell)] text-[var(--ink-1)]"
      >
        <LibraryIndex
          key={libraryNonce}
          onOpenItem={openItem}
          onOpenPalette={() => setPaletteOpen(true)}
        />
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          commands={paletteCommands}
          onRun={handlePaletteRun}
          placeholder={`Search ${LIBRARY_TOTAL} library items`}
        />
        <span role="status" aria-live="polite" className="sr-only">
          {actionAnnouncement}
        </span>
      </div>
    );
  }

  const SectionIcon = SECTION_ICONS[route.section];
  const isComposed = route.view === 'composed';
  const isStageCapsuleSpecimen =
    componentId === 'stage-capsule' && route.view === 'stage' && !isComposed;
  const capsuleView: StudioViewMode =
    route.view === 'stage' ? 'stage' : route.view === 'spec' ? 'spec' : 'composed';
  const showDock = isComponent && !isStageCapsuleSpecimen;
  const showTransport = route.view === 'stage' && componentId === 'squircle-reel-card';
  const showRatio = isComposed || (route.view === 'stage' &&
    (showTransport || componentId === 'contact-sheet' || componentId === 'export-sheet'));

  return (
    <div
      data-reduced-motion={forcedReducedMotion ? 'true' : undefined}
      data-expanded={isExpandedStage || undefined}
      className="workbench flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--bg-shell)] text-[var(--ink-1)] md:flex-row"
    >
      {/* Mobile header */}
      <header
        inert={mobileDrawerOpen || undefined}
        aria-hidden={mobileDrawerOpen || undefined}
        className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--line)] px-3 md:hidden"
      >
        <button
          ref={hamburgerRef}
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-label="Open library navigation drawer, eazy-ui"
          aria-expanded={mobileDrawerOpen}
          aria-controls="studio-nav-drawer"
          className="focus-ring inline-flex h-11 min-w-0 items-center gap-2 rounded-[var(--r-sm)] px-2 text-[length:var(--t-small)] font-medium text-[var(--ink-1)] hover:bg-[var(--bg-surface)]"
        >
          <List size={17} weight="bold" className="mr-1 shrink-0" />
          <BrandMark />
          <span className="text-[length:var(--t-body)] font-semibold tracking-[-0.035em]">EazyUI</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeActionLabel}
            title={themeActionLabel}
            className="btn-quiet !size-11 !px-0"
          >
            {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette"
            className="btn-quiet !size-11 !px-0"
          >
            <Command size={15} />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div
            ref={drawerRef}
            id="studio-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Library navigation"
            tabIndex={-1}
            className="fixed inset-0 z-50 flex md:hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-[var(--scrim)] backdrop-blur-sm"
            />
            <motion.div
              initial={reducedMotion ? { opacity: 0 } : { x: -280 }}
              animate={reducedMotion ? { opacity: 1 } : { x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { x: -280 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="relative z-10 flex h-full w-[280px] flex-col bg-[var(--bg-shell)] p-2"
            >
              <LibraryRail
                section={route.section}
                activeId={route.itemId}
                onSelectSection={selectSection}
                onSelectItem={selectItem}
                onHome={openLibrary}
                onCloseDrawer={() => setMobileDrawerOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop rail */}
      <LibraryRail
        section={route.section}
        activeId={route.itemId}
        onSelectSection={selectSection}
        onSelectItem={selectItem}
        onHome={openLibrary}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      {/* Stage */}
      <main
        inert={mobileDrawerOpen || undefined}
        aria-hidden={mobileDrawerOpen || undefined}
        className="canvas-field relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-stage)] md:border-l md:border-[var(--line)]"
      >
        <div className="stage-topbar z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-2 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={openLibrary}
              aria-label="Back to the library index"
              className="stage-back btn-quiet focus-ring !size-8 shrink-0 !px-0"
            >
              <ArrowLeft size={17} />
            </button>
            <div ref={sectionMenuRef} className="relative flex min-w-0 items-center gap-2">
              <button
                ref={sectionTriggerRef}
                type="button"
                onClick={() => {
                  if (sectionMenuOpen) closeSectionMenu(false);
                  else openSectionMenu();
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    if (sectionMenuOpen) closeSectionMenu(false);
                    else openSectionMenu();
                  }
                }}
                aria-haspopup="menu"
                aria-expanded={sectionMenuOpen}
                aria-controls="studio-section-menu"
                aria-label={`Switch section, currently ${SECTION_LABELS[route.section]}`}
                className="focus-ring flex min-h-8 shrink-0 items-center gap-1 rounded-[var(--r-xs)] px-1.5 py-2 text-[length:var(--t-small)] leading-5 text-[var(--ink-3)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-1)]"
              >
                <SectionIcon size={16} aria-hidden="true" className="min-[369px]:hidden" />
                <span className="max-[369px]:hidden">{SECTION_LABELS[route.section]}</span>
                <CaretUpDown
                  size={12}
                  weight="bold"
                  aria-hidden="true"
                  className={`text-[var(--ink-4)] transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] ${
                    sectionMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {sectionMenuOpen && (
                <div
                  id="studio-section-menu"
                  role="menu"
                  aria-label="Switch library section"
                  onKeyDown={handleSectionMenuKeyDown}
                  className="absolute left-0 top-full z-40 mt-1.5 flex w-[204px] flex-col gap-0.5 rounded-[var(--r-sm)] border border-[var(--line)] bg-[var(--bg-panel)] p-1 shadow-[var(--shadow-popover),var(--rim-full)]"
                >
                  {LIBRARY_SECTIONS.map((sectionId, index) => {
                    const isCurrent = sectionId === route.section;
                    const count = LIBRARY_SECTION_COUNTS[sectionId];
                    return (
                      <button
                        key={sectionId}
                        ref={(element) => {
                          sectionMenuItemsRef.current[index] = element;
                        }}
                        type="button"
                        role="menuitem"
                        aria-current={isCurrent ? 'true' : undefined}
                        onClick={() => {
                          selectSection(sectionId);
                          closeSectionMenu(true);
                        }}
                        className={`tactile-press focus-ring relative flex w-full items-center justify-between gap-3 rounded-[var(--r-xs)] px-2 py-1.5 text-left text-[length:var(--t-small)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                          isCurrent
                            ? 'bg-[var(--bg-surface)] text-[var(--ink-1)]'
                            : 'text-[var(--ink-3)] hover:bg-[var(--bg-panel)] hover:text-[var(--ink-1)]'
                        }`}
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {isCurrent && (
                            <span
                              aria-hidden="true"
                              className="h-3 w-[2px] shrink-0 rounded-[1px] bg-[var(--accent)]"
                            />
                          )}
                          <span className="truncate">{SECTION_LABELS[sectionId]}</span>
                        </span>
                        <span aria-hidden="true" className="shrink-0 tabular-nums text-[var(--ink-4)]">
                          {String(count).padStart(2, '0')}
                        </span>
                        <span className="sr-only">{count} items</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <span className="text-[var(--ink-4)]" aria-hidden="true">/</span>
            <h1 className="truncate text-[length:var(--t-body)] font-semibold tracking-[-0.025em] text-[var(--ink-1)]">
              {isComposed ? 'Compose' : (currentEntry?.name ?? 'Library')}
            </h1>
          </div>

          <div className="stage-tools flex min-w-0 items-center gap-3">
            {isComponent && route.view === 'stage' && (
              <div
                role="group"
                aria-label="Component interactive state preset"
                className="seg state-options"
              >
                {STATE_CONTROLS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setForcedState(option.id)}
                    aria-pressed={forcedState === option.id}
                    className="seg-item"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}

            {!isComponent && (
              <div role="group" aria-label="Item view" className="seg shrink-0">
                <button
                  type="button"
                  onClick={() => setView('stage')}
                  aria-pressed={route.view === 'stage'}
                  className="seg-item"
                >
                  Stage
                </button>
                <button
                  type="button"
                  onClick={() => setView('spec')}
                  aria-pressed={route.view === 'spec'}
                  className="seg-item"
                >
                  Notes
                </button>
              </div>
            )}

            <div className="hidden shrink-0 items-center gap-1 md:flex">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Open command palette"
                className="btn-quiet shrink-0 !h-8 !gap-1.5 !px-2"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <Command size={15} />
                <span className="text-[length:var(--t-micro)]">K</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={themeActionLabel}
                title={themeActionLabel}
                className="btn-quiet shrink-0 !h-8 !w-8 !px-0"
              >
                {resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </button>
              <button
                type="button"
                onClick={() => onToggleForcedReducedMotion?.()}
                aria-pressed={forcedReducedMotion}
                aria-label="Simulate prefers-reduced-motion"
                title="Reduce motion"
                className={`btn-quiet shrink-0 !h-8 !px-2 ${
                  forcedReducedMotion ? '!bg-[var(--bg-raised)] !text-[var(--ink-1)]' : ''
                }`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <Waveform size={17} />
              </button>
            </div>
          </div>
        </div>

        {isComposed ? (
          <div className="min-h-0 flex-1">
            <ForcedState state={forcedState}>
              <ComposedShowcase
                aspectRatio={aspectRatio}
                onAspectRatioChange={setAspectRatio}
              />
            </ForcedState>
          </div>
        ) : route.view === 'spec' ? (
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-[var(--bg-stage)]">
            {currentEntry && <SpecDetail key={currentEntry.id} section={route.section} itemId={currentEntry.id} />}
          </div>
        ) : (
          <div
            ref={scrollRef}
            data-stage-component={route.itemId ?? undefined}
            className="relative flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-6 sm:px-8"
          >
            {isComponent && componentId ? (
              <PrimitiveStage
                id={componentId}
                forcedState={forcedState}
                aspectRatio={aspectRatio}
                stagePlaying={stagePlaying}
                onTogglePlay={() => setStagePlaying((previous) => !previous)}
                viewMode={capsuleView}
                onViewModeChange={setView}
                isExpandedStage={isExpandedStage}
                onToggleExpandedStage={() => setIsExpandedStage((previous) => !previous)}
                onOpenPalette={() => setPaletteOpen(true)}
                onSelectPrimitive={(id: PrimitiveId) => openItem('components', id)}
              />
            ) : (
              currentEntry && (
                <LibraryStage
                  section={route.section as Exclude<LibrarySection, 'components'>}
                  id={currentEntry.id as SectionItemId}
                />
              )
            )}
          </div>
        )}

        {showDock && (
          <div className="dock-fade">
            <StageCapsule
              isPlaying={stagePlaying}
              onTogglePlay={showTransport ? () => setStagePlaying((previous) => !previous) : undefined}
              aspectRatio={aspectRatio}
              onAspectRatioChange={showRatio ? setAspectRatio : undefined}
              viewMode={capsuleView}
              onViewModeChange={setView}
              isExpandedStage={isExpandedStage}
              onToggleExpandedStage={() => setIsExpandedStage((previous) => !previous)}
            />
          </div>
        )}
      </main>

      <span role="status" aria-live="polite" className="sr-only">
        {stateAnnouncement}
      </span>
      <span role="status" aria-live="polite" className="sr-only">
        {actionAnnouncement}
      </span>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={paletteCommands}
        onRun={handlePaletteRun}
        placeholder={`Search ${LIBRARY_TOTAL} library items`}
      />
    </div>
  );
}

export function App() {
  const [forcedReducedMotion, setForcedReducedMotion] = useState(false);

  return (
    <MotionPreferenceProvider
      forcedReducedMotion={forcedReducedMotion}
      onToggleForcedReducedMotion={() => setForcedReducedMotion((previous) => !previous)}
    >
      <StudioShell />
    </MotionPreferenceProvider>
  );
}

export default App;
