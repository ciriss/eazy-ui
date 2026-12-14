import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import {
  CaretRight,
  CheckCircle,
  Circle,
  Clock,
  WarningCircle,
} from '@phosphor-icons/react';
import { useMachinedRim } from '../hooks/useTactilePhysics';

/** Lifecycle of one agent in the run. `waiting` means the run needs a person. */
export type AgentRunStatus = 'queued' | 'running' | 'waiting' | 'done' | 'failed' | 'stopped';

export interface TreeAgent {
  id: string;
  name: string;
  /** What this agent was asked to do, one line. */
  task: string;
  status: AgentRunStatus;
  /** Model that powers the agent, e.g. "Sonnet 4.5". */
  model?: string;
  /** The agent's own spend in dollars; branch totals are summed by the component. */
  cost?: number;
  /** Input + output tokens this agent used, not its branch. */
  tokens?: number;
  /** Wall-clock seconds this agent has been running, measured by the host. */
  durationSec?: number;
  children?: TreeAgent[];
}

export const DEFAULT_AGENT_TREE: TreeAgent = {
  id: 'lead',
  name: 'Orchestrator',
  task: 'Ship the pricing page from the approved spec',
  status: 'running',
  model: 'Sonnet 4.5',
  cost: 0.42,
  tokens: 58200,
  durationSec: 94,
  children: [
    {
      id: 'research',
      name: 'Researcher',
      task: 'Compare five competitor pricing pages',
      status: 'done',
      model: 'Haiku 4.5',
      cost: 0.29,
      tokens: 41200,
      durationSec: 61,
    },
    {
      id: 'build',
      name: 'Coder',
      task: 'Build the page from the spec',
      status: 'running',
      model: 'Sonnet 4.5',
      cost: 0.18,
      tokens: 27900,
      durationSec: 44,
      children: [
        {
          id: 'copy',
          name: 'Copywriter',
          task: 'Write the hero and plan copy',
          status: 'done',
          model: 'Haiku 4.5',
          cost: 0.06,
          tokens: 12400,
          durationSec: 18,
        },
        {
          id: 'assets',
          name: 'Illustrator',
          task: 'Export the hero at three widths',
          status: 'stopped',
          model: 'Sonnet 4.5',
          cost: 0.03,
          tokens: 6100,
          durationSec: 12,
        },
      ],
    },
    {
      id: 'verify',
      name: 'Reviewer',
      task: 'Check layout at four widths',
      status: 'waiting',
      model: 'Opus 4.5',
      cost: 0.04,
      tokens: 8800,
      durationSec: 9,
    },
  ],
};

const STATUS_LABEL: Record<AgentRunStatus, string> = {
  queued: 'queued',
  running: 'running',
  waiting: 'needs you',
  done: 'done',
  failed: 'failed',
  stopped: 'stopped',
};

const STATUS_TONE: Record<AgentRunStatus, string> = {
  queued: 'text-[var(--ink-4)]',
  running: 'text-[var(--accent-ink)]',
  waiting: 'text-[var(--warning-ink)]',
  done: 'text-[var(--success-ink)]',
  failed: 'text-[var(--danger-ink)]',
  stopped: 'text-[var(--ink-4)]',
};

const TOKENS = new Intl.NumberFormat('en-US');

export interface AgentTreeProps {
  /** The whole run; rebuild it as agents start and finish. */
  root?: TreeAgent;
  /** Heading of the tree bar. */
  title?: string;
  /** Folded branch ids (controlled). Omit to let the tree fold itself. */
  collapsed?: string[];
  defaultCollapsed?: string[];
  onCollapsedChange?: (ids: string[]) => void;
  /** Selected agent id (controlled). Omit to let the tree select itself. */
  selectedId?: string;
  onSelect?: (agent: TreeAgent) => void;
  /** Formats every cost figure. Defaults to dollars with two decimals. */
  formatCost?: (amount: number) => string;
  className?: string;
}

interface FlatNode {
  agent: TreeAgent;
  depth: number;
  parentId: string | null;
  position: number;
  setSize: number;
}

function branchCost(agent: TreeAgent): number {
  return (agent.children ?? []).reduce((sum, child) => sum + branchCost(child), agent.cost ?? 0);
}

function branchAgents(agent: TreeAgent): number {
  return 1 + (agent.children ?? []).reduce((sum, child) => sum + branchAgents(child), 0);
}

function formatDuration(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds)) return '—';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);
  return `${minutes}m ${String(rest).padStart(2, '0')}s`;
}

function defaultFormatCost(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function flattenTree(root: TreeAgent, collapsed: Set<string>): FlatNode[] {
  const rows: FlatNode[] = [];
  function visit(agent: TreeAgent, parent: TreeAgent | null, depth: number, position: number) {
    rows.push({ agent, depth, parentId: parent?.id ?? null, position, setSize: parent?.children?.length ?? 1 });
    if (!collapsed.has(agent.id)) {
      agent.children?.forEach((child, i) => visit(child, agent, depth + 1, i + 1));
    }
  }
  visit(root, null, 0, 1);
  return rows;
}

function StatusGlyph({ status }: { status: AgentRunStatus }) {
  if (status === 'running') {
    return <span aria-hidden="true" className="live-mark text-[var(--accent-ink)]" />;
  }
  if (status === 'done') {
    return <CheckCircle size={12} weight="fill" className="text-[var(--success)]" />;
  }
  if (status === 'failed') {
    return <WarningCircle size={12} weight="fill" className="text-[var(--danger)]" />;
  }
  if (status === 'waiting') {
    return <Clock size={12} weight="bold" className="text-[var(--warning)]" />;
  }
  return <Circle size={8} weight="bold" className="text-[var(--ink-4)]" />;
}

interface AgentRowProps extends FlatNode {
  selectedId: string;
  focusedId: string;
  collapsed: Set<string>;
  isLocked: boolean;
  hintId: string | null;
  hint: 'hover' | 'focus-visible' | 'active' | null;
  formatCost: (amount: number) => string;
  registerRow: (id: string, element: HTMLLIElement | null) => void;
  onFocusRow: (id: string) => void;
  onSelect: (agent: TreeAgent) => void;
  onToggleFold: (agent: TreeAgent) => void;
}

function AgentRow({
  agent,
  depth,
  selectedId,
  focusedId,
  collapsed,
  isLocked,
  position,
  setSize,
  hintId,
  hint,
  formatCost,
  registerRow,
  onFocusRow,
  onSelect,
  onToggleFold,
}: AgentRowProps) {
  const labelId = useId();
  const children = agent.children ?? [];
  const hasChildren = children.length > 0;
  const isCollapsed = collapsed.has(agent.id);
  const isSelected = selectedId === agent.id;
  const ownHint = hintId === agent.id ? hint : null;
  const descendantCost = children.reduce((sum, child) => sum + branchCost(child), 0);
  const isDim = agent.status === 'queued' || agent.status === 'stopped';
  const ownCost = agent.cost ?? 0;
  const shownCost = hasChildren ? ownCost + descendantCost : ownCost;
  const hasOwnCost = agent.cost !== undefined || hasChildren;
  const meta: string[] = [];
  if (agent.tokens !== undefined) meta.push(`${TOKENS.format(agent.tokens)} tok`);
  if (agent.durationSec !== undefined) meta.push(formatDuration(agent.durationSec));

  return (
    <li
      ref={(element) => registerRow(agent.id, element)}
      role="treeitem"
      aria-level={depth + 1}
      aria-posinset={position}
      aria-setsize={setSize}
      aria-labelledby={`${labelId} ${labelId}-cost`}
      aria-selected={isSelected}
      aria-expanded={hasChildren ? !isCollapsed : undefined}
      tabIndex={isLocked ? -1 : focusedId === agent.id ? 0 : -1}
      data-forced-state={ownHint ?? undefined}
      onFocus={() => onFocusRow(agent.id)}
      className={`tactile-press focus-ring group relative list-none rounded-[var(--r-sm)] px-2.5 py-2 outline-none transition-[background-color,box-shadow] duration-150 ease-[var(--ease-out)] ${
        isSelected
          ? 'bg-[var(--accent-tint)] shadow-[inset_0_0_0_1px_var(--accent-glow)]'
          : ownHint === 'hover'
            ? 'bg-[var(--bg-surface)]'
            : 'hover:bg-[var(--bg-surface)]'
      } ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      style={depth === 0 ? undefined : { marginTop: '2px', marginLeft: `${Math.min(depth, 4) * 5}%` }}
    >
      {isSelected && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 left-0 top-2 w-[2px] rounded-full bg-[var(--accent)]"
        />
      )}
      {depth > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-2 top-0 h-5 w-2 rounded-bl-[var(--r-xs)] border-b border-l border-[var(--line-strong)]"
        />
      )}

      <div
        className="flex items-start gap-1.5"
        onClick={(event) => {
          event.stopPropagation();
          onSelect(agent);
        }}
      >
        <span className="flex w-5 shrink-0 justify-center pt-px">
          {hasChildren ? (
            <button
              type="button"
              tabIndex={-1}
              disabled={isLocked}
              aria-label={
                isCollapsed
                  ? `Show ${children.length} sub-agents of ${agent.name}`
                  : `Hide ${children.length} sub-agents of ${agent.name}`
              }
              onClick={(event) => {
                event.stopPropagation();
                onToggleFold(agent);
              }}
              className="tactile-press flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-[var(--ink-4)] transition-colors duration-150 ease-[var(--ease-out)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-2)] sm:size-6"
            >
              <CaretRight
                size={12}
                weight="bold"
                className={`transition-transform duration-200 ease-[var(--ease-out)] ${
                  isCollapsed ? '' : 'rotate-90'
                }`}
              />
            </button>
          ) : (
            <span aria-hidden="true" className="flex h-4 items-center">
              <StatusGlyph status={agent.status} />
            </span>
          )}
        </span>

        {hasChildren && (
          <span aria-hidden="true" className="flex w-3 shrink-0 justify-center pt-[5px]">
            <StatusGlyph status={agent.status} />
          </span>
        )}

        <span id={labelId} className="min-w-0 flex-1">
          <span className="flex min-w-0 items-baseline gap-2">
            <span
              className={`truncate text-[length:var(--t-small)] font-medium leading-[1.35] ${
                isDim ? 'text-[var(--ink-3)]' : 'text-[var(--ink-1)]'
              }`}
            >
              {agent.name}
            </span>
            {agent.model && (
              <span
                className="hidden truncate text-[length:var(--t-micro)] text-[var(--ink-4)] sm:inline"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {agent.model}
              </span>
            )}
            <span
              className={`status-label ml-auto shrink-0 text-[length:var(--t-micro)] ${STATUS_TONE[agent.status]}`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {STATUS_LABEL[agent.status]}
            </span>
          </span>
          <span className="mt-1 block [overflow-wrap:anywhere] text-[length:var(--t-meta)] leading-[1.4] text-[var(--ink-3)]">
            {agent.task}
          </span>
          {(meta.length > 0 || hasChildren) && (
            <span
              className="mt-0.5 block text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {meta.join(' · ')}
              {hasChildren && (
                <span className="hidden sm:inline">
                  {meta.length > 0 && ' · '}{children.length} {children.length === 1 ? 'sub-agent' : 'sub-agents'}
                </span>
              )}
            </span>
          )}
        </span>

        {' '}
        <span id={`${labelId}-cost`} className="flex shrink-0 flex-col items-end pl-1">
          <span
            className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-2)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {hasOwnCost ? formatCost(shownCost) : '—'}
          </span>
          {hasChildren && (
            <span
              className="text-[length:var(--t-micro)] uppercase tracking-[0.08em] text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              branch
            </span>
          )}
        </span>
      </div>

      {hasChildren && isCollapsed && (
        <div className="relative mt-0.5 border-l border-[var(--line)] pb-0.5 pl-3" style={{ marginLeft: '8px' }}>
          <button
            type="button"
            disabled={isLocked}
            onClick={(event) => {
              event.stopPropagation();
              onToggleFold(agent);
            }}
            className="tactile-press focus-ring flex items-center gap-1.5 rounded-[4px] py-0.5 text-[length:var(--t-micro)] text-[var(--ink-4)] transition-colors duration-150 ease-[var(--ease-out)] hover:text-[var(--ink-2)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span aria-hidden="true" className="absolute -left-px top-[9px] h-px w-2 bg-[var(--line-strong)]" />
            <span>
              {children.length === 1 ? '1 sub-agent' : `${children.length} sub-agents`} folded ·{' '}
              {formatCost(descendantCost)}
            </span>
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * The run as an org chart: an orchestrator and the agents it started, with
 * status, spend per branch and branches that fold to one line. The tree is a
 * single roving-focus stop with arrow-key navigation, Left/Right folding and
 * Enter selection.
 */
export function AgentTree({
  root = DEFAULT_AGENT_TREE,
  title = 'Agents',
  collapsed,
  defaultCollapsed = [],
  onCollapsedChange,
  selectedId,
  onSelect,
  formatCost = defaultFormatCost,
  className = '',
}: AgentTreeProps) {
  const forcedState = useForcedState();
  const rowRefs = useRef<Map<string, HTMLLIElement | null>>(new Map());

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';
  const isLocked = isDisabled || isLoading;

  const [internalCollapsed, setInternalCollapsed] = useState<string[]>(defaultCollapsed);
  const [internalSelected, setInternalSelected] = useState<string>(root.id);
  const [focusedId, setFocusedId] = useState<string>(root.id);

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({ disabled: isLocked });

  const collapsedIds = collapsed ?? internalCollapsed;
  const collapsedSet = useMemo(() => new Set(collapsedIds), [collapsedIds]);
  const selected = selectedId ?? internalSelected;

  const flat = useMemo(() => flattenTree(root, collapsedSet), [root, collapsedSet]);
  const navIds = useMemo(() => flat.map((entry) => entry.agent.id), [flat]);
  const focusTarget = navIds.includes(focusedId) ? focusedId : root.id;
  const totalCost = branchCost(root);
  const totalAgents = branchAgents(root);
  const running = flat.filter((entry) => entry.agent.status === 'running').length;
  const waiting = flat.filter((entry) => entry.agent.status === 'waiting').length;

  // Force the inspected state onto the first sub-agent: the orchestrator row is
  // selected by default, so a hint there would be hard to tell from selection.
  const hintId = simulateHover || simulateFocus || simulateActive ? navIds[1] ?? root.id : null;
  const hint: 'hover' | 'focus-visible' | 'active' | null = simulateHover
    ? 'hover'
    : simulateFocus
      ? 'focus-visible'
      : simulateActive
        ? 'active'
        : null;

  const registerRow = (id: string, element: HTMLLIElement | null) => {
    rowRefs.current.set(id, element);
  };

  const focusRow = (id: string) => {
    setFocusedId(id);
    rowRefs.current.get(id)?.focus();
  };

  const setCollapsedIds = (next: string[]) => {
    if (collapsed === undefined) setInternalCollapsed(next);
    onCollapsedChange?.(next);
  };

  const toggleFold = (agent: TreeAgent) => {
    if (isLocked) return;
    if (collapsedSet.has(agent.id)) {
      setCollapsedIds(collapsedIds.filter((id) => id !== agent.id));
    } else {
      setCollapsedIds([...collapsedIds, agent.id]);
    }
  };

  const selectAgent = (agent: TreeAgent) => {
    if (isLocked) return;
    if (selectedId === undefined) setInternalSelected(agent.id);
    onSelect?.(agent);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (isLocked) return;
    const index = navIds.indexOf(focusTarget);
    if (index === -1) return;
    const node = flat[index];

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusRow(navIds[(index + 1) % navIds.length]);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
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
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const kids = node.agent.children ?? [];
      if (kids.length === 0) return;
      if (collapsedSet.has(node.agent.id)) toggleFold(node.agent);
      else focusRow(kids[0].id);
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (node.agent.children?.length && !collapsedSet.has(node.agent.id)) {
        toggleFold(node.agent);
      } else if (node.parentId) {
        focusRow(node.parentId);
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      selectAgent(node.agent);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      if (node.agent.children?.length) toggleFold(node.agent);
      else selectAgent(node.agent);
    }
  };

  return (
    <div
      ref={rimRef}
      {...rimProps}
      data-state={forcedState}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      className={`machined-sheen panel w-full max-w-[560px] overflow-hidden rounded-[var(--r-lg)] transition-opacity duration-200 ease-[var(--ease-out)] ${
        isDisabled ? 'pointer-events-none opacity-45' : ''
      } ${className}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[var(--line)] px-3.5 py-2.5">
        <span className="text-[length:var(--t-body)] font-semibold tracking-[-0.025em] text-[var(--ink-1)]">{title}</span>
        <span className="flex items-baseline gap-2.5">
          {waiting > 0 && (
            <span
              className="text-[length:var(--t-micro)] text-[var(--warning-ink)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {waiting} needs you
            </span>
          )}
          <span
            className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {totalAgents} agents · {running} running · {formatCost(totalCost)}
          </span>
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-1 p-2" aria-hidden="true">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="skeleton-sweep flex h-8 items-center gap-2.5 rounded-[var(--r-sm)] py-1.5"
              style={{ paddingLeft: `${8 + (row === 0 ? 0 : Math.min(row, 2) * 14)}px` }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--bg-hover)]" />
              <span className="h-2 w-[38%] rounded-[3px] bg-[var(--bg-hover)]" />
              <span className="ml-auto mr-1 h-2 w-10 rounded-[3px] bg-[var(--bg-hover)]" />
            </div>
          ))}
          <span role="status" className="sr-only">
            Loading agent tree
          </span>
        </div>
      ) : (
        <ul
          role="tree"
          aria-label={`${title} tree`}
          className="m-0 flex list-none flex-col p-2"
          onKeyDown={handleKeyDown}
        >
          {flat.map((node) => (
            <AgentRow
              key={node.agent.id}
              {...node}
              selectedId={selected}
              focusedId={focusTarget}
              collapsed={collapsedSet}
              isLocked={isLocked}
              hintId={hintId}
              hint={hint}
              formatCost={formatCost}
              registerRow={registerRow}
              onFocusRow={setFocusedId}
              onSelect={selectAgent}
              onToggleFold={toggleFold}
            />
          ))}
        </ul>
      )}

      <span role="status" className="sr-only">
        {`${totalAgents} agents, ${running} running, ${waiting} waiting for a decision, ${formatCost(totalCost)} spent`}
      </span>
    </div>
  );
}
