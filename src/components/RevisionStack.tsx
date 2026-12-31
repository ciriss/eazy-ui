import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import { ClockCounterClockwise } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

export interface RevisionEntry {
  rev: number;
  summary: string;
  timestamp: string;
  dnaLockVersion: number;
  qaVerdict: 'pass' | 'drift';
  aspect: '16:9' | '9:16';
  /** Monospace digest snippet */
  hash: string;
}

export const DEFAULT_REVISIONS: RevisionEntry[] = [
  {
    rev: 4,
    summary: 'Switched to 9:16',
    timestamp: '14:04',
    dnaLockVersion: 1,
    qaVerdict: 'pass',
    aspect: '9:16',
    hash: '9f4a2c',
  },
  {
    rev: 3,
    summary: 'Adjusted highlights',
    timestamp: '14:02',
    dnaLockVersion: 1,
    qaVerdict: 'pass',
    aspect: '16:9',
    hash: '6b18e0',
  },
  {
    rev: 2,
    summary: 'Backdrop contrast',
    timestamp: '13:58',
    dnaLockVersion: 1,
    qaVerdict: 'drift',
    aspect: '16:9',
    hash: '3d09b4',
  },
  {
    rev: 1,
    summary: 'Initial 16:9 draft',
    timestamp: '13:54',
    dnaLockVersion: 1,
    qaVerdict: 'pass',
    aspect: '16:9',
    hash: '1a77c9',
  },
];

export interface RevisionStackProps {
  revisions?: RevisionEntry[];
  activeRev?: number;
  onSelect?: (rev: number) => void;
  onRestore?: (entry: RevisionEntry) => void;
  className?: string;
}

/** Browsing history changes the selection. Only Restore changes the applied revision. */
export function RevisionStack({
  revisions = DEFAULT_REVISIONS,
  activeRev,
  onSelect,
  onRestore,
  className = '',
}: RevisionStackProps) {
  const forcedState = useForcedState();
  const uid = useId();
  const reducedMotion = useStudioReducedMotion();
  const [internalActive, setInternalActive] = useState(revisions[0]?.rev ?? 1);
  const [restoredRev, setRestoredRev] = useState<number | null>(null);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled,
  });

  const selected = activeRev ?? internalActive;
  const activeIndex = Math.max(0, revisions.findIndex(entry => entry.rev === selected));
  const appliedRev = revisions.find(entry => entry.rev === restoredRev)?.rev ?? revisions[0]?.rev;
  const canSelect = activeRev === undefined || Boolean(onSelect);
  const canRestore = activeRev === undefined || Boolean(onRestore);

  const selectRev = (rev: number) => {
    if (!canSelect || isDisabled || isLoading || rev === selected) return;
    if (activeRev === undefined) setInternalActive(rev);
    onSelect?.(rev);
  };

  const handleRestore = (entry: RevisionEntry, index: number) => {
    if (isDisabled || isLoading) return;
    onRestore?.(entry);
    setRestoredRev(entry.rev);
    rowRefs.current[index]?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (isDisabled || isLoading || revisions.length === 0) return;

    let targetIdx: number | null = null;
    if (e.key === 'ArrowDown') {
      targetIdx = (idx + 1) % revisions.length;
    } else if (e.key === 'ArrowUp') {
      targetIdx = (idx - 1 + revisions.length) % revisions.length;
    } else if (e.key === 'Home') {
      targetIdx = 0;
    } else if (e.key === 'End') {
      targetIdx = revisions.length - 1;
    }

    if (targetIdx !== null) {
      e.preventDefault();
      const target = revisions[targetIdx];
      if (target) {
        selectRev(target.rev);
        rowRefs.current[targetIdx]?.focus();
      }
    }
  };

  const springTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 460, damping: 35 };

  return (
    <div
      ref={rimRef}
      {...rimProps}
      data-state={forcedState}
      className={`machined-sheen panel w-full max-w-[520px] overflow-hidden rounded-[var(--r-lg)] transition-opacity ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      } ${className}`}
    >
      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-[var(--line)] px-4 py-3.5">
        <ClockCounterClockwise size={19} aria-hidden="true" weight="duotone" className="text-[var(--accent-ink)]" />
        <span className="text-[length:var(--t-body)] font-semibold tracking-tight text-[var(--ink-1)]">
          History
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-2 p-3" aria-busy="true" aria-label="Loading revision history">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="skeleton-sweep h-14 w-full rounded-[var(--r-sm)] bg-[var(--bg-surface)]"
            />
          ))}
        </div>
      ) : (
        <ol className="m-0 list-none space-y-0.5 p-2">
          {revisions.map((entry, idx) => {
            const isSelected = idx === activeIndex;
            const isApplied = entry.rev === appliedRev;
            const showHover = simulateHover && idx === (activeIndex + 1) % Math.max(1, revisions.length);
            const showFocus = simulateFocus && isSelected;
            const showActive = simulateActive && isSelected;

            return (
              <li key={entry.rev} className="relative">
                <div
                  className={`relative grid items-start gap-2 rounded-[var(--r-md)] px-2.5 py-2.5 transition-colors ${
                    canRestore ? 'grid-cols-[10px_minmax(0,1fr)_68px]' : 'grid-cols-[10px_minmax(0,1fr)]'
                  } ${
                    isSelected || !canSelect
                      ? ''
                      : showHover
                        ? 'bg-[var(--bg-surface)]/75'
                        : 'hover:bg-[var(--bg-surface)]/55'
                  }`}
                >
                  {canSelect && (
                    <button
                      ref={(element) => {
                        rowRefs.current[idx] = element;
                      }}
                      type="button"
                      aria-label={`Select revision ${entry.rev}: ${entry.summary}`}
                      aria-current={isSelected ? 'true' : undefined}
                      aria-describedby={canRestore && isApplied ? `${uid}-current` : undefined}
                      disabled={isDisabled || isLoading}
                      tabIndex={isSelected && !isDisabled ? 0 : -1}
                      onClick={() => selectRev(entry.rev)}
                      onKeyDown={(event) => handleKeyDown(event, idx)}
                      data-forced-state={
                        showFocus ? 'focus-visible' : showActive ? 'active' : undefined
                      }
                      className="tactile-press focus-ring absolute inset-0 z-10 rounded-[var(--r-md)]"
                    />
                  )}
                  {isSelected && (
                    <motion.span
                      aria-hidden="true"
                      layoutId={`rev-row-surface-${uid}`}
                      className="pointer-events-none absolute inset-0 rounded-[var(--r-md)] bg-[var(--accent-tint)]"
                      transition={springTransition}
                    />
                  )}

                  {/* Vertical spine & node */}
                  <div className="pointer-events-none relative z-10 flex flex-col items-center self-stretch pt-1.5">
                    <span
                      aria-hidden="true"
                      className="relative flex size-2.5 items-center justify-center rounded-[2px] border border-[var(--line-strong)] bg-[var(--bg-panel)]"
                    >
                      {isSelected && (
                        <motion.span
                          layoutId={`rev-spine-node-${uid}`}
                          className="absolute inset-[-1px] rounded-[2px] bg-[var(--accent)] shadow-[0_0_0_4px_var(--accent-tint)]"
                          transition={springTransition}
                        />
                      )}
                    </span>
                    {idx < revisions.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="mt-2 w-px flex-1 bg-[var(--line-strong)]"
                      />
                    )}
                  </div>

                  <div className="pointer-events-none relative z-10 min-h-11 min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[length:var(--t-meta)] text-[var(--ink-3)]">
                      <span className={isSelected ? 'text-[var(--ink-1)]' : ''}>v{entry.rev}</span>
                      <span className="text-[length:var(--t-micro)] text-[var(--ink-4)]">{entry.timestamp}</span>
                    </div>
                    <p className="mt-1 text-[length:var(--t-small)] leading-[1.45] [overflow-wrap:anywhere] text-[var(--ink-2)]">
                      {entry.summary}
                    </p>
                  </div>

                  {canRestore && isApplied ? (
                    <span id={`${uid}-current`} className="status-label pointer-events-none relative z-10 self-center justify-self-end text-[length:var(--t-micro)] text-[var(--accent-ink)]">
                      Current
                    </span>
                  ) : canRestore && isSelected && (
                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => handleRestore(entry, idx)}
                      className="btn focus-ring relative z-20 self-center justify-self-end !px-2.5 !text-[length:var(--t-meta)] pointer-coarse:min-h-11"
                    >
                      Restore
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
