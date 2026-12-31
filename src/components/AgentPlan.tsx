import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { ActionPopover } from './ActionPopover';
import { PixelRing } from './Spinner';
import { useForcedState } from '../context/ForcedStateContext';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ListChecks,
  Plus,
  Trash,
  X,
} from '@phosphor-icons/react';

export type PlanStepStatus = 'pending' | 'active' | 'done' | 'failed';
export type AgentPlanStatus = 'draft' | 'running' | 'done';

export interface PlanStep {
  id: string;
  title: string;
  detail?: string;
  tool?: string;
  status?: 'pending' | 'active' | 'done' | 'failed';
  duration?: number;
  error?: string;
}

export interface AgentPlanProps {
  /** Controlled steps. Pair with onChange. */
  steps?: PlanStep[];
  /** Initial steps when uncontrolled; edits stay inside the component. */
  defaultSteps?: PlanStep[];
  /** Review and edit in draft, executing while running, finished when done. */
  status?: 'draft' | 'running' | 'done';
  onChange?: (steps: PlanStep[]) => void;
  onRun?: (steps: PlanStep[]) => void;
  onCancel?: () => void;
  onRetry?: (stepId: string) => void;
  selectedStepId?: string | null;
  onSelectStep?: (stepId: string | null) => void;
  title?: string;
  /** Estimated run time shown in review, for example `~2 min`. */
  estimate?: string;
}

function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.0s';
  if (ms < 1000) return `${Math.max(0.1, Math.round(ms / 100) / 10).toFixed(1)}s`;
  if (ms < 10000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 60000) return `${Math.round(ms / 1000)}s`;
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

function StatusDisc({ status, number }: { status: PlanStepStatus; number: number }) {
  return (
    <span aria-hidden="true" className="step-disc" data-status={status}>
      {status === 'active' ? <span className="live-mark" />
        : status === 'done' ? <Check size={14} weight="bold" />
        : status === 'failed' ? <X size={14} weight="bold" />
        : number}
    </span>
  );
}

/**
 * A plan an agent proposes before it runs. Review mode is a real editor:
 * rename, reorder (buttons or Alt+arrow keys), remove and add steps. Running
 * mode turns each step into a status with a live timer and retry from a failed
 * step; the tray carries the run state and the elapsed total.
 */
export function AgentPlan({
  steps,
  defaultSteps = [],
  status,
  onChange,
  onRun,
  onCancel,
  onRetry,
  selectedStepId,
  onSelectStep,
  title = 'Plan',
  estimate,
}: AgentPlanProps) {
  const forcedState = useForcedState();
  const titleId = useId();
  const hintId = `${titleId}-hint`;
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Array<HTMLLIElement | null>>([]);
  const stepStartRef = useRef<Map<string, number>>(new Map());
  const idCounterRef = useRef(0);
  const [runElapsed, setRunElapsed] = useState(0);

  const [internalSteps, setInternalSteps] = useState<PlanStep[]>(defaultSteps);
  const [internalStatus, setInternalStatus] = useState<AgentPlanStatus>('draft');
  const [editingId, setEditingId] = useState<string | null>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const skipRenameBlurRef = useRef(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [addText, setAddText] = useState('');
  const [measured, setMeasured] = useState<Record<string, number>>({});
  const [now, setNow] = useState(() => Date.now());
  const [announcement, setAnnouncement] = useState('');

  const list = steps ?? internalSteps;
  const currentStatus = status ?? internalStatus;
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const effectiveStatus: AgentPlanStatus = isLoading ? 'running' : currentStatus;
  const canEdit = effectiveStatus === 'draft' && !isDisabled && (steps === undefined || !!onChange);
  const canRun = status === undefined || !!onRun;
  const showFooter = effectiveStatus === 'running'
    ? !onSelectStep || !!onCancel
    : canRun || (effectiveStatus === 'draft' && !!onCancel);

  const completedCount = list.filter((step) => step.status === 'done').length;
  const paused = list.some((step) => step.status === 'failed') && !list.some((step) => step.status === 'active');

  const commit = (next: PlanStep[], message?: string) => {
    if (steps === undefined) setInternalSteps(next);
    onChange?.(next);
    if (message) setAnnouncement(message);
  };

  useEffect(() => {
    if (effectiveStatus === 'draft') setRunElapsed(0);
    if (isDisabled || !showFooter || effectiveStatus !== 'running' || paused) return;
    let last = Date.now();
    setNow(last);
    const tick = () => {
      const current = Date.now();
      const elapsed = current - last;
      last = current;
      if (elapsed <= 0) return;
      setRunElapsed(total => total + elapsed);
      setNow(current);
    };
    const interval = window.setInterval(tick, 500);
    return () => {
      window.clearInterval(interval);
      tick();
    };
  }, [effectiveStatus, isDisabled, paused, showFooter]);

  // Measure step durations from when each step turned active, only when the
  // caller does not already report its own timing.
  useEffect(() => {
    const startTimes = stepStartRef.current;
    const additions: Record<string, number> = {};
    for (const step of list) {
      const start = startTimes.get(step.id);
      if (step.status === 'active') {
        if (start === undefined) startTimes.set(step.id, Date.now());
      } else if (start !== undefined) {
        startTimes.delete(step.id);
        if (step.status === 'done' && step.duration === undefined) {
          additions[step.id] = Date.now() - start;
        }
      }
    }
    if (Object.keys(additions).length) setMeasured((existing) => ({ ...existing, ...additions }));
  }, [list]);

  const focusRow = (index: number) => {
    const bounded = Math.max(0, Math.min(index, list.length - 1));
    window.requestAnimationFrame(() => rowRefs.current[bounded]?.focus());
  };

  const beginRename = (step: PlanStep) => {
    if (!canEdit) return;
    skipRenameBlurRef.current = true;
    setEditingId(step.id);
    setDraftTitle(step.title);
  };

  useLayoutEffect(() => {
    if (editingId === null) return;
    const field = renameInputRef.current;
    field?.focus();
    field?.select();
    const frame = window.requestAnimationFrame(() => {
      skipRenameBlurRef.current = false;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [editingId]);

  const saveRename = () => {
    if (editingId === null || skipRenameBlurRef.current) return;
    const trimmed = draftTitle.trim();
    const current = list.find((step) => step.id === editingId);
    if (trimmed.length > 0 && trimmed !== current?.title) {
      commit(
        list.map((step) => (step.id === editingId ? { ...step, title: trimmed } : step)),
        `Renamed step to ${trimmed}`,
      );
    }
    setEditingId(null);
    setDraftTitle('');
  };

  const removeStep = (index: number) => {
    if (!canEdit) return;
    const step = list[index];
    if (!step) return;
    commit(
      list.filter((candidate) => candidate.id !== step.id),
      `Removed step ${index + 1} of ${list.length}`,
    );
    focusRow(Math.min(index, list.length - 2));
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    if (!canEdit) return;
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    commit(next, `Moved step to position ${target + 1} of ${list.length}`);
    focusRow(target);
  };

  const addStep = () => {
    if (!canEdit) return;
    const trimmed = addText.trim();
    if (trimmed.length === 0) return;
    idCounterRef.current += 1;
    const id = `plan-step-${idCounterRef.current}`;
    commit([...list, { id, title: trimmed, status: 'pending' }], `Added step ${list.length + 1}`);
    setAddText('');
    window.requestAnimationFrame(() => addInputRef.current?.focus());
  };

  const runPlan = () => {
    if (isDisabled || isLoading) return;
    onRun?.(list);
    if (status === undefined) setInternalStatus('running');
    setRunElapsed(0);
    setAnnouncement('Plan running');
  };

  const cancelPlan = () => {
    if (isDisabled || isLoading) return;
    onCancel?.();
    if (status === undefined) {
      setInternalStatus('draft');
      setAnnouncement('Plan cancelled');
    }
  };

  const handleRowKeyDown = (event: ReactKeyboardEvent<HTMLLIElement>, index: number) => {
    if (!canEdit || event.target !== event.currentTarget) return;
    const step = list[index];
    if (!step) return;
    if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      moveStep(index, event.key === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      focusRow(index + (event.key === 'ArrowUp' ? -1 : 1));
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      beginRename(step);
      return;
    }
    if (event.key === 'Delete') {
      event.preventDefault();
      removeStep(index);
    }
  };

  const rootClassName = [
    'agent-plan panel relative w-full select-none rounded-[var(--r-lg)]',
    'transition-[background-color,box-shadow,opacity,transform] duration-[var(--dur-base)] ease-[var(--ease-out)]',
    forcedState === 'hover' ? 'bg-[var(--bg-surface)]' : '',
    forcedState === 'active' ? 'scale-[0.994]' : '',
    isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const footerLeft =
    effectiveStatus === 'running' ? (
      <span className="inline-flex min-w-0 items-center gap-2 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]">
        {!paused && <PixelRing size={11} className="text-[var(--accent-ink)]" />}
        <span>{paused ? 'Paused' : 'Running'} · {completedCount}/{list.length}</span>
        {!paused && <span className="text-[var(--ink-4)]">{formatDuration(runElapsed)}</span>}
      </span>
    ) : effectiveStatus === 'done' ? (
      <span className="inline-flex min-w-0 items-center gap-1.5 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]">
        <Check size={12} weight="bold" className="text-[var(--success-ink)]" />
        <span>{runElapsed ? `Done in ${formatDuration(runElapsed)}` : 'Done'}</span>
      </span>
    ) : null;

  return (
    <section
      data-state={forcedState}
      role="group"
      aria-labelledby={titleId}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      className={rootClassName}
      style={
        forcedState === 'focus-visible'
          ? { outline: '1.5px solid var(--focus-ring)', outlineOffset: '2px' }
          : undefined
      }
    >
      <header className="flex items-start gap-3 border-b border-[var(--line)] p-4">
        <span
          aria-hidden="true"
          className="item-emblem"
        >
          <ListChecks size={20} weight="duotone" />
        </span>
        <div className="min-w-0 flex-1">
          <h3
            id={titleId}
            className="m-0 text-[length:var(--t-body)] font-semibold leading-snug tracking-[-0.02em] text-[var(--ink-1)]"
          >
            {title}
          </h3>
          <p className="m-0 mt-0.5 text-[length:var(--t-meta)] text-[var(--ink-3)]">
            {list.length} {list.length === 1 ? 'step' : 'steps'}
          </p>
        </div>
        {estimate && effectiveStatus === 'draft' ? (
          <span className="mt-0.5 shrink-0 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]">
            {estimate}
          </span>
        ) : null}
      </header>

      <div className="px-2.5 py-2">
        {list.length === 0 ? (
          <p className="lattice-wash well m-0 rounded-[var(--r-sm)] px-2.5 py-3 text-center font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
            No steps yet
          </p>
        ) : (
          <ol
            aria-labelledby={titleId}
            aria-describedby={canEdit ? hintId : undefined}
            className="m-0 flex list-none flex-col gap-0.5 p-0"
          >
            {list.map((step, index) => {
              const stepStatus: PlanStepStatus = step.status ?? 'pending';
              const isEditing = canEdit && editingId === step.id;
              const selected = selectedStepId === step.id;
              const highlighted = onSelectStep ? selected : stepStatus === 'active';
              const durationMs = step.duration ?? (stepStatus === 'done' ? measured[step.id] : undefined);
              const activeElapsed =
                stepStatus === 'active' && step.duration === undefined && showFooter
                  ? Math.max(0, now - (stepStartRef.current.get(step.id) ?? now))
                  : null;
              const durationLabel =
                activeElapsed !== null
                  ? formatDuration(activeElapsed)
                  : typeof durationMs === 'number'
                    ? formatDuration(durationMs)
                    : null;

              return (
                <li
                  key={step.id}
                  ref={(element) => {
                    rowRefs.current[index] = element;
                  }}
                  tabIndex={canEdit ? 0 : undefined}
                  aria-current={stepStatus === 'active' ? 'step' : undefined}
                  aria-label={`Step ${index + 1}: ${step.title}`}
                  onKeyDown={(event) => handleRowKeyDown(event, index)}
                  className={`group/step focus-ring relative flex items-start gap-3 rounded-[var(--r-sm)] px-1.5 py-2 outline-none transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                    highlighted ? 'bg-[var(--accent-tint)]' : canEdit || onSelectStep ? 'hover:bg-[var(--bg-surface)]' : ''
                  }`}
                >
                  {index < list.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 left-[18px] top-9 w-px bg-[var(--line-strong)]"
                    />
                  ) : null}
                  {!canEdit && onSelectStep && (
                    <button
                      type="button"
                      aria-label={`Inspect ${step.title}`}
                      aria-pressed={selected}
                      disabled={isDisabled || isLoading}
                      onClick={() => onSelectStep(selected ? null : step.id)}
                      className="focus-ring absolute inset-0 rounded-[inherit]"
                    />
                  )}
                  <StatusDisc status={stepStatus} number={index + 1} />
                  <div className="min-w-0 flex-1 pt-px">
                    {isEditing ? (
                      <input
                        ref={renameInputRef}
                        value={draftTitle}
                        onChange={(event) => setDraftTitle(event.target.value)}
                        onBlur={saveRename}
                        onKeyDown={(event) => {
                          event.stopPropagation();
                          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            skipRenameBlurRef.current = false;
                            saveRename();
                            focusRow(index);
                          } else if (event.key === 'Escape') {
                            event.preventDefault();
                            skipRenameBlurRef.current = false;
                            setEditingId(null);
                            setDraftTitle('');
                            focusRow(index);
                          }
                        }}
                        aria-label="Step title"
                        className="focus-ring w-full rounded-[4px] border border-[var(--line-strong)] bg-[var(--bg-sunken)] px-1.5 py-0.5 text-[length:var(--t-small)] text-[var(--ink-1)] outline-none"
                      />
                    ) : (
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span
                          className={`min-w-0 flex-1 font-medium tracking-[-0.01em] text-[length:var(--t-small)] ${
                            stepStatus === 'pending' || stepStatus === 'active'
                              ? 'text-[var(--ink-1)]'
                              : 'text-[var(--ink-2)]'
                          }`}
                        >
                          {canEdit ? (
                            <button
                              type="button"
                              tabIndex={-1}
                              aria-label={`Rename ${step.title}`}
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={() => beginRename(step)}
                              className="focus-ring -my-1 min-h-7 min-w-6 rounded-[4px] text-left [overflow-wrap:anywhere] hover:text-[var(--accent-ink)]"
                            >
                              {step.title}
                            </button>
                          ) : step.title}
                        </span>
                        {step.tool ? (
                          <span className="step-tool hidden shrink-0 rounded-[4px] bg-[var(--bg-track)] px-1.5 py-px font-mono text-[length:var(--t-micro)] text-[var(--ink-3)] sm:inline-block">
                            {step.tool}
                          </span>
                        ) : null}
                        {durationLabel ? (
                          <span className="shrink-0 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)]">
                            {durationLabel}
                          </span>
                        ) : null}
                      </div>
                    )}
                    {step.detail ? (
                      <p className="m-0 mt-1 [overflow-wrap:anywhere] text-[length:var(--t-meta)] text-[var(--ink-3)]">
                        {step.detail}
                      </p>
                    ) : null}
                    {stepStatus === 'failed' && step.error ? (
                      <p className="m-0 mt-1 text-[length:var(--t-micro)] leading-[1.55] text-[var(--danger-ink)]">
                        {step.error}
                      </p>
                    ) : null}
                    {stepStatus === 'failed' && onRetry ? (
                      <button
                        type="button"
                        onClick={() => onRetry(step.id)}
                        disabled={isDisabled}
                        className="btn-quiet focus-ring relative mt-1 !h-7 !px-1 !text-[length:var(--t-micro)] text-[var(--danger-ink)] hover:!text-[var(--danger-ink)] sm:!h-6"
                      >
                        Retry from here
                      </button>
                    ) : null}
                  </div>

                  {canEdit && !isEditing ? (
                    <div className="step-actions -my-1 shrink-0">
                      <ActionPopover
                        triggerLabel={`Step ${index + 1} actions`}
                        iconOnly
                        items={[
                          { id: 'up', label: 'Move up', disabled: index === 0, icon: <ArrowUp size={14} /> },
                          { id: 'down', label: 'Move down', disabled: index + 1 === list.length, icon: <ArrowDown size={14} /> },
                          { id: 'remove', label: 'Remove step', danger: true, icon: <Trash size={14} /> },
                        ]}
                        onSelect={({ id }) => {
                          if (id === 'remove') removeStep(index);
                          else moveStep(index, id === 'up' ? -1 : 1);
                        }}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}

        {canEdit ? (
          <div className="add-step mt-1 flex min-h-9 items-center gap-2 rounded-[var(--r-sm)] px-1.5 py-1">
            <Plus className="mx-1.5 shrink-0 text-[var(--ink-4)]" size={12} weight="bold" aria-hidden="true" />
            <input
              ref={addInputRef}
              value={addText}
              onChange={(event) => setAddText(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addStep();
                } else if (event.key === 'Escape') {
                  event.preventDefault();
                  setAddText('');
                  (event.target as HTMLInputElement).blur();
                }
              }}
              placeholder="Add a step"
              aria-label="Add a step"
              className="focus-ring min-h-7 min-w-0 flex-1 rounded-[4px] border border-transparent bg-transparent px-1 py-0.5 text-[length:var(--t-small)] text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)] hover:border-[var(--line)]"
            />
            {addText.trim() && (
              <button
                type="button"
                onClick={addStep}
                className="btn-quiet focus-ring !h-7 !px-1.5 !text-[length:var(--t-meta)]"
              >
                Add
              </button>
            )}
          </div>
        ) : null}

        {canEdit ? (
          <p id={hintId} className="sr-only">
            Press Enter to rename a step, Alt plus arrow up or arrow down to reorder,
            Delete to remove, and arrow keys to move between steps.
          </p>
        ) : null}
      </div>

      {showFooter && (
        <div className="plan-footer flex min-h-14 items-center justify-end sm:justify-between gap-2 border-t border-[var(--line)] px-3 py-2">
          {footerLeft}
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {effectiveStatus === 'draft' && onCancel && (
              <button type="button" onClick={cancelPlan} disabled={isDisabled} className="btn-quiet focus-ring !h-8 pointer-coarse:min-h-11 !px-2">
                Cancel
              </button>
            )}
            {effectiveStatus === 'running' ? (
              (onCancel || status === undefined) && (
                <button type="button" onClick={cancelPlan} disabled={isDisabled || isLoading} className="btn-quiet focus-ring !h-8 pointer-coarse:min-h-11 !px-2">
                  Cancel run
                </button>
              )
            ) : canRun && (
              <button
                type="button"
                onClick={runPlan}
                disabled={isDisabled || list.length === 0}
                className={`btn tactile-press focus-ring !h-8 pointer-coarse:min-h-11 !px-3 ${effectiveStatus === 'draft' ? 'primary-action' : ''}`}
              >
                Run plan
              </button>
            )}
          </div>
        </div>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </section>
  );
}
