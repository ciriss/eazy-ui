import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, Check, Copy, Square } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { CHAT_TRANSCRIPT, type ChatMessage, type PromptAttachment } from '../data/primitives';
import { useMachinedRim } from '../hooks/useTactilePhysics';
import { PixelLoader } from './PixelLoader';

import { writeToClipboard } from '../utils/clipboard';

export interface ChatStreamProps {
  messages?: ChatMessage[];
  streaming?: boolean;
  onCopyTurn?: (message: ChatMessage) => void;
  onDispatch?: (prompt: string) => void;
  onStop?: () => void;
  onRetry?: () => void;
  className?: string;
}

export function MediaChip({ attachment }: { attachment: PromptAttachment }) {
  const { ref, rimProps } = useMachinedRim<HTMLSpanElement>();

  return (
    <span
      ref={ref}
      {...rimProps}
      title={`${attachment.label} · ${attachment.resolution}`}
      className="machined-sheen inline-flex items-center gap-2 rounded-[var(--r-sm)] bg-[var(--bg-raised)] py-1 pl-1 pr-2.5 shadow-[var(--rim-full),var(--shadow-1)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-hover)]"
    >
      <img
        src={attachment.previewUrl}
        alt=""
        draggable={false}
        className="h-7 w-7 rounded-[var(--r-xs)] object-cover"
      />
      <span className="max-w-[150px] truncate text-[length:var(--t-meta)] text-[var(--ink-2)]">
        {attachment.label}
      </span>
    </span>
  );
}

export function ChatStream({
  messages: messagesProp,
  streaming = false,
  onCopyTurn,
  onDispatch,
  onStop,
  onRetry,
  className = '',
}: ChatStreamProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const lastComposerHeightRef = useRef<number>(30);
  const inputId = useId();

  const [localMessages, setLocalMessages] = useState<ChatMessage[]>(CHAT_TRANSCRIPT);
  const messages = messagesProp ?? localMessages;

  const knownIdsRef = useRef<Set<string>>(new Set(messages.map((m) => m.id)));

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyFailedId, setCopyFailedId] = useState<string | null>(null);
  const [copyAnnouncement, setCopyAnnouncement] = useState('');
  const [draft, setDraft] = useState('');
  const [pinned, setPinned] = useState(true);
  const [halted, setHalted] = useState(false);
  const pinnedRef = useRef(true);
  const lastBody = messages[messages.length - 1]?.body ?? '';
  const live = streaming && !halted;

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const forceHover = forcedState === 'hover';
  const forceFocus = forcedState === 'focus-visible';
  const forceActive = forcedState === 'active';

  useEffect(() => {
    for (const msg of messages) {
      knownIdsRef.current.add(msg.id);
    }
  }, [messages]);

  useEffect(() => {
    if (!copiedId) return;
    const t = window.setTimeout(() => setCopiedId(null), 1500);
    return () => window.clearTimeout(t);
  }, [copiedId]);

  useEffect(() => {
    if (!streaming) setHalted(false);
  }, [streaming]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (!pinnedRef.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [messages.length, lastBody, live, isLoading, reducedMotion]);

  useLayoutEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.transition = 'none';
    el.style.height = '0px';
    const measured = el.scrollHeight;
    const nextHeight = Math.min(Math.max(measured, 30), 120);
    el.style.overflowY = measured > 120 ? 'auto' : 'hidden';

    const prevHeight = lastComposerHeightRef.current;
    lastComposerHeightRef.current = nextHeight;

    if (reducedMotion || prevHeight === nextHeight) {
      el.style.height = `${nextHeight}px`;
      return;
    }

    el.style.height = `${prevHeight}px`;
    void el.offsetHeight;
    el.style.transition = 'height var(--dur-fast) var(--ease-out)';
    el.style.height = `${nextHeight}px`;
  }, [draft, reducedMotion]);

  const copy = async (message: ChatMessage) => {
    if (isDisabled || isLoading) return;
    try {
      await writeToClipboard(message.body);
      setCopiedId(message.id);
      setCopyFailedId(null);
      setCopyAnnouncement('Turn copied.');
      onCopyTurn?.(message);
    } catch {
      setCopiedId(null);
      setCopyFailedId(message.id);
      setCopyAnnouncement('Copy failed. Check clipboard permissions and try again.');
    }
  };

  const canDispatch = messagesProp === undefined || Boolean(onDispatch);
  const canSend = !isDisabled && !isLoading && canDispatch && draft.trim().length > 0;

  const dispatchTurn = () => {
    if (!canSend || !canDispatch) return;
    const prompt = draft.trim();
    if (messagesProp === undefined && !onDispatch) {
      setLocalMessages((prev) => [
        ...prev,
        { id: `turn-${Date.now()}`, role: 'user', body: prompt, meta: 'now' },
      ]);
    }
    onDispatch?.(prompt);
    setDraft('');
  };

  return (
    <div
      data-state={forcedState}
      className={`panel relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[var(--r-lg)] transition-shadow duration-[var(--dur-fast)] ease-[var(--ease-out)] ${isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''} ${className}`}
    >
      {/* Turns */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-1 sm:px-5"
        onScroll={() => {
          const el = scrollRef.current;
          if (!el) return;
          const next = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
          pinnedRef.current = next;
          setPinned(next);
        }}
      >
        {messages.map((message) => {
          const isUser = message.role === 'user';
          const isLast = message.id === messages[messages.length - 1]?.id;
          const isNewTurn = !knownIdsRef.current.has(message.id);
          return (
            <motion.article
              key={message.id}
              initial={isNewTurn && !reducedMotion ? { opacity: 0, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 460, damping: 34 }
              }
              className={`group/turn flex flex-col py-3 ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div className={`mb-1.5 flex max-w-full items-center gap-1.5 ${isUser ? 'flex-row-reverse' : ''}`}>
                <span className="flex items-center gap-1.5 text-[length:var(--t-small)] font-semibold tracking-tight text-[var(--ink-1)]">
                  {!isUser && (
                    <PixelLoader decorative active={false} pixelSize={2.5} gap={1.5} className="text-[var(--accent-ink)]" />
                  )}
                  {isUser ? 'You' : 'Agent'}
                </span>
                {message.meta && (
                  <span className="truncate text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]">
                    {message.meta}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void copy(message)}
                  disabled={isDisabled || isLoading}
                  aria-label={
                    copiedId === message.id
                      ? 'Copied'
                      : copyFailedId === message.id
                        ? 'Copy failed, try again'
                        : 'Copy turn'
                  }
                  className={`tactile-press focus-ring flex h-8 min-h-8 min-w-8 items-center justify-center gap-1 rounded-[5px] px-1.5 text-[length:var(--t-micro)] text-[var(--ink-4)] transition-opacity duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:text-[var(--ink-2)] pointer-coarse:min-h-11 pointer-coarse:min-w-11 ${
                    copiedId === message.id || copyFailedId === message.id || (forceHover && isLast)
                      ? 'opacity-100'
                      : 'opacity-70 sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover/turn:opacity-100'
                  }`}
                >
                  {copiedId === message.id ? (
                    <>
                      <Check size={11} weight="bold" />
                      Copied
                    </>
                  ) : copyFailedId === message.id ? (
                    <span className="text-[var(--danger-ink)]">Retry</span>
                  ) : (
                    <Copy size={14} />
                  )}
                </button>
              </div>

              <p className={`whitespace-pre-wrap text-[length:var(--t-body)] leading-[1.55] text-[var(--ink-1)] [overflow-wrap:anywhere] ${isUser ? 'max-w-[90%] rounded-[var(--r-md)] rounded-tr-[4px] bg-[var(--accent-tint)] px-3.5 py-2.5' : 'max-w-full'}`}>
                {message.body}
                {live && isLast && !isUser && (
                  <span
                    aria-hidden="true"
                    className="ml-1 inline-block h-[15px] w-[2px] translate-y-[2px] bg-[var(--accent)]"
                    style={{
                      animation: reducedMotion
                        ? 'none'
                        : 'caret-blink 1.1s steps(1, end) infinite',
                    }}
                  />
                )}
              </p>

              {message.trace && (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {message.trace.map((step) => (
                    <span
                      key={step.id}
                      className="inline-flex items-center gap-1.5 text-[length:var(--t-micro)] text-[var(--ink-4)]"
                    >
                      <Check size={12} weight="bold" className="text-[var(--success-ink)]" />
                      {step.label.split(/:|&/)[0].trim()}
                    </span>
                  ))}
                </div>
              )}

              {message.attachments && message.attachments.length > 0 && (
                <div className={`mt-2 flex flex-wrap gap-2 ${isUser ? 'justify-end' : ''}`}>
                  {message.attachments.map((a) => (
                    <MediaChip key={a.id} attachment={a} />
                  ))}
                </div>
              )}
            </motion.article>
          );
        })}

        {isLoading && (
          <div className="flex items-center gap-2.5 border-b border-[var(--line-soft)] py-5">
            <PixelLoader decorative active pattern="wave" pixelSize={3} gap={1.5} />
            <span className="text-[length:var(--t-small)] text-[var(--ink-3)]">
              Thinking…
            </span>
          </div>
        )}
      </div>

      {!pinned && (
        <button
          type="button"
          className="btn-quiet focus-ring tactile-press chat-jump absolute bottom-[76px] left-1/2 z-10 -translate-x-1/2"
          disabled={isDisabled || isLoading}
          onClick={() => {
            const el = scrollRef.current;
            if (!el) return;
            pinnedRef.current = true;
            setPinned(true);
            el.scrollTo({ top: el.scrollHeight, behavior: reducedMotion ? 'auto' : 'smooth' });
          }}
        >
          <ArrowDown size={14} weight="bold" aria-hidden="true" />
          Latest
        </button>
      )}

      <div className="shrink-0 p-3">
        {(live || (onRetry && !live)) && (
          <div className="mb-2 flex justify-end gap-1.5">
            {live && (
              <button
                type="button"
                className="btn-quiet focus-ring tactile-press"
                disabled={isDisabled || isLoading}
                onClick={() => {
                  setHalted(true);
                  onStop?.();
                }}
              >
                <Square size={12} weight="fill" aria-hidden="true" />
                Stop
              </button>
            )}
            {!live && onRetry && (
              <button
                type="button"
                className="btn-quiet focus-ring tactile-press"
                disabled={isDisabled || isLoading}
                onClick={() => onRetry()}
              >
                Retry
              </button>
            )}
          </div>
        )}
        <div
          data-forced-state={forcedState}
          data-focus={forceFocus}
          className="field-well flex items-end gap-2 rounded-[var(--r-md)] py-2 pl-3.5 pr-2"
        >
          <label htmlFor={inputId} className="sr-only">
            Ask for a change
          </label>
          <textarea
            ref={composerRef}
            id={inputId}
            rows={1}
            value={draft}
            disabled={isDisabled || isLoading || !canDispatch}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                e.preventDefault();
                dispatchTurn();
              }
            }}
            placeholder={canDispatch ? 'Ask for a change…' : 'Read-only transcript'}
            className="max-h-[120px] min-h-[30px] min-w-0 flex-1 resize-none overflow-hidden bg-transparent py-1 text-[length:var(--t-small)] leading-[1.55] text-[var(--ink-1)] placeholder:text-[var(--ink-4)] focus:outline-none disabled:cursor-not-allowed"
          />
          <button
            type="button"
            disabled={!canSend && !forceActive}
            data-forced-state={
              forceActive ? 'active' : forceFocus ? 'focus-visible' : undefined
            }
            onClick={() => {
              dispatchTurn();
            }}
            aria-label="Send turn"
            className={`tactile-press focus-ring flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] pointer-coarse:h-11 pointer-coarse:w-11 ${
              canSend || forceActive
                ? 'primary-action'
                : 'bg-[var(--bg-raised)] text-[var(--ink-4)]'
            }`}
          >
            <ArrowUp size={15} weight="bold" />
          </button>
        </div>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {copyAnnouncement}
      </span>
    </div>
  );
}
