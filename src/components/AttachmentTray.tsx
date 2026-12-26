import { File, ImageSquare, X } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { PixelRing } from './Spinner';

export interface AttachmentItem {
  id: string;
  name: string;
  detail?: string;
  kind?: 'file' | 'image';
}

export interface AttachmentTrayProps {
  label: string;
  items: readonly AttachmentItem[];
  onRemove?: (id: string) => void;
  disabled?: boolean;
}

export function AttachmentTray({ label, items, onRemove, disabled }: AttachmentTrayProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled';

  return (
    <section
      className={`lattice-wash relative w-full overflow-hidden rounded-[var(--r-lg)] border border-[var(--line)] bg-[var(--bg-panel)] p-3 ${off ? 'opacity-45' : ''}`}
      data-state={forced}
      aria-label={label}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <div className="relative z-[1] mb-2 flex items-center justify-between gap-2">
        <h3 className="m-0 text-[length:var(--t-meta)] font-medium text-[var(--ink-3)]">{label}</h3>
        {loading ? <PixelRing size={14} /> : (
          <span className="font-mono text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]">{items.length}</span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="relative z-[1] m-0 py-4 text-center text-[length:var(--t-small)] text-[var(--ink-3)]">No files attached</p>
      ) : (
        <ul className="relative z-[1] m-0 flex list-none flex-col gap-1.5 p-0">
          {items.map((item, index) => {
            const Icon = item.kind === 'image' ? ImageSquare : File;
            return (
              <li key={item.id} className={`attachment-chip flex items-center gap-2 px-2.5 ${index === 0 && forced === 'active' ? 'scale-[0.972]' : ''} ${index === 0 && forced === 'hover' ? 'bg-[var(--bg-hover)]' : ''}`} data-forced-state={index === 0 ? forced : undefined}>
                <Icon aria-hidden="true" size={16} className="shrink-0 text-[var(--ink-3)]" />
                <span className="min-w-0 flex-1 truncate text-[length:var(--t-small)] text-[var(--ink-1)]">{item.name}</span>
                {item.detail ? <span className="shrink-0 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">{item.detail}</span> : null}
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
