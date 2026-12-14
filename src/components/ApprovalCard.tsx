import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle,
  Clock,
  ShieldCheck,
  ShieldWarning,
  SpinnerGap,
  X,
} from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';
import type { KeyValueItem } from '../layout';

export type ApprovalRisk = 'low' | 'medium' | 'high';
export type ApprovalStatus = 'pending' | 'approved' | 'denied';
export type ApprovalDenyReason = 'user' | 'timeout';
export type ApprovalDetail = KeyValueItem;

export interface ApprovalCardProps {
  /** The action the agent wants to take, phrased as an imperative. */
  title: string;
  /** One line of context under the title. */
  description?: ReactNode;
  /** Risk of the action itself, not the model confidence. Hidden when omitted. */
  risk?: 'low' | 'medium' | 'high';
  /** Mono origin label above the title, for example `gmail.send`. */
  source?: string;
  /** Key-value rows in the preview well. */
  details?: readonly KeyValueItem[];
  /** Custom preview content rendered above the details. */
  preview?: ReactNode;
  /** Numbered options when the agent offers choices before acting. */
  options?: Array<{ id: string; title: string; summary?: string; recommended?: boolean }>;
  onSelectOption?: (id: string) => void;
  /** Seconds until the request expires. The clock pauses on hover or focus. */
  expiresIn?: number;
  /** Show the "Always allow" control, or pass a custom checkbox label. */
  allowAlways?: boolean | string;
  /** Controlled status. Leave undefined to let the card resolve itself. */
  status?: 'pending' | 'approved' | 'denied';
  /** Return a promise to keep the card locked until the action has started. */
  onApprove?: (result: { always: boolean }) => void | Promise<void>;
  onDeny?: (result: { reason: 'user' | 'timeout' }) => void;
}

const RISK_META: Record<
  ApprovalRisk,
  { label: string; ink: string; surface: string; Icon: typeof ShieldCheck }
> = {
  low: { label: 'Low risk', ink: 'var(--ink-3)', surface: 'var(--bg-track)', Icon: ShieldCheck },
  medium: { label: 'Medium risk', ink: 'var(--warning-ink)', surface: 'var(--warning-soft)', Icon: ShieldWarning },
  high: { label: 'High risk', ink: 'var(--danger-ink)', surface: 'var(--danger-soft)', Icon: ShieldWarning },
};

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  return `${minutes}:${String(safe % 60).padStart(2, '0')}`;
}

function countdownSentence(totalSeconds: number): string {
  return `Expires in ${totalSeconds} seconds unless approved or denied.`;
}

/**
 * Human-in-the-loop approval for an agent action. The primary interaction is
 * the decision: a live countdown that pauses while the card is hovered or
 * focused, ⌘/Ctrl+Enter to approve, Escape to deny, a promise-aware Approve
 * that locks the card with a spinner, and a morph into a compact resolved row.
 */
export function ApprovalCard({
  title,
  description,
  risk,
  source,
  details,
  preview,
  options,
  onSelectOption,
  expiresIn,
  allowAlways = true,
  status,
  onApprove,
  onDeny,
}: ApprovalCardProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const titleId = useId();
  const descriptionId = `${titleId}-description`;
  const countdownId = `${titleId}-countdown`;
  const resolvedRef = useRef<HTMLDivElement | null>(null);
  const canApprove = status === undefined || !!onApprove;
  const canDeny = status === undefined || !!onDeny;
  const showAlways = canApprove && allowAlways !== false;
  const Option = onSelectOption ? 'button' : 'div';
  const alwaysText = typeof allowAlways === 'string' ? allowAlways : 'Always allow this action';

  const [internalStatus, setInternalStatus] = useState<ApprovalStatus>('pending');
  const [always, setAlways] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [remaining, setRemaining] = useState(() => Math.max(0, expiresIn ?? 0));
  const [announcement, setAnnouncement] = useState('');
  const [error, setError] = useState<string | null>(null);
  const expiredRef = useRef(false);
  const shouldRestoreFocusRef = useRef(false);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const resolvedStatus = status ?? internalStatus;
  const isPending = resolvedStatus === 'pending';
  const isApproved = resolvedStatus === 'approved';
  const busy = processing || isLoading || isDisabled;
  const hasCountdown = canDeny && typeof expiresIn === 'number' && expiresIn > 0 && isPending;
  const timerPaused =
    hoverPaused ||
    focusPaused ||
    isDisabled ||
    isLoading ||
    processing ||
    forcedState === 'hover' ||
    forcedState === 'focus-visible';
  const expiringSoon = hasCountdown && remaining <= 10;

  const { ref: surfaceRef, getRimProps } = useMachinedRim<HTMLDivElement>({ disabled: busy });

  useEffect(() => {
    setRemaining(Math.max(0, expiresIn ?? 0));
    if (resolvedStatus === 'pending') {
      setAlways(false);
      shouldRestoreFocusRef.current = false;
    }
    expiredRef.current = false;
    setError(null);
  }, [expiresIn, resolvedStatus]);

  useEffect(() => {
    if (!hasCountdown || timerPaused) return undefined;
    const interval = window.setInterval(() => {
      setRemaining((previous) => Math.max(0, previous - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasCountdown, timerPaused]);

  const rememberFocusInsideCard = useCallback(() => {
    const active = document.activeElement;
    if (focusPaused || (active && active !== document.body && surfaceRef.current?.contains(active))) {
      shouldRestoreFocusRef.current = true;
    }
  }, [focusPaused, surfaceRef]);

  const deny = useCallback(
    (reason: ApprovalDenyReason) => {
      if (processing || isDisabled || isLoading) return;
      rememberFocusInsideCard();
      onDeny?.({ reason });
      if (status === undefined) {
        setInternalStatus('denied');
        setAnnouncement(
          reason === 'timeout' ? 'The request expired and was denied.' : `Denied: ${title}`,
        );
      }
    },
    [isDisabled, isLoading, onDeny, processing, rememberFocusInsideCard, status, title],
  );

  useEffect(() => {
    if (!hasCountdown || remaining > 0 || expiredRef.current) return;
    expiredRef.current = true;
    deny('timeout');
  }, [deny, hasCountdown, remaining]);

  const approve = useCallback(async () => {
    if (processing || isDisabled || isLoading) return;
    rememberFocusInsideCard();
    setProcessing(true);
    setError(null);
    try {
      await onApprove?.({ always: showAlways && always });
      if (status === undefined) {
        setInternalStatus('approved');
        setAnnouncement(`Approved: ${title}`);
      }
    } catch {
      shouldRestoreFocusRef.current = false;
      setError('The action did not start. The request is still pending.');
      setAnnouncement('Approval failed. The request is still pending.');
    } finally {
      setProcessing(false);
    }
  }, [always, isDisabled, isLoading, onApprove, processing, rememberFocusInsideCard, showAlways, status, title]);

  // After a decision, keep keyboard users on the card: move focus to the
  // resolved row instead of dropping it back to the page.
  useEffect(() => {
    if (isPending || isLoading) return;
    const root = surfaceRef.current;
    const active = document.activeElement;
    if (
      (shouldRestoreFocusRef.current || focusPaused) &&
      (!active || active === document.body || root?.contains(active))
    ) {
      shouldRestoreFocusRef.current = false;
      resolvedRef.current?.focus({ preventScroll: true });
    }
  }, [focusPaused, isLoading, isPending, surfaceRef]);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!isPending || busy || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (canApprove && (event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void approve();
      return;
    }
    if (canDeny && event.key === 'Escape') {
      event.preventDefault();
      deny('user');
      return;
    }
    if (
      options &&
      options.length > 0 &&
      onSelectOption &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      event.key >= '1' &&
      event.key <= '9'
    ) {
      const target = event.target as HTMLElement | null;
      const editing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (!editing) {
        const idx = Number(event.key) - 1;
        const chosen = options[idx];
        if (chosen) {
          event.preventDefault();
          onSelectOption(chosen.id);
        }
      }
    }
  };

  const riskMeta = risk ? RISK_META[risk] : null;
  const RiskIcon = riskMeta?.Icon;
  const rootClassName = [
    'relative w-full select-none overflow-hidden rounded-[var(--r-lg)]',
    'panel',
    'machined-sheen',
    'transition-[background-color,box-shadow,transform,opacity] duration-200 ease-[var(--ease-out)]',
    forcedState === 'hover' ? 'bg-[var(--bg-surface)]' : '',
    forcedState === 'active' ? 'scale-[0.994]' : '',
    isDisabled ? 'pointer-events-none opacity-45' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <motion.div
      ref={surfaceRef}
      role="group"
      aria-labelledby={titleId}
      aria-describedby={
        [isPending && description ? descriptionId : null, hasCountdown ? countdownId : null]
          .filter(Boolean)
          .join(' ') || undefined
      }
      aria-busy={processing || isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      data-state={forcedState}
      layout={!reducedMotion}
      transition={reducedMotion ? { duration: 0 } : { duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
      onKeyDown={handleKeyDown}
      {...getRimProps({
        onPointerEnter: () => setHoverPaused(true),
        onPointerLeave: () => setHoverPaused(false),
        onFocusCapture: () => setFocusPaused(true),
        onBlurCapture: (event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setFocusPaused(false);
          }
        },
      })}
      style={
        forcedState === 'focus-visible'
          ? { outline: '1.5px solid var(--focus-ring)', outlineOffset: '2px' }
          : undefined
      }
      className={rootClassName}
    >
      {isPending ? (
        <>
          <div className={`flex flex-col gap-4 p-4 sm:p-5 ${isLoading ? 'opacity-70' : ''}`}>
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="item-emblem" style={riskMeta ? { background: riskMeta.surface, color: riskMeta.ink } : undefined}
              >
                <ShieldCheck size={20} weight="duotone" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  {source ? (
                    <span className="truncate text-[length:var(--t-meta)] font-medium tracking-[-0.01em] text-[var(--ink-4)]">
                      {source}
                    </span>
                  ) : null}
                  {isLoading ? (
                    <span className="inline-flex h-[19px] shrink-0 items-center gap-1 rounded-[5px] bg-[var(--bg-track)] px-1.5 text-[length:var(--t-micro)] font-medium text-[var(--ink-3)]">
                      <SpinnerGap size={9} weight="bold" className="animate-spin" aria-hidden="true" />
                      Checking
                    </span>
                  ) : riskMeta ? (
                    <span
                      className="inline-flex h-[19px] shrink-0 items-center gap-1 rounded-[5px] px-1.5 text-[length:var(--t-micro)] font-medium"
                      style={{ color: riskMeta.ink, backgroundColor: riskMeta.surface }}
                    >
                      {RiskIcon ? <RiskIcon size={10} weight="bold" aria-hidden="true" /> : null}
                      {riskMeta.label}
                    </span>
                  ) : null}
                </div>
                <h3
                  id={titleId}
                  className="m-0 mt-1.5 text-[length:var(--t-subtitle)] font-semibold leading-snug tracking-[-0.03em] text-[var(--ink-1)]"
                >
                  {title}
                </h3>
                {description ? (
                  <p
                    id={descriptionId}
                    className="m-0 mt-1 [overflow-wrap:anywhere] text-[length:var(--t-small)] text-[var(--ink-3)]"
                  >
                    {description}
                  </p>
                ) : null}
              </div>
            </div>

            {preview ? <div className="min-w-0">{preview}</div> : null}

            {options && options.length > 0 ? (
              <div role="group" aria-label="Options" className="flex flex-col gap-1.5">
                {options.map((option, index) => (
                  <Option
                    key={option.id}
                    type={onSelectOption ? 'button' : undefined}
                    disabled={onSelectOption ? busy : undefined}
                    onClick={onSelectOption ? () => onSelectOption(option.id) : undefined}
                    className={`flex w-full items-start gap-2.5 rounded-[var(--r-sm)] border border-[var(--line)] bg-[var(--bg-sunken)] px-3 py-2 text-left ${onSelectOption ? 'focus-ring transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--bg-surface)] disabled:cursor-not-allowed' : ''}`}
                  >
                    {onSelectOption && <span className="kbd mt-0.5 shrink-0" aria-hidden="true">{index + 1}</span>}
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                          {option.title}
                        </span>
                        {option.recommended ? (
                          <span className="font-mono text-[length:var(--t-micro)] text-[var(--accent-ink)]">
                            Recommended
                          </span>
                        ) : null}
                      </span>
                      {option.summary ? (
                        <span className="mt-0.5 block text-[length:var(--t-meta)] text-[var(--ink-3)]">
                          {option.summary}
                        </span>
                      ) : null}
                    </span>
                  </Option>
                ))}
              </div>
            ) : null}

            {details && details.length > 0 ? (
              <dl
                className={`m-0 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-4 gap-y-2.5 rounded-[var(--r-sm)] bg-[var(--bg-sunken)] p-3.5 ${
                  isLoading ? 'opacity-65' : ''
                }`}
              >
                {details.map((detail) => (
                  <div key={detail.label} className="contents">
                    <dt className="m-0 [overflow-wrap:anywhere] text-[length:var(--t-meta)] font-medium tracking-[-0.01em] text-[var(--ink-3)]">
                      {detail.label}
                    </dt>
                    <dd className="m-0 min-w-0 [overflow-wrap:anywhere] text-[length:var(--t-small)] leading-[1.5] text-[var(--ink-2)]">
                      {detail.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>

          {(canApprove || canDeny) && (
            <div className="flex flex-col gap-2.5 border-t border-[var(--line)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 empty:hidden">
                {isLoading ? (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[length:var(--t-micro)] text-[var(--ink-3)]">
                    <SpinnerGap size={11} weight="bold" className="animate-spin" aria-hidden="true" />
                    Reading the request
                    <span aria-hidden="true" className="skeleton-sweep h-[9px] w-12 rounded-[3px] bg-[var(--bg-track)]" />
                  </span>
                ) : showAlways ? (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={always}
                    disabled={busy}
                    onClick={() => setAlways((previous) => !previous)}
                    className="focus-ring group inline-flex items-center gap-2 rounded-[6px] py-1.5 text-left disabled:cursor-not-allowed sm:py-1 pointer-coarse:min-h-11"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex size-[18px] shrink-0 items-center justify-center rounded-[4px] border transition-[background-color,border-color,color] duration-150 ease-[var(--ease-out)] ${
                        always
                          ? 'border-transparent bg-[var(--accent)] text-[var(--ink-on-accent)]'
                          : 'border-[var(--line-strong)] bg-transparent text-transparent group-hover:border-[var(--ink-3)]'
                      }`}
                    >
                      <Check size={10} weight="bold" />
                    </span>
                    <span className="text-[length:var(--t-micro)] text-[var(--ink-3)]">
                      {alwaysText}
                    </span>
                  </button>
                ) : null}

                {hasCountdown ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center gap-1 text-[length:var(--t-meta)] tabular-nums"
                      style={{ color: expiringSoon ? 'var(--warning-ink)' : 'var(--ink-4)' }}
                    >
                      <Clock size={11} weight="bold" />
                      {formatClock(remaining)}
                      {timerPaused ? <span className="text-[var(--ink-4)]">· paused</span> : null}
                    </span>
                    <span id={countdownId} className="sr-only">
                      {timerPaused
                        ? `Countdown paused at ${formatClock(remaining)}. ${countdownSentence(remaining)}`
                        : countdownSentence(remaining)}
                    </span>
                  </span>
                ) : null}
              </div>

              <div className="ml-auto flex items-center justify-end gap-1.5">
                {canDeny && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => deny('user')}
                    aria-keyshortcuts="Escape"
                    className="btn-quiet focus-ring !h-8 pointer-coarse:min-h-11 !px-2"
                  >
                    Deny
                    <span className="kbd ml-0.5 !hidden sm:!inline-flex" aria-hidden="true">
                      Esc
                    </span>
                  </button>
                )}
                {canApprove && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void approve()}
                    aria-keyshortcuts="Meta+Enter Control+Enter"
                    className="btn tactile-press focus-ring !h-8 pointer-coarse:min-h-11 !gap-1.5 primary-action !px-3"
                  >
                    {processing || isLoading ? (
                      <SpinnerGap size={12} weight="bold" className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Check size={12} weight="bold" aria-hidden="true" />
                    )}
                    <span>{processing ? 'Approving' : isLoading ? 'Working' : 'Approve'}</span>
                    <span className="ml-0.5 hidden items-center gap-0.5 sm:inline-flex" aria-hidden="true">
                      <span className="font-mono text-[length:var(--t-micro)] opacity-70">⌘</span>
                      <span className="font-mono text-[length:var(--t-micro)] opacity-70">↵</span>
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {hasCountdown ? (
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--line-soft)]">
              <div
                className="h-full origin-left bg-[var(--accent)]"
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, remaining / (expiresIn ?? 1))).toFixed(4)})`,
                  opacity: timerPaused ? 0.45 : 0.9,
                  transition: reducedMotion ? 'none' : 'opacity 140ms var(--ease-out)',
                }}
              />
            </div>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="m-0 border-t border-[var(--line)] bg-[var(--danger-soft)] px-4 py-2 text-[length:var(--t-micro)] text-[var(--danger-ink)]"
            >
              {error}
            </p>
          ) : null}
        </>
      ) : (
        <div ref={resolvedRef} tabIndex={-1} className="flex items-center gap-3 px-4 py-3.5 outline-none">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
            style={{
              backgroundColor: isApproved ? 'var(--success-soft)' : 'var(--danger-soft)',
              color: isApproved ? 'var(--success-ink)' : 'var(--danger-ink)',
            }}
          >
            {isApproved ? <CheckCircle size={17} weight="fill" /> : <X size={15} weight="bold" />}
          </span>
          <div className="min-w-0 flex-1">
            <p id={titleId} className="m-0 [overflow-wrap:anywhere] text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
              {isApproved ? 'Approved' : 'Denied'}
              <span className="font-normal text-[var(--ink-3)]"> · {title}</span>
            </p>
            <p className="m-0 mt-0.5 truncate font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
              {isApproved
                ? showAlways && always
                  ? 'Always allowed for this action'
                  : 'This request only'
                : 'The action was not started'}
            </p>
          </div>
        </div>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </motion.div>
  );
}
