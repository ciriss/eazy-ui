import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowCounterClockwise, Check, X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface EditReviewProps {
  title: string;
  parts: Array<string | { before: string; after: string }>;
  value?: Array<'accept' | 'reject'>;
  onChange?: (decisions: Array<'accept' | 'reject'>, text: string) => void;
  disabled?: boolean;
}

export function EditReview(props: EditReviewProps) {
  // Decisions are positional. Never apply them to an unrelated incoming draft.
  return <ReviewDraft key={JSON.stringify(props.parts)} {...props} />;
}

function ReviewDraft({ title, parts, value, onChange, disabled }: EditReviewProps) {
  const forced = useForcedState();
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const loading = forced === 'loading';
  const [history, setHistory] = useState<Array<'accept' | 'reject'>>([]);
  const decisions = value ?? history;
  const count = parts.filter(part => typeof part !== 'string').length;
  const index = Math.min(decisions.length, count);
  const done = index === count;
  const undo = useRef<HTMLButtonElement>(null);
  const apply = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useLayoutEffect(() => {
    if (!restoreFocus.current) return;
    (done ? undo : apply).current?.focus({ preventScroll: true });
    restoreFocus.current = false;
  }, [done, index]);

  function update(next: Array<'accept' | 'reject'>) {
    if (off || loading) return;
    restoreFocus.current = next.length === count || (next.length === 0 && document.activeElement === undo.current);
    if (!value) setHistory(next);
    let cursor = 0;
    const text = parts.map(part => typeof part === 'string' ? part : next[cursor++] === 'accept' ? part.after : part.before).join('');
    onChange?.(next, text);
  }

  let cursor = 0;
  return (
    <section className="panel control-group review-sheet" aria-label={title} aria-disabled={off || undefined}
      aria-busy={loading || undefined} data-state={forced}>
      <div className="flex items-center justify-between gap-4">
        <h3 className="min-w-0 truncate font-medium">{title}</h3>
        <span role="status" className="shrink-0 text-[length:var(--t-meta)] text-[var(--ink-3)]">
          {count === 0 ? 'No changes' : done ? 'Reviewed' : `${index + 1} of ${count}`}
        </span>
      </div>
      <p className="my-5 whitespace-pre-wrap text-[length:var(--t-body)] leading-[1.9] text-[var(--ink-2)] [overflow-wrap:anywhere]">
        {parts.map((part, i) => {
          if (typeof part === 'string') return part;
          const n = cursor++;
          if (n !== index) return decisions[n] === 'accept' ? part.after : part.before;
          return (
            <span key={i} aria-live="polite">
              {part.before && <del><span className="sr-only">Remove </span>{part.before}</del>}
              {part.before && part.after && ' '}
              {part.after && <ins><span className="sr-only">Insert </span>{part.after}</ins>}
            </span>
          );
        })}
      </p>
      {count > 0 && (
        <div className="flex min-h-9 flex-wrap items-center justify-end gap-2">
          {index > 0 && (
            <button type="button" ref={undo} aria-label="Undo last edit decision" className="btn-quiet mr-auto pointer-coarse:min-h-11"
              disabled={off || loading} onClick={() => update(decisions.slice(0, index - 1))}>
              <ArrowCounterClockwise size={16} aria-hidden="true" />
            </button>
          )}
          {!done && (
            <>
              <button type="button" className="btn-quiet pointer-coarse:min-h-11" disabled={off || loading}
                onClick={() => update([...decisions, 'reject'])}>
                <X size={14} aria-hidden="true" /> Reject
              </button>
              <button type="button" ref={apply} className="btn primary-action tactile-press focus-ring pointer-coarse:min-h-11"
                data-forced-state={forced} disabled={off || loading} onClick={() => update([...decisions, 'accept'])}>
                <Check size={15} weight="bold" aria-hidden="true" /> Accept
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
