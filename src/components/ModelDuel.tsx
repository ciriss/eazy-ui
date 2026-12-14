import { useRef, useState } from 'react';
import { ArrowCounterClockwise, Check } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface ModelDuelProps {
  prompt: string;
  answers: [{ source: string; text: string }, { source: string; text: string }];
  value?: 0 | 1 | null;
  onChange?: (choice: 0 | 1 | null) => void;
  disabled?: boolean;
}

export function ModelDuel(props: ModelDuelProps) {
  return <AnswerPair key={JSON.stringify([props.prompt, props.answers])} {...props} />;
}

function AnswerPair({ prompt, answers, value, onChange, disabled }: ModelDuelProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const [local, setLocal] = useState<0 | 1 | null>(null);
  const choice = value === undefined ? local : value;
  const first = useRef<HTMLButtonElement>(null);

  function choose(index: 0 | 1 | null) {
    if (off || loading || index === choice) return;
    if (value === undefined) setLocal(index);
    onChange?.(index);
    if (index === null) first.current?.focus({ preventScroll: true });
  }
  return (
    <section data-state={forced} aria-label="Compare answers" aria-disabled={off || undefined} aria-busy={loading || undefined}
      className="panel control-group answer-pair">
      <div className="mb-4 flex min-h-8 items-center justify-between gap-3">
        <h3 className="text-[length:var(--t-body)] font-medium [overflow-wrap:anywhere]">{prompt}</h3>
        {choice !== null && (
          <button type="button" className="btn-quiet shrink-0 pointer-coarse:min-h-11" disabled={off || loading}
            onClick={() => choose(null)} aria-label="Hide sources and clear choice">
            <ArrowCounterClockwise size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="answer-options">
        {answers.map((answer, i) => (
          <button type="button" key={i} ref={i === 0 ? first : undefined}
            className="answer-option focus-ring tactile-press"
            data-forced-state={i === 0 ? forced : undefined} disabled={off || loading}
            aria-pressed={i === choice} onClick={() => choose(i === 0 ? 0 : 1)}>
            <span className="mb-3 flex items-center gap-2 font-medium">
              <span className="grid size-6 shrink-0 place-items-center rounded-[var(--r-xs)] bg-[var(--bg-raised)] font-mono">{i === 0 ? 'A' : 'B'}</span>
              {choice !== null && <span className="min-w-0 [overflow-wrap:anywhere]">{answer.source}</span>}
              {i === choice && <Check className="ml-auto shrink-0 text-[var(--accent-ink)]" weight="bold" size={17} aria-hidden="true" />}
            </span>
            <span className="whitespace-pre-wrap leading-[1.7] text-[var(--ink-2)] [overflow-wrap:anywhere]">{answer.text}</span>
          </button>
        ))}
      </div>
      <span className="sr-only" role="status">
        {choice === null ? 'Choose an answer to reveal its source.' : `A: ${answers[0].source}. B: ${answers[1].source}.`}
      </span>
    </section>
  );
}
