import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import {
  CaretRight,
  Check,
  LockSimple,
  Scissors,
  Trash,
} from '@phosphor-icons/react';
import { useMachinedRim } from '../hooks/useTactilePhysics';
import { PixelRing } from './Spinner';

/** Palette role of a part. Maps to the muted --viz-* series or the neutral ink. */
export type ContextPartColor = 'ink' | 'warm' | 'blue' | 'green' | 'amber' | 'violet';

export interface ContextItem {
  id: string;
  label: string;
  tokens: number;
}

export interface ContextPart {
  id: string;
  label: string;
  /** Fixed token count. Omit when the part carries items: the sum is used. */
  tokens?: number;
  /** Removable sub-parts such as attached files. */
  items?: Array<{ id: string; label: string; tokens: number }>;
  /** Locked parts (the system prompt) cannot be removed. */
  locked?: boolean;
  /** Marks the part a Compact action applies to. */
  compact?: boolean;
  color?: 'ink' | 'warm' | 'blue' | 'green' | 'amber' | 'violet';
}

export const DEFAULT_CONTEXT_PARTS: ContextPart[] = [
  { id: 'system', label: 'System prompt', tokens: 4200, locked: true, color: 'ink' },
  { id: 'tools', label: 'Tool definitions', tokens: 12800, color: 'blue' },
  {
    id: 'files',
    label: 'Files',
    color: 'green',
    items: [
      { id: 'schema', label: 'schema.prisma', tokens: 9400 },
      { id: 'billing', label: 'billing.ts', tokens: 21300 },
      { id: 'pricing', label: 'pricing.mdx', tokens: 8200 },
    ],
  },
  { id: 'history', label: 'Conversation', tokens: 108600, compact: true, color: 'violet' },
];

const DEFAULT_LIMIT = 200000;
const COMPACT_SHARE = 0.42;

const PART_COLORS: Record<ContextPartColor, string> = {
  ink: 'var(--ink-3)',
  warm: 'var(--viz-1)',
  blue: 'var(--viz-2)',
  green: 'var(--viz-3)',
  amber: 'var(--viz-4)',
  violet: 'var(--viz-5)',
};

const COLOR_CYCLE: ContextPartColor[] = ['ink', 'blue', 'green', 'warm', 'amber', 'violet'];

const TOKENS = new Intl.NumberFormat('en-US');

type CompactPhase = 'idle' | 'compacting' | 'done';

interface ResolvedPart {
  part: ContextPart;
  /** Effective token count after removals and compaction. */
  tokens: number;
  color: ContextPartColor;
  locked: boolean;
  removedItems: string[];
}

export interface ContextWindowProps {
  /** Parts of the window, in fill order. */
  parts?: ContextPart[];
  /** Size of the model's context window in tokens. */
  limit?: number;
  /** Heading of the card. */
  title?: string;
  /** Small tag in the head, usually the model name. */
  model?: string;
  /** Ids of the parts whose item lists start open. */
  defaultExpanded?: string[];
  /** Called with the part id when Compact is pressed. */
  onCompact?: (partId: string) => void | Promise<void>;
  /** Called when a file item is removed. */
  onRemoveItem?: (partId: string, itemId: string) => void;
}

/**
 * What the model currently has in mind, drawn as a field of cells: one cell per
 * slice of the window, a legend that rolls the big number on hover, removable
 * file items and a compaction that clears the conversation's cells.
 */
export function ContextWindow({
  parts = DEFAULT_CONTEXT_PARTS,
  limit = DEFAULT_LIMIT,
  title = 'Context window',
  model,
  defaultExpanded = [],
  onCompact,
  onRemoveItem,
}: ContextWindowProps) {
  const warnAt = 0.8;
  const columns = 32;
  const cells = columns * 10;
  const forcedState = useForcedState();
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';
  const isLocked = isDisabled || isLoading;

  const [removedByPart, setRemovedByPart] = useState<Record<string, string[]>>({});
  const [expanded, setExpanded] = useState<string[]>(defaultExpanded);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [compacted, setCompacted] = useState<Record<string, boolean>>({});
  const [compactPhase, setCompactPhase] = useState<CompactPhase>('idle');
  const [compactError, setCompactError] = useState<string | null>(null);
  const [savedTokens, setSavedTokens] = useState(0);
  const compactResetRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({ disabled: isLocked });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (compactResetRef.current !== null) window.clearTimeout(compactResetRef.current);
    };
  }, []);

  const resolved = useMemo<ResolvedPart[]>(
    () =>
      parts.map((part, index) => {
        const removedItems = removedByPart[part.id] ?? [];
        const keptItems = (part.items ?? []).filter((item) => !removedItems.includes(item.id));
        const baseTokens =
          part.items !== undefined
            ? keptItems.reduce((sum, item) => sum + item.tokens, 0)
            : (part.tokens ?? 0);
        const isCompacted = compacted[part.id] === true;
        return {
          part,
          tokens: isCompacted ? Math.round(baseTokens * COMPACT_SHARE) : baseTokens,
          color: part.color ?? COLOR_CYCLE[index % COLOR_CYCLE.length],
          locked: part.locked === true,
          removedItems,
        };
      }),
    [parts, removedByPart, compacted],
  );

  const used = resolved.reduce((sum, entry) => sum + entry.tokens, 0);
  const share = limit > 0 ? used / limit : 0;
  const warn = share >= warnAt;
  const full = share >= 0.95;
  const remaining = Math.max(0, limit - used);

  const hoveredEntry = resolved.find((entry) => entry.part.id === hoveredPart);
  const simulatedHoverId = simulateHover ? resolved.find((entry) => entry.part.items?.length)?.part.id : null;
  const effectiveHoveredId = hoveredEntry ? hoveredEntry.part.id : simulatedHoverId ?? null;
  const highlighted = resolved.find((entry) => entry.part.id === effectiveHoveredId) ?? null;
  const displayTokens = highlighted ? highlighted.tokens : used;
  const displayLabel = highlighted ? highlighted.part.label : 'Tokens used';

  // Round cumulative boundaries so the last cell always agrees with the total.
  const filledCells = Math.round(Math.min(1, share) * cells);
  const cellPlan = useMemo(() => {
    const plan: Array<{ partId: string; color: string }> = [];
    if (used <= 0 || filledCells <= 0) return plan;
    const visible = resolved.filter(entry => entry.tokens > 0);
    const minimum = visible.length <= filledCells ? 1 : 0;
    let tokens = 0;
    visible.forEach((entry, index) => {
      tokens += entry.tokens;
      const boundary = Math.round((tokens / used) * filledCells);
      const remaining = (visible.length - index - 1) * minimum;
      const end = Math.min(filledCells - remaining, Math.max(plan.length + minimum, boundary));
      const cell = { partId: entry.part.id, color: PART_COLORS[entry.color] };
      while (plan.length < end) plan.push(cell);
    });
    return plan;
  }, [resolved, used, filledCells]);

  const compactTarget = resolved.find((entry) => entry.part.compact && entry.tokens > 0);
  const compactedIds = Object.keys(compacted).filter((id) => compacted[id]);

  const hintPartId =
    simulateFocus || simulateActive
      ? compactTarget?.part.id ?? resolved[0]?.part.id
      : resolved.find((entry) => entry.part.items?.length)?.part.id ?? resolved[0]?.part.id;

  const toggleExpanded = (partId: string) => {
    if (isLocked) return;
    setExpanded((current) =>
      current.includes(partId) ? current.filter((id) => id !== partId) : [...current, partId],
    );
  };

  const removeItem = (part: ContextPart, item: ContextItem) => {
    if (isLocked || part.locked) return;
    setRemovedByPart((current) => {
      const removed = current[part.id] ?? [];
      return { ...current, [part.id]: [...removed, item.id] };
    });
    onRemoveItem?.(part.id, item.id);
  };

  const compact = () => {
    if (isLocked || !compactTarget || compactPhase !== 'idle') return;
    setCompactPhase('compacting');
    setCompactError(null);
    const apply = () => {
      if (!mountedRef.current) return;
      setCompacted((current) => ({ ...current, [compactTarget.part.id]: true }));
      setSavedTokens(compactTarget.tokens - Math.round(compactTarget.tokens * COMPACT_SHARE));
      setCompactPhase('done');
      if (compactResetRef.current !== null) window.clearTimeout(compactResetRef.current);
      compactResetRef.current = window.setTimeout(() => {
        setCompactPhase('idle');
        compactResetRef.current = null;
      }, 1800);
    };
    const fail = () => {
      if (!mountedRef.current) return;
      setCompactPhase('idle');
      setCompactError('Compaction failed. The conversation is unchanged.');
    };
    try {
      const result = onCompact?.(compactTarget.part.id);
      if (result && typeof (result as PromiseLike<void>).then === 'function') {
        Promise.resolve(result).then(apply, fail);
      } else {
        apply();
      }
    } catch {
      fail();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && expanded.length > 0) {
      event.preventDefault();
      setExpanded([]);
    }
  };

  const hoverClass = (id: string) =>
    effectiveHoveredId === id ? 'bg-[var(--bg-surface)]' : 'hover:bg-[var(--bg-surface)]';

  return (
    <div
      ref={rimRef}
      {...rimProps}
      data-state={forcedState}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      role="group"
      aria-label={title}
      onKeyDown={handleKeyDown}
      className={`machined-sheen panel flex w-full max-w-[420px] flex-col overflow-hidden rounded-[var(--r-lg)] transition-opacity duration-[var(--dur-base)] ease-[var(--ease-out)] ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[var(--line)] px-3.5 py-2.5">
        <span className="text-[length:var(--t-body)] font-semibold tracking-[-0.025em] text-[var(--ink-1)]">{title}</span>
        <span className="flex items-baseline gap-2">
          {model && (
            <span
              className="text-[length:var(--t-micro)] text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {model}
            </span>
          )}
          <span
            className={`rounded-[3px] px-1.5 py-0.5 text-[length:var(--t-micro)] tabular-nums ${
              full
                ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                : warn
                  ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                  : 'text-[var(--ink-3)]'
            }`}
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {(share * 100).toFixed(0)}% full
          </span>
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3 p-3.5" aria-hidden="true">
          <div className="skeleton-sweep h-6 w-40 rounded-[4px] bg-[var(--bg-hover)]" />
          <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns * 6 }, (_, index) => (
              <span
                key={index}
                className="skeleton-sweep aspect-square rounded-[2px] bg-[var(--bg-hover)]"
              />
            ))}
          </div>
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-[2px] bg-[var(--bg-hover)]" />
              <span className="h-2 w-[46%] rounded-[3px] bg-[var(--bg-hover)]" />
              <span className="ml-auto h-2 w-10 rounded-[3px] bg-[var(--bg-hover)]" />
            </div>
          ))}
          <span role="status" className="sr-only">
            Loading context
          </span>
        </div>
      ) : (
        <>
          <div className="px-3.5 pt-3">
            <div className="flex items-baseline gap-2">
              <span
                aria-hidden="true"
                className="text-[length:var(--t-title)] font-semibold leading-none tracking-[-0.045em] tabular-nums text-[var(--ink-1)]"
              >
                {TOKENS.format(displayTokens)}
              </span>
              <span
                aria-hidden="true"
                className="pb-0.5 text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                / {TOKENS.format(limit)}
              </span>
            </div>
            <p className="mt-0.5 text-[length:var(--t-micro)] text-[var(--ink-4)]">
              {displayLabel}
            </p>
            <span className="sr-only">
              {`${TOKENS.format(used)} of ${TOKENS.format(limit)} tokens used, ${(
                share * 100
              ).toFixed(0)} percent`}
            </span>

            <div
              role="img"
              aria-label={`Context field: ${TOKENS.format(used)} of ${TOKENS.format(
                limit,
              )} tokens used`}
              className="context-cells mt-4 grid gap-0.5 sm:gap-[3px]"
              style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: cells }, (_, index) => {
                const cell = cellPlan[index];
                if (!cell) {
                  return (
                    <span
                      key={index}
                      className="context-space aspect-square"
                    />
                  );
                }
                const isDimmed = effectiveHoveredId !== null && cell.partId !== effectiveHoveredId;
                return (
                  <span
                    key={index}
                    className="context-cell aspect-square transition-opacity duration-[var(--dur-fast)] ease-[var(--ease-out)]"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${cell.color} 84%, var(--bg-panel))`,
                      animationDelay: `${(index % columns) * 5 + Math.floor(index / columns) * 8}ms`,
                      opacity: isDimmed ? 0.28 : 1,
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-col border-t border-[var(--line)]">
            {resolved.map((entry) => {
              const { part, tokens, color, locked } = entry;
              const partShare = limit > 0 ? tokens / limit : 0;
              const hasItems = (part.items?.length ?? 0) > 0;
              const isOpen = expanded.includes(part.id);
              const isHintHover = simulateHover && hintPartId === part.id;
              const isFocusHint = (simulateFocus || simulateActive) && hintPartId === part.id;
              const forcedRowState = isFocusHint
                ? simulateFocus
                  ? 'focus-visible'
                  : 'active'
                : undefined;
              const keptItems = (part.items ?? []).filter(
                (item) => !entry.removedItems.includes(item.id),
              );
              const rowClasses = `group flex w-full items-center gap-2 px-3.5 py-1.5 text-left transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                isHintHover ? 'bg-[var(--bg-surface)]' : hoverClass(part.id)
              } ${hasItems ? 'tactile-press focus-ring cursor-pointer' : ''}`;

              return (
                <div key={part.id} className="flex flex-col border-b border-[var(--line-soft)] last:border-b-0">
                  <div
                    role={hasItems ? 'button' : undefined}
                    tabIndex={hasItems && !isLocked ? 0 : undefined}
                    aria-expanded={hasItems ? isOpen : undefined}
                    aria-description={hasItems ? `${keptItems.length} items` : undefined}
                    data-forced-state={forcedRowState}
                    onPointerEnter={() => {
                      if (!isLocked) setHoveredPart(part.id);
                    }}
                    onPointerLeave={() => setHoveredPart((current) => (current === part.id ? null : current))}
                    onFocus={() => setHoveredPart(part.id)}
                    onBlur={() => setHoveredPart((current) => (current === part.id ? null : current))}
                    onClick={hasItems ? () => toggleExpanded(part.id) : undefined}
                    onKeyDown={(event) => {
                      if (!hasItems) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        toggleExpanded(part.id);
                      }
                    }}
                    className={rowClasses}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: PART_COLORS[color] }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[length:var(--t-meta)] text-[var(--ink-2)]">
                      {part.label}
                    </span>
                    {locked && (
                      <LockSimple
                        size={10}
                        weight="bold"
                        className="shrink-0 text-[var(--ink-4)]"
                        aria-label="Locked"
                      />
                    )}
                    {hasItems && (
                      <CaretRight
                        size={9}
                        weight="bold"
                        aria-hidden="true"
                        className={`shrink-0 text-[var(--ink-4)] transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] ${
                          isOpen ? 'rotate-90' : ''
                        }`}
                      />
                    )}
                    <span
                      className="shrink-0 text-[length:var(--t-micro)] tabular-nums text-[var(--ink-3)]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {TOKENS.format(tokens)}
                    </span>
                    <span
                      className="w-8 shrink-0 text-right text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {(partShare * 100).toFixed(0)}%
                    </span>
                  </div>

                  {hasItems && isOpen && (
                    <ul className="m-0 list-none bg-[var(--bg-sunken)] px-3.5 py-1">
                      {keptItems.length === 0 && (
                        <li className="py-0.5 text-[length:var(--t-micro)] text-[var(--ink-4)]">
                          No items left in this part
                        </li>
                      )}
                      {keptItems.map((item) => (
                        <li key={item.id} className="flex items-center gap-2 py-0.5">
                          <span
                            aria-hidden="true"
                            className="h-px w-2 shrink-0 bg-[var(--line-strong)]"
                          />
                          <span
                            className="min-w-0 flex-1 truncate text-[length:var(--t-micro)] text-[var(--ink-3)]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {item.label}
                          </span>
                          <span
                            className="shrink-0 text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {TOKENS.format(item.tokens)}
                          </span>
                          <button
                            type="button"
                            disabled={isLocked || part.locked}
                            aria-label={`Remove ${item.label}`}
                            onClick={() => removeItem(part, item)}
                            className="tactile-press focus-ring -m-1 flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--ink-4)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-2)] disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)] sm:-m-0.5 sm:size-6"
                          >
                            <Trash size={10} weight="bold" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] px-3.5 py-2">
            <span
              role={compactError ? 'alert' : undefined}
              className={`text-[length:var(--t-micro)] tabular-nums ${
                compactError ? 'text-[var(--danger-ink)]' : 'text-[var(--ink-4)]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {compactError ?? (compactedIds.length > 0
                ? `${TOKENS.format(savedTokens)} tokens saved`
                : `${TOKENS.format(remaining)} tokens left`)}
            </span>
            {compactTarget ? (
              <button
                type="button"
                disabled={isLocked}
                aria-disabled={compactPhase !== 'idle' || compactedIds.length > 0 || undefined}
                onClick={() => {
                  if (compactPhase !== 'idle' || compactedIds.length > 0) return;
                  compact();
                }}
                data-forced-state={
                  simulateFocus ? 'focus-visible' : simulateActive ? 'active' : undefined
                }
                className={`focus-ring inline-flex h-7 items-center gap-1.5 rounded-[var(--r-sm)] px-2 text-[length:var(--t-micro)] font-medium transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                  compactPhase !== 'idle' || compactedIds.length > 0
                    ? 'text-[var(--success-ink)]'
                    : 'tactile-press bg-[var(--bg-raised)] text-[var(--ink-2)] shadow-[var(--rim-top)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-1)]'
                }`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {compactPhase === 'compacting' ? (
                  <PixelRing size={11} />
                ) : compactPhase === 'done' || compactedIds.length > 0 ? (
                  <Check size={11} weight="bold" />
                ) : (
                  <Scissors size={11} weight="bold" />
                )}
                {compactPhase === 'compacting'
                  ? 'Compacting'
                  : compactPhase === 'done' || compactedIds.length > 0
                    ? 'Compacted'
                    : 'Compact conversation'}
              </button>
            ) : (
              <span
                className="inline-flex h-7 items-center text-[length:var(--t-micro)] text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Nothing to compact
              </span>
            )}
          </div>
        </>
      )}

      <span role="status" className="sr-only">
        {`Context window ${(
          share * 100
        ).toFixed(0)} percent full. ${TOKENS.format(remaining)} tokens left.${
          compactPhase === 'compacting' ? ' Compacting the conversation.' : ''
        }${compactedIds.length > 0 ? ` ${TOKENS.format(savedTokens)} tokens saved by compaction.` : ''}${compactError ? ` ${compactError}` : ''}`}
      </span>
    </div>
  );
}
