import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PixelRing } from './Spinner';

export interface TokenMeterProps {
  label: string;
  used: number;
  limit: number;
  disabled?: boolean;
}

const CELLS = 40;
const TOKENS = new Intl.NumberFormat('en-US');

export function TokenMeter({ label, used, limit, disabled }: TokenMeterProps) {
  const forced = useForcedState();
  const reduced = useStudioReducedMotion();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled';
  const safeLimit = Number.isFinite(limit) && limit > 0 ? limit : 1;
  const safeUsed = Number.isFinite(used) ? Math.max(0, used) : 0;
  const share = Math.min(1, safeUsed / safeLimit);
  const filled = Math.round(share * CELLS);

  return (
    <section
      className={`token-meter panel w-full rounded-[var(--r-lg)] p-4 ${off ? 'opacity-45' : ''}`}
      data-state={forced}
      data-forced-state={forced === 'default' ? undefined : forced}
      aria-label={label}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-[length:var(--t-small)] font-semibold tracking-tight text-[var(--ink-1)]">{label}</h3>
        {loading ? <PixelRing size={14} /> : (
          <output className="font-mono text-[length:var(--t-meta)] tabular-nums text-[var(--ink-2)]">
            {TOKENS.format(safeUsed)} / {TOKENS.format(safeLimit)}
          </output>
        )}
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeLimit}
        aria-valuenow={Math.min(safeUsed, safeLimit)}
        className="token-field"
        style={{ gridTemplateColumns: 'repeat(10, minmax(0, 1fr))' }}
      >
        {Array.from({ length: CELLS }, (_, index) => (
          <span
            key={index}
            aria-hidden="true"
            className="token-cell aspect-square"
            data-filled={index < filled || undefined}
            data-reveal={reduced || loading ? undefined : true}
            style={{ animationDelay: reduced ? undefined : `${index * 8}ms` }}
          />
        ))}
      </div>
    </section>
  );
}
