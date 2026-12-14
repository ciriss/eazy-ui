import { useId, useLayoutEffect, useRef, useState, type ClipboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';

export interface PinInputProps {
  label: string;
  length?: number;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (code: string) => void;
  onComplete?: (code: string) => void;
  error?: string;
  disabled?: boolean;
}

const digits = (text: string) => text.normalize('NFKC').replace(/\D/g, '');

export function PinInput({ label, length = 6, name, value, defaultValue = '', onChange, onComplete, error, disabled }: PinInputProps) {
  const size = Math.min(8, Math.max(4, Math.trunc(length) || 6));
  const forced = useForcedState();
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const loading = forced === 'loading';
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [local, setLocal] = useState(defaultValue);
  const code = digits(value ?? local).slice(0, size);
  const [selection, setSelection] = useState([0, 0]);
  const [composition, setComposition] = useState<string | null>(null);
  const caret = useRef<number | null>(null);

  function syncSelection() {
    const field = input.current!;
    setSelection([field.selectionStart ?? 0, field.selectionEnd ?? 0]);
  }
  useLayoutEffect(() => {
    if (caret.current === null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  function commit(source: string, cursor: number) {
    const next = digits(source).slice(0, size);
    caret.current = Math.min(next.length, digits(source.slice(0, cursor)).length);
    setSelection([caret.current, caret.current]);
    if (next === code) return;
    if (value === undefined) setLocal(next);
    onChange?.(next);
    if (next.length === size) onComplete?.(next);
  }
  function paste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const text = digits(event.clipboardData.getData('text'));
    if (!text) return;
    const field = event.currentTarget;
    const start = text.length >= size ? 0 : field.selectionStart ?? 0;
    const end = field.selectionEnd ?? start;
    commit(code.slice(0, start) + text + code.slice(end), start + text.length);
  }

  return (
    <div className="control-group" data-state={forced} aria-disabled={off || undefined} aria-busy={loading || undefined}>
      <label className="field-label mb-3 block" htmlFor={id}>{label}</label>
      <div className="pin-row" data-forced-state={forced} data-invalid={Boolean(error) || undefined}
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {Array.from({ length: size }, (_, i) => {
          const cursor = selection[0] === selection[1] && Math.min(selection[0], size - 1) === i;
          return (
            <span aria-hidden="true" key={i} data-cursor={cursor || undefined} data-selected={i >= selection[0] && i < selection[1] || undefined}>
              {code[i]}
            </span>
          );
        })}
        <input ref={input} id={id} type="text" name={name} inputMode="numeric" autoComplete="one-time-code"
          disabled={loading || off} value={composition ?? code} spellCheck={false}
          aria-invalid={Boolean(error) || undefined} aria-describedby={error ? id + '-error' : undefined}
          onSelect={syncSelection}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || event.shiftKey || (event.key !== 'Home' && event.key !== 'End')) return;
            event.preventDefault();
            const offset = event.key === 'Home' ? 0 : code.length;
            event.currentTarget.setSelectionRange(offset, offset);
            syncSelection();
          }}
          onClick={event => {
            if (event.detail !== 1) return;
            const field = event.currentTarget;
            const rect = field.getBoundingClientRect();
            const i = Math.max(0, Math.min(code.length, Math.floor((event.clientX - rect.left) * size / rect.width)));
            field.setSelectionRange(i, Math.min(i + 1, code.length));
            syncSelection();
          }}
          onPaste={paste}
          onCompositionStart={event => setComposition(event.currentTarget.value)}
          onCompositionEnd={event => {
            setComposition(null);
            commit(event.currentTarget.value, event.currentTarget.selectionStart ?? size);
          }}
          onChange={event => {
            const field = event.currentTarget;
            if (composition !== null) setComposition(field.value);
            else commit(field.value, field.selectionStart ?? size);
          }} />
      </div>
      {error && <p id={id + '-error'} className="mt-2 text-[length:var(--t-meta)] text-[var(--danger-ink)]">{error}</p>}
    </div>
  );
}
