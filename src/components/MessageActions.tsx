import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowClockwise,
  CaretLeft,
  CaretRight,
  Check,
  Copy,
  Warning,
  SpeakerHigh,
  ThumbsDown,
  ThumbsUp,
} from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

import { writeToClipboard } from '../utils/clipboard';
import { PixelRing } from './Spinner';

export type MessageActionKey = 'copy' | 'regenerate' | 'feedback' | 'speak';

export const DEFAULT_MESSAGE_ACTIONS: MessageActionKey[] = [
  'copy',
  'regenerate',
  'feedback',
];

export const DEFAULT_FEEDBACK_REASONS: string[] = [
  'Not accurate',
  'Too long',
  "Didn't follow instructions",
  'Other',
];

const EQ_HEIGHTS = [5, 11, 7, 13, 8];

export interface MessageActionsProps {
  /** The message text: Copy writes it to the clipboard. */
  text: string;
  /** Read aloud is opt-in and requires a local system voice. */
  actions?: Array<'copy' | 'regenerate' | 'feedback' | 'speak'>;
  /** All versions of the message, or just how many there are. */
  versions?: number | string[];
  /** Controlled version, 0-based. */
  version?: number;
  onVersionChange?: (index: number) => void;
  onCopy?: (text: string) => void;
  onRegenerate?: () => void;
  /** Keeps the arrow spinning and the bar busy while a new version is written. */
  regenerating?: boolean;
  /** Enables voting. A downvote includes its reason. */
  onFeedback?: (kind: 'up' | 'down' | null, reason?: string) => void;
  /** Fades the bar until the message or the bar is hovered or focused. */
  quiet?: boolean;
}

function formatVersionCount(versions: number | string[]): number {
  const count = typeof versions === 'number' ? versions : versions.length;
  return Math.max(1, Math.round(count));
}

/**
 * The quiet bar under an AI message: copy that turns into a check, regenerate
 * with a version switcher, thumbs that ask why, and a read-aloud equalizer.
 * Hover, focus, press, busy and disabled are all real states.
 */
export function MessageActions({
  text,
  actions = DEFAULT_MESSAGE_ACTIONS,
  versions = 1,
  version,
  onVersionChange,
  onCopy,
  onRegenerate,
  regenerating = false,
  onFeedback,
  quiet = true,
}: MessageActionsProps) {
  const reasons = DEFAULT_FEEDBACK_REASONS;
  const label = 'Message actions';
  const forcedState = useForcedState();
  const uid = useId();
  const reducedMotion = useStudioReducedMotion();
  const feedbackButtonRef = useRef<HTMLButtonElement | null>(null);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);
  const regenerateTimerRef = useRef<number | null>(null);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';
  const isLocked = isDisabled || isLoading;

  const versionCount = formatVersionCount(versions);
  const [internalVersion, setInternalVersion] = useState(Math.max(0, versionCount - 1));
  const currentVersion = Math.max(0, Math.min(versionCount - 1, version ?? internalVersion));
  const canCopy = actions.includes('copy') && !!text.trim();
  const canChangeVersion = versionCount > 1 && !!onVersionChange;
  const showVersions = actions.includes('regenerate') && (!!onRegenerate || canChangeVersion);
  const canVote = actions.includes('feedback') && !!onFeedback;

  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copied = copyState === 'copied';
  const copyLabel = copyState === 'failed' ? 'Retry copy' : copied ? 'Copied' : 'Copy message';
  const CopyGlyph = copyState === 'failed' ? Warning : copied ? Check : Copy;
  const [spinOnce, setSpinOnce] = useState(false);
  const [vote, setVote] = useState<'up' | 'down' | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  const speechEnabled = actions.includes('speak') && !!text.trim() && !isLocked;
  const [announcement, setAnnouncement] = useState('');

  const spinning = regenerating || spinOnce;

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({ disabled: isLocked });

  useEffect(() => {
    return () => {
      if (regenerateTimerRef.current !== null) window.clearTimeout(regenerateTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!regenerating) setSpinOnce(false);
  }, [regenerating]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopyState('idle'), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  useEffect(() => {
    setCopyState('idle');
    setVote(null);
    setFeedbackOpen(false);
    setOtherOpen(false);
    setOtherText('');
  }, [text, currentVersion]);

  const copyText = async () => {
    if (isLocked) return;
    try {
      await writeToClipboard(text);
      setCopyState('copied');
      setAnnouncement('Copied');
      onCopy?.(text);
    } catch {
      setCopyState('failed');
      setAnnouncement('Copy failed. Check clipboard permissions and try again.');
    }
  };

  const regenerate = () => {
    if (isLocked || spinning) return;
    setVote(null);
    setFeedbackOpen(false);
    setSpinOnce(true);
    setAnnouncement('Regenerating');
    onRegenerate?.();
    if (regenerateTimerRef.current !== null) window.clearTimeout(regenerateTimerRef.current);
    regenerateTimerRef.current = window.setTimeout(() => {
      setSpinOnce(false);
      regenerateTimerRef.current = null;
    }, 900);
  };

  const changeVersion = (next: number) => {
    if (isLocked) return;
    const clamped = Math.min(versionCount - 1, Math.max(0, next));
    if (clamped === currentVersion) return;
    if (version === undefined) setInternalVersion(clamped);
    setAnnouncement(`Version ${clamped + 1} of ${versionCount}`);
    onVersionChange?.(clamped);
  };

  const castVote = (kind: 'up' | 'down') => {
    if (isLocked) return;
    if (kind === 'down' && vote !== 'down') {
      setFeedbackOpen(!feedbackOpen);
      setOtherOpen(false);
      return;
    }
    const next = vote === kind ? null : 'up';
    setVote(next);
    setFeedbackOpen(false);
    setAnnouncement(next ? 'Feedback saved' : 'Feedback removed');
    onFeedback?.(next);
  };

  const sendReason = (reason: string) => {
    if (isLocked) return;
    setVote('down');
    closeFeedback();
    setAnnouncement('Feedback saved');
    onFeedback?.('down', reason);
  };

  const sendOther = () => {
    const trimmed = otherText.trim();
    if (!trimmed) return;
    sendReason(trimmed);
    setOtherText('');
  };

  useEffect(() => {
    if (!speechEnabled || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const synth = window.speechSynthesis;
    const refresh = () => {
      const voices = synth.getVoices().filter((entry) => entry.localService);
      setVoice(voices.find((entry) => entry.default) ?? voices[0]);
    };
    refresh();
    synth.addEventListener('voiceschanged', refresh);
    return () => synth.removeEventListener('voiceschanged', refresh);
  }, [speechEnabled]);

  useEffect(() => {
    setIsSpeaking(false);
    return () => {
      if (!speechRef.current) return;
      speechRef.current = null;
      window.speechSynthesis.cancel();
    };
  }, [text, speechEnabled]);

  const toggleSpeak = () => {
    if (!speechEnabled || !voice) return;
    if (speechRef.current) {
      speechRef.current = null;
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setAnnouncement('Read aloud stopped');
      return;
    }
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = voice;
    const finish = (event: Event) => {
      if (speechRef.current !== speech) return;
      speechRef.current = null;
      setIsSpeaking(false);
      setAnnouncement(event.type === 'error' ? 'Read aloud unavailable' : 'Finished reading');
    };
    speech.onend = finish;
    speech.onerror = finish;
    speechRef.current = speech;
    setIsSpeaking(true);
    setAnnouncement('Reading aloud');
    window.speechSynthesis.speak(speech);
  };

  const closeFeedback = () => {
    setFeedbackOpen(false);
    setOtherOpen(false);
    window.requestAnimationFrame(() => feedbackButtonRef.current?.focus());
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape' && feedbackOpen) {
      event.preventDefault();
      closeFeedback();
      return;
    }
    if (
      (event.metaKey || event.ctrlKey) &&
      event.key.toLowerCase() === 'c' &&
      canCopy && !(event.target instanceof HTMLInputElement) &&
      !isLocked
    ) {
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().length > 0) return;
      event.preventDefault();
      void copyText();
    }
  };

  const forcedHintButton = simulateActive ? 'copy' : simulateFocus ? 'copy' : simulateHover ? 'regenerate' : null;

  const iconButtonClass =
    'tactile-press focus-ring inline-flex size-8 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink-3)] outline-none transition-[background-color,color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)] disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)] sm:h-7 sm:w-7';

  if (!isLoading && !canCopy && !showVersions && !canVote && !(speechEnabled && voice)) return null;

  return (
    <div
      ref={rimRef}
      {...rimProps}
      data-state={forcedState}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      role="group"
      aria-label={label}
      aria-keyshortcuts={canCopy ? 'Meta+C Control+C' : undefined}
      data-quiet={quiet ? 'true' : 'false'}
      onKeyDown={handleKeyDown}
      className={`flex w-full flex-col transition-opacity duration-[var(--dur-base)] ease-[var(--ease-out)] ${
        quiet && !feedbackOpen && !isLocked ? 'pointer-fine:opacity-80 hover:opacity-100 focus-within:opacity-100 group-hover:opacity-100' : ''
      } ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      }`}
    >
      {isLoading ? (
        <div className="flex items-center gap-2" aria-hidden="true">
          <span className="flex h-7 w-7 items-center justify-center rounded-[var(--r-xs)] bg-[var(--bg-raised)]">
            <CircleSpin />
          </span>
          <span
            className="text-[length:var(--t-micro)] text-[var(--ink-3)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Rewriting the answer
          </span>
          <span className="flex items-end gap-[2px] pl-1" aria-hidden="true">
            {EQ_HEIGHTS.slice(0, 3).map((height, index) => (
              <span
                key={index}
                className="w-[2px] rounded-[1px] bg-[var(--accent-ink)]"
                style={{ height: `${height}px` }}
              />
            ))}
          </span>
          <span role="status" className="sr-only">
            Regenerating the message
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-0.5 border-t border-[var(--line)] pt-2">
          {canCopy && (
            <button
              type="button"
              disabled={isDisabled}
              aria-label={copyLabel}
              title={copyLabel}
              onClick={() => void copyText()}
              data-forced-state={
                forcedHintButton === 'copy'
                  ? simulateActive
                    ? 'active'
                    : 'focus-visible'
                  : undefined
              }
              className={`${iconButtonClass} ${copied ? 'text-[var(--success-ink)]' : copyState === 'failed' ? 'text-[var(--danger-ink)]' : ''}`}
            >
              <CopyGlyph size={14} weight="bold" aria-hidden="true" />
            </button>
          )}

          {showVersions && (
            <>
              <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-[var(--line)] first:hidden" />
              {onRegenerate && (
                <button
                  type="button"
                  disabled={isDisabled || spinning}
                  aria-label="Regenerate response" title="Regenerate response"
                  onClick={regenerate}
                  data-forced-state={
                    forcedHintButton === 'regenerate' && simulateHover ? 'hover' : undefined
                  }
                  className={`${iconButtonClass} ${
                    simulateHover ? 'bg-[var(--bg-raised)] text-[var(--ink-1)]' : ''
                  }`}
                >
                  {spinning ? (
                    <PixelRing size={14} />
                  ) : (
                    <ArrowClockwise size={14} weight="bold" aria-hidden="true" />
                  )}
                </button>
              )}
              {canChangeVersion && (
                <span className="flex items-center">
                  <button
                    type="button"
                    disabled={isDisabled || currentVersion <= 0}
                    aria-label="Previous version" title="Previous version"
                    onClick={() => changeVersion(currentVersion - 1)}
                    className="tactile-press focus-ring flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--ink-4)] outline-none transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-2)] disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)] sm:size-6"
                  >
                    <CaretLeft size={9} weight="bold" aria-hidden="true" />
                  </button>
                  <span
                    className="min-w-[30px] text-center text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    aria-live="polite"
                  >
                    {currentVersion + 1} / {versionCount}
                  </span>
                  <button
                    type="button"
                    disabled={isDisabled || currentVersion >= versionCount - 1}
                    aria-label="Next version" title="Next version"
                    onClick={() => changeVersion(currentVersion + 1)}
                    className="tactile-press focus-ring flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--ink-4)] outline-none transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-2)] disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)] sm:size-6"
                  >
                    <CaretRight size={9} weight="bold" aria-hidden="true" />
                  </button>
                </span>
              )}
            </>
          )}

          {canVote && (
            <>
              <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-[var(--line)] first:hidden" />
              <button
                type="button"
                disabled={isDisabled}
                aria-label="Good response" title="Good response"
                aria-pressed={vote === 'up'}
                onClick={() => castVote('up')}
                className={`${iconButtonClass} ${
                  vote === 'up' ? 'bg-[var(--accent-tint)] text-[var(--accent-ink)]' : ''
                }`}
              >
                <ThumbsUp size={14} weight={vote === 'up' ? 'fill' : 'bold'} aria-hidden="true" />
              </button>
              <button
                ref={feedbackButtonRef}
                type="button"
                disabled={isDisabled}
                aria-label="Bad response" title="Bad response"
                aria-pressed={vote === 'down'}
                aria-expanded={feedbackOpen}
                aria-controls={feedbackOpen ? `${uid}-reasons` : undefined}
                onClick={() => castVote('down')}
                className={`${iconButtonClass} ${
                  vote === 'down' ? 'bg-[var(--accent-tint)] text-[var(--accent-ink)]' : ''
                }`}
              >
                <ThumbsDown size={14} weight={vote === 'down' ? 'fill' : 'bold'} aria-hidden="true" />
              </button>
            </>
          )}

          {speechEnabled && voice && (
            <>
              <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-[var(--line)] first:hidden" />
              <button
                type="button"
                disabled={isDisabled}
                title={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
                aria-label={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
                aria-pressed={isSpeaking}
                onClick={toggleSpeak}
                className={`${iconButtonClass} ${isSpeaking ? 'text-[var(--ink-1)]' : ''}`}
              >
                {isSpeaking ? (
                  <span aria-hidden="true" className="flex h-4 items-center gap-[2px]">
                    {EQ_HEIGHTS.map((height, index) => (
                      <motion.span
                        key={index}
                        className="block w-[2px] rounded-[1px] bg-[var(--accent-ink)]"
                        initial={{ height }}
                        animate={
                          reducedMotion
                            ? { height }
                            : { height: [height, Math.min(14, height + 6), height] }
                        }
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : {
                                duration: 0.72,
                                repeat: Infinity,
                                ease: [0.65, 0, 0.35, 1],
                                delay: index * 0.07,
                              }
                        }
                      />
                    ))}
                  </span>
                ) : (
                  <SpeakerHigh size={14} weight="bold" aria-hidden="true" />
                )}
              </button>
            </>
          )}
        </div>
      )}

      <AnimatePresence initial={false}>
        {canVote && feedbackOpen && !isLoading && (
          <motion.div
            key="reasons"
            id={`${uid}-reasons`}
            initial={reducedMotion ? false : { opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
            transition={reducedMotion ? { duration: 0 } : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-2"
          >
            {reasons.map((reason) => {
              const isOther = reason === reasons[reasons.length - 1];
              if (isOther && otherOpen) return null;
              return (
                <button
                  key={reason}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    if (isOther) setOtherOpen(true);
                    else sendReason(reason);
                  }}
                  className="tactile-press focus-ring inline-flex h-7 items-center rounded-[var(--r-xs)] bg-[var(--bg-raised)] px-2 text-[length:var(--t-micro)] text-[var(--ink-2)] shadow-[var(--rim-top)] outline-none transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-1)] disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)] sm:h-6"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {reason}
                </button>
              );
            })}
            {otherOpen && (
              <span className="flex min-w-0 flex-1 items-center gap-1.5">
                <span className="field-well flex h-6 min-w-0 flex-1 items-center rounded-[var(--r-xs)] px-2">
                  <input
                    autoFocus
                    value={otherText}
                    disabled={isDisabled}
                    aria-label="Feedback reason"
                    placeholder="Say what was wrong"
                    onChange={(event) => setOtherText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                        event.preventDefault();
                        sendOther();
                      }
                    }}
                    className="w-full bg-transparent text-[length:var(--t-micro)] text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)]"
                  />
                </span>
                <button
                  type="button"
                  disabled={isDisabled || otherText.trim().length === 0}
                  onClick={sendOther}
                  className="tactile-press focus-ring inline-flex h-7 items-center rounded-[var(--r-xs)] bg-[var(--bg-raised)] px-2 text-[length:var(--t-micro)] font-medium text-[var(--ink-2)] shadow-[var(--rim-top)] outline-none transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-1)] disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)] sm:h-6"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Send
                </button>
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}

function CircleSpin() {
  return <PixelRing size={14} className="text-[var(--ink-3)]" />;
}
