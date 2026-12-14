import { useEffect, useState } from 'react';
import { Check, Copy, FileCode } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { writeToClipboard } from '../utils/clipboard';

export interface CodeBlockProps {
  code: string;
  filename?: string;
  disabled?: boolean;
}

export function CodeBlock({ code, filename, disabled }: CodeBlockProps) {
  const state = useForcedState();
  const off = disabled || state === 'disabled';
  const loading = state === 'loading';
  const [result, setResult] = useState<{ code: string; message: string }>();
  const message = result?.code === code ? result.message : '';

  useEffect(() => {
    if (!result) return;
    const timeout = window.setTimeout(() => setResult(undefined), 2000);
    return () => window.clearTimeout(timeout);
  }, [result]);

  async function copy() {
    try {
      await writeToClipboard(code);
      setResult({ code, message: 'Copied' });
    } catch {
      setResult({ code, message: 'Copy failed' });
    }
  }

  return (
    <figure className="control-group code-block panel" data-state={state} aria-busy={loading || undefined}
      aria-disabled={off || undefined}>
      <figcaption className="flex items-center gap-2 pl-4 pr-1 text-[var(--ink-3)]">
        <FileCode size={16} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 flex-1 truncate font-mono text-[length:var(--t-meta)]" title={filename}>{filename ?? 'Code'}</span>
        <span role="status" className="text-[length:var(--t-meta)]">{message}</span>
        <button type="button" className="focus-ring grid size-11 shrink-0 place-items-center rounded-[var(--r-sm)]"
          data-forced-state={state} disabled={!code || loading || off} onClick={copy} aria-label="Copy code">
          {message === 'Copied' ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        </button>
      </figcaption>
      <pre><code>{code}</code></pre>
    </figure>
  );
}
