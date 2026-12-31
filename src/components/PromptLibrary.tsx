import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { BookOpen, Check, Copy, MagnifyingGlass, X } from '@phosphor-icons/react';

import { writeToClipboard } from '../utils/clipboard';

export interface PromptVariable {
  /** One line explaining what belongs in the blank, read by the field. */
  description?: string;
  /** Prefilled value; a variable with a default counts as filled. */
  default?: string;
}

export interface PromptTemplate {
  id: string;
  title: string;
  /** Short grouping label, e.g. "Docs" or "Support". */
  category: string;
  /** One factual line about what the template produces. */
  description?: string;
  /** The prompt sentence with variables written as {name}. */
  body: string;
  variables?: Record<string, PromptVariable>;
}

export interface PromptLibraryProps {
  templates?: PromptTemplate[];
  title?: string;
  /** Controlled selected template id. */
  value?: string;
  /** Selected template id on first render when uncontrolled. */
  defaultValue?: string;
  onSelect?: (id: string) => void;
  /** Fires with the assembled prompt once every variable is filled. */
  onUse?: (prompt: string, template: PromptTemplate, values: Record<string, string>) => void;
  onCopy?: (prompt: string) => void;
  /** Forced state used by the Studio inspector; components also derive it from real interaction. */
  className?: string;
}

const DEMO_TEMPLATES: PromptTemplate[] = [
  {
    id: 'release-notes',
    title: 'Release notes',
    category: 'Docs',
    body: 'Write release notes for {project} between {from_version} and {to_version} for {audience}.',
    variables: {
      project: { default: 'sync service', description: 'The product or service being shipped.' },
      from_version: { default: 'v2.3.0', description: 'First release in the range.' },
      to_version: { default: 'v2.4.0', description: 'Last release in the range.' },
      audience: { default: 'support', description: 'Who reads the notes.' },
    },
  },
  {
    id: 'incident-summary',
    title: 'Incident summary',
    category: 'Ops',
    body: 'Summarize the {service} incident on {date} for {audience}, and list the follow-ups we still owe.',
    variables: {
      service: { default: 'ingest', description: 'The service that was affected.' },
      date: { description: 'Incident date, e.g. 14 Nov.' },
      audience: { default: 'the wider team', description: 'Who reads the summary.' },
    },
  },
  {
    id: 'migration-review',
    title: 'Migration review',
    category: 'Debug',
    body: 'Review this {language} migration for {risk} and list the steps to roll it back in {window}.',
    variables: {
      language: { default: 'Postgres SQL', description: 'Dialect of the migration.' },
      risk: { description: 'The failure you are most worried about.' },
      window: { default: 'under 5 minutes', description: 'Allowed rollback time.' },
    },
  },
  {
    id: 'thread-triage',
    title: 'Thread triage',
    category: 'Support',
    body: 'Classify this support thread into {queue} and draft a reply that {tone}.',
    variables: {
      queue: { default: 'billing', description: 'Queue or owner team.' },
      tone: { default: 'states the next step plainly', description: 'How the reply should sound.' },
    },
  },
];

const VARIABLE_TOKEN = /\{([a-zA-Z0-9_-]+)\}/g;
const ROW_HEIGHT = 55;

type BodyPart = { kind: 'text'; text: string } | { kind: 'var'; name: string };

function templateParts(body: string): BodyPart[] {
  const parts: BodyPart[] = [];
  let cursor = 0;
  for (const match of body.matchAll(VARIABLE_TOKEN)) {
    const start = match.index ?? 0;
    if (start > cursor) parts.push({ kind: 'text', text: body.slice(cursor, start) });
    parts.push({ kind: 'var', name: match[1] });
    cursor = start + match[0].length;
  }
  if (cursor < body.length) parts.push({ kind: 'text', text: body.slice(cursor) });
  return parts;
}

function variableNames(body: string): string[] {
  const seen = new Set<string>();
  for (const match of body.matchAll(VARIABLE_TOKEN)) seen.add(match[1]);
  return [...seen];
}

function assemble(template: PromptTemplate, values: Record<string, string>): string {
  return template.body.replace(VARIABLE_TOKEN, (match, name: string) => {
    const value = values[name]?.trim();
    return value && value.length > 0 ? value : match;
  });
}

function initialValues(templates: PromptTemplate[]): Record<string, Record<string, string>> {
  const map: Record<string, Record<string, string>> = {};
  for (const template of templates) {
    const values: Record<string, string> = {};
    for (const name of variableNames(template.body)) {
      values[name] = template.variables?.[name]?.default ?? '';
    }
    map[template.id] = values;
  }
  return map;
}

/**
 * Saved prompt templates as a two-pane instrument: a filtered index on the
 * left, and on the right the template as a sentence you type straight into.
 * Copy preserves blank variables. Use requires every variable to be filled.
 */
export function PromptLibrary({
  templates = DEMO_TEMPLATES,
  title = 'Prompt library',
  value,
  defaultValue,
  onSelect,
  onUse,
  onCopy,
  className = '',
}: PromptLibraryProps) {
  const forcedState = useForcedState();
  const reducedId = useId();
  const isDisabled = forcedState === 'disabled';
  const isForcedBusy = forcedState === 'loading';
  const forceHover = forcedState === 'hover';
  const forceFocus = forcedState === 'focus-visible';
  const forceActive = forcedState === 'active';

  const [query, setQuery] = useState('');
  const [internalSelected, setInternalSelected] = useState(
    () => defaultValue ?? templates[0]?.id ?? '',
  );
  const [valuesByTemplate, setValuesByTemplate] = useState(() => initialValues(templates));
  const [focusedVariable, setFocusedVariable] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [announcement, setAnnouncement] = useState('Prompt library ready.');

  const searchRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const selectedId = value ?? internalSelected;
  const selectedTemplate =
    templates.find((template) => template.id === selectedId) ?? templates[0];
  const selectedValues = selectedTemplate ? (valuesByTemplate[selectedTemplate.id] ?? {}) : {};

  const queryNormalized = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!queryNormalized) return templates;
    return templates.filter((template) =>
      `${template.title} ${template.category} ${template.description ?? ''} ${template.body}`
        .toLowerCase()
        .includes(queryNormalized),
    );
  }, [templates, queryNormalized]);

  const variableList = selectedTemplate ? variableNames(selectedTemplate.body) : [];
  const missing = variableList.filter((name) => (selectedValues[name] ?? '').trim().length === 0);
  const allFilled = missing.length === 0;
  const promptText = selectedTemplate
    ? assemble(selectedTemplate, selectedValues)
    : '';
  const tokenEstimate = Math.ceil(promptText.length / 4);
  const selectedIndex = Math.max(
    filtered.findIndex((template) => template.id === selectedTemplate?.id),
    0,
  );

  // Keep the selection inside the filtered list while the query narrows it.
  useEffect(() => {
    if (filtered.length === 0) return;
    if (filtered.some((template) => template.id === selectedId)) return;
    const next = filtered[0].id;
    if (value === undefined) setInternalSelected(next);
    onSelect?.(next);
  }, [filtered, selectedId, value, onSelect]);

  useEffect(() => {
    if (copyState === 'idle') return;
    const id = window.setTimeout(() => setCopyState('idle'), 1600);
    return () => window.clearTimeout(id);
  }, [copyState]);

  const choose = (id: string, focusRow = false) => {
    if (isDisabled) return;
    if (value === undefined) setInternalSelected(id);
    onSelect?.(id);
    setCopyState('idle');
    setFocusedVariable(null);
    if (focusRow) rowRefs.current[id]?.focus();
  };

  const setVariable = (name: string, next: string) => {
    if (!selectedTemplate) return;
    setCopyState('idle');
    setValuesByTemplate((current) => ({
      ...current,
      [selectedTemplate.id]: { ...current[selectedTemplate.id], [name]: next },
    }));
  };

  const focusFirstVariable = () => {
    const first = variableList[0];
    if (first) inputRefs.current[first]?.focus();
  };

  const handleCopy = async () => {
    if (isDisabled || isForcedBusy) return;
    try {
      await writeToClipboard(promptText);
      setCopyState('copied');
      setAnnouncement(
        missing.length === 0
          ? 'Copied the assembled prompt.'
          : `Copied the prompt with ${missing.length} blank ${missing.length === 1 ? 'field' : 'fields'}.`,
      );
      onCopy?.(promptText);
    } catch {
      setCopyState('failed');
      setAnnouncement('Clipboard access was blocked by the browser.');
    }
  };

  const handleUse = () => {
    if (isDisabled || isForcedBusy || !selectedTemplate || !onUse) return;
    if (!allFilled) {
      setAnnouncement(
        `${missing.length} ${missing.length === 1 ? 'variable is' : 'variables are'} still missing.`,
      );
      return;
    }
    setAnnouncement(`Used prompt: ${selectedTemplate.title}.`);
    onUse(promptText, selectedTemplate, { ...selectedValues });
  };

  const onListKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (isDisabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const nextIndex =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? filtered.length - 1
            : Math.min(Math.max(index + (event.key === 'ArrowDown' ? 1 : -1), 0), filtered.length - 1);
      const next = filtered[nextIndex];
      if (!next) return;
      choose(next.id, true);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      focusFirstVariable();
      return;
    }
    if (event.key === 'Escape') {
      setQuery('');
    }
  };

  const onSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const current = filtered[selectedIndex] ?? filtered[0];
      if (current) choose(current.id, true);
    }
    if (event.key === 'Escape' && query.length > 0) {
      event.preventDefault();
      setQuery('');
    }
  };

  const onVariableKeyDown = (event: React.KeyboardEvent<HTMLInputElement>, name: string) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') {
      event.currentTarget.blur();
      return;
    }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const index = variableList.indexOf(name);
    const nextEmpty = variableList.slice(index + 1).find((candidate) => !(selectedValues[candidate] ?? '').trim());
    if (nextEmpty) {
      inputRefs.current[nextEmpty]?.focus();
      return;
    }
    const firstEmpty = variableList.find((candidate) => !(selectedValues[candidate] ?? '').trim());
    if (!firstEmpty && allFilled) {
      if (onUse) handleUse();
      else event.currentTarget.blur();
      return;
    }
    if (firstEmpty) inputRefs.current[firstEmpty]?.focus();
  };

  return (
    <div
      data-state={forcedState}
      aria-busy={isForcedBusy || undefined}
      aria-disabled={isDisabled || undefined}
      className={`panel @container w-full min-w-0 overflow-hidden rounded-[var(--r-lg)] transition-shadow duration-[var(--dur-base)] ease-[var(--ease-out)] ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      } ${className}`}
    >
      {/* Header: the library index and its filter. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--line-soft)] px-4 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <BookOpen size={19} weight="duotone" aria-hidden="true" className="shrink-0 text-[var(--accent-ink)]" />
          <span className="truncate text-[length:var(--t-body)] font-semibold tracking-tight text-[var(--ink-1)]">
            {title}
          </span>
        </div>
        <div className="relative w-full @md:w-[200px] @md:flex-none">
          <MagnifyingGlass
            size={12}
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-4)]"
          />
          <input
            ref={searchRef}
            type="search"
            value={query}
            disabled={isDisabled || isForcedBusy}
            placeholder="Filter templates"
            aria-label="Filter prompt templates"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
            className="focus-ring field-well h-9 w-full rounded-[var(--r-sm)] py-1.5 pl-8 pr-8 text-[length:var(--t-meta)] text-[var(--ink-1)] shadow-[var(--rim-sunken)] outline-none transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] placeholder:text-[var(--ink-4)] disabled:opacity-[var(--opacity-disabled)]"
          />
          {query.length > 0 && !isForcedBusy && (
            <button
              type="button"
              onClick={() => { setQuery(''); searchRef.current?.focus(); }}
              disabled={isDisabled}
              aria-label="Clear template filter"
              className="focus-ring absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-[3px] text-[var(--ink-4)] hover:text-[var(--ink-1)]"
            >
              <X size={9} weight="bold" />
            </button>
          )}
        </div>
      </div>

      {isForcedBusy ? (
        /* Loading: the saved index is still arriving. A quiet skeleton, no ink. */
        <div className="grid grid-cols-1 @md:grid-cols-[minmax(0,206px)_minmax(0,1fr)]">
          <div className="flex flex-col gap-2 border-b border-[var(--line-soft)] p-3 @md:border-b-0 @md:border-r">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="skeleton-sweep h-11 rounded-[var(--r-xs)] bg-[var(--bg-surface)]"
                aria-hidden="true"
              />
            ))}
          </div>
          <div className="flex flex-col gap-3 p-4">
            <div className="skeleton-sweep h-5 w-2/5 rounded-[4px] bg-[var(--bg-surface)]" aria-hidden="true" />
            <div className="skeleton-sweep h-3.5 w-4/5 rounded-[4px] bg-[var(--bg-surface)]" aria-hidden="true" />
            <div className="skeleton-sweep h-3.5 w-3/5 rounded-[4px] bg-[var(--bg-surface)]" aria-hidden="true" />
            <div className="skeleton-sweep mt-2 h-16 w-full rounded-[var(--r-xs)] bg-[var(--bg-sunken)]" aria-hidden="true" />
          </div>
          <span className="sr-only" aria-live="polite">
            Loading saved prompts.
          </span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-2 px-4 py-8">
          <span className="text-[length:var(--t-small)] text-[var(--ink-2)]">
            {templates.length ? 'No matching templates' : 'No templates yet'}
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-1 @md:grid-cols-[minmax(0,206px)_minmax(0,1fr)]">
          {/* Index list: fixed-height rows, one accent trace that slides. */}
          <div
            role="listbox"
            aria-label="Prompt templates"
            className="relative flex flex-col border-b border-[var(--line-soft)] @md:border-b-0 @md:border-r"
          >
            <span
              aria-hidden="true"
              className="absolute left-0 top-0 z-10 h-[55px] w-[2px] rounded-r-[1px] bg-[var(--accent)] transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)]"
              style={{ transform: `translateY(${selectedIndex * ROW_HEIGHT}px)` }}
            />
            {filtered.map((template, index) => {
              const isSelected = template.id === selectedTemplate?.id;
              const names = variableNames(template.body);
              const filled = names.filter(
                (name) => (valuesByTemplate[template.id]?.[name] ?? '').trim().length > 0,
              ).length;
              return (
                <button
                  key={template.id}
                  ref={(node) => {
                    rowRefs.current[template.id] = node;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  disabled={isDisabled}
                  data-forced-state={
                    forceFocus && isSelected
                      ? 'focus-visible'
                      : forceHover && isSelected
                        ? 'hover'
                        : undefined
                  }
                  onClick={() => choose(template.id)}
                  onKeyDown={(event) => onListKeyDown(event, index)}
                  className={`focus-ring group relative flex h-[55px] min-w-0 flex-col justify-center gap-0.5 border-b border-[var(--line-soft)] pl-3 pr-2.5 text-left transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] last:border-b-0 ${
                    isSelected
                      ? forceHover
                        ? 'bg-[var(--bg-hover)]'
                        : 'bg-[var(--accent-tint)]'
                      : 'hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span
                      className={`text-[length:var(--t-micro)] ${
                        isSelected ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-4)]'
                      }`}
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {template.category}
                    </span>
                    <span
                      className="shrink-0 text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {filled}/{names.length}
                    </span>
                  </span>
                  <span
                    className={`truncate text-[length:var(--t-small)] ${
                      isSelected ? 'font-medium text-[var(--ink-1)]' : 'text-[var(--ink-2)]'
                    }`}
                  >
                    {template.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Template sentence: type straight into the blanks. */}
          <div className="flex min-w-0 flex-col">
            <div className="flex min-w-0 flex-col gap-1 px-4 pb-2.5 pt-3">
              <h3 className="m-0 text-[length:var(--t-body)] font-semibold tracking-[-0.015em] text-[var(--ink-1)]">
                {selectedTemplate?.title}
              </h3>
              {selectedTemplate?.description && (
                <p className="text-[length:var(--t-meta)] leading-[1.55] text-[var(--ink-3)]">
                  {selectedTemplate.description}
                </p>
              )}
            </div>

            <div className="px-4 pb-1">
              <div className="text-pretty text-[length:var(--t-body)] leading-[2.15] text-[var(--ink-1)]">
                {selectedTemplate &&
                  templateParts(selectedTemplate.body).map((part, index) =>
                    part.kind === 'text' ? (
                      <span key={`text-${index}`}>{part.text}</span>
                    ) : (
                      <input
                        key={`var-${part.name}-${index}`}
                        ref={(node) => {
                          inputRefs.current[part.name] = node;
                        }}
                        type="text"
                        value={selectedValues[part.name] ?? ''}
                        disabled={isDisabled}
                        aria-label={`${part.name}${selectedTemplate.variables?.[part.name]?.description ? `: ${selectedTemplate.variables[part.name].description}` : ''}`}
                        placeholder={part.name}
                        title={selectedTemplate.variables?.[part.name]?.description}
                        onChange={(event) => setVariable(part.name, event.target.value)}
                        onFocus={() => setFocusedVariable(part.name)}
                        onBlur={() => setFocusedVariable(null)}
                        onKeyDown={(event) => onVariableKeyDown(event, part.name)}
                        className={`focus-ring field-sizing-content mx-0 inline-block h-[1.7em] max-w-full min-w-[3.5ch] rounded-[var(--r-xs)] border border-solid px-1.5 pb-0.5 align-baseline text-[length:var(--t-body)] outline-none transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] placeholder:text-[var(--ink-4)] hover:bg-[var(--bg-surface)] ${
                          focusedVariable === part.name
                            ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent-ink)] hover:bg-[var(--accent-tint)]'
                            : 'border-[var(--accent-tint)] bg-[var(--accent-tint)] text-[var(--accent-ink)]'
                        }`}
                      />
                    ),
                  )}
              </div>
              <p className="mb-1 mt-2 min-h-[18px] text-[length:var(--t-meta)] text-[var(--ink-3)]">
                {focusedVariable && selectedTemplate?.variables?.[focusedVariable]?.description}
              </p>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] px-4 py-3">
              <span className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)]">
                {allFilled ? `≈ ${tokenEstimate} tokens` : `${missing.length} ${missing.length === 1 ? 'field' : 'fields'} missing`}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isDisabled}
                  data-forced-state={forceActive && !onUse ? 'active' : undefined}
                  onClick={handleCopy}
                  className={`btn focus-ring tactile-press !h-8 !gap-1.5 !px-2.5 ${onUse ? '' : 'primary-action'}`}
                >
                  {copyState === 'copied' ? <Check size={13} weight="bold" /> : <Copy size={13} />}
                  {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Retry copy' : onUse ? 'Copy' : 'Copy prompt'}
                </button>
                {onUse && (
                  <button
                    type="button"
                    disabled={isDisabled}
                    aria-disabled={!allFilled || undefined}
                    data-forced-state={forceActive ? 'active' : undefined}
                    onClick={handleUse}
                    className={`focus-ring tactile-press machined-sheen inline-flex h-8 items-center gap-1.5 rounded-[var(--r-sm)] px-2.5 text-[length:var(--t-meta)] font-medium transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                      allFilled
                        ? 'primary-action'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-4)]'
                    }`}
                  >
                    Use prompt
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <span id={`${reducedId}-status`} className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

PromptLibrary.displayName = 'PromptLibrary';
