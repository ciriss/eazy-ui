import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { Avatar } from './Avatar';
import { useForcedState } from '../context/ForcedStateContext';
import {
  ArrowCounterClockwise,
  CheckCircle,
  ChatCircle,
  Clock,
  Lock,
  PaperPlaneRight,
  Play,
  SpinnerGap,
  Plus,
  Stop,
  WarningCircle,
  X,
} from '@phosphor-icons/react';

export type RunStatus = 'idle' | 'running' | 'stopped' | 'error' | 'done';
export type RunMode = 'chat' | 'act';
export type RunPermission = 'ask' | 'edits' | 'full';

export interface RunAgent {
  id: string;
  name: string;
}

export interface RunSteer {
  at: number;
  text: string;
}

export interface QueuedMessage {
  id: string;
  text: string;
}

export interface RunControlsProps {
  agent?: RunAgent;
  /** What was asked; without it the run area shows a quiet start. */
  prompt?: string;
  /** The answer so far; it streams in as the caller updates it. */
  answer?: string;
  /** Actions for the visible answer, such as copying or changing versions. */
  answerActions?: ReactNode;
  status?: RunStatus;
  /** Notes sent while the run was working, drawn where they landed. */
  steers?: RunSteer[];
  queue?: QueuedMessage[];
  /** Share of the context window in use, 0 to 1. */
  context?: number;
  /** Seconds the run took, for the finished state. */
  took?: number;
  /** Error message shown when status is error. */
  error?: string;
  mode?: RunMode;
  defaultMode?: RunMode;
  onModeChange?: (mode: RunMode) => void;
  permission?: RunPermission;
  defaultPermission?: RunPermission;
  onPermissionChange?: (permission: RunPermission) => void;
  onSend?: (text: string) => void;
  onSteer?: (text: string) => void;
  onQueue?: (text: string) => void;
  onUnqueue?: (id: string) => void;
  onStop?: () => void;
  onResume?: () => void;
  onRetry?: () => void;
  onDismiss?: () => void;
  placeholder?: string;
  className?: string;
}

const PERMISSION_META: Record<
  RunPermission,
  { label: string; description: string; danger: boolean }
> = {
  ask: { label: 'Ask first', description: 'Confirm before every change', danger: false },
  edits: { label: 'Edits only', description: 'File edits without a prompt', danger: false },
  full: { label: 'Full access', description: 'No confirmation for any action', danger: true },
};

const PERMISSION_ORDER: RunPermission[] = ['ask', 'edits', 'full'];

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  return `${minutes}:${String(safe % 60).padStart(2, '0')}`;
}

function countWords(text: string): number {
  if (text.trim().length === 0) return 0;
  try {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });
    let count = 0;
    for (const segment of segmenter.segment(text)) {
      if (segment.isWordLike) count += 1;
    }
    return count;
  } catch {
    return text.trim().split(/\s+/).length;
  }
}

function ContextMeter({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(1, value));
  const percent = Math.round(clamped * 100);
  const hot = clamped >= 0.8;
  const radius = 6.5;
  const circumference = 2 * Math.PI * radius;
  return (
    <span
      role="img"
      aria-label={`Context window ${percent} percent used`}
      className="inline-flex shrink-0 items-center gap-1.5"
    >
      <svg width={22} height={22} viewBox="0 0 16 16" aria-hidden="true">
        <circle cx={8} cy={8} r={radius} fill="none" stroke="var(--bg-track)" strokeWidth={2} />
        <circle
          cx={8}
          cy={8}
          r={radius}
          fill="none"
          stroke={hot ? 'var(--warning)' : 'var(--viz-5)'}
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          transform="rotate(-90 8 8)"
          className="transition-[stroke-dashoffset,stroke] duration-200 ease-[var(--ease-out)]"
        />
      </svg>
      <span
        className="text-[length:var(--t-meta)] tabular-nums"
        style={{ color: hot ? 'var(--accent-ink)' : 'var(--ink-4)' }}
      >
        {percent}%
      </span>
    </span>
  );
}

function AnswerBody({
  answer,
  steers,
  running,
}: {
  answer: string;
  steers: RunSteer[];
  running: boolean;
}) {
  const nodes: ReactNode[] = [];
  const landed = [...steers]
    .filter((steer) => steer.at >= 0 && steer.at <= answer.length)
    .sort((left, right) => left.at - right.at);
  let cursor = 0;
  for (const [index, steer] of landed.entries()) {
    if (steer.at > cursor) {
      nodes.push(<span key={`text-${cursor}`}>{answer.slice(cursor, steer.at)}</span>);
    }
    nodes.push(
      <span
        key={`steer-${steer.at}-${index}`}
        className="my-1 flex items-start gap-1.5 border-l border-[var(--accent)] pl-2 font-mono text-[length:var(--t-micro)] leading-[1.6] text-[var(--ink-3)]"
      >
        <ChatCircle size={11} weight="bold" className="mt-0.5 shrink-0 text-[var(--ink-4)]" aria-hidden="true" />
        <span className="min-w-0">{steer.text}</span>
      </span>,
    );
    cursor = steer.at;
  }
  if (cursor < answer.length) {
    nodes.push(<span key="tail">{answer.slice(cursor)}</span>);
  }
  return (
    <div className="whitespace-pre-wrap [overflow-wrap:anywhere] text-[length:var(--t-small)] leading-[1.65] text-[var(--ink-2)]">
      {nodes}
      {running ? (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-[14px] w-[2px] translate-y-[2px] bg-[var(--accent)] align-baseline"
          style={{ animation: 'caret-blink 1.1s steps(1) infinite' }}
        />
      ) : null}
    </div>
  );
}

/**
 * The controls for a running agent: a streamed answer with a live caret, steering
 * notes drawn where they landed, a queued message tray, a composer where Enter
 * steers and Option+Enter queues while the agent works, Escape to stop, and
 * stop / resume / retry / dismiss controls on the tray.
 */
export function RunControls({
  agent = { id: 'agent', name: 'Agent' },
  prompt,
  answer = '',
  answerActions,
  status = 'idle',
  steers = [],
  queue = [],
  context,
  took,
  error,
  mode,
  defaultMode = 'act',
  onModeChange,
  permission,
  defaultPermission = 'ask',
  onPermissionChange,
  onSend,
  onSteer,
  onQueue,
  onUnqueue,
  onStop,
  onResume,
  onRetry,
  onDismiss,
  placeholder = 'Message the agent',
  className = '',
}: RunControlsProps) {
  const forcedState = useForcedState();
  const hintId = useId();
  const menuId = useId();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const answerRef = useRef<HTMLDivElement>(null);

  const [input, setInput] = useState('');
  const [internalMode, setInternalMode] = useState<RunMode>(defaultMode);
  const [internalPermission, setInternalPermission] = useState<RunPermission>(defaultPermission);
  const [menuOpen, setMenuOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const effectiveStatus: RunStatus = isLoading ? 'running' : status;
  const busy = effectiveStatus === 'running';
  const canSubmit = busy ? !!onSteer : !!onSend;
  const canQueue = busy && !!onQueue;
  const showComposer = canSubmit || canQueue;
  const effectiveMode = mode ?? internalMode;
  const effectivePermission = permission ?? internalPermission;
  const permissionMeta = PERMISSION_META[effectivePermission];
  const words = countWords(answer);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = '0px';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 96)}px`;
  }, [input, showComposer]);

  useEffect(() => {
    const answerBox = answerRef.current;
    if (answerBox) answerBox.scrollTop = answerBox.scrollHeight;
  }, [answer, steers.length]);

  useEffect(() => {
    if (effectiveStatus === 'running') {
      setAnnouncement('Run in progress');
    } else if (effectiveStatus === 'stopped') {
      setAnnouncement(`Run stopped at ${words} words`);
    } else if (effectiveStatus === 'done') {
      setAnnouncement(`Run finished${typeof took === 'number' ? ` in ${formatSeconds(took)}` : ''}`);
    } else if (effectiveStatus === 'error') {
      setAnnouncement('The run failed');
    }
  }, [effectiveStatus, took, words]);

  useEffect(() => {
    if (queue.length === 0) return;
    setAnnouncement(`${queue.length} message${queue.length === 1 ? '' : 's'} queued`);
  }, [queue.length]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    window.requestAnimationFrame(() => menuItemRefs.current[0]?.focus());
    const close = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !menuButtonRef.current?.parentElement?.contains(target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menuOpen]);

  const setMode = (next: RunMode) => {
    if (mode === undefined) setInternalMode(next);
    onModeChange?.(next);
  };

  const setPermission = (next: RunPermission) => {
    if (permission === undefined) setInternalPermission(next);
    onPermissionChange?.(next);
    setMenuOpen(false);
    menuButtonRef.current?.focus();
    setAnnouncement(`Permissions: ${PERMISSION_META[next].label}`);
  };

  const submit = (kind: 'send' | 'steer' | 'queue') => {
    const text = input.trim();
    if (text.length === 0 || isDisabled || isLoading) return;
    const handler = kind === 'queue' ? onQueue : kind === 'steer' ? onSteer : onSend;
    if (!handler) return;
    handler(text);
    setInput('');
    textareaRef.current?.focus();
  };

  const handleComposerKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      if (busy) {
        submit(event.altKey || !onSteer ? 'queue' : 'steer');
      } else {
        submit('send');
      }
    }
  };

  const handleRootKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (menuOpen) {
      event.preventDefault();
      setMenuOpen(false);
      menuButtonRef.current?.focus();
      return;
    }
    if (busy && onStop) {
      event.preventDefault();
      onStop();
    }
  };

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const currentIndex = menuItemRefs.current.findIndex(
      (item) => item === document.activeElement,
    );
    if (event.key === 'Escape') {
      event.preventDefault();
      setMenuOpen(false);
      menuButtonRef.current?.focus();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = (currentIndex + delta + PERMISSION_ORDER.length) % PERMISSION_ORDER.length;
      menuItemRefs.current[nextIndex]?.focus();
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      menuItemRefs.current[event.key === 'Home' ? 0 : PERMISSION_ORDER.length - 1]?.focus();
    }
  };

  const rootClassName = [
    'relative w-full max-w-[640px] rounded-[var(--r-lg)]',
    'panel',
    'transition-[background-color,box-shadow,opacity,transform] duration-200 ease-[var(--ease-out)]',
    forcedState === 'hover' ? 'bg-[var(--bg-surface)]' : '',
    forcedState === 'active' ? 'scale-[0.994]' : '',
    isDisabled ? 'pointer-events-none opacity-45' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const statusMeta =
    effectiveStatus === 'running'
      ? { label: 'Running', color: 'var(--accent-ink)' }
      : effectiveStatus === 'stopped'
        ? { label: 'Stopped', color: 'var(--warning-ink)' }
        : effectiveStatus === 'error'
          ? { label: 'Error', color: 'var(--danger-ink)' }
          : effectiveStatus === 'done'
            ? { label: 'Done', color: 'var(--success-ink)' }
            : { label: 'Ready', color: 'var(--ink-4)' };

  return (
    <section
      data-state={forcedState}
      role="group"
      aria-label={`Run controls for ${agent.name}`}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      onKeyDown={handleRootKeyDown}
      className={rootClassName}
      style={
        forcedState === 'focus-visible'
          ? { outline: '1.5px solid var(--focus-ring)', outlineOffset: '2px' }
          : undefined
      }
    >
      <header className="flex items-center gap-2 px-4 pb-3 pt-4">
        <Avatar size={32} seed={agent.id} kind="agent" working={busy} decorative />
        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate text-[length:var(--t-body)] font-semibold tracking-[-0.025em] text-[var(--ink-1)]">
            {agent.name}
          </span>
          <span
            aria-hidden="true"
            className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[length:var(--t-micro)]"
            style={{ color: isLoading ? 'var(--ink-3)' : statusMeta.color }}
          >
            {isLoading ? (
              <>
                <SpinnerGap size={11} weight="bold" className="animate-spin" />
                Loading
              </>
            ) : (
              <>
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: statusMeta.color }}
                />
                {statusMeta.label}
                {typeof took === 'number' && effectiveStatus === 'done' ? (
                  <span className="text-[var(--ink-4)]">· {formatSeconds(took)}</span>
                ) : null}
              </>
            )}
          </span>
        </div>
        {typeof context === 'number' ? <ContextMeter value={context} /> : null}
      </header>

      <div className="flex flex-col gap-3 px-4 pb-4">
        {prompt ? (
          <div className="min-w-0">
            <span className="text-[length:var(--t-meta)] font-medium tracking-[-0.01em] text-[var(--ink-4)]">
              Prompt
            </span>
            <p className="m-0 mt-0.5 [overflow-wrap:anywhere] text-[length:var(--t-meta)] leading-[1.55] text-[var(--ink-3)]">
              {prompt}
            </p>
          </div>
        ) : null}

        <div ref={answerRef} className="well relative max-h-[168px] overflow-y-auto rounded-[var(--r-md)] px-3 py-2.5">
          {isLoading ? (
            <div aria-hidden="true" className="flex flex-col gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[length:var(--t-micro)] text-[var(--ink-3)]">
                <SpinnerGap size={11} weight="bold" className="animate-spin" />
                Loading the run
              </span>
              {[92, 76, 61].map((width) => (
                <span
                  key={width}
                  className="skeleton-sweep block h-[11px] rounded-[3px] bg-[var(--bg-track)]"
                  style={{ width: `${width}%` }}
                />
              ))}
            </div>
          ) : answer.length > 0 ? (
            <AnswerBody answer={answer} steers={steers} running={effectiveStatus === 'running'} />
          ) : effectiveStatus === 'error' ? (
            <p className="m-0 flex items-start gap-2 text-[length:var(--t-meta)] leading-[1.6] text-[var(--danger-ink)]">
              <WarningCircle size={13} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0">{error ?? 'The run stopped before returning an answer.'}</span>
            </p>
          ) : effectiveStatus === 'running' ? (
            <p className="m-0 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
              Waiting for the first words
            </p>
          ) : (
            <p className="m-0 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
              {onSend ? 'No messages yet' : 'No run yet'}
            </p>
          )}
        </div>

        {!isLoading && answer && answerActions}
        {queue.length > 0 ? (
          <div className="flex flex-col gap-1">
            <span className="text-[length:var(--t-meta)] font-medium tracking-[-0.01em] text-[var(--ink-4)]">
              Queued next · {queue.length}
            </span>
            <ul className="m-0 flex max-h-[92px] list-none flex-col gap-1 overflow-y-auto p-0">
              {queue.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-2 rounded-[var(--r-sm)] bg-[var(--bg-surface)] px-2 py-1 shadow-[var(--rim-top)]"
                >
                  <Clock size={11} weight="bold" className="shrink-0 text-[var(--ink-4)]" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-[length:var(--t-micro)] text-[var(--ink-2)]">
                    {item.text}
                  </span>
                  {onUnqueue ? (
                    <button
                      type="button"
                      onClick={() => onUnqueue(item.id)}
                      disabled={isDisabled}
                      aria-label={`Remove queued message: ${item.text}`}
                      className="btn-quiet focus-ring !h-7 !w-7 !px-0 sm:!size-6"
                    >
                      <X size={10} weight="bold" />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {showComposer && (
          <div className="field-well flex items-end gap-1.5 rounded-[var(--r-sm)] py-2 pl-3 pr-2 pointer-coarse:items-center pointer-coarse:p-1">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              disabled={isDisabled || isLoading}
              placeholder={placeholder}
              aria-label={!canSubmit ? 'Queue a message' : busy ? 'Steer the running agent' : 'Send a message to the agent'}
              aria-describedby={hintId}
              className="max-h-[96px] min-h-[26px] min-w-0 flex-1 resize-none bg-transparent py-1 pointer-coarse:min-h-11 pointer-coarse:py-3 pointer-coarse:pl-2 text-[length:var(--t-small)] leading-[1.55] text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)] disabled:cursor-not-allowed"
            />
            {canQueue && (
              <button
                type="button"
                onClick={() => submit('queue')}
                disabled={isDisabled || isLoading || input.trim().length === 0}
                aria-label="Queue the message for after the run"
                aria-keyshortcuts={canSubmit ? 'Alt+Enter' : 'Enter Alt+Enter'}
                title={canSubmit ? 'Queue message (Alt+Enter)' : 'Queue message (Enter)'}
                className="btn-quiet focus-ring !h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 !w-8 !shrink-0 !px-0"
              >
                <Plus size={13} weight="bold" />
              </button>
            )}
            {canSubmit && (
              <button
                type="button"
                onClick={() => submit(busy ? 'steer' : 'send')}
                disabled={isDisabled || isLoading || input.trim().length === 0}
                aria-label={busy ? 'Steer the running agent' : 'Send the message'}
                aria-keyshortcuts="Enter"
                title={busy ? 'Steer now (Enter)' : 'Send (Enter)'}
                className="btn tactile-press focus-ring !h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 !shrink-0 !gap-1.5 primary-action !px-2.5"
              >
                <PaperPlaneRight size={12} weight="fill" aria-hidden="true" />
                <span className="hidden sm:inline">{busy ? 'Steer' : 'Send'}</span>
              </button>
            )}
            <span id={hintId} className="sr-only">
              {!canSubmit ? 'Enter queues.' : busy ? 'Enter steers.' : 'Enter sends.'}
              {canSubmit && canQueue && ' Alt+Enter queues.'}
              {busy && onStop && ' Esc stops the run.'}
              {' Shift+Enter adds a line.'}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] px-3 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div
            role="radiogroup"
            aria-label="Run mode"
            className="seg"
            onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
              event.preventDefault();
              const next: RunMode = effectiveMode === 'chat' ? 'act' : 'chat';
              setMode(next);
              const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]');
              buttons.forEach((button) => {
                button.tabIndex = button.dataset.mode === next ? 0 : -1;
              });
              buttons.forEach((button) => {
                if (button.dataset.mode === next) button.focus();
              });
            }}
          >
            {(['chat', 'act'] as RunMode[]).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={effectiveMode === option}
                data-mode={option}
                tabIndex={effectiveMode === option ? 0 : -1}
                disabled={isDisabled || isLoading || (mode !== undefined && !onModeChange)}
                onClick={() => setMode(option)}
                className={`seg-item ${
                  effectiveMode === option
                    ? '!bg-[var(--bg-raised)] !text-[var(--ink-1)] shadow-[var(--rim-top),var(--shadow-thumb)]'
                    : ''
                }`}
              >
                {option === 'chat' ? 'Chat' : 'Act'}
              </button>
            ))}
          </div>

          {effectiveMode === 'act' ? (
            <div
              className="relative"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setMenuOpen(false);
                }
              }}
            >
              <button
                ref={menuButtonRef}
                type="button"
                disabled={isDisabled || isLoading || (permission !== undefined && !onPermissionChange)}
                onClick={() => setMenuOpen((previous) => !previous)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
                aria-label={`Permissions: ${permissionMeta.label}`}
                className="btn-quiet focus-ring !h-7 !w-7 !gap-1.5 !px-1.5 !text-[length:var(--t-micro)] sm:!w-auto"
                style={{ color: permissionMeta.danger ? 'var(--danger-ink)' : undefined }}
              >
                <Lock size={11} weight="bold" aria-hidden="true" />
                <span className="hidden sm:inline">{permissionMeta.label}</span>
              </button>
              {menuOpen ? (
                <div
                  id={menuId}
                  role="menu"
                  aria-label="Permissions for this run"
                  onKeyDown={handleMenuKeyDown}
                  className="absolute bottom-8 left-0 z-30 w-[208px] rounded-[var(--r-md)] bg-[var(--bg-panel)] p-1 shadow-[var(--shadow-popover)]"
                  style={{ boxShadow: 'var(--rim-full), var(--shadow-popover)' }}
                >
                  {PERMISSION_ORDER.map((option, index) => {
                    const meta = PERMISSION_META[option];
                    const checked = effectivePermission === option;
                    return (
                      <button
                        key={option}
                        ref={(element) => {
                          menuItemRefs.current[index] = element;
                        }}
                        type="button"
                        role="menuitemradio"
                        aria-checked={checked}
                        disabled={isDisabled}
                        onClick={() => setPermission(option)}
                        className="focus-ring flex w-full items-start gap-2 rounded-[var(--r-sm)] px-2 py-1.5 text-left transition-colors duration-150 ease-[var(--ease-out)] hover:bg-[var(--bg-surface)]"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                            checked ? 'bg-[var(--accent)]' : 'bg-[var(--line-strong)]'
                          }`}
                        />
                        <span className="min-w-0 flex-1">
                          <span
                            className="block text-[length:var(--t-micro)] font-medium"
                            style={{ color: meta.danger ? 'var(--danger-ink)' : 'var(--ink-2)' }}
                          >
                            {meta.label}
                          </span>
                          <span className="mt-0.5 block text-[length:var(--t-micro)] leading-[1.45] text-[var(--ink-4)]">
                            {meta.description}
                          </span>
                        </span>
                        {checked ? (
                          <CheckCircle
                            size={12}
                            weight="fill"
                            className="mt-0.5 shrink-0 text-[var(--accent-ink)]"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
              <SpinnerGap size={11} weight="bold" className="animate-spin" aria-hidden="true" />
              Preparing the run
            </span>
          ) : effectiveStatus === 'running' && onStop ? (
            <button
              type="button"
              onClick={onStop}
              disabled={isDisabled || isLoading}
              aria-keyshortcuts="Escape"
              className="btn tactile-press focus-ring !h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 !gap-1.5 !px-2.5"
            >
              <Stop size={11} weight="fill" aria-hidden="true" />
              <span>Stop</span>
              <span className="kbd ml-0.5 !hidden sm:!inline-flex" aria-hidden="true">
                Esc
              </span>
            </button>
          ) : effectiveStatus === 'stopped' ? (
            <>
              {onResume ? (
                <button
                  type="button"
                  onClick={onResume}
                  disabled={isDisabled}
                  className="btn focus-ring !h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 !gap-1.5 !px-2.5"
                >
                  <Play size={11} weight="fill" aria-hidden="true" />
                  <span>Resume</span>
                </button>
              ) : null}
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={isDisabled}
                  className="btn-quiet focus-ring !h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 !gap-1 !px-1.5 !text-[length:var(--t-micro)]"
                >
                  <ArrowCounterClockwise size={11} weight="bold" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              ) : null}
              {onDismiss ? (
                <button
                  type="button"
                  onClick={onDismiss}
                  disabled={isDisabled}
                  aria-label="Dismiss the run"
                  className="btn-quiet focus-ring !h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 !w-8 !px-0"
                >
                  <X size={11} weight="bold" />
                </button>
              ) : null}
            </>
          ) : effectiveStatus === 'error' ? (
            <>
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={isDisabled}
                  className="btn focus-ring !h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 !gap-1.5 !px-2.5"
                >
                  <ArrowCounterClockwise size={11} weight="bold" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              ) : null}
              {onDismiss ? (
                <button
                  type="button"
                  onClick={onDismiss}
                  disabled={isDisabled}
                  aria-label="Dismiss the failed run"
                  className="btn-quiet focus-ring !h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 !w-8 !px-0"
                >
                  <X size={11} weight="bold" />
                </button>
              ) : null}
            </>
          ) : effectiveStatus === 'done' ? (
            <>
              {typeof words === 'number' && words > 0 ? (
                <span className="hidden text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)] sm:inline">
                  {words} words
                </span>
              ) : null}
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={isDisabled}
                  className="btn-quiet focus-ring !h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 !gap-1 !px-1.5 !text-[length:var(--t-micro)]"
                >
                  <ArrowCounterClockwise size={11} weight="bold" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              ) : null}
            </>
          ) : (
            <span className="font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
              {onSend ? 'Ready for a prompt' : 'Read only'}
            </span>
          )}
        </div>
      </div>

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>

      {effectiveStatus === 'stopped' ? (
        <span className="absolute inset-x-0 top-0 h-px bg-[var(--warning)]" aria-hidden="true" />
      ) : effectiveStatus === 'error' ? (
        <span className="absolute inset-x-0 top-0 h-px bg-[var(--danger)]" aria-hidden="true" />
      ) : null}
    </section>
  );
}
