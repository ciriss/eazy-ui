import { File, ImageSquare, Plus, ArrowClockwise, X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface AttachmentItem {
  id: string;
  name: string;
  detail?: string;
  kind?: 'file' | 'image';
  preview?: string;
  progress?: number;
  status?: 'ready' | 'uploading' | 'error';
}

export interface AttachmentTrayProps {
  label: string;
  items: readonly AttachmentItem[];
  onRemove?: (id: string) => void;
  onAdd?: () => void;
  onRetry?: (id: string) => void;
  disabled?: boolean;
}

export function AttachmentTray({ label, items, onRemove, onAdd, onRetry, disabled }: AttachmentTrayProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled';

  return (
    <section
      className={`lattice-wash relative w-full overflow-hidden rounded-[var(--r-lg)] border border-[var(--line)] bg-[var(--bg-panel)] p-3 ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`}
      data-state={forced}
      aria-label={label}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <div className="relative z-[1] mb-2 flex items-center justify-between gap-2">
        <h3 className="m-0 text-[length:var(--t-meta)] font-medium text-[var(--ink-3)]">{label}</h3>
        <span className="flex items-center gap-2">
          {loading ? <PixelRing size={14} /> : (
            <span className="font-mono text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]">{items.length}</span>
          )}
          {onAdd ? (
            <button
              type="button"
              aria-label="Add file"
              disabled={off || loading}
              data-forced-state={forced === 'default' ? undefined : forced}
              className="btn-quiet focus-ring tactile-press size-8 px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              onClick={onAdd}
            >
              <Plus size={14} weight="bold" aria-hidden="true" />
            </button>
          ) : null}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="relative z-[1] m-0 py-4 text-center text-[length:var(--t-small)] text-[var(--ink-3)]">No files attached</p>
      ) : (
        <ul className="relative z-[1] m-0 flex list-none flex-col gap-1.5 p-0">
          {items.map((item, index) => {
            const Icon = item.kind === 'image' ? ImageSquare : File;
            const uploading = item.status === 'uploading';
            const failed = item.status === 'error';
            const progress = Math.max(0, Math.min(1, item.progress ?? (uploading ? 0 : 1)));
            return (
              <li
                key={item.id}
                className={`attachment-chip flex items-center gap-2 px-2.5 py-1.5 ${index === 0 && forced === 'active' ? 'scale-[0.972]' : ''} ${index === 0 && forced === 'hover' ? 'bg-[var(--bg-hover)]' : ''}`}
                data-forced-state={index === 0 ? forced : undefined}
              >
                {item.preview ? (
                  <img src={item.preview} alt="" className="attachment-thumb" />
                ) : (
                  <Icon aria-hidden="true" size={16} weight="regular" className="shrink-0 text-[var(--ink-3)]" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[length:var(--t-small)] text-[var(--ink-1)]">{item.name}</span>
                  {uploading ? (
                    <span
                      className="attachment-progress"
                      role="progressbar"
                      aria-label={`Uploading ${item.name}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(progress * 100)}
                    >
                      <span style={{ width: `${Math.round(progress * 100)}%` }} />
                    </span>
                  ) : null}
                  {failed ? (
                    <span className="mt-0.5 block text-[length:var(--t-micro)] text-[var(--danger-ink)]">Upload failed</span>
                  ) : null}
                </span>
                {item.detail ? <span className="shrink-0 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">{item.detail}</span> : null}
                {failed && onRetry ? (
                  <button
                    type="button"
                    aria-label={`Retry ${item.name}`}
                    disabled={off || loading}
                    className="btn-quiet focus-ring tactile-press size-7 shrink-0 px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                    onClick={() => onRetry(item.id)}
                  >
                    <ArrowClockwise size={12} weight="bold" aria-hidden="true" />
                  </button>
                ) : null}
                {onRemove ? (
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    disabled={off || loading}
                    className="btn-quiet focus-ring size-7 shrink-0 px-0 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                    data-forced-state={index === 0 ? forced : undefined}
                    onClick={() => onRemove(item.id)}
                  >
                    <X size={12} weight="bold" aria-hidden="true" />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
