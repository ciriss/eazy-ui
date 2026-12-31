import { Fragment, useEffect, useMemo, useState } from 'react';
import { ArrowsHorizontal, CaretDown, CaretUp, Check, Copy, FileCode, ListNumbers, TextAlignLeft, Warning } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { writeToClipboard } from '../utils/clipboard';
import { PixelRing } from './Spinner';

export interface CodeBlockProps {
  code: string;
  filename?: string;
  /** Show a line-number gutter beside the source. */
  lineNumbers?: boolean;
  disabled?: boolean;
}

const COLLAPSE_AFTER = 12;

export function CodeBlock({ code, filename, lineNumbers = false, disabled }: CodeBlockProps) {
  const state = useForcedState();
  const off = disabled || state === 'disabled';
  const loading = state === 'loading';
  const blocked = off || loading;
  const [result, setResult] = useState<{ code: string; message: string }>();
  const [wrap, setWrap] = useState(true);
  const [showLines, setShowLines] = useState(lineNumbers);
  const lines = useMemo(() => code.split('\n'), [code]);
  const long = lines.length > COLLAPSE_AFTER;
  const [expanded, setExpanded] = useState(!long);
  const message = result?.code === code ? result.message : '';
  const pending = result?.code === code && result.message === 'Copying';

  useEffect(() => {
    setShowLines(lineNumbers);
  }, [lineNumbers]);

  useEffect(() => {
    setExpanded(lines.length <= COLLAPSE_AFTER);
  }, [code, lines.length]);

  useEffect(() => {
    if (!result || result.message === 'Copying') return;
    const timeout = window.setTimeout(() => setResult(undefined), 2000);
    return () => window.clearTimeout(timeout);
  }, [result]);

  async function copy() {
    setResult({ code, message: 'Copying' });
    try {
      await writeToClipboard(code);
      setResult({ code, message: 'Copied' });
    } catch {
      setResult({ code, message: 'Copy failed' });
    }
  }

  const Icon = message === 'Copied' ? Check : message === 'Copy failed' ? Warning : Copy;
  const visible = expanded || !long ? lines : lines.slice(0, COLLAPSE_AFTER);

  return (
    <figure className={`control-group code-block panel ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`} data-state={state} aria-busy={loading || pending || undefined}
      aria-disabled={off || undefined}>
      <figcaption className="flex flex-wrap items-center gap-1 py-1 pl-4 pr-1 text-[var(--ink-3)]">
        <FileCode size={16} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 flex-1 truncate font-mono text-[length:var(--t-meta)]" title={filename}>{filename ?? 'Code'}</span>
        <span role="status" className="text-[length:var(--t-meta)]">{message === 'Copying' ? '' : message}</span>
        <button type="button" className="code-tool focus-ring tactile-press grid size-9 shrink-0 place-items-center rounded-[var(--r-sm)] pointer-coarse:size-11"
          data-forced-state={state === 'hover' || state === 'active' || state === 'focus-visible' ? state : undefined}
          disabled={blocked} aria-pressed={showLines} aria-label={showLines ? 'Hide line numbers' : 'Show line numbers'}
          onClick={() => setShowLines(value => !value)}>
          <ListNumbers size={16} aria-hidden="true" />
        </button>
        <button type="button" className="code-tool focus-ring tactile-press grid size-9 shrink-0 place-items-center rounded-[var(--r-sm)] pointer-coarse:size-11"
          disabled={blocked} aria-pressed={!wrap} aria-label={wrap ? 'Scroll long lines' : 'Wrap long lines'}
          onClick={() => setWrap(value => !value)}>
          {wrap ? <TextAlignLeft size={16} aria-hidden="true" /> : <ArrowsHorizontal size={16} aria-hidden="true" />}
        </button>
        {long ? (
          <button type="button" className="code-tool focus-ring tactile-press grid size-9 shrink-0 place-items-center rounded-[var(--r-sm)] pointer-coarse:size-11"
            disabled={blocked} aria-expanded={expanded} aria-label={expanded ? 'Collapse code' : 'Expand code'}
            onClick={() => setExpanded(value => !value)}>
            {expanded ? <CaretUp size={16} aria-hidden="true" /> : <CaretDown size={16} aria-hidden="true" />}
          </button>
        ) : null}
        <button type="button" className="code-tool focus-ring tactile-press grid size-11 shrink-0 place-items-center rounded-[var(--r-sm)]"
          data-forced-state={state} disabled={!code || blocked || pending} onClick={copy} aria-label="Copy code">
          {pending || loading ? <PixelRing size={16} /> : <Icon size={16} aria-hidden="true" />}
        </button>
      </figcaption>
      <pre data-wrap={wrap ? 'true' : 'false'} data-lines={showLines ? 'true' : undefined} data-collapsed={!expanded && long ? 'true' : undefined}>
        <code>
          {visible.map((line, index) => (
            <Fragment key={index}>
              <span className="code-row">
                {showLines ? <span className="code-gutter" aria-hidden="true">{index + 1}</span> : null}
                <span className="code-source">{line}</span>
              </span>
              {index < visible.length - 1 ? '\n' : null}
            </Fragment>
          ))}
        </code>
      </pre>
    </figure>
  );
}
