import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Avatar } from '../components/Avatar';
import { Badge, type BadgeTone } from '../components/Badge';
import { SegmentedControl } from '../components/SegmentedControl';

/**
 * MissionTimeline — a composed "block" section for the library: every agent on
 * one clock, one lane per agent or tool, work spans sized by duration, a shared
 * now line and handoff markers on the lane boundaries.
 *
 * Times are minutes from the fixture window start (13:00), so the plate is
 * deterministic in every screenshot. The lanes scroll horizontally inside their
 * own frame on narrow screens; lane labels stay pinned while the clock scrolls.
 * Selecting a span opens a small inspection row. Filtering is delegated to the
 * shared SegmentedControl. Only CSS transitions are used, so the shared
 * reduced-motion path covers the whole block.
 */

type MissionStatus = 'running' | 'waiting' | 'done' | 'failed';

interface MissionSpan {
  id: string;
  title: string;
  /** Minutes from the window start. */
  start: number;
  end: number;
  tool: string;
  model: string;
  cost: number;
  status: MissionStatus;
}

interface MissionLane {
  id: string;
  name: string;
  status: MissionStatus;
  kind: 'agent' | 'tool';
  /** Sub-agents sit under the orchestrator; the lane label draws the rail. */
  child: boolean;
  spans: MissionSpan[];
}

type FilterValue = 'all' | 'running' | 'needs-you';

const WINDOW_MINUTES = 105;
const NOW_MINUTE = 96;
const CLOCK_START_MINUTES = 13 * 60;
const TICKS = [0, 15, 30, 45, 60, 75, 90, 105];
const DEFAULT_SPAN_ID = 'billing-refund';

const LANES: MissionLane[] = [
  {
    id: 'orchestrator',
    name: 'Orchestrator',
    status: 'running',
    kind: 'agent',
    child: false,
    spans: [
      {
        id: 'plan',
        title: 'Plan the release',
        start: 2,
        end: 16,
        tool: 'plan.schedule',
        model: 'Opus 4.5',
        cost: 0.08,
        status: 'done',
      },
      {
        id: 'coordinate',
        title: 'Coordinate handoffs',
        start: 18,
        end: 96,
        tool: 'agents.dispatch',
        model: 'Sonnet 4.5',
        cost: 0.19,
        status: 'running',
      },
    ],
  },
  {
    id: 'research',
    name: 'Research',
    status: 'running',
    kind: 'agent',
    child: true,
    spans: [
      {
        id: 'research-scan',
        title: 'Scan five pricing pages',
        start: 6,
        end: 34,
        tool: 'browser.scan',
        model: 'Haiku 4.5',
        cost: 0.03,
        status: 'done',
      },
      {
        id: 'research-summary',
        title: 'Summarize the findings',
        start: 38,
        end: 96,
        tool: 'docs.summarize',
        model: 'Sonnet 4.5',
        cost: 0.07,
        status: 'running',
      },
    ],
  },
  {
    id: 'draft',
    name: 'Draft',
    status: 'done',
    kind: 'agent',
    child: true,
    spans: [
      {
        id: 'draft-outline',
        title: 'Outline the launch',
        start: 36,
        end: 52,
        tool: 'docs.outline',
        model: 'Sonnet 4.5',
        cost: 0.04,
        status: 'done',
      },
      {
        id: 'draft-copy',
        title: 'Draft the page copy',
        start: 54,
        end: 84,
        tool: 'docs.write',
        model: 'Sonnet 4.5',
        cost: 0.11,
        status: 'done',
      },
    ],
  },
  {
    id: 'billing',
    name: 'Billing',
    status: 'waiting',
    kind: 'agent',
    child: true,
    spans: [
      {
        id: DEFAULT_SPAN_ID,
        title: 'Refund $240 to Acme',
        start: 58,
        end: 96,
        tool: 'payments.refund',
        model: 'Opus 4.5',
        cost: 0.06,
        status: 'waiting',
      },
    ],
  },
  {
    id: 'qa',
    name: 'QA',
    status: 'running',
    kind: 'agent',
    child: true,
    spans: [
      {
        id: 'qa-links',
        title: 'Check links and alt text',
        start: 62,
        end: 96,
        tool: 'browser.audit',
        model: 'Haiku 4.5',
        cost: 0.02,
        status: 'running',
      },
    ],
  },
  {
    id: 'migration',
    name: 'Migration',
    status: 'failed',
    kind: 'agent',
    child: true,
    spans: [
      {
        id: 'migration-table',
        title: 'Migrate price table',
        start: 12,
        end: 28,
        tool: 'db.migrate',
        model: 'Haiku 4.5',
        cost: 0.01,
        status: 'failed',
      },
    ],
  },
  {
    id: 'tools',
    name: 'Tools',
    status: 'running',
    kind: 'tool',
    child: true,
    spans: [
      {
        id: 'tool-search',
        title: 'web.search',
        start: 8,
        end: 21,
        tool: 'web.search',
        model: 'Haiku 4.5',
        cost: 0.002,
        status: 'done',
      },
      {
        id: 'tool-fetch',
        title: 'browser.fetch',
        start: 24,
        end: 38,
        tool: 'browser.fetch',
        model: 'Haiku 4.5',
        cost: 0.002,
        status: 'done',
      },
      {
        id: 'tool-read',
        title: 'repo.read',
        start: 48,
        end: 62,
        tool: 'repo.read',
        model: 'Haiku 4.5',
        cost: 0.001,
        status: 'done',
      },
      {
        id: 'tool-watch',
        title: 'agents.watch',
        start: 78,
        end: 96,
        tool: 'agents.watch',
        model: 'Haiku 4.5',
        cost: 0.001,
        status: 'running',
      },
    ],
  },
];

interface HandoffMark {
  /** Boundary after this lane index. */
  afterLane: number;
  at: number;
  tone: 'neutral' | 'warning' | 'danger';
  title: string;
}

const HANDOFFS: HandoffMark[] = [
  { afterLane: 0, at: 6, tone: 'neutral', title: 'Research started' },
  { afterLane: 1, at: 36, tone: 'neutral', title: 'Draft started' },
  { afterLane: 2, at: 66, tone: 'warning', title: 'Approval requested' },
  { afterLane: 4, at: 26, tone: 'danger', title: 'Migration failed' },
];

const STATUS_LABEL: Record<MissionStatus, string> = {
  running: 'Running',
  waiting: 'Needs you',
  done: 'Done',
  failed: 'Failed',
};

const STATUS_INK: Record<MissionStatus, string> = {
  running: 'text-[var(--accent-ink)]',
  waiting: 'text-[var(--warning-ink)]',
  done: 'text-[var(--success-ink)]',
  failed: 'text-[var(--danger-ink)]',
};

const STATUS_DOT: Record<MissionStatus, string> = {
  running: 'var(--accent)',
  waiting: 'var(--warning)',
  done: 'var(--success)',
  failed: 'var(--danger)',
};

const BADGE_TONE: Record<MissionStatus, BadgeTone> = {
  running: 'accent',
  waiting: 'warning',
  done: 'success',
  failed: 'danger',
};

const RUNNING_LANES = LANES.filter((lane) => lane.status === 'running').length;
const NEEDS_LANES = LANES.filter(
  (lane) => lane.status === 'waiting' || lane.status === 'failed',
).length;

const FILTER_OPTIONS: Array<{ value: FilterValue; label: string }> = [
  { value: 'all', label: `All ${LANES.length}` },
  { value: 'running', label: `Running ${RUNNING_LANES}` },
  { value: 'needs-you', label: `Needs you ${NEEDS_LANES}` },
];

const SPAN_INDEX = new Map<string, { span: MissionSpan; lane: MissionLane }>();
for (const lane of LANES) {
  for (const span of lane.spans) SPAN_INDEX.set(span.id, { span, lane });
}

function clockLabel(offset: number): string {
  const total = CLOCK_START_MINUTES + offset;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function laneMatches(lane: MissionLane, filter: FilterValue): boolean {
  if (filter === 'all') return true;
  if (filter === 'running') return lane.status === 'running';
  return lane.status === 'waiting' || lane.status === 'failed';
}

function spanPct(offset: number): number {
  return (offset / WINDOW_MINUTES) * 100;
}

function spanDuration(span: MissionSpan): string {
  return `${span.end - span.start}m`;
}

function formatCost(cost: number): string {
  return `$${cost.toFixed(2)}`;
}

const nowPct = spanPct(NOW_MINUTE);
const trackStyle = { left: 'var(--tl-label)', right: 0 };

export function MissionTimeline({ className = '' }: { className?: string }) {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_SPAN_ID);
  const scrollRef = useRef<HTMLDivElement>(null);
  const spanRefs = useRef(new Map<string, HTMLButtonElement>());

  const visibleLanes = useMemo(
    () => LANES.filter((lane) => laneMatches(lane, filter)),
    [filter],
  );
  const orderedVisibleIds = useMemo(
    () => visibleLanes.flatMap((lane) => lane.spans.map((span) => span.id)),
    [visibleLanes],
  );

  // Bring the current work into view on narrow screens.
  useEffect(() => {
    const element = scrollRef.current;
    if (!element || element.scrollWidth <= element.clientWidth + 1) return;
    const label = element.querySelector<HTMLElement>('.tl-label');
    const labelWidth = label?.clientWidth ?? 0;
    const trackWidth = element.scrollWidth - labelWidth;
    const nowX = labelWidth + trackWidth * (NOW_MINUTE / WINDOW_MINUTES);
    // Aim the now line at roughly two thirds of the un-pinned track.
    const visibleTrack = Math.max(0, element.clientWidth - labelWidth);
    const desired = nowX - labelWidth - visibleTrack * 0.65;
    element.scrollLeft = Math.max(0, Math.min(element.scrollWidth - element.clientWidth, desired));
  }, []);

  // A hidden selection follows the filter to the first visible span.
  useEffect(() => {
    const stillVisible = visibleLanes.some((lane) =>
      lane.spans.some((span) => span.id === selectedId),
    );
    if (stillVisible) return;
    const firstSpan = visibleLanes[0]?.spans[0];
    if (firstSpan) setSelectedId(firstSpan.id);
  }, [visibleLanes, selectedId]);

  const selected = SPAN_INDEX.get(selectedId) ?? SPAN_INDEX.get(DEFAULT_SPAN_ID);
  const selectedSpan = selected?.span ?? LANES[0].spans[0];
  const selectedLane = selected?.lane ?? LANES[0];

  const selectByIndex = (index: number) => {
    const bounded = Math.max(0, Math.min(orderedVisibleIds.length - 1, index));
    const id = orderedVisibleIds[bounded];
    if (!id) return;
    setSelectedId(id);
    const target = spanRefs.current.get(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  };

  const handleSpanKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const currentIndex = orderedVisibleIds.findIndex((id) => spanRefs.current.get(id) === event.currentTarget);
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectByIndex((currentIndex + 1) % orderedVisibleIds.length);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectByIndex(
        (currentIndex - 1 + orderedVisibleIds.length) % orderedVisibleIds.length,
      );
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectByIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectByIndex(orderedVisibleIds.length - 1);
    }
  };

  return (
    <div
      data-library-item="mission-timeline"
      className={`w-full bg-[var(--bg-stage)] text-[var(--ink-1)] ${className}`}
    >
      <style href="block-mission-timeline" precedence="default">
        {timelineCss}
      </style>

      <div className="flex w-full flex-col gap-3.5 p-3.5 md:gap-4 md:p-5">
        <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
          <div className="min-w-0">
            <h2 className="text-[length:var(--t-title)] font-semibold tracking-[-0.035em] text-[var(--ink-1)]">
              Mission timeline
            </h2>
          </div>

          <div className="flex min-w-0 flex-col items-start gap-1.5 sm:items-end">
            <SegmentedControl<FilterValue>
              options={FILTER_OPTIONS}
              value={filter}
              onChange={setFilter}
              ariaLabel="Filter lanes by status"
              mono={false}
              size="sm"
            />
          </div>
        </header>

        <section
          aria-label="Agent lanes on a shared clock"
          className="overflow-hidden rounded-[var(--r-md)] bg-[var(--bg-panel)] shadow-[var(--rim-full),var(--shadow-1)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--line-soft)] px-3 py-2">
            <span
              className="truncate text-[length:var(--t-micro)] uppercase tracking-[0.12em] text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {clockLabel(0)} → {clockLabel(WINDOW_MINUTES)}
            </span>
            <span
              className="flex items-center gap-1.5 whitespace-nowrap text-[length:var(--t-micro)] uppercase tracking-[0.12em] text-[var(--accent-ink)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <span className="h-2.5 w-px bg-[var(--accent)]" aria-hidden="true" />
              Now {clockLabel(NOW_MINUTE)}
            </span>
          </div>

          <div className="tl-viewport relative">
            <div
              ref={scrollRef}
              className="tl-scroll data-table-scroll overflow-x-auto"
              onScroll={event => {
                const scroller = event.currentTarget;
                scroller.style.setProperty('--tl-offset', `${scroller.scrollLeft}px`);
              }}
            >
              <div className="tl-canvas">
                {/* Axis: one shared clock for every lane. */}
                <div className="tl-axis flex h-8 border-b border-[var(--line-soft)]">
                  <div className="tl-label sticky left-0 z-30 flex w-[var(--tl-label)] shrink-0 items-center border-r border-[var(--line-soft)] bg-[var(--bg-panel)] pl-3 pr-2">
                    <span
                      className="text-[length:var(--t-micro)] uppercase tracking-[0.14em] text-[var(--ink-4)]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      Agent · {visibleLanes.length}
                    </span>
                  </div>
                  <div className="relative flex-1">
                    {TICKS.map((minute) => {
                      const isLast = minute === WINDOW_MINUTES;
                      const showLabel = minute % 30 === 0 || isLast;
                      return (
                        <span
                          key={minute}
                          className="tl-tick"
                          data-major={showLabel || undefined}
                          style={{ left: `${spanPct(minute)}%` }}
                          aria-hidden="true"
                        >
                          {showLabel ? (
                            <span
                              className={`tl-tick-label ${minute === 0 ? '' : isLast ? '-translate-x-full' : '-translate-x-1/2'}`}
                            >
                              {clockLabel(minute)}
                            </span>
                          ) : null}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="tl-rows relative">
                  {/* Faint rail lines for the 15-minute ticks, behind the spans. */}
                  <div className="tl-guides" style={trackStyle} aria-hidden="true">
                    {TICKS.map((minute) => (
                      <span
                        key={minute}
                        style={{ left: `${spanPct(minute)}%` }}
                        className="tl-guide"
                      />
                    ))}
                  </div>

                  {visibleLanes.map((lane) => (
                    <div key={lane.id} className="tl-row flex border-b border-[var(--line-soft)] last:border-b-0">
                      <div
                        className="tl-label sticky left-0 z-30 flex w-[var(--tl-label)] shrink-0 items-center gap-2 border-r border-[var(--line-soft)] bg-[var(--bg-panel)] pl-2.5 pr-2"
                        data-child={lane.child || undefined}
                      >
                        <span className="tl-rail" aria-hidden="true" />
                        <Avatar
                          name={lane.name}
                          seed={lane.id}
                          size={24}
                          kind="agent"
                          decorative
                        />
                        <div className="flex min-w-0 flex-col">
                          <span className="truncate text-[length:var(--t-meta)] font-medium leading-[1.25] text-[var(--ink-1)]">
                            {lane.name}
                          </span>
                          <span
                            className="flex items-center gap-1 truncate text-[length:var(--t-micro)] leading-[1.3]"
                          >
                            <span
                              className="h-1 w-1 shrink-0 rounded-full"
                              style={{ background: STATUS_DOT[lane.status] }}
                              aria-hidden="true"
                            />
                            <span className={`truncate ${STATUS_INK[lane.status]}`}>
                              {STATUS_LABEL[lane.status]}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="relative flex-1 [container-type:inline-size]">
                        {lane.spans.map((span) => {
                          const isSelected = span.id === selectedId;
                          return (
                            <button
                              key={span.id}
                              type="button"
                              ref={(element) => {
                                if (element) spanRefs.current.set(span.id, element);
                                else spanRefs.current.delete(span.id);
                              }}
                              onClick={() => setSelectedId(span.id)}
                              onKeyDown={handleSpanKeyDown}
                              aria-pressed={isSelected}
                              aria-label={`${span.title}, ${STATUS_LABEL[span.status]}, ${spanDuration(span)}`}
                              title={`${span.title} · ${clockLabel(span.start)} – ${clockLabel(span.end)}`}
                              data-status={span.status}
                              data-selected={isSelected || undefined}
                              data-kind={lane.kind}
                              className="tl-span focus-ring"
                              style={{
                                left: `${spanPct(span.start)}%`,
                                width: `${spanPct(span.end - span.start)}%`,
                              }}
                            >
                              {/* Truncate within the visible part, even under the pinned labels. */}
                              <span className="truncate" style={{ maxWidth: `calc(${spanPct(span.end)}cqw - var(--tl-offset, 0px) - 14px)` }}>
                                {span.title}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {/* Handoff markers sit on the boundary between two lanes. */}
                  {filter === 'all'
                    ? HANDOFFS.map((handoff) => (
                        <span
                          key={`${handoff.afterLane}-${handoff.at}`}
                          className="tl-handoff"
                          data-tone={handoff.tone}
                          title={`${handoff.title} · ${clockLabel(handoff.at)}`}
                          style={{
                            left: `calc(var(--tl-label) + (100% - var(--tl-label)) * ${(handoff.at / WINDOW_MINUTES).toFixed(4)})`,
                            top: `calc(var(--tl-row) * ${handoff.afterLane + 1})`,
                          }}
                          aria-hidden="true"
                        >
                          <span className="tl-handoff-line" />
                          <span className="tl-handoff-diamond" />
                        </span>
                      ))
                    : null}

                  {/* The shared now line. */}
                  <span
                    className="tl-now"
                    style={{
                      left: `calc(var(--tl-label) + (100% - var(--tl-label)) * ${(nowPct / 100).toFixed(4)})`,
                    }}
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Selected span inspection: tool, model, duration and cost. */}
          <div className="border-t border-[var(--line-soft)]">
            <div
              key={selectedSpan.id}
              className="tl-detail flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5"
              aria-live="polite"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="shrink-0 text-[length:var(--t-micro)] uppercase tracking-[0.12em] text-[var(--ink-4)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {selectedLane.name}
                </span>
                <span className="text-[length:var(--t-small)] font-medium text-[var(--ink-1)] [overflow-wrap:anywhere]">
                  {selectedSpan.title}
                </span>
                <Badge tone={BADGE_TONE[selectedSpan.status]} size="sm" dot>
                  {STATUS_LABEL[selectedSpan.status]}
                </Badge>
              </div>

              <dl className="grid w-full grid-cols-2 gap-x-4 gap-y-1 sm:ml-auto sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-y-1.5">
                {[
                  { label: 'Tool', value: selectedSpan.tool, wide: true },
                  { label: 'Model', value: selectedSpan.model, wide: true },
                  { label: 'Duration', value: spanDuration(selectedSpan) },
                  { label: 'Cost', value: formatCost(selectedSpan.cost) },
                ].map((field) => (
                  <div
                    key={field.label}
                    className={`flex min-w-0 items-baseline gap-1.5 ${field.wide ? 'col-span-2 sm:col-auto' : ''}`}
                  >
                    <dt
                      className="text-[length:var(--t-micro)] uppercase tracking-[0.12em] text-[var(--ink-4)]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {field.label}
                    </dt>
                    <dd
                      className="m-0 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-2)]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {field.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Legend: status tints, the handoff diamond and the now line. */}
          <div
            className="hidden flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--line-soft)] px-3 py-2 text-[length:var(--t-micro)] text-[var(--ink-4)] sm:flex"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {(['running', 'done', 'waiting', 'failed'] as MissionStatus[]).map((status) => (
              <span key={status} className="flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 rounded-[1px]"
                  style={{ background: STATUS_DOT[status] }}
                  aria-hidden="true"
                />
                {STATUS_LABEL[status]}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className="tl-legend-mark" aria-hidden="true" />
              Handoff
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-px bg-[var(--accent)]" aria-hidden="true" />
              Now
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

const timelineCss = /* css */ `
.tl-canvas {
  --tl-label: 108px;
  --tl-row: 50px;
  min-width: calc(var(--tl-label) + 850px);
}

@media (max-width: 639px) {
  .tl-canvas { --tl-row: 46px; }
  .tl-label > :is(.tl-rail, .tl-rail + *) { display: none; }
  .tl-detail > div { flex-wrap: wrap; }
}

@media (min-width: 640px) {
  .tl-canvas {
    --tl-label: 180px;
    --tl-row: 50px;
  }
}

.tl-scroll {
  scrollbar-gutter: auto;
}

.tl-axis {
  position: relative;
}

.tl-tick {
  position: absolute;
  bottom: 0;
  width: 1px;
  height: 5px;
  background: var(--line);
}

.tl-tick[data-major] {
  height: 9px;
  background: var(--line-strong);
}

.tl-tick-label {
  position: absolute;
  bottom: 10px;
  left: 0;
  white-space: nowrap;
  font-family: var(--font-mono);
  font-size: var(--t-micro);
  letter-spacing: 0.06em;
  color: var(--ink-4);
}


.tl-guides {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 0;
  pointer-events: none;
}

.tl-guide {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--line-soft);
}

.tl-row {
  position: relative;
  height: var(--tl-row);
}

.tl-label {
  /* Sticky labels stay put while the clock scrolls underneath. */
  isolation: isolate;
}

.tl-rail {
  position: relative;
  width: 7px;
  align-self: stretch;
  flex-shrink: 0;
}

.tl-label[data-child] .tl-rail::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--line);
}

.tl-label[data-child] .tl-rail::after {
  content: "";
  position: absolute;
  left: 3px;
  top: 50%;
  width: 4px;
  height: 1px;
  background: var(--line);
}

.tl-span {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  height: 30px;
  min-width: 24px;
  padding: 0 7px;
  overflow: clip;
  white-space: nowrap;
  border: 0;
  border-radius: var(--r-sm);
  scroll-margin-inline-start: var(--tl-label);
  cursor: pointer;
  font-family: var(--font-mono);
  font-size: var(--t-micro);
  letter-spacing: 0.01em;
  text-align: left;
  transition:
    background-color 160ms var(--ease-out),
    box-shadow 160ms var(--ease-out),
    color 160ms var(--ease-out);
}

.tl-span > span {
  position: sticky;
  left: calc(var(--tl-label) + 7px);
  z-index: 1;
}

.tl-span[data-kind="agent"] {
  font-family: var(--font-sans);
  font-size: var(--t-meta);
  font-weight: 500;
  letter-spacing: 0;
}

.tl-span[data-status="running"] {
  background: linear-gradient(90deg, var(--accent-tint), transparent), var(--accent-tint);
  color: var(--ink-1);
  box-shadow: inset 0 0 0 1px var(--accent-glow);
}

.tl-span[data-status="done"] {
  background: var(--success-soft);
  color: var(--success-ink);
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--success) 22%, transparent);
}

.tl-span[data-status="waiting"] {
  background: var(--warning-soft);
  color: var(--warning-ink);
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--warning) 26%, transparent);
}

.tl-span[data-status="failed"] {
  background: var(--danger-soft);
  color: var(--danger-ink);
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--danger) 24%, transparent);
}

.tl-span:hover {
  box-shadow: var(--rim-full), var(--shadow-1);
}

.tl-span[data-selected] {
  outline: 1.5px solid var(--focus-ring);
  outline-offset: 1px;
}

.tl-handoff {
  position: absolute;
  z-index: 20;
  width: 11px;
  height: 11px;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.tl-handoff-line {
  position: absolute;
  left: 50%;
  top: -7px;
  bottom: -7px;
  width: 1px;
  transform: translateX(-50%);
  background: var(--line-strong);
}

.tl-handoff-diamond {
  position: absolute;
  inset: 2px;
  transform: rotate(45deg);
  background: var(--bg-panel);
  box-shadow: inset 0 0 0 1px var(--ink-2);
}

.tl-handoff[data-tone="warning"] .tl-handoff-diamond {
  box-shadow: inset 0 0 0 1px var(--warning);
}

.tl-handoff[data-tone="danger"] .tl-handoff-diamond {
  box-shadow: inset 0 0 0 1px var(--danger);
}

.tl-handoff[data-tone="warning"] .tl-handoff-line {
  background: color-mix(in oklab, var(--warning) 45%, transparent);
}

.tl-handoff[data-tone="danger"] .tl-handoff-line {
  background: color-mix(in oklab, var(--danger) 45%, transparent);
}

.tl-now {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 20;
  width: 1px;
  background: var(--accent);
  pointer-events: none;
}

.tl-now::before {
  content: "";
  position: absolute;
  top: -2px;
  left: 50%;
  width: 5px;
  height: 5px;
  transform: translateX(-50%);
  border-radius: 50%;
  background: var(--accent);
}

.tl-legend-mark {
  width: 8px;
  height: 8px;
  transform: rotate(45deg);
  box-shadow: inset 0 0 0 1px var(--ink-2);
}

.tl-detail {
  min-height: 43px;
  animation: tl-detail-in 170ms var(--ease-out) both;
}

@keyframes tl-detail-in {
  from {
    opacity: 0;
    transform: translateY(2px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
`;
