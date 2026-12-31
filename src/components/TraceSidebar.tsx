import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import { BrandMark } from '../studio/BrandMark';
import { LockSimple } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { CATEGORY_LABELS } from '../data/primitives';
import type { PrimitiveId, PrimitiveMeta } from '../types/studio';

export interface TraceSidebarProps {
  items: PrimitiveMeta[];
  activeId: PrimitiveId;
  onSelect: (id: PrimitiveId) => void;
  standalonePreview?: boolean;
  className?: string;
}

const CATEGORY_ORDER: Array<PrimitiveMeta['category']> = [
  'INPUT & REASONING',
  'AGENTS & RUNS',
  'AI OUTPUT',
  'STAGE & MEDIA',
  'WORKBENCH',
  'CONTROLS',
  'CREATION STUDIO',
  'DATA & STATUS',
  'ESSENTIALS',
];

export function TraceSidebar({
  items,
  activeId,
  onSelect,
  standalonePreview = false,
  className = '',
}: TraceSidebarProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const trackWrapperRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [traceMetrics, setTraceMetrics] = useState({
    startY: 10,
    targetY: 26,
    ready: false,
  });
  const [hoveredId, setHoveredId] = useState<PrimitiveId | null>(null);
  const [ghostY, setGhostY] = useState<number | null>(null);
  const [focusedId, setFocusedId] = useState<PrimitiveId>(activeId);

  const groupedItems = useMemo(() => {
    return CATEGORY_ORDER.map((category) => ({
      category,
      entries: items.filter((item) => item.category === category),
    })).filter((group) => group.entries.length > 0);
  }, [items]);

  const navigableIds = useMemo(() => {
    return groupedItems.flatMap((group) =>
      group.entries.filter((item) => item.available).map((item) => item.id),
    );
  }, [groupedItems]);

  useEffect(() => {
    setFocusedId(activeId);
  }, [activeId]);

  const simulatedHoverId: PrimitiveId | null = useMemo(() => {
    if (!standalonePreview || forcedState !== 'hover') return null;
    const index = navigableIds.indexOf(activeId);
    return navigableIds[index + 1] ?? navigableIds[index - 1] ?? null;
  }, [standalonePreview, forcedState, activeId, navigableIds]);

  const effectiveHoverId = hoveredId ?? simulatedHoverId;

  const measurePositions = useCallback(() => {
    const wrapperEl = trackWrapperRef.current;
    const activeEl = itemRefs.current[activeId];
    if (!wrapperEl || !activeEl) return;

    const wrapperRect = wrapperEl.getBoundingClientRect();
    const scale = wrapperEl.offsetHeight / (wrapperRect.height || 1);
    const activeRect = activeEl.getBoundingClientRect();

    const groupContainer = activeEl.closest('[data-trace-group]');
    const headerEl = groupContainer?.querySelector('[data-trace-header]');
    const headerRect = headerEl?.getBoundingClientRect();

    const startY = headerRect ? Math.max(4, (headerRect.bottom - wrapperRect.top) * scale + 6) : 8;
    const targetY = Math.round((activeRect.top - wrapperRect.top + activeRect.height / 2) * scale);

    setTraceMetrics({ startY: Math.round(startY), targetY, ready: true });

    if (effectiveHoverId && effectiveHoverId !== activeId) {
      const hoverEl = itemRefs.current[effectiveHoverId];
      if (hoverEl) {
        const hoverRect = hoverEl.getBoundingClientRect();
        setGhostY(Math.round((hoverRect.top - wrapperRect.top + hoverRect.height / 2) * scale));
        return;
      }
    }
    setGhostY(null);
  }, [activeId, effectiveHoverId]);

  useLayoutEffect(() => {
    measurePositions();
  }, [measurePositions, items]);

  useLayoutEffect(() => {
    const viewport = scrollContainerRef.current;
    const active = itemRefs.current[activeId];
    if (viewport && active) {
      // Only move the rail, even when it lives inside the catalog scroller.
      const bounds = viewport.getBoundingClientRect();
      const row = active.getBoundingClientRect();
      viewport.scrollTop += ((row.top + row.height / 2 - bounds.top) * viewport.offsetHeight) /
        (bounds.height || 1) - viewport.clientHeight / 2;
    }
    measurePositions();
    // Only active-item changes may auto-scroll. Hover-driven measurement must
    // never pull the rail back to the active row while the user browses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, standalonePreview, forcedState === 'loading']);

  useEffect(() => {
    const wrapperEl = trackWrapperRef.current;
    const scrollEl = scrollContainerRef.current;
    if (!wrapperEl) return;

    let scrollFrame = 0;
    const onScroll = () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        measurePositions();
      });
    };
    const observer = new ResizeObserver(measurePositions);
    observer.observe(wrapperEl);
    scrollEl?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measurePositions);
    return () => {
      observer.disconnect();
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      scrollEl?.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measurePositions);
    };
  }, [measurePositions]);

  const isSidebarDisabled = forcedState === 'disabled';
  const isSidebarLoading = forcedState === 'loading';

  const rovingStopId = useMemo(() => {
    if (navigableIds.includes(focusedId)) return focusedId;
    if (navigableIds.includes(activeId)) return activeId;
    return navigableIds[0] ?? activeId;
  }, [navigableIds, focusedId, activeId]);

  const handleRowKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentId: PrimitiveId) => {
    if (isSidebarDisabled || navigableIds.length === 0) return;

    const currentIdx = navigableIds.indexOf(currentId);
    let nextIdx = -1;

    if (e.key === 'ArrowDown') {
      nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % navigableIds.length;
    } else if (e.key === 'ArrowUp') {
      nextIdx =
        currentIdx === -1
          ? navigableIds.length - 1
          : (currentIdx - 1 + navigableIds.length) % navigableIds.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = navigableIds.length - 1;
    }

    if (nextIdx === -1) return;

    e.preventDefault();
    const nextId = navigableIds[nextIdx];
    setFocusedId(nextId);
    const targetButton = itemRefs.current[nextId];
    targetButton?.focus();
    targetButton?.scrollIntoView({ block: 'nearest' });
  };

  // Orthogonal polyline: vertical trunk, 90° corner, short horizontal into the row.
  const trunkX = 5.5;
  const tipX = 15;
  const pathD = `M ${trunkX} ${traceMetrics.startY} L ${trunkX} ${traceMetrics.targetY} L ${tipX} ${traceMetrics.targetY}`;

  const spring = reducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 34 };
  const ghostSpring = reducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 480, damping: 36 };

  return (
    <aside
      aria-label="Component primitives navigation"
      data-state={forcedState}
      className={`flex select-none flex-col ${
        standalonePreview
          ? 'panel max-h-[460px] w-[272px] max-w-full rounded-[var(--r-lg)] p-3'
          : 'h-full w-[256px] bg-transparent py-2 pl-1 pr-0'
      } ${isSidebarDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''} ${className}`}
    >
      {/* Identity */}
      <div className="flex items-center justify-between px-2 pb-5 pt-2">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-[length:var(--t-body)] font-semibold tracking-[-0.035em] text-[var(--ink-1)]">
            eazy-ui
          </span>
        </div>
      </div>

      {/* Rail */}
      <div
        ref={scrollContainerRef}
        className="relative -mr-1 flex-1 overflow-x-hidden overflow-y-auto pr-1"
      >
        {isSidebarLoading ? (
          <div className="space-y-6 px-2 pt-1" aria-busy="true" aria-label="Loading navigation">
            {[0, 1].map((groupIdx) => (
              <div key={groupIdx} className="space-y-2">
                <div className="h-2.5 w-24 rounded-[3px] bg-[var(--bg-raised)]" />
                {[0, 1, 2].map((rowIdx) => (
                  <div
                    key={rowIdx}
                    className="skeleton-sweep relative h-8 w-full overflow-hidden rounded-[var(--r-sm)] bg-[var(--bg-surface)]"
                  />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div
            ref={trackWrapperRef}
            className="relative pl-4"
            onMouseLeave={() => setHoveredId(null)}
          >
            {/* Keep the connector aligned with the active row at catalog scale. */}
            {traceMetrics.ready && (
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 h-full w-5 overflow-visible"
              >
                <line
                  x1={trunkX}
                  y1={8}
                  x2={trunkX}
                  y2="96%"
                  stroke="var(--line)"
                  strokeWidth="1"
                />
                <AnimatePresence>
                  {ghostY !== null && (
                    <motion.g
                      key="proximity-ghost"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: reducedMotion ? 0 : 0.14 }}
                    >
                      <motion.line
                        x1={trunkX}
                        x2={trunkX}
                        stroke="var(--line-strong)"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        initial={false}
                        animate={{ y1: ghostY - 5, y2: ghostY + 5 }}
                        transition={ghostSpring}
                      />
                      <motion.line
                        x1={trunkX}
                        x2={tipX - 2.5}
                        stroke="var(--line-strong)"
                        strokeWidth="1"
                        strokeLinecap="round"
                        initial={false}
                        animate={{ y1: ghostY, y2: ghostY }}
                        transition={ghostSpring}
                      />
                      <motion.circle
                        cx={tipX - 2.5}
                        r={1.4}
                        fill="var(--line-strong)"
                        initial={false}
                        animate={{ cy: ghostY }}
                        transition={ghostSpring}
                      />
                    </motion.g>
                  )}
                </AnimatePresence>
                <motion.path
                  d={pathD}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={false}
                  animate={{ d: pathD }}
                  transition={spring}
                />
                <motion.circle
                  cx={tipX}
                  r={2}
                  fill="var(--accent)"
                  initial={false}
                  animate={{ cy: traceMetrics.targetY }}
                  transition={spring}
                />
              </svg>
            )}

            <div className="space-y-6">
              {groupedItems.map((group) => (
                <div key={group.category} data-trace-group={group.category}>
                  <div
                    data-trace-header
                    className="mb-2 px-2.5 text-[length:var(--t-meta)] font-semibold tracking-tight text-[var(--ink-3)]"
                  >
                    {CATEGORY_LABELS[group.category]}
                  </div>

                  <div className="space-y-0.5" role="list">
                    {group.entries.map((item) => {
                      const isActive = item.id === activeId;
                      const isItemDisabled = !item.available || isSidebarDisabled;
                      const simulateHover = simulatedHoverId === item.id;
                      const simulateFocus =
                        standalonePreview && forcedState === 'focus-visible' && isActive;
                      const simulateActivePress =
                        standalonePreview && forcedState === 'active' && isActive;

                      return (
                        <div key={item.id} role="listitem">
                          <button
                            ref={(el) => {
                              itemRefs.current[item.id] = el;
                            }}
                            type="button"
                            disabled={isItemDisabled}
                            tabIndex={isItemDisabled ? -1 : item.id === rovingStopId ? 0 : -1}
                            aria-current={isActive ? 'page' : undefined}
                            data-forced-state={
                              simulateFocus
                                ? 'focus-visible'
                                : simulateActivePress
                                  ? 'active'
                                  : undefined
                            }
                            onMouseEnter={() => {
                              if (!isItemDisabled) setHoveredId(item.id);
                            }}
                            onFocus={() => {
                              if (!isItemDisabled) setFocusedId(item.id);
                            }}
                            onKeyDown={(e) => handleRowKeyDown(e, item.id)}
                            onClick={() => {
                              if (!isItemDisabled) {
                                setFocusedId(item.id);
                                onSelect(item.id);
                              }
                            }}
                            className={`tactile-press focus-ring group flex w-full items-center justify-between gap-2 rounded-[var(--r-sm)] px-2.5 py-2 text-left text-[length:var(--t-small)] ${
                              isActive
                                ? 'bg-[var(--accent-tint)] font-medium text-[var(--ink-1)]'
                                : isItemDisabled
                                  ? 'cursor-not-allowed text-[var(--ink-4)]/60'
                                  : simulateHover
                                    ? 'bg-[var(--bg-surface)]/70 text-[var(--ink-1)]'
                                    : 'text-[var(--ink-3)] hover:bg-[var(--bg-surface)]/60 hover:text-[var(--ink-2)]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span className="truncate">{item.name}</span>
                            </span>

                            {!item.available ? (
                              <LockSimple
                                size={10}
                                className="shrink-0 text-[var(--ink-4)]"
                              />
                            ) : isActive ? (
                              <span
                                className="grain-dot h-1.5 w-1.5 bg-[var(--accent)]"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
