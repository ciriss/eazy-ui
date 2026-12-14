import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import {
  CaretLeft,
  CaretRight,
  Check,
  ChatCircleDots,
  Question,
  SpinnerGap,
} from '@phosphor-icons/react';

export type DecisionKind = 'decision' | 'pick' | 'approval';

export interface DecisionOption {
  id: string;
  title: string;
  summary?: string;
  recommended?: boolean;
  preview?: ReactNode;
}

export interface DecisionFact {
  label: string;
  value: string;
}

export interface Decision {
  id: string;
  question: string;
  task?: string;
  kind?: DecisionKind;
  options?: DecisionOption[];
  facts?: DecisionFact[];
}

export type DecisionAnswer = { option: string } | { text: string } | 'approve' | 'decline';

export interface DecisionLabels {
  later: string;
  show: string;
  recommended: string;
  approve: string;
  decline: string;
  own: string;
  placeholder: string;
  empty: string;
}

export interface DecisionCardProps {
  /** Open decisions, oldest first. Remove an answered decision from the array. */
  decisions: Decision[];
  onDecide?: (id: string, answer: DecisionAnswer) => void;
  onLater?: (id: string) => void;
  defaultFolded?: boolean;
  labels?: Partial<DecisionLabels>;
  className?: string;
}

const DEFAULT_LABELS: DecisionLabels = {
  later: 'Later',
  show: 'Show',
  recommended: 'Recommended',
  approve: 'Approve',
  decline: 'Decline',
  own: 'Your answer',
  placeholder: 'Type an answer',
  empty: 'No open decisions',
};

/**
 * A question an agent asks above the composer. The primary interaction is the
 * answer: a single-tab-stop option list driven by arrows, Home/End and the
 * number keys, a free-text row for an answer the options do not cover, and
 * Escape to fold the card to a single waiting line. Approval decisions swap the
 * options for facts plus Approve and Decline.
 */
export function DecisionCard({
  decisions,
  onDecide,
  onLater,
  defaultFolded = false,
  labels,
  className = '',
}: DecisionCardProps) {
  const forcedState = useForcedState();
  const titleId = useId();
  const hintId = `${titleId}-hint`;
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const ownInputRef = useRef<HTMLInputElement | null>(null);
  const declineRef = useRef<HTMLButtonElement | null>(null);
  const foldedButtonRef = useRef<HTMLButtonElement | null>(null);
  const focusAfterAnswerRef = useRef(false);
  const answeredTimerRef = useRef<number | null>(null);

  const [pageIndex, setPageIndex] = useState(0);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [folded, setFolded] = useState(defaultFolded);
  const [drafts, setDrafts] = useState(() => new Map<string, string>());
  const [announcement, setAnnouncement] = useState('');
  const [answered, setAnswered] = useState<string | null>(null);

  const mergedLabels: DecisionLabels = { ...DEFAULT_LABELS, ...labels };
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const clampedIndex = Math.min(pageIndex, Math.max(0, decisions.length - 1));
  const current = decisions[clampedIndex];
  const kind: DecisionKind = current?.kind ?? 'decision';
  const options = current?.options ?? [];
  const facts = current?.facts ?? [];
  const isApproval = kind === 'approval';
  const canDecide = !!onDecide && !isDisabled && !isLoading;
  const ownText = drafts.get(current?.id) ?? '';
  const setOwnText = (text: string) => {
    const next = new Map(drafts);
    if (text) next.set(current.id, text);
    else next.delete(current.id);
    setDrafts(next);
  };

  useEffect(
    () => () => {
      if (answeredTimerRef.current !== null) window.clearTimeout(answeredTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (pageIndex > Math.max(0, decisions.length - 1)) {
      setPageIndex(Math.max(0, decisions.length - 1));
    }
  }, [decisions.length, pageIndex]);

  useEffect(() => {
    setFocusedIndex(0);
  }, [current?.id]);

  useEffect(() => {
    if (!focusAfterAnswerRef.current) return;
    focusAfterAnswerRef.current = false;
    if (decisions.length === 0) return;
    window.requestAnimationFrame(() => (optionRefs.current[0] ?? ownInputRef.current ?? declineRef.current)?.focus());
  }, [decisions.length, current?.id]);

  const answer = (value: DecisionAnswer) => {
    if (!current || !canDecide) return;
    setAnswered(current.id);
    setOwnText('');
    focusAfterAnswerRef.current = true;
    setAnnouncement(`Answered: ${current.question}`);
    onDecide?.(current.id, value);
    if (answeredTimerRef.current !== null) window.clearTimeout(answeredTimerRef.current);
    answeredTimerRef.current = window.setTimeout(() => {
      setAnswered(null);
      answeredTimerRef.current = null;
    }, 600);
  };

  const fold = () => {
    if (!current) return;
    onLater?.(current.id);
    setFolded(true);
    setAnnouncement('Decision folded. It is still waiting.');
    window.requestAnimationFrame(() => foldedButtonRef.current?.focus());
  };

  const unfold = () => {
    setFolded(false);
    window.requestAnimationFrame(() => (optionRefs.current[0] ?? ownInputRef.current ?? declineRef.current)?.focus());
  };

  const focusOption = (index: number) => {
    const bounded = Math.max(0, Math.min(index, options.length - 1));
    setFocusedIndex(bounded);
    optionRefs.current[bounded]?.focus();
  };

  const handleRootKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const target = event.target;
    if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }
    if (!current || folded) {
      if (event.key === 'Escape' && folded) {
        event.preventDefault();
        unfold();
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      fold();
      return;
    }
    if (!canDecide || isApproval || event.altKey || event.ctrlKey || event.metaKey) return;
    if (/^[1-9]$/.test(event.key)) {
      const option = options[Number(event.key) - 1];
      if (option) {
        event.preventDefault();
        answer({ option: option.id });
      }
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      focusOption(event.key === 'Home' ? 0 : options.length - 1);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      focusOption(focusedIndex + delta);
    }
  };

  const rootClassName = [
    'relative w-full max-w-[560px] select-none overflow-hidden rounded-[var(--r-lg)]',
    'panel',
    'transition-[background-color,box-shadow,opacity,transform] duration-200 ease-[var(--ease-out)]',
    forcedState === 'hover' ? 'bg-[var(--bg-surface)]' : '',
    forcedState === 'active' ? 'scale-[0.994]' : '',
    isDisabled ? 'pointer-events-none opacity-45' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section
      data-state={forcedState}
      role="group"
      aria-labelledby={titleId}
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
      {!current && !isLoading ? (
        <p id={titleId} className="p-4 text-center text-[length:var(--t-small)] text-[var(--ink-3)]">
          {mergedLabels.empty}
        </p>
      ) : folded ? (
        <>
          <span id={titleId} className="sr-only">
            {current?.question ?? mergedLabels.empty}
          </span>
          <button
            type="button"
            ref={foldedButtonRef}
            onClick={unfold}
            aria-expanded={false}
            disabled={isDisabled}
            className="focus-ring flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left"
          >
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[var(--bg-raised)] text-[var(--ink-2)] shadow-[var(--rim-top)]"
            >
              <ChatCircleDots size={13} weight="bold" />
            </span>
            <span className="min-w-0 flex-1 truncate text-[length:var(--t-small)] text-[var(--ink-2)]">
              {`${decisions.length} decision${decisions.length === 1 ? '' : 's'} waiting`}
            </span>
            <span className="shrink-0 font-mono text-[length:var(--t-micro)] text-[var(--ink-3)]">
              {mergedLabels.show}
            </span>
            <CaretRight size={11} weight="bold" className="shrink-0 text-[var(--ink-4)]" aria-hidden="true" />
          </button>
        </>
      ) : (
        <>
          <header className="flex flex-wrap items-start gap-x-2.5 gap-y-2 px-4 pb-3 pt-4">
            <span
              aria-hidden="true"
              className="item-emblem"
            >
              {isLoading ? (
                <SpinnerGap size={13} weight="bold" className="animate-spin" />
              ) : (
                <Question size={14} weight="bold" />
              )}
            </span>
            <div className="min-w-[150px] flex-1">
              <div className="flex min-w-0 items-center gap-2">
                {current?.task ? (
                  <span className="truncate text-[length:var(--t-meta)] font-medium tracking-[-0.01em] text-[var(--ink-4)]">
                    {current.task}
                  </span>
                ) : null}
                {isLoading ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-[var(--bg-track)] px-1.5 font-mono text-[length:var(--t-micro)] text-[var(--ink-3)]">
                    <SpinnerGap size={9} weight="bold" className="animate-spin" aria-hidden="true" />
                    reading
                  </span>
                ) : isApproval ? (
                  <span className="shrink-0 rounded-[4px] bg-[var(--warning-soft)] px-1.5 font-mono text-[length:var(--t-micro)] text-[var(--warning-ink)]">
                    approval
                  </span>
                ) : null}
              </div>
              <h3
                id={titleId}
                className="m-0 mt-0.5 text-[length:var(--t-small)] font-medium leading-snug tracking-[-0.01em] text-[var(--ink-1)]"
              >
                {current?.question ?? mergedLabels.empty}
              </h3>
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-1">
              {decisions.length > 1 ? (
                <div
                  className="flex items-center gap-0.5"
                  role="group"
                  aria-label="Decision pager"
                >
                  <button
                    type="button"
                    onClick={() => setPageIndex(Math.max(0, clampedIndex - 1))}
                    disabled={clampedIndex === 0 || isDisabled}
                    aria-label="Previous decision"
                    className="btn-quiet focus-ring !h-7 !w-7 !px-0 disabled:opacity-25 sm:!h-6 sm:!w-6"
                  >
                    <CaretLeft size={10} weight="bold" />
                  </button>
                  <span className="min-w-[26px] text-center text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)]">
                    {clampedIndex + 1}/{decisions.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPageIndex(Math.min(decisions.length - 1, clampedIndex + 1))}
                    disabled={clampedIndex === decisions.length - 1 || isDisabled}
                    aria-label="Next decision"
                    className="btn-quiet focus-ring !h-7 !w-7 !px-0 disabled:opacity-25 sm:!h-6 sm:!w-6"
                  >
                    <CaretRight size={10} weight="bold" />
                  </button>
                </div>
              ) : null}
              <button
                type="button"
                onClick={fold}
                disabled={isDisabled}
                aria-keyshortcuts="Escape"
                className="btn-quiet focus-ring !h-7 !px-1.5 !text-[length:var(--t-micro)] sm:!h-6"
              >
                {mergedLabels.later}
                <span className="kbd ml-1 !hidden sm:!inline-flex" aria-hidden="true">
                  Esc
                </span>
              </button>
            </div>
          </header>

          <div className="px-2.5 pb-2.5">
            {isLoading ? (
              <div className="flex flex-col gap-1">
                <div className="mb-1 flex items-center gap-2 rounded-[var(--r-sm)] bg-[var(--bg-surface)] px-2.5 py-2">
                  <SpinnerGap size={12} weight="bold" className="animate-spin text-[var(--ink-3)]" aria-hidden="true" />
                  <span className="font-mono text-[length:var(--t-micro)] text-[var(--ink-3)]">
                    Reading the decision
                  </span>
                </div>
                {[0, 1, 2].map((index) => (
                  <div
                    key={index}
                    aria-hidden="true"
                    className="flex w-full items-start gap-2.5 rounded-[var(--r-sm)] border border-transparent px-2 py-2"
                  >
                    <span className="skeleton-sweep mt-px h-[19px] w-[19px] shrink-0 rounded-full bg-[var(--bg-track)]" />
                    <span className="min-w-0 flex-1">
                      <span
                        className="skeleton-sweep block h-[14px] rounded-[4px] bg-[var(--bg-track)]"
                        style={{ width: `${62 - index * 9}%` }}
                      />
                      <span
                        className="skeleton-sweep mt-1.5 block h-[11px] rounded-[3px] bg-[var(--bg-track)]"
                        style={{ width: `${86 - index * 7}%` }}
                      />
                    </span>
                  </div>
                ))}
                <div className="mt-2 border-t border-[var(--line-soft)] pt-2">
                  <span className="mb-1 block text-[length:var(--t-meta)] font-medium tracking-[-0.01em] text-[var(--ink-4)]">
                    {mergedLabels.own}
                  </span>
                  <div aria-hidden="true" className="field-well flex h-[30px] items-center rounded-[var(--r-sm)] px-2">
                    <span className="skeleton-sweep block h-[11px] w-[42%] rounded-[3px] bg-[var(--bg-track)]" />
                  </div>
                </div>
              </div>
            ) : isApproval ? (
              <div className="flex flex-col gap-2">
                {facts.length > 0 ? (
                  <dl className="well m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-[var(--r-md)] px-3 py-2.5">
                    {facts.map((fact) => (
                      <div key={fact.label} className="contents">
                        <dt className="m-0 text-[length:var(--t-meta)] font-medium tracking-[-0.01em] text-[var(--ink-4)]">
                          {fact.label}
                        </dt>
                        <dd className="m-0 min-w-0 [overflow-wrap:anywhere] text-[length:var(--t-meta)] leading-[1.5] text-[var(--ink-2)]">
                          {fact.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {onDecide && (
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      ref={declineRef}
                      type="button"
                      onClick={() => answer('decline')}
                      disabled={!canDecide}
                      className="btn-quiet focus-ring !h-8 !px-2.5"
                    >
                      {mergedLabels.decline}
                    </button>
                    <button
                      type="button"
                      onClick={() => answer('approve')}
                      disabled={!canDecide}
                      className="btn tactile-press focus-ring !h-8 !gap-1.5 primary-action !px-3"
                    >
                      <Check size={12} weight="bold" aria-hidden="true" />
                      <span>{mergedLabels.approve}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                {options.length > 0 && (
                  <div
                    role="listbox"
                    aria-labelledby={titleId}
                    aria-describedby={hintId}
                    className="flex flex-col gap-1"
                  >
                    {options.map((option, index) => {
                      const selected = index === focusedIndex;
                      return (
                        <button
                          key={option.id}
                          ref={(element) => {
                            optionRefs.current[index] = element;
                          }}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          aria-keyshortcuts={`${index + 1}`}
                          tabIndex={selected ? 0 : -1}
                          onFocus={() => setFocusedIndex(index)}
                          onClick={() => answer({ option: option.id })}
                          disabled={!canDecide}
                          className={`focus-ring group flex w-full items-start gap-3 rounded-[var(--r-md)] border px-3 py-2.5 text-left transition-[background-color,border-color,transform] duration-150 ease-[var(--ease-out)] ${
                            selected
                              ? 'border-[var(--accent-glow)] bg-[var(--accent-tint)]'
                              : 'border-transparent hover:bg-[var(--bg-surface)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`mt-px flex size-6 shrink-0 items-center justify-center rounded-[var(--r-inset)] font-medium text-[length:var(--t-meta)] ${
                              selected
                                ? 'bg-[var(--accent)] text-[var(--ink-on-accent)]'
                                : 'border border-[var(--line-strong)] text-[var(--ink-4)] group-hover:text-[var(--ink-2)]'
                            }`}
                          >
                            {answered === current?.id && selected ? (
                              <Check size={10} weight="bold" />
                            ) : (
                              index + 1
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="break-words text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                                {option.title}
                              </span>
                              {option.recommended ? (
                                <span className="shrink-0 rounded-[4px] bg-[var(--accent-tint)] px-1.5 py-0.5 text-[length:var(--t-micro)] font-medium text-[var(--accent-ink)]">
                                  {mergedLabels.recommended}
                                </span>
                              ) : null}
                            </span>
                            {option.summary ? (
                              <span className="mt-0.5 block [overflow-wrap:anywhere] text-[length:var(--t-micro)] text-[var(--ink-3)]">
                                {option.summary}
                              </span>
                            ) : null}
                            {option.preview ? <span className="mt-1 block">{option.preview}</span> : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {onDecide && (
                  <div className="field-well mt-2 flex items-center gap-1.5 rounded-[var(--r-sm)] px-2.5 py-1.5">
                    <input
                      ref={ownInputRef}
                      value={ownText}
                      onChange={(event) => setOwnText(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          if (ownText.trim()) answer({ text: ownText.trim() });
                        } else if (event.key === 'Escape') {
                          event.preventDefault();
                          event.stopPropagation();
                          if (options.length) focusOption(focusedIndex);
                          else fold();
                        }
                      }}
                      disabled={!canDecide}
                      placeholder={labels?.placeholder ?? (options.length ? 'Write another answer' : mergedLabels.placeholder)}
                      aria-label={mergedLabels.own}
                      className="min-h-7 min-w-0 flex-1 bg-transparent py-1 text-[length:var(--t-meta)] text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-4)]"
                    />
                    {ownText.trim() && (
                      <button
                        type="button"
                        onClick={() => answer({ text: ownText.trim() })}
                        disabled={!canDecide}
                        aria-label="Send own answer"
                        className="btn tactile-press focus-ring !h-7 !px-2 !text-[length:var(--t-meta)]"
                      >
                        Send
                      </button>
                    )}
                  </div>
                )}

                <p id={hintId} className="sr-only">
                  Use arrow keys or the number keys to choose an option, Enter to answer,
                  and Escape to fold the card.
                </p>
              </>
            )}
          </div>
        </>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>

      {answered !== null ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[var(--success)]"
        />
      ) : null}
    </section>
  );
}
