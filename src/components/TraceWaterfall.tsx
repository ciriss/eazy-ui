import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { CheckCircle, CircleNotch, WarningCircle } from '@phosphor-icons/react';
import { useMachinedRim } from '../hooks/useTactilePhysics';
import { AgentTree, type TreeAgent } from './AgentTree';

/** What one span is: an agent, a nested sub-agent, a model call or a tool call. */
export type TraceSpanKind = 'agent' | 'subagent' | 'llm' | 'tool';
export type TraceSpanStatus = 'running' | 'done' | 'failed' | 'stopped';

export interface TraceSpan {
  id: string;
  name: string;
  kind: 'agent' | 'subagent' | 'llm' | 'tool';
  status: TraceSpanStatus;
  /** Milliseconds from the start of the run, never a wall-clock timestamp. */
  start: number;
  /** Omit while the span is still running. */
  end?: number;
  /** A few muted words after the name: the model, the query, the file. */
  detail?: string;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  /** The span's own spend in dollars; parent totals are summed by the component. */
  cost?: number;
  children?: TraceSpan[];
}

export const DEFAULT_TRACE: TraceSpan = {
  id: 'run',
  name: 'Launch the pricing page',
  kind: 'agent',
  status: 'done',
  start: 0,
  end: 12400,
  detail: 'Orchestrator',
  cost: 0.11,
  children: [
    {
      id: 'plan',
      name: 'Plan the launch',
      kind: 'llm',
      status: 'done',
      start: 180,
      end: 2060,
      detail: 'Opus 4.5',
      model: 'Opus 4.5',
      tokensIn: 3240,
      tokensOut: 880,
      cost: 0.115,
    },
    {
      id: 'research',
      name: 'Research pricing',
      kind: 'subagent',
      status: 'done',
      start: 2140,
      end: 7280,
      detail: 'Researcher',
      cost: 0.04,
      children: [
        {
          id: 'search',
          name: 'web_search',
          kind: 'tool',
          status: 'done',
          start: 2200,
          end: 3620,
          detail: 'pricing pages',
          cost: 0.004,
        },
        {
          id: 'fetch',
          name: 'fetch_page',
          kind: 'tool',
          status: 'done',
          start: 3700,
          end: 5120,
          detail: 'linear.app/pricing',
          cost: 0.003,
        },
        {
          id: 'summarize',
          name: 'Summarize findings',
          kind: 'llm',
          status: 'done',
          start: 5200,
          end: 7280,
          model: 'Haiku 4.5',
          tokensIn: 9800,
          tokensOut: 640,
          cost: 0.031,
        },
      ],
    },
    {
      id: 'write',
      name: 'write_file',
      kind: 'tool',
      status: 'failed',
      start: 7400,
      end: 7910,
      detail: 'pricing-page.tsx',
      cost: 0.002,
    },
    {
      id: 'retry',
      name: 'write_file',
      kind: 'tool',
      status: 'done',
      start: 8000,
      end: 8560,
      detail: 'pricing-page.tsx',
      cost: 0.002,
    },
    {
      id: 'review',
      name: 'Review the diff',
      kind: 'llm',
      status: 'done',
      start: 8700,
      end: 12400,
      detail: 'Sonnet 4.5',
      model: 'Sonnet 4.5',
      tokensIn: 12800,
      tokensOut: 1640,
      cost: 0.21,
    },
  ],
};

const KIND_LABEL: Record<TraceSpanKind, string> = {
  agent: 'agent',
  subagent: 'subagent',
  llm: 'llm',
  tool: 'tool',
};

const KIND_COLOR: Record<TraceSpanKind, string> = {
  agent: 'var(--viz-1)',
  subagent: 'var(--viz-5)',
  llm: 'var(--viz-2)',
  tool: 'var(--viz-3)',
};

const TOKENS = new Intl.NumberFormat('en-US');

interface FlatSpan {
  span: TraceSpan;
  depth: number;
}

function flattenTrace(span: TraceSpan, depth = 0, out: FlatSpan[] = []): FlatSpan[] {
  out.push({ span, depth });
  for (const child of span.children ?? []) flattenTrace(child, depth + 1, out);
  return out;
}

function spanEnd(span: TraceSpan, now: number): number {
  return span.end ?? now;
}

function aggregate(span: TraceSpan): { cost: number; tokensIn: number; tokensOut: number; calls: number } {
  const own = {
    cost: span.cost ?? 0,
    tokensIn: span.tokensIn ?? 0,
    tokensOut: span.tokensOut ?? 0,
    calls: 1,
  };
  for (const child of span.children ?? []) {
    const childTotals = aggregate(child);
    own.cost += childTotals.cost;
    own.tokensIn += childTotals.tokensIn;
    own.tokensOut += childTotals.tokensOut;
    own.calls += childTotals.calls;
  }
  return own;
}

function formatMs(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe < 1000) return `${Math.round(safe)}ms`;
  if (safe < 10000) return `${(safe / 1000).toFixed(1)}s`;
  return `${Math.round(safe / 1000)}s`;
}

function formatAxis(ms: number): string {
  if (ms === 0) return '0';
  const seconds = ms / 1000;
  return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)}s`;
}

function formatOffset(ms: number): string {
  return `+${formatMs(ms)}`;
}

function formatCost(amount: number): string {
  return `$${amount.toFixed(amount < 0.1 ? 3 : 2)}`;
}

function spanToTreeAgent(span: TraceSpan, spanMap: Map<string, TraceSpan>): TreeAgent {
  spanMap.set(span.id, span);
  const tokens = (span.tokensIn ?? 0) + (span.tokensOut ?? 0);
  return {
    id: span.id,
    name: span.name,
    task: span.detail ?? span.kind,
    status: span.status,
    model: span.model,
    cost: span.cost,
    tokens: tokens > 0 ? tokens : undefined,
    durationSec: span.end !== undefined ? (span.end - span.start) / 1000 : undefined,
    children: span.children?.map((child) => spanToTreeAgent(child, spanMap)),
  };
}

export interface TraceWaterfallProps {
  /** The whole run as a span tree; rebuild it as spans start and finish. */
  root?: TraceSpan;
  /** Heading of the trace bar. */
  title?: string;
  /** Timeline waterfall (default) or collapsible agent hierarchy tree. */
  view?: 'waterfall' | 'tree';
  /** The run clock in ms from start. Defaults to the last known end. */
  now?: number;
  /** Span whose breakdown is pinned open (controlled). */
  openId?: string | null;
  onOpenChange?: (id: string | null, span?: TraceSpan) => void;
}

/**
 * Every model call, tool call and sub-agent of one run as a bar on a shared
 * timeline: duration, spend and tokens per span, the slowest call marked, a
 * hover breakdown and arrow-key scrubbing with a playhead.
 */
export function TraceWaterfall({
  root = DEFAULT_TRACE,
  title = 'Trace',
  view = 'waterfall',
  now,
  openId,
  onOpenChange,
}: TraceWaterfallProps) {
  const forcedState = useForcedState();
  const rowRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());
  const markSlowest = true;

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';
  const isLocked = isDisabled || isLoading;

  const [internalOpen, setInternalOpen] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string>(root.id);
  const [scrubMs, setScrubMs] = useState<number | null>(null);

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({ disabled: isLocked });

  const treeData = useMemo(() => {
    const spanMap = new Map<string, TraceSpan>();
    return { root: spanToTreeAgent(root, spanMap), spanMap };
  }, [root]);

  const flat = useMemo(() => flattenTrace(root), [root]);
  const navIds = useMemo(() => flat.map((entry) => entry.span.id), [flat]);
  const byId = useMemo(() => new Map(flat.map((entry) => [entry.span.id, entry])), [flat]);

  const derivedNow = useMemo(() => {
    const ends = flat
      .filter((entry) => entry.span.status !== 'running')
      .map((entry) => entry.span.end ?? entry.span.start);
    return Math.max(1, ...ends);
  }, [flat]);
  const clock = Math.max(now ?? derivedNow, ...flat.map((entry) => entry.span.start));

  const range = useMemo(() => {
    const raw = Math.max(clock, ...flat.map((entry) => spanEnd(entry.span, clock)));
    const step = raw > 30000 ? 10000 : 4000;
    return Math.max(step, Math.ceil(raw / step) * step);
  }, [clock, flat]);

  const tickCount = 4;
  const ticks = Array.from({ length: tickCount + 1 }, (_, index) => (range / tickCount) * index);

  const slowestId = useMemo(() => {
    if (!markSlowest) return null;
    let slowest: { id: string; duration: number } | null = null;
    for (const entry of flat) {
      const { span } = entry;
      if (span.kind !== 'llm' && span.kind !== 'tool') continue;
      if (span.status !== 'done' || span.end === undefined) continue;
      const duration = span.end - span.start;
      if (!slowest || duration > slowest.duration) slowest = { id: span.id, duration };
    }
    return slowest?.id ?? null;
  }, [flat, markSlowest]);

  const rootTotals = aggregate(root);
  const rootDuration = spanEnd(root, clock) - root.start;
  const runRunning = root.status === 'running';

  const revealId = openId !== undefined ? openId : internalOpen;
  const inspectedId = revealId ?? hoveredId ?? focusedId ?? root.id;
  const inspected = byId.get(inspectedId)?.span ?? root;
  const inspectedTotals = aggregate(inspected);
  const inspectedStart = inspected.start;
  const inspectedEnd = spanEnd(inspected, clock);

  const hintRowId = simulateHover || simulateFocus || simulateActive ? navIds[1] ?? null : null;
  const hint: 'hover' | 'focus-visible' | 'active' | null = simulateHover
    ? 'hover'
    : simulateFocus
      ? 'focus-visible'
      : simulateActive
        ? 'active'
        : null;

  const setOpen = (id: string | null) => {
    if (openId === undefined) setInternalOpen(id);
    onOpenChange?.(id, id ? byId.get(id)?.span : undefined);
  };

  const focusRow = (id: string) => {
    setFocusedId(id);
    rowRefs.current.get(id)?.focus();
  };

  const pinRow = (id: string) => {
    if (isLocked) return;
    setOpen(revealId === id ? null : id);
  };

  const moveScrub = (next: number) => {
    if (isLocked) return;
    setScrubMs(Math.min(range, Math.max(0, next)));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isLocked) return;
    const index = navIds.indexOf(focusedId);
    if (index === -1) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHoveredId(null);
      focusRow(navIds[(index + 1) % navIds.length]);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHoveredId(null);
      focusRow(navIds[(index - 1 + navIds.length) % navIds.length]);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      focusRow(navIds[0]);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      focusRow(navIds[navIds.length - 1]);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pinRow(focusedId);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const step = Math.max(100, Math.round(range / 24));
      moveScrub((scrubMs ?? clock) + step);
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const step = Math.max(100, Math.round(range / 24));
      moveScrub((scrubMs ?? clock) - step);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setScrubMs(null);
      setOpen(null);
    }
  };

  const activeAtScrub =
    scrubMs === null
      ? []
      : flat.filter((entry) => entry.span.start <= scrubMs && scrubMs < spanEnd(entry.span, clock));

  const playheadPct = scrubMs === null ? null : (scrubMs / range) * 100;

  if (view === 'tree') {
    return (
      <AgentTree
        root={treeData.root}
        title={title}
        selectedId={openId ?? undefined}
        onSelect={(agent) => onOpenChange?.(agent.id, treeData.spanMap.get(agent.id))}
      />
    );
  }

  return (
    <div
      ref={rimRef}
      {...rimProps}
      data-state={forcedState}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      className={`machined-sheen panel @container w-full overflow-hidden rounded-[var(--r-lg)] transition-opacity duration-200 ease-[var(--ease-out)] ${
        isDisabled ? 'pointer-events-none opacity-45' : ''
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[var(--line)] px-3.5 py-2.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="text-[length:var(--t-body)] font-semibold tracking-[-0.025em] text-[var(--ink-1)]">{title}</span>
          <span className="truncate text-[length:var(--t-meta)] text-[var(--ink-3)]">
            {root.name}
          </span>
        </span>
        <span className="flex items-baseline gap-2.5">
          {scrubMs !== null && (
            <span
              className="text-[length:var(--t-micro)] tabular-nums text-[var(--accent-ink)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              t +{formatMs(scrubMs)} · {activeAtScrub.length} active
            </span>
          )}
          <span
            className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {formatMs(rootDuration)} · {formatCost(rootTotals.cost)} ·{' '}
            {TOKENS.format(rootTotals.tokensIn + rootTotals.tokensOut)} tok
          </span>
          <span
            className={`flex items-center gap-1 text-[length:var(--t-micro)] ${
              runRunning ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-3)]'
            }`}
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {runRunning ? (
              <CircleNotch size={10} weight="bold" className="animate-spin" />
            ) : root.status === 'failed' ? (
              <WarningCircle size={11} weight="fill" className="text-[var(--danger-ink)]" />
            ) : root.status === 'done' && (
              <CheckCircle size={10} weight="fill" className="text-[var(--success)]" />
            )}
            {root.status}
          </span>
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-1 p-3" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="flex items-center gap-3">
              <span className="skeleton-sweep h-2 w-[38%] rounded-[3px] bg-[var(--bg-hover)]" />
              <span
                className="skeleton-sweep h-3.5 rounded-[2px] bg-[var(--bg-hover)]"
                style={{ marginLeft: `${(row % 3) * 8}px`, width: `${44 - row * 5}%` }}
              />
            </div>
          ))}
          <span role="status" className="sr-only">
            Loading trace
          </span>
        </div>
      ) : (
        <>
          <div className="flex items-center border-b border-[var(--line-soft)] px-3 py-1.5">
            <div className="flex w-[48%] @xl:w-[44%] shrink-0 items-baseline gap-2 pr-2">
              <span
                className="text-[length:var(--t-meta)] font-medium text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                span
              </span>
              <span
                className="ml-auto hidden @xl:inline text-[length:var(--t-micro)] text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                dur
              </span>
            </div>
            <div className="min-w-0 flex-1" aria-hidden="true">
              <div className="relative h-3">
                {ticks.map((tick, index) => (
                  <span
                    key={tick}
                    className="absolute top-0 text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      left: `${(index / tickCount) * 100}%`,
                      transform:
                        index === 0
                          ? 'none'
                          : index === tickCount
                            ? 'translateX(-100%)'
                            : 'translateX(-50%)',
                    }}
                  >
                    {formatAxis(tick)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div
            role="tree"
            aria-label={`${title} spans`}
            aria-description="Use left and right arrows to scrub. Enter pins the span."
            className="relative px-2 py-1"
            onKeyDown={handleKeyDown}
          >
            {flat.map(({ span, depth }) => {
              const end = spanEnd(span, clock);
              const duration = Math.max(0, end - span.start);
              const left = (span.start / range) * 100;
              const width = Math.max(0.8, (duration / range) * 100);
              const isInspected = inspectedId === span.id;
              const ownHint = hintRowId === span.id ? hint : null;
              const isFailed = span.status === 'failed';
              const isRunningSpan = span.status === 'running';
              const color = KIND_COLOR[span.kind];
              const isSlowest = slowestId === span.id;
              const isGroup = span.kind === 'agent' || span.kind === 'subagent';

              return (
                <div
                  key={span.id}
                  ref={(element) => {
                    rowRefs.current.set(span.id, element);
                  }}
                  role="treeitem"
                  aria-level={depth + 1}
                  aria-description={span.status}
                  aria-selected={isInspected}
                  tabIndex={isLocked ? -1 : focusedId === span.id ? 0 : -1}
                  data-forced-state={ownHint ?? undefined}
                  onFocus={() => setFocusedId(span.id)}
                  onClick={() => pinRow(span.id)}
                  onPointerEnter={() => {
                    if (!isLocked) setHoveredId(span.id);
                  }}
                  onPointerLeave={() => setHoveredId((current) => (current === span.id ? null : current))}
                  className={`tactile-press focus-ring flex items-center rounded-[6px] px-1 outline-none transition-colors duration-150 ease-[var(--ease-out)] ${
                    isInspected || ownHint === 'hover'
                      ? 'bg-[var(--bg-surface)]'
                      : 'hover:bg-[var(--bg-surface)]'
                  } ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'} ${depth >= 3 ? 'min-h-[30px]' : 'min-h-[34px]'} pointer-coarse:min-h-11`}
                >
                  <span
                    className="flex w-[48%] @xl:w-[44%] shrink-0 items-center gap-1.5 pr-2"
                    style={{ paddingLeft: `${Math.min(depth, 4) * 10}px` }}
                  >
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span
                      className={`min-w-0 [overflow-wrap:anywhere] py-1 text-[length:var(--t-meta)] leading-[1.35] ${
                        span.kind === 'agent' || span.kind === 'subagent'
                          ? 'font-medium text-[var(--ink-1)]'
                          : 'text-[var(--ink-2)]'
                      }`}
                    >
                      {span.name}
                    </span>
                    <span
                      className="sr-only"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {KIND_LABEL[span.kind]}
                    </span>
                    {isSlowest && (
                      <span
                        className="hidden shrink-0 border-l border-[var(--accent)] pl-1 text-[length:var(--t-micro)] text-[var(--accent-ink)] @2xl:inline"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        slowest
                      </span>
                    )}
                    <span className="ml-auto hidden shrink-0 items-baseline gap-1.5 pl-1 @xl:flex">
                      <span
                        className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-3)]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {formatMs(duration)}
                      </span>
                      <span
                        className="hidden text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)] @2xl:inline"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {span.cost !== undefined ? formatCost(span.cost) : ''}
                      </span>
                    </span>
                  </span>

                  <span className="relative min-w-0 flex-1 self-stretch">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, var(--line-soft) 1px, transparent 1px)',
                        backgroundSize: `${100 / tickCount}% 100%`,
                      }}
                    />
                    <span className="absolute inset-y-0 left-0 right-0 flex items-center">
                      <span
                        className="relative h-3 w-full overflow-hidden rounded-[4px] bg-[var(--bg-track)]/50"
                        style={{ boxShadow: 'inset 0 0 0 1px var(--line-soft)' }}
                      >
                        <span
                          className={`trace-bar absolute inset-y-0 rounded-[4px] ${
                            isRunningSpan ? 'skeleton-sweep' : ''
                          }`}
                          style={{
                            left: `${left}%`,
                            width: `${width}%`,
                            backgroundColor: isGroup
                              ? `color-mix(in srgb, ${color} 28%, transparent)`
                              : isFailed
                                ? 'var(--danger)'
                                : color,
                            opacity: span.status === 'running' ? 0.8 : 1,
                            boxShadow: isGroup
                              ? `inset 0 0 0 1px color-mix(in srgb, ${color} 52%, transparent)`
                              : 'inset 0 1px 0 var(--bevel-highlight)',
                          }}
                        />
                        {isRunningSpan && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-0 w-[2px] bg-[var(--accent)]"
                            style={{ left: `calc(${left}% + ${width}% - 2px)` }}
                          />
                        )}
                        {isSlowest && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-0 w-[2px] bg-[var(--accent)]"
                            style={{ left: `calc(${left}% + ${width}% - 2px)` }}
                          />
                        )}
                      </span>
                    </span>
                    {playheadPct !== null && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 w-px bg-[var(--accent)]"
                        style={{ left: `${playheadPct}%` }}
                      />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
          <span role="status" className="sr-only">
            {`${flat.length} spans, run ${root.status}, ${formatMs(
              rootDuration,
            )}, ${formatCost(rootTotals.cost)}`}
          </span>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--line)] bg-[var(--bg-sunken)] px-3 py-2">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: KIND_COLOR[inspected.kind] }}
            />
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate text-[length:var(--t-meta)] font-medium text-[var(--ink-1)]">
                {inspected.name}
              </span>
              <span
                className="shrink-0 text-[length:var(--t-micro)] text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {KIND_LABEL[inspected.kind]}
              </span>
              {inspected.status === 'failed' && (
                <WarningCircle size={11} weight="fill" className="text-[var(--danger)]" />
              )}
            </span>
            <span
              className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-3)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {formatOffset(inspectedStart)} → {formatMs(inspectedEnd)}
            </span>
            {(inspected.tokensIn !== undefined || inspected.tokensOut !== undefined) && (
              <span
                className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-3)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {TOKENS.format(inspectedTotals.tokensIn)} in /{' '}
                {TOKENS.format(inspectedTotals.tokensOut)} out
              </span>
            )}
            <span
              className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-3)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {formatCost(inspectedTotals.cost)}
            </span>
            {inspected.children?.length ? (
              <span
                className="text-[length:var(--t-micro)] text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {inspectedTotals.calls} spans in branch
              </span>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
