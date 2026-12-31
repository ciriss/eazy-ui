import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { ArrowClockwise, ArrowRight, Check, Copy } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

import { writeToClipboard } from '../utils/clipboard';

export interface AnswerSource {
  /** Stable id for the source; the citation key is its 1-based position. */
  id: string;
  /** Short label on the citation chip and the source card, e.g. "Runbook". */
  name: string;
  title: string;
  /** The quoted or summarized passage shown in the preview. */
  snippet: string;
  /** Where the source sits, e.g. "ops/runbook · signing keys". */
  meta?: string;
}

export interface AiAnswerProps {
  question?: string;
  sources: AnswerSource[];
  /** Paragraphs separated by a blank line, list lines starting with "- ", **bold** and [1] / [1,3] citations. */
  answer: string;
  /** Requires onFollowUp to accept the next question. */
  followUps?: string[];
  /** The model is still writing: text reveals progressively and actions that need a full answer wait. */
  streaming?: boolean;
  onCopy?: (text: string) => void;
  onRegenerate?: () => void;
  onFollowUp?: (question: string) => void;
  onSourceOpen?: (source: AnswerSource) => void;
}

type InlinePart =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'cite'; refs: number[] };

interface AnswerBlock {
  kind: 'paragraph' | 'list';
  lines: InlinePart[][];
}

const INLINE_TOKEN = /\*\*([^*]+)\*\*|\[([\d,\s]+)\]/g;

function splitInline(line: string): InlinePart[] {
  const parts: InlinePart[] = [];
  let cursor = 0;
  for (const match of line.matchAll(INLINE_TOKEN)) {
    const start = match.index ?? 0;
    if (start > cursor) parts.push({ kind: 'text', text: line.slice(cursor, start) });
    if (match[1] !== undefined) {
      parts.push({ kind: 'strong', text: match[1] });
    } else {
      const refs = (match[2] ?? '')
        .split(',')
        .map((value) => Number.parseInt(value.trim(), 10))
        .filter((value) => Number.isFinite(value) && value > 0);
      parts.push({ kind: 'cite', refs: [...new Set(refs)] });
    }
    cursor = start + match[0].length;
  }
  if (cursor < line.length) parts.push({ kind: 'text', text: line.slice(cursor) });
  return parts;
}

function parseAnswer(answer: string): AnswerBlock[] {
  const blocks = answer.split(/\n{2,}/).filter((block) => block.trim().length > 0);
  return blocks.map((block) => {
    const lines = block.split('\n');
    if (lines.every((line) => line.trimStart().startsWith('- '))) {
      return {
        kind: 'list' as const,
        lines: lines.map((line) => splitInline(line.trimStart().slice(2))),
      };
    }
    return {
      kind: 'paragraph' as const,
      lines: [splitInline(lines.join(' ').replace(/\s+/g, ' '))],
    };
  });
}

/** Keeps a partially streamed answer readable: unfinished markup never flashes. */
function renderablePartial(text: string, complete: boolean): string {
  if (complete) return text;
  return text.replace(/\*\*/g, '').replace(/\[[\d,\s]*$/, '');
}

function plainText(answer: string): string {
  return answer
    .replace(/\*\*/g, '')
    .replace(/\[[\d,\s]+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Inline citations share a single source preview. */
export function AiAnswer({
  question,
  sources,
  answer,
  followUps = [],
  streaming = false,
  onCopy,
  onRegenerate,
  onFollowUp,
  onSourceOpen,
}: AiAnswerProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [progress, setProgress] = useState(1);
  const [typing, setTyping] = useState(false);
  const [pinnedSource, setPinnedSource] = useState<string | null>(null);
  const [hoveredSource, setHoveredSource] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copied = copyState === 'copied';
  const previewId = useId();
  const [announcement, setAnnouncement] = useState(
    sources.length ? `Answer ready. ${sources.length} sources cited.` : 'Answer ready.',
  );

  const isDisabled = forcedState === 'disabled';
  const isForcedBusy = forcedState === 'loading';
  const forceHover = forcedState === 'hover';
  const forceFocus = forcedState === 'focus-visible';
  const forceActive = forcedState === 'active';

  const busy = typing || streaming || isForcedBusy;
  const complete = progress >= 1 && !busy;
  const visibleText = complete
    ? answer
    : answer.slice(0, Math.floor(answer.length * (reducedMotion ? 1 : progress)));
  const visibleBlocks = useMemo(
    () => parseAnswer(renderablePartial(visibleText, complete)),
    [visibleText, complete],
  );

  // Reveal the answer. Forced loading keeps a slow loop so the state reads as
  // in-progress instead of freezing halfway; reduced motion shows it at once.
  useEffect(() => {
    const active = typing || isForcedBusy || streaming;
    if (!active) {
      setProgress(1);
      return;
    }
    if (reducedMotion) {
      setTyping(false);
      setProgress(1);
      return;
    }
    let frame = 0;
    let hold = 0;
    let startedAt = 0;
    const duration = Math.min(2400, Math.max(800, answer.length * 3.6));
    const tick = (now: number) => {
      if (!startedAt) {
        startedAt = now;
        setProgress(0);
      }
      const next = Math.min(1, (now - startedAt) / duration);
      setProgress(next);
      if (next < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (isForcedBusy) {
        hold = window.setTimeout(() => {
          startedAt = 0;
          frame = requestAnimationFrame(tick);
        }, 1500);
      } else if (typing) {
        setTyping(false);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(hold);
    };
  }, [answer, typing, isForcedBusy, streaming, reducedMotion]);

  useEffect(() => {
    if (copyState === 'idle') return;
    const id = window.setTimeout(() => setCopyState('idle'), 1600);
    return () => window.clearTimeout(id);
  }, [copyState]);

  const sourceId = hoveredSource ?? pinnedSource;
  const selected = sources.findIndex((source) => source.id === sourceId);
  const previewIndex = selected >= 0 ? selected : sources.length > 1 && forceHover ? 1 : 0;
  const previewSource = sources[previewIndex];
  const references = new Set(visibleBlocks.flatMap(block =>
    block.lines.flatMap(line => line.flatMap(part => part.kind === 'cite' ? part.refs : [])),
  ));

  const handleCopy = async () => {
    if (isDisabled || busy) return;
    const plain = plainText(answer);
    const sourceList = sources
      .map((source, index) => `[${index + 1}] ${source.name} — ${source.title}${source.meta ? ` (${source.meta})` : ''}`)
      .join('\n');
    const payload = sourceList ? `${plain}\n\nSources\n${sourceList}` : plain;
    try {
      await writeToClipboard(payload);
      setCopyState('copied');
      setAnnouncement(sources.length ? 'Copied the answer and its numbered source list.' : 'Copied answer.');
      onCopy?.(payload);
    } catch {
      setCopyState('failed');
      setAnnouncement('Clipboard access was blocked by the browser.');
    }
  };

  const handleRegenerate = () => {
    if (isDisabled) return;
    setTyping(!reducedMotion);
    setCopyState('idle');
    setAnnouncement('Writing the answer again.');
    onRegenerate?.();
  };

  const handleStop = () => {
    setTyping(false);
    setProgress(1);
    setAnnouncement('Full answer shown.');
  };

  const chipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  let chipOrdinal = 0;
  const citation = (index: number, withName = false) => {
    const source = sources[index];
    if (!source) return null;
    if (sources.length === 1 && !onSourceOpen) {
      return <sup key={index} className="text-[var(--accent-ink)]">[{index + 1}]</sup>;
    }
    const ordinal = chipOrdinal++;
    return (
      <button
        key={index}
        ref={node => { chipRefs.current[ordinal] = node; }}
        type="button"
        disabled={isDisabled}
        title={source.title}
        aria-label={`Preview source ${index + 1}: ${source.name}`}
        aria-pressed={pinnedSource === source.id}
        aria-controls={previewId}
        data-forced-state={forceFocus && ordinal === 0 ? 'focus-visible' : undefined}
        onKeyDown={event => {
          if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
          event.preventDefault();
          chipRefs.current[ordinal + (event.key === 'ArrowRight' ? 1 : -1)]?.focus();
        }}
        onMouseEnter={() => setHoveredSource(source.id)}
        onMouseLeave={() => setHoveredSource(null)}
        onFocus={() => setHoveredSource(source.id)}
        onBlur={() => setHoveredSource(null)}
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true });
          setPinnedSource(pinnedSource === source.id ? null : source.id);
          onSourceOpen?.(source);
        }}
        className={`focus-ring tactile-press -my-0.5 inline-flex min-h-6 min-w-6 items-center justify-center rounded-[var(--r-xs)] px-1.5 align-middle font-mono text-[length:var(--t-micro)] tabular-nums transition-colors duration-[var(--dur-fast)] ${previewIndex === index
          ? 'bg-[var(--accent-tint)] text-[var(--accent-ink)] shadow-[inset_0_0_0_1px_var(--accent-glow)]'
          : 'bg-[var(--bg-surface)] text-[var(--ink-3)] hover:text-[var(--ink-1)]'
        }`}
      >
        {withName ? `[${index + 1}] ${source.name}` : index + 1}
      </button>
    );
  };

  const renderInline = (part: InlinePart, key: string) => {
    if (part.kind === 'strong') {
      return (
        <strong key={key} className="font-medium text-[var(--ink-1)]">
          {part.text}
        </strong>
      );
    }
    if (part.kind === 'text') {
      return <span key={key}>{part.text}</span>;
    }
    return (
      <span key={key} className="inline-flex max-w-full flex-wrap gap-0.5 align-middle">
        {part.refs.map(ref => citation(ref - 1))}
      </span>
    );
  };

  return (
    <div
      data-state={forcedState}
      aria-busy={busy || undefined}
      aria-disabled={isDisabled || undefined}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && (pinnedSource || hoveredSource)) {
          event.preventDefault();
          setPinnedSource(null);
          setHoveredSource(null);
        }
      }}
      className={`panel w-full min-w-0 overflow-hidden rounded-[var(--r-lg)] transition-shadow duration-[var(--dur-base)] ease-[var(--ease-out)] ${isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''}`}
    >
      <div className="p-4">
        {question ? (
          <h3 className="mb-3 text-[length:var(--t-subtitle)] font-semibold leading-[1.35] tracking-[-0.015em] text-[var(--ink-1)]">
            {question}
          </h3>
        ) : null}

        {/* Answer body: prose, list, inline numbered citation chips. */}
        <div className="max-w-[62ch]">
          {visibleBlocks.map((block, blockIndex) =>
            block.kind === 'list' ? (
              <ul key={`block-${blockIndex}`} className="mt-2 flex flex-col gap-1.5">
                {block.lines.map((line, lineIndex) => (
                  <li
                    key={`line-${lineIndex}`}
                    className="flex gap-2 text-[length:var(--t-body)] leading-[1.68] text-[var(--ink-2)]"
                  >
                    <span aria-hidden="true" className="grain-dot mt-[0.68em] size-1 bg-[var(--accent-ink)]" />
                    <span className="min-w-0">
                      {line.map((part, partIndex) => renderInline(part, `part-${partIndex}`))}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p
                key={`block-${blockIndex}`}
                className={`text-[length:var(--t-body)] leading-[1.7] text-[var(--ink-2)] ${
                  blockIndex > 0 ? 'mt-2.5' : ''
                }`}
              >
                {block.lines[0].map((part, partIndex) => renderInline(part, `part-${partIndex}`))}
              </p>
            ),
          )}
          {busy && (
            <span
              aria-hidden="true"
              className="ml-0.5 inline-block h-[0.95em] w-[2px] translate-y-[0.12em] bg-[var(--accent)]"
              style={{ animation: 'caret-blink 1.1s steps(1) infinite' }}
            />
          )}
        </div>

        {previewSource && (
          <div
            id={previewId}
            role="region"
            aria-label="Source preview"
            aria-live="polite"
            className="mt-4 rounded-[var(--r-sm)] border-l-2 border-[var(--accent)] bg-[var(--bg-sunken)] p-3"
          >
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[length:var(--t-micro)] tabular-nums text-[var(--accent-ink)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                [{previewIndex + 1}]
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span
                    className="text-[length:var(--t-micro)] uppercase tracking-[0.1em] text-[var(--ink-3)]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {previewSource.name}
                  </span>
                  <span className="min-w-0 truncate text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                    {previewSource.title}
                  </span>
                </div>
                <p className="mt-1 text-[length:var(--t-meta)] leading-[1.6] text-[var(--ink-3)] [overflow-wrap:anywhere]">
                  {previewSource.snippet}
                </p>
                {previewSource.meta && (
                  <span className="mt-1.5 block truncate font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
                    {previewSource.meta}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {complete && sources.length > 1 && sources.some((_, index) => !references.has(index + 1)) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {sources.map((_, index) => references.has(index + 1) ? null : citation(index, true))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--line-soft)] px-4 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={isDisabled || busy}
            data-forced-state={forceActive ? 'active' : undefined}
            onClick={handleCopy}
            aria-label={copyState === 'failed' ? 'Retry copy' : `${copied ? 'Copied' : 'Copy'} answer${sources.length ? ' and sources' : ''}`}
            className={`focus-ring tactile-press machined-sheen inline-flex h-7 items-center gap-1.5 rounded-[var(--r-xs)] px-2 text-[length:var(--t-meta)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
              copied
                ? 'text-[var(--success-ink)]'
                : forceActive
                  ? 'bg-[var(--bg-raised)] text-[var(--ink-1)]'
                  : 'text-[var(--ink-3)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)]'
            } disabled:opacity-[var(--opacity-disabled)]`}
          >
            {copied ? <Check size={12} weight="bold" /> : <Copy size={12} />}
            {copied ? 'Copied' : copyState === 'failed' ? 'Retry copy' : 'Copy'}
          </button>
          {streaming || isForcedBusy ? null : typing ? (
            <button
              type="button"
              disabled={isDisabled}
              onClick={handleStop}
              className="focus-ring tactile-press machined-sheen inline-flex h-7 items-center gap-1.5 rounded-[var(--r-xs)] px-2 text-[length:var(--t-meta)] text-[var(--ink-3)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)] disabled:opacity-[var(--opacity-disabled)]"
            >
              <span aria-hidden="true" className="block h-2 w-2 rounded-[1.5px] bg-[var(--ink-3)]" />
              Show all
            </button>
          ) : (onRegenerate || !reducedMotion) && (
            <button
              type="button"
              disabled={isDisabled}
              onClick={handleRegenerate}
              className="focus-ring tactile-press machined-sheen inline-flex h-7 items-center gap-1.5 rounded-[var(--r-xs)] px-2 text-[length:var(--t-meta)] text-[var(--ink-3)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)] disabled:opacity-[var(--opacity-disabled)]"
            >
              <ArrowClockwise size={12} />
              {onRegenerate ? 'Regenerate' : 'Replay'}
            </button>
          )}
        </div>
      </div>

      {onFollowUp && followUps.length > 0 && complete && (
        <div className="border-t border-[var(--line-soft)] px-4 py-2.5">
          <div role="group" aria-label="Follow-ups" className="flex flex-col">
            {followUps.map((followUp) => (
              <button
                key={followUp}
                type="button"
                disabled={isDisabled || busy}
                onClick={() => onFollowUp(followUp)}
                className="focus-ring group flex w-full items-center gap-2 rounded-[var(--r-xs)] px-1.5 py-1 text-left transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-raised)] disabled:opacity-[var(--opacity-disabled)]"
              >
                <ArrowRight
                  size={10}
                  weight="bold"
                  aria-hidden="true"
                  className="shrink-0 text-[var(--ink-4)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] group-hover:text-[var(--accent-ink)]"
                />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere] text-[length:var(--t-meta)] text-[var(--ink-3)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] group-hover:text-[var(--ink-1)]">
                  {followUp}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

AiAnswer.displayName = 'AIAnswer';
