import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import {
  CaretDown,
  Check,
  CheckCircle,
  ClipboardText,
  SpinnerGap,
  WarningCircle,
  Wrench,
} from '@phosphor-icons/react';
import { useMachinedRim } from '../hooks/useTactilePhysics';

import { writeToClipboard } from '../utils/clipboard';

export type ToolCallStatus = 'running' | 'success' | 'error';

export interface ToolCallCardProps {
  /** Tool name as the agent calls it, shown in mono. */
  name: string;
  /** Present-progressive while running, past tense when done. */
  summary?: ReactNode;
  status?: 'running' | 'success' | 'error';
  /** Arguments object or JSON string. The section is hidden when undefined. */
  args?: unknown;
  /** Tool result. Other strings are shown as plain text. */
  result?: unknown;
  /** Error message, shown when status is error. */
  error?: string;
  /** Final duration in milliseconds; otherwise measured while running. */
  duration?: number;
  defaultOpen?: boolean;
  onRetry?: () => void;
}

const DEFAULT_MAX_CODE_HEIGHT = 260;
const JSON_TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?)|\b(true|false|null)\b/g;

function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.0s';
  if (ms < 1000) return `${Math.max(0.1, Math.round(ms / 100) / 10).toFixed(1)}s`;
  if (ms < 10000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 60000) return `${Math.round(ms / 1000)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.round((ms % 60000) / 1000);
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

/** Pretty-prints a payload without inventing values; strings are parsed when they are JSON. */
function stringifyPayload(value: unknown): string {
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value), null, 2) ?? value;
    } catch {
      return value;
    }
  }
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
}

/** Single-colour JSON rendering: the shape reads through weight, not a rainbow. */
function JsonText({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let tokenIndex = 0;
  JSON_TOKEN.lastIndex = 0;
  let match = JSON_TOKEN.exec(text);
  while (match !== null) {
    if (match.index > cursor) {
      nodes.push(text.slice(cursor, match.index));
    }
    if (match[1] !== undefined) {
      nodes.push(
        <span key={tokenIndex++} style={{ color: match[2] ? 'var(--ink-2)' : 'var(--ink-3)' }}>
          {match[1]}
        </span>,
      );
      if (match[2]) {
        nodes.push(
          <span key={tokenIndex++} style={{ color: 'var(--ink-4)' }}>
            {match[2]}
          </span>,
        );
      }
    } else if (match[3] !== undefined) {
      nodes.push(
        <span key={tokenIndex++} style={{ color: 'var(--ink-1)' }}>
          {match[3]}
        </span>,
      );
    } else {
      nodes.push(
        <span key={tokenIndex++} style={{ color: 'var(--ink-2)' }}>
          {match[0]}
        </span>,
      );
    }
    cursor = JSON_TOKEN.lastIndex;
    match = JSON_TOKEN.exec(text);
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return <>{nodes}</>;
}

function CopyButton({ text, label, disabled }: { text: string; label: string; disabled?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await writeToClipboard(text);
      setFailed(false);
      setCopied(true);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
      setFailed(true);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void copy()}
      disabled={disabled}
      aria-label={copied ? `${label} copied` : failed ? `${label} failed, try again` : label}
      className="btn-quiet focus-ring !h-7 !gap-1 !px-1.5 !text-[length:var(--t-micro)] sm:!h-6"
    >
      {copied ? (
        <Check size={11} weight="bold" className="text-[var(--success-ink)]" />
      ) : (
        <ClipboardText size={11} weight="bold" />
      )}
      <span aria-hidden="true" className={failed ? 'text-[var(--danger-ink)]' : undefined}>
        {copied ? 'Copied' : failed ? 'Retry' : 'Copy'}
      </span>
    </button>
  );
}

function PayloadBlock({
  label,
  text,
  maxCodeHeight,
  disabled,
}: {
  label: string;
  text: string;
  maxCodeHeight: number;
  disabled: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const lineCount = text.split('\n').length;
  const capped = !showAll && lineCount * 18 > maxCodeHeight;
  const copyLabel = `Copy ${label.toLowerCase()}`;

  return (
    <section className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h4 className="m-0 text-[length:var(--t-meta)] font-medium tracking-[-0.01em] text-[var(--ink-4)]">
          {label}
        </h4>
        <CopyButton text={text} label={copyLabel} disabled={disabled} />
      </div>
      <div className="relative">
        <div
          className={`well rounded-[var(--r-sm)] px-2.5 py-2 ${capped ? 'overflow-hidden' : ''}`}
          style={capped ? { maxHeight: `${maxCodeHeight}px` } : undefined}
        >
          <pre className="m-0 whitespace-pre-wrap break-words font-mono text-[length:var(--t-micro)] leading-[1.65] text-[var(--ink-2)]">
            <JsonText text={text} />
          </pre>
        </div>
        {capped ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 rounded-b-[var(--r-sm)]"
            style={{ background: 'linear-gradient(to top, var(--bg-sunken), transparent)' }}
          />
        ) : null}
      </div>
      {lineCount * 18 > maxCodeHeight ? (
        <button
          type="button"
          onClick={() => setShowAll((previous) => !previous)}
          disabled={disabled}
          className="btn-quiet focus-ring mt-1 !h-7 !px-1 !text-[length:var(--t-micro)] sm:!h-6"
        >
          {showAll ? 'Show less' : 'Show all'}
        </button>
      ) : null}
    </section>
  );
}

/**
 * One tool call in a run log. The header is the interactive surface: it folds
 * open to the exact arguments and result, the status area runs a live timer
 * while the call is working, payloads are copied from a morphing button, and a
 * failed call opens by itself with a retry action.
 */
export function ToolCallCard({
  name,
  summary,
  status = 'running',
  args,
  result,
  error,
  duration,
  defaultOpen,
  onRetry,
}: ToolCallCardProps) {
  const forcedState = useForcedState();
  const headerId = useId();
  const bodyId = `${headerId}-body`;
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const effectiveStatus: ToolCallStatus = isLoading ? 'running' : status;

  const [expanded, setExpanded] = useState(defaultOpen ?? effectiveStatus === 'error');
  const [now, setNow] = useState(() => Date.now());
  const [announcement, setAnnouncement] = useState('');
  const userToggledRef = useRef(false);
  const wasErrorRef = useRef(false);
  const previousStatusRef = useRef<ToolCallStatus>(effectiveStatus);

  const startRef = useRef<number | null>(null);
  if (effectiveStatus === 'running' && startRef.current === null) {
    startRef.current = Date.now();
  }
  const liveElapsed = Math.max(0, now - (startRef.current ?? now));
  const displayDuration = duration ?? liveElapsed;

  const { ref: surfaceRef, getRimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled || isLoading,
  });

  useEffect(() => {
    if (effectiveStatus !== 'running' || isDisabled) return undefined;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(interval);
  }, [effectiveStatus, isDisabled]);

  useEffect(() => {
    const previous = previousStatusRef.current;
    previousStatusRef.current = effectiveStatus;
    if (previous === effectiveStatus) return;
    if (effectiveStatus === 'running') {
      setAnnouncement(`${name} running`);
    } else if (effectiveStatus === 'success') {
      setAnnouncement(`${name} finished in ${formatDuration(displayDuration)}`);
    } else if (effectiveStatus === 'error') {
      setAnnouncement(`${name} failed${error ? `: ${error}` : ''}`);
    }
  }, [displayDuration, effectiveStatus, error, name]);

  useEffect(() => {
    if (isLoading) return;
    if (effectiveStatus === 'error') {
      wasErrorRef.current = true;
      if (defaultOpen !== false && !userToggledRef.current) setExpanded(true);
      return;
    }
    if (effectiveStatus === 'running' && wasErrorRef.current) {
      wasErrorRef.current = false;
      if (defaultOpen === undefined && !userToggledRef.current) setExpanded(false);
    }
  }, [defaultOpen, effectiveStatus, isLoading]);

  const toggle = () => {
    if (isDisabled) return;
    userToggledRef.current = true;
    setExpanded((previous) => !previous);
  };

  const argsText = args === undefined ? null : stringifyPayload(args);
  const resultText = result === undefined ? null : stringifyPayload(result);

  return (
    <div
      ref={surfaceRef}
      data-state={forcedState}
      role="group"
      aria-label={`Tool call ${name}`}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      {...getRimProps()}
      className={[
        'machined-sheen relative w-full max-w-[560px] overflow-hidden rounded-[var(--r-md)]',
        'panel',
        'transition-[background-color,box-shadow,transform,opacity] duration-200 ease-[var(--ease-out)]',
        forcedState === 'hover' ? 'bg-[var(--bg-surface)]' : '',
        forcedState === 'active' ? 'scale-[0.994]' : '',
        isDisabled ? 'pointer-events-none opacity-45' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={
        forcedState === 'focus-visible'
          ? { outline: '1.5px solid var(--focus-ring)', outlineOffset: '2px' }
          : undefined
      }
    >
      <button
        type="button"
        id={headerId}
        onClick={toggle}
        aria-expanded={expanded}
        aria-controls={bodyId}
        disabled={isDisabled}
        className="focus-ring flex w-full items-center gap-2.5 rounded-[var(--r-md)] p-3.5 text-left"
      >
        <span
          aria-hidden="true"
          className="item-emblem" data-status={effectiveStatus}
        >
          {effectiveStatus === 'running' ? (
            <span className="live-mark" />
          ) : (
            <Wrench size={18} weight="duotone" />
          )}
        </span>

        <span className={`flex min-w-0 flex-1 flex-col items-start gap-0.5 ${isLoading ? 'opacity-60' : ''}`}>
          <span className="max-w-full truncate font-mono text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
            {name}
          </span>
          {summary ? (
            <span className="max-w-full truncate text-[length:var(--t-meta)] text-[var(--ink-3)]">
              {summary}
            </span>
          ) : null}
        </span>

        <span
          aria-hidden="true"
          className="flex shrink-0 items-center gap-1.5 text-[length:var(--t-meta)] tabular-nums"
        >
          {isLoading ? (
            <>
              <SpinnerGap size={11} weight="bold" className="animate-spin text-[var(--ink-3)]" />
              <span className="text-[var(--ink-3)]">Connecting</span>
            </>
          ) : effectiveStatus === 'running' ? (
            <>
              <SpinnerGap size={11} weight="bold" className="animate-spin text-[var(--ink-3)]" />
              <span className="text-[var(--ink-3)]">{formatDuration(liveElapsed)}</span>
            </>
          ) : effectiveStatus === 'success' ? (
            <>
              <CheckCircle size={12} weight="fill" className="text-[var(--success-ink)]" />
              <span className="text-[var(--ink-3)]">{formatDuration(displayDuration)}</span>
            </>
          ) : (
            <>
              <WarningCircle size={12} weight="fill" className="text-[var(--danger-ink)]" />
              <span className="text-[var(--danger-ink)]">Failed</span>
            </>
          )}
        </span>

        <CaretDown
          size={12}
          weight="bold"
          aria-hidden="true"
          className={`shrink-0 text-[var(--ink-4)] transition-transform duration-200 ease-[var(--ease-out)] ${
            expanded ? 'rotate-0' : '-rotate-90'
          }`}
        />
      </button>

      <div
        id={bodyId}
        className="grid transition-[grid-template-rows] duration-200 ease-[var(--ease-out)]"
        style={{ gridTemplateRows: expanded ? '1fr' : '0fr' }}
        aria-hidden={!expanded}
        inert={!expanded || undefined}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-col gap-3 border-t border-[var(--line)] p-3.5">
            {isLoading ? (
              <>
                <div className="flex items-center gap-2">
                  <SpinnerGap size={11} weight="bold" className="animate-spin text-[var(--ink-3)]" aria-hidden="true" />
                  <span className="font-mono text-[length:var(--t-micro)] text-[var(--ink-3)]">
                    Reading arguments and result
                  </span>
                </div>
                <div className="well flex flex-col gap-2 rounded-[var(--r-sm)] px-2.5 py-2.5" aria-hidden="true">
                  {[78, 52, 64, 40].map((width, index) => (
                    <span
                      key={width}
                      className="skeleton-sweep block h-[11px] rounded-[3px] bg-[var(--bg-track)]"
                      style={{ width: `${width}%`, marginLeft: index > 0 ? `${index * 6}px` : undefined }}
                    />
                  ))}
                </div>
                <p className="m-0 rounded-[var(--r-sm)] border border-dashed border-[var(--line)] px-2.5 py-2 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
                  Waiting for the tool
                </p>
              </>
            ) : argsText !== null ? (
              <PayloadBlock
                label="Arguments"
                text={argsText}
                maxCodeHeight={DEFAULT_MAX_CODE_HEIGHT}
                disabled={isDisabled}
              />
            ) : null}

            {effectiveStatus === 'error' ? (
              <div className="rounded-[var(--r-sm)] bg-[var(--danger-soft)] px-2.5 py-2">
                <div className="flex items-start gap-2">
                  <WarningCircle
                    size={13}
                    weight="fill"
                    className="mt-0.5 shrink-0 text-[var(--danger-ink)]"
                    aria-hidden="true"
                  />
                  <p className="m-0 min-w-0 flex-1 break-words text-[length:var(--t-micro)] leading-[1.6] text-[var(--danger-ink)]">
                    {error ?? 'The call failed before returning a result.'}
                  </p>
                </div>
                {onRetry ? (
                  <button
                    type="button"
                    onClick={onRetry}
                    disabled={isDisabled}
                    className="btn focus-ring mt-2 !h-7 !gap-1.5 !px-2 !text-[length:var(--t-micro)]"
                  >
                    <WarningCircle size={11} weight="bold" aria-hidden="true" />
                    Retry call
                  </button>
                ) : null}
              </div>
            ) : resultText !== null ? (
              <PayloadBlock
                label="Result"
                text={resultText}
                maxCodeHeight={DEFAULT_MAX_CODE_HEIGHT}
                disabled={isDisabled}
              />
            ) : (
              <p className="m-0 rounded-[var(--r-sm)] border border-dashed border-[var(--line)] px-2.5 py-2 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
                Waiting for result
              </p>
            )}
          </div>
        </div>
      </div>

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
