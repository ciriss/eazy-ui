import { useEffect, useRef, useState } from 'react';
import { Check, Copy, WarningCircle } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { writeToClipboard } from '../utils/clipboard';
import { PixelRing } from './Spinner';

export interface CopyButtonProps {
  text: string;
  label?: string;
  disabled?: boolean;
}

export function CopyButton({ text, label = 'Copy', disabled }: CopyButtonProps) {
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
      if (request.current === id) setFeedback('done');
    } catch {
      if (request.current === id) setFeedback('failed');
    }
  }
  const Icon = feedback === 'done' ? Check : feedback === 'failed' ? WarningCircle : Copy;
  return (
    <button className="btn-quiet focus-ring tactile-press copy-trigger" type="button" aria-label={label}
      data-state={forced} data-forced-state={forced} aria-busy={busy || undefined} disabled={off || busy} onClick={copy}>
      {busy ? <PixelRing size={16} /> : <Icon aria-hidden="true" size={16} />}
      <span role="status">{feedback === 'done' ? 'Copied' : feedback === 'failed' ? 'Copy failed' : label}</span>
    </button>
  );
}
