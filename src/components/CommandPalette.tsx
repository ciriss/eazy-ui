import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ArrowElbowLeft, CaretRight, MagnifyingGlass, X } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { usePointerMovedGuard } from '../hooks/useTactilePhysics';

export interface PaletteCommand {
  id: string;
  label: string;
  group: string;
  hint?: string;
  shortcut?: string;
  keywords?: string;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  commands?: PaletteCommand[];
  onRun?: (command: PaletteCommand) => void;
  placeholder?: string;
  className?: string;
}

export const DEFAULT_COMMANDS: PaletteCommand[] = [
  { id: 'go-prompt-box', label: 'PromptBox', group: 'Input', keywords: 'prompt input' },
  { id: 'go-thinking-trace', label: 'ThinkingTrace', group: 'Input', keywords: 'thinking loading progress' },
  { id: 'go-chat-stream', label: 'ChatStream', group: 'Input', keywords: 'chat messages' },
  { id: 'go-squircle-reel-card', label: 'SquircleReelCard', group: 'Media', keywords: 'card reel video' },
  { id: 'go-filmstrip-scrubber', label: 'FilmstripScrubber', group: 'Media', keywords: 'timeline scrub' },
  { id: 'go-stage-capsule', label: 'StageCapsule', group: 'Media', keywords: 'controls transport' },
  { id: 'go-trace-sidebar', label: 'TraceSidebar', group: 'Shell', keywords: 'nav sidebar' },
  { id: 'go-command-palette', label: 'CommandPalette', group: 'Shell', keywords: 'cmdk search' },
  { id: 'go-tactile-button', label: 'TactileButton', group: 'Controls', keywords: 'button icon cta' },
  { id: 'go-segmented-control', label: 'SegmentedControl', group: 'Controls', keywords: 'segmented tabs radio' },
  { id: 'go-precision-slider', label: 'PrecisionSlider', group: 'Controls', keywords: 'slider dial range' },
  { id: 'go-switch-field', label: 'SwitchField', group: 'Controls', keywords: 'switch toggle input field kbd theme dark light mode dither' },
  { id: 'go-action-popover', label: 'ActionPopover', group: 'Controls', keywords: 'popover menu dialog modal' },
  { id: 'go-undo-toast', label: 'UndoToast', group: 'Controls', keywords: 'toast undo snackbar' },
  { id: 'go-render-pipeline-bar', label: 'RenderPipelineBar', group: 'Studio', keywords: 'render progress pipeline' },
  { id: 'go-taste-dna-card', label: 'TasteDnaCard', group: 'Studio', keywords: 'taste dna style palette lock' },
  { id: 'go-revision-stack', label: 'RevisionStack', group: 'Studio', keywords: 'revision history version restore' },
  { id: 'go-contact-sheet', label: 'ContactSheet', group: 'Studio', keywords: 'contact sheet keyframes safezone' },
  { id: 'go-before-after-curtain', label: 'BeforeAfterCurtain', group: 'Studio', keywords: 'before after compare split' },
  { id: 'go-audio-track-chip', label: 'AudioTrackChip', group: 'Studio', keywords: 'audio bgm waveform bpm' },
  { id: 'go-export-sheet', label: 'ExportSheet', group: 'Studio', keywords: 'export share download embed' },
  { id: 'go-recovery-state', label: 'RecoveryState', group: 'Studio', keywords: 'empty error recovery offline' },
  { id: 'go-text-field', label: 'TextField', group: 'Essentials', keywords: 'input form text validation' },
  { id: 'go-select-field', label: 'SelectField', group: 'Essentials', keywords: 'select dropdown native option form' },
  { id: 'go-selection-controls', label: 'Checkbox & RadioGroup', group: 'Essentials', keywords: 'checkbox radio selection form' },
  { id: 'go-tabs', label: 'Tabs', group: 'Essentials', keywords: 'tabs tablist navigation panels' },
  { id: 'go-tooltip', label: 'Tooltip', group: 'Essentials', keywords: 'tooltip hover focus portal hint' },
  { id: 'go-accordion', label: 'Accordion', group: 'Essentials', keywords: 'accordion disclosure collapse faq' },
  { id: 'go-data-table', label: 'DataTable', group: 'Essentials', keywords: 'table data sort select rows' },
  { id: 'go-pagination', label: 'Pagination', group: 'Essentials', keywords: 'pagination pages next previous' },
  { id: 'go-inline-alert', label: 'InlineAlert', group: 'Essentials', keywords: 'alert banner notification success warning error' },
  { id: 'go-progress', label: 'ProgressBar & ProgressCircle', group: 'Essentials', keywords: 'progress loading meter circle' },
  { id: 'view-stage', label: 'Stage view', group: 'View' },
  { id: 'view-spec', label: 'Spec view', group: 'View' },
  { id: 'view-composed', label: 'Compose view', group: 'View', shortcut: '\\' },
  { id: 'toggle-motion', label: 'Reduced motion', group: 'Actions' },
  { id: 'copy-link', label: 'Copy link', group: 'Actions' },
];

/** Subsequence match: "sqrc" → "SquircleReelCard". Returns null on no match. */
function subsequenceScore(query: string, target: string): number | null {
  if (!query) return 0;
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  let qi = 0;
  let score = 0;
  let lastIndex = -1;
  for (let ti = 0; ti < t.length && qi < q.length; ti += 1) {
    if (t[ti] === q[qi]) {
      score += lastIndex === ti - 1 ? 3 : 1;
      lastIndex = ti;
      qi += 1;
    }
  }
  if (qi < q.length) return null;
  return score + Math.max(0, 12 - (lastIndex + 1) * 0.1);
}

export function CommandPalette({
  open,
  onClose,
  commands = DEFAULT_COMMANDS,
  onRun,
  placeholder = 'Search…',
  className = '',
}: CommandPaletteProps) {
  const reducedMotion = useStudioReducedMotion();
  const inputId = useId();
  const highlightLayoutId = `${inputId}-active-row`;
  const pointerMovedGuard = usePointerMovedGuard(2);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const listboxId = `${inputId}-listbox`;

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return commands;
    const matches = commands.flatMap(command => {
      const label = command.label.toLowerCase();
      if (label.includes(term)) return [{ command, rank: label.startsWith(term) ? 2 : 1 }];
      return [command.hint, command.group].some(field => field?.toLowerCase() === term)
        ? [{ command, rank: 0 }] : [];
    });
    if (matches.length) return matches.sort((a, b) => b.rank - a.rank).map(entry => entry.command);

    const related = commands.filter(command =>
      [command.hint, command.keywords, command.group].some(field => field?.toLowerCase().includes(term)),
    );
    if (related.length) return related;

    // Allow abbreviations in names without stitching letters across descriptions.
    const short = term.replace(/[\s_-]+/g, '');
    if (!short) return [];
    return commands.flatMap(command => {
      const score = subsequenceScore(short, command.label);
      return score === null ? [] : [{ command, score }];
    }).sort((a, b) => b.score - a.score).map(entry => entry.command);
  }, [commands, query]);

  const groups = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, PaletteCommand[]>();
    results.forEach((command) => {
      if (!map.has(command.group)) {
        map.set(command.group, []);
        order.push(command.group);
      }
      map.get(command.group)!.push(command);
    });
    return order.map((group) => ({ group, items: map.get(group)! }));
  }, [results]);

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const activeOptionId = flat[activeIndex] ? `${inputId}-opt-${activeIndex}` : undefined;

  // Open-state ownership: move focus in, make everything outside the portal
  // overlay inert, keep Tab inside, and return focus to the trigger on close.
  useEffect(() => {
    if (!open) return undefined;

    previouslyFocused.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    pointerMovedGuard.reset();
    setQuery('');
    setActiveIndex(0);
    // Focus the combobox before the page behind it is marked aria-hidden: Chrome
    // refuses to hide a subtree that still contains the focused element.
    inputRef.current?.focus();

    const overlay = overlayRef.current;
    const background = Array.from(document.body.children).filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && element !== overlay && !overlay?.contains(element),
    );
    const savedBackground = background.map((element) => ({
      element,
      inert: element.hasAttribute('inert'),
      ariaHidden: element.getAttribute('aria-hidden'),
    }));
    for (const entry of savedBackground) {
      entry.element.setAttribute('inert', '');
      entry.element.setAttribute('aria-hidden', 'true');
    }

    const focusables = (): HTMLElement[] => {
      const root = overlayRef.current;
      if (!root) return [];
      return Array.from(
        root.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]',
        ),
      ).filter(
        (element) =>
          element.tabIndex >= 0 &&
          !element.hasAttribute('disabled') &&
          element.offsetParent !== null,
      );
    };

    const onTrapKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const root = overlayRef.current;
      if (!root) return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !root.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onTrapKeyDown, true);

    return () => {
      document.removeEventListener('keydown', onTrapKeyDown, true);
      for (const entry of savedBackground) {
        if (entry.inert) entry.element.setAttribute('inert', '');
        else entry.element.removeAttribute('inert');
        if (entry.ariaHidden === null) entry.element.removeAttribute('aria-hidden');
        else entry.element.setAttribute('aria-hidden', entry.ariaHidden);
      }
      const previous = previouslyFocused.current;
      if (previous && document.contains(previous)) {
        previous.focus?.();
      }
    };
  }, [open, pointerMovedGuard]);

  useEffect(() => {
    setActiveIndex((prev) => Math.min(prev, Math.max(0, flat.length - 1)));
  }, [flat.length]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const node = list.querySelector<HTMLElement>(`[data-palette-index="${activeIndex}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const run = (command: PaletteCommand) => {
    onRun?.(command);
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown' || (e.key === 'n' && e.ctrlKey)) {
      e.preventDefault();
      setActiveIndex((prev) => (flat.length === 0 ? 0 : (prev + 1) % flat.length));
      return;
    }
    if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey)) {
      e.preventDefault();
      setActiveIndex((prev) => (flat.length === 0 ? 0 : (prev - 1 + flat.length) % flat.length));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const target = flat[activeIndex];
      if (target) run(target);
    }
  };

  let runningIndex = -1;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          ref={overlayRef}
          className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[12vh] sm:pt-[16vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[6px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            onKeyDown={(e) => {
              if (!e.defaultPrevented && !e.nativeEvent.isComposing && e.keyCode !== 229 && e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.23, 1, 0.32, 1] }}
            className={`relative flex w-full max-w-[600px] flex-col overflow-hidden rounded-[var(--r-lg)] bg-[var(--bg-panel)] p-2 shadow-[var(--rim-full),var(--shadow-3)] ${className}`}
          >
            {/* Search field */}
            <div className="flex items-center gap-3 border-b border-[var(--line)] px-3">
              <MagnifyingGlass size={20} className="shrink-0 text-[var(--accent-ink)]" />
              <label htmlFor={inputId} className="sr-only">
                Search studio commands
              </label>
              <input
                ref={inputRef}
                id={inputId}
                role="combobox"
                aria-expanded={true}
                aria-controls={listboxId}
                aria-activedescendant={activeOptionId}
                aria-autocomplete="list"
                aria-haspopup="listbox"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onKeyDown}
                placeholder={placeholder}
                autoComplete="off"
                spellCheck={false}
                className="h-[52px] min-w-0 flex-1 bg-transparent text-[length:var(--t-body)] text-[var(--ink-1)] placeholder:text-[var(--ink-4)] focus:outline-none"
              />
              <AnimatePresence initial={false}>
                {query.length > 0 && (
                  <motion.button
                    key="clear-query"
                    type="button"
                    initial={reducedMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.72 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.72 }}
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 540, damping: 28 }
                    }
                    onMouseDown={(e) => {
                      e.preventDefault();
                    }}
                    onClick={() => {
                      setQuery('');
                      setActiveIndex(0);
                      inputRef.current?.focus();
                    }}
                    aria-label="Clear search query"
                    title="Clear search query"
                    className="tactile-press focus-ring relative flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--r-xs)] pointer-coarse:after:absolute pointer-coarse:after:-inset-2.5 bg-[var(--bg-raised)] text-[var(--ink-3)] shadow-[var(--rim-top)] transition-colors hover:text-[var(--ink-1)]"
                  >
                    <X size={11} weight="bold" />
                  </motion.button>
                )}
              </AnimatePresence>
              <span className="kbd shrink-0 pointer-coarse:!hidden">Esc</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close command palette"
                className="focus-ring hidden min-h-11 shrink-0 items-center px-1 text-[length:var(--t-small)] text-[var(--accent-ink)] pointer-coarse:inline-flex"
              >
                Cancel
              </button>
            </div>

            <LayoutGroup id={inputId}>
              <motion.div
                ref={listRef}
                id={listboxId}
                layoutScroll
                role="listbox"
                aria-label="Matching commands"
                className="mt-2 max-h-[360px] overflow-y-auto overscroll-contain"
              >
                {flat.length === 0 ? (
                  <div className="px-3 py-10 text-center text-[length:var(--t-small)] text-[var(--ink-4)]">
                    No results
                  </div>
                ) : (
                  groups.map((group, groupIdx) => (
                    <div
                      key={group.group}
                      role="group"
                      aria-label={group.group}
                      className={groupIdx > 0 ? 'mt-3' : ''}
                    >
                      <div
                        className="px-3 py-2 text-[length:var(--t-meta)] font-medium text-[var(--ink-4)]"
                      >
                        {group.group}
                      </div>
                      {group.items.map((command) => {
                        runningIndex += 1;
                        const index = runningIndex;
                        const isActive = index === activeIndex;
                        return (
                          <button
                            key={command.id}
                            id={`${inputId}-opt-${index}`}
                            type="button"
                            data-palette-index={index}
                            role="option"
                            tabIndex={-1}
                            aria-selected={isActive}
                            onMouseMove={(e) => {
                              if (!pointerMovedGuard(e)) return;
                              if (activeIndex !== index) setActiveIndex(index);
                            }}
                            onClick={() => run(command)}
                            className={`tactile-press relative flex w-full items-center justify-between gap-3 rounded-[var(--r-sm)] px-3 py-2.5 pointer-coarse:min-h-11 text-left transition-colors duration-[var(--dur-fast)] ${
                              isActive
                                ? 'text-[var(--ink-1)]'
                                : 'text-[var(--ink-2)] hover:bg-[var(--bg-surface)]/55'
                            }`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId={highlightLayoutId}
                                aria-hidden="true"
                                transition={
                                  reducedMotion
                                    ? { duration: 0 }
                                    : { type: 'spring', stiffness: 520, damping: 38 }
                                }
                                className="pointer-events-none absolute inset-0 z-0 rounded-[var(--r-sm)] bg-[var(--accent-tint)]"
                              />
                            )}
                            <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                              {isActive ? (
                                <ArrowElbowLeft size={15} weight="bold" aria-hidden="true" className="shrink-0 text-[var(--accent-ink)]" />
                              ) : (
                                <CaretRight size={15} aria-hidden="true" className="shrink-0 text-[var(--ink-4)]" />
                              )}
                              <span className="truncate text-[length:var(--t-small)]">
                                {command.label}
                              </span>
                              {command.hint && (
                                <span className="hidden truncate text-[length:var(--t-meta)] text-[var(--ink-4)] sm:inline">
                                  {command.hint}
                                </span>
                              )}
                            </span>
                            {command.shortcut && (
                              <span className="kbd relative z-10 shrink-0 pointer-coarse:!hidden">
                                {command.shortcut}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </motion.div>
            </LayoutGroup>

            <div className="mt-2 flex items-center justify-between border-t border-[var(--line)] pointer-coarse:hidden px-2.5 pt-2.5 pb-1 text-[length:var(--t-micro)] text-[var(--ink-4)]">
              <span className="flex items-center gap-1.5">
                <span className="kbd">↑↓</span> Move
                <span className="kbd">↵</span> Open
              </span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>
                {flat.length}
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
