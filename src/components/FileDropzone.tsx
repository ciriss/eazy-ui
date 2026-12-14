import { useEffect, useRef, useState, type DragEvent } from 'react';
import { File as FileIcon, UploadSimple, X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';

export interface FileDropzoneProps {
  label: string;
  accept?: string;
  maxBytes?: number;
  value?: File | null;
  onChange?: (file: File | null) => void;
  disabled?: boolean;
}

function allowed(file: File, accept: string) {
  const rules = accept.toLowerCase().split(',').map(rule => rule.trim()).filter(Boolean);
  return !rules.length || rules.some(rule => {
    if (rule === '*/*') return true;
    if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule);
    return rule.endsWith('/*') ? file.type.startsWith(rule.slice(0, -1)) : file.type === rule;
  });
}

function bytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${Number((n / 1024).toFixed(1))} KB`;
  return `${Number((n / 1024 ** 2).toFixed(1))} MB`;
}

function Thumbnail({ file }: { file: File }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file.type.startsWith('image/')) return;
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url ? (
    <img alt="" className="size-12 shrink-0 rounded-[var(--r-sm)] object-cover" src={url} onError={() => setUrl('')} />
  ) : (
    <FileIcon className="shrink-0 text-[var(--accent-ink)]" size={30} aria-hidden="true" />
  );
}

export function FileDropzone({ label, accept = '', maxBytes, value, onChange, disabled }: FileDropzoneProps) {
  const forced = useForcedState();
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const loading = forced === 'loading';
  const picker = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [local, setLocal] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const file = value === undefined ? local : value;

  function commit(next: File | null) {
    if (off || loading) return;
    if (next && !allowed(next, accept)) return setError(`Accepted files: ${accept}`);
    if (next && maxBytes !== undefined && next.size > maxBytes) return setError(`Choose a file up to ${bytes(maxBytes)}.`);
    setError('');
    if (value === undefined) setLocal(next);
    onChange?.(next);
  }
  function drag(event: DragEvent) {
    event.preventDefault();
    event.dataTransfer.dropEffect = off || loading ? 'none' : 'copy';
    if (!off && !loading && event.dataTransfer.types.includes('Files')) setOver(true);
  }

  return (
    <div className="control-group" data-state={forced} aria-disabled={off || undefined} aria-busy={loading || undefined}
      onDragEnter={drag} onDragOver={drag}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={e => {
        e.preventDefault();
        setOver(false);
        if (off || loading) return;
        const files = e.dataTransfer.files;
        if (files.length > 1) setError('Choose one file.');
        else if (files[0]) commit(files[0]);
      }}>
      <input ref={picker} type="file" hidden accept={accept || undefined} aria-label={label} disabled={off || loading}
        onChange={event => {
          const selected = event.currentTarget.files?.[0];
          if (selected) commit(selected);
          event.currentTarget.value = '';
        }} />
      <div className="relative">
        <button ref={trigger} type="button" disabled={off || loading} onClick={() => picker.current?.click()}
          className="drop-area focus-ring tactile-press" data-over={over || undefined} data-filled={Boolean(file) || undefined}
          data-forced-state={forced}>
          {file ? (
            <>
              <span className="sr-only">Replace</span>
              <Thumbnail file={file} key={file.name + file.lastModified} />
              <span className="min-w-0 text-left">
                <span className="block truncate font-medium">{file.name}</span>
                <span className="text-[length:var(--t-meta)] text-[var(--ink-3)]">{bytes(file.size)}</span>
              </span>
            </>
          ) : (
            <>
              <span aria-hidden="true" className="drop-icon"><UploadSimple size={22} /></span>
              <span className="font-medium">{label}</span>
            </>
          )}
        </button>
        {file && (
          <button type="button" aria-label="Remove file" disabled={off || loading}
            className="btn-quiet absolute right-3 top-1/2 -translate-y-1/2 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            onClick={() => { commit(null); trigger.current?.focus(); }}>
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-[length:var(--t-meta)] text-[var(--danger-ink)]">{error}</p>}
      <span role="status" className="sr-only">{file?.name}</span>
    </div>
  );
}
