import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Warning } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { writeToClipboard } from '../utils/clipboard';
import { PixelRing } from './Spinner';

export interface CopyButtonProps {
  text: string;
  label?: string;
  disabled?: boolean;
  onCopyResult?: (ok: boolean) => void;
}

export function CopyButton({ text, label = 'Copy', disabled, onCopyResult }: CopyButtonProps) {
  const forced = useForcedState();
  const off = disabled || !text || forced === 'disabled';
  const [feedback, setFeedback] = useState<'pending' | 'done' | 'failed'>();
  const request = useRef(0);
  const busy = feedback === 'pending' || forced === 'loading';
  useEffect(() => {
    setFeedback(undefined);
    return () => { request.current++; };
  }, [text]);
  useEffect(() => {
    if (feedback !== 'done' && feedback !== 'failed') return;
    const timer = window.setTimeout(() => setFeedback(undefined), 2200);
    return () => clearTimeout(timer);
  }, [feedback]);
  async function copy() {
    const id = ++request.current;
    setFeedback('pending');
    try {
      await writeToClipboard(text);
      if (request.current === id) {
        setFeedback('done');
        onCopyResult?.(true);
      }
    } catch {
      if (request.current === id) {
        setFeedback('failed');
        onCopyResult?.(false);
      }
    }
  }
  const Icon = feedback === 'done' ? Check : feedback === 'failed' ? Warning : Copy;
  const actionLabel = feedback === 'done' ? 'Copied' : feedback === 'failed' ? 'Copy failed, try again' : label;
  const statusText = feedback === 'done' ? 'Copied' : feedback === 'failed' ? 'Copy failed' : label;
  return (
    <button className="btn-quiet focus-ring tactile-press copy-trigger" type="button" aria-label={actionLabel}
      data-state={forced} data-forced-state={forced} aria-busy={busy || undefined} disabled={off || busy} onClick={copy}>
      {busy ? <PixelRing size={16} /> : <Icon aria-hidden="true" size={16} />}
      <span role="status">{statusText}</span>
    </button>
  );
}
