import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { PixelLoader } from './PixelLoader';

export type VoiceMeterState = 'idle' | 'listening' | 'thinking' | 'error';

export interface VoiceMeterProps {
  label: string;
  level?: number;
  state?: VoiceMeterState;
  error?: string;
  onToggle?: () => void;
  disabled?: boolean;
}

const COLUMNS = 16;
const ROWS = 5;

export function VoiceMeter({ label, level = 0, state = 'idle', error, onToggle, disabled }: VoiceMeterProps) {
  const forced = useForcedState();
  const reduced = useStudioReducedMotion();
  const loading = forced === 'loading' || state === 'thinking';
  const off = disabled || forced === 'disabled';
  const amplitude = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0));
  const failed = state === 'error' || Boolean(error);
  const live = state === 'listening' && !off && !loading && !failed;
  const capture = failed ? 'error' : state;

  return (
    <section
      className={`voice-meter panel w-full rounded-[var(--r-lg)] p-4 ${off ? 'opacity-[var(--opacity-disabled)]' : ''}`}
      data-state={forced}
      data-capture={capture}
      aria-label={label}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="m-0 text-[length:var(--t-small)] font-semibold tracking-tight text-[var(--ink-1)]">{label}</h3>
        <span className="flex items-center gap-2">
          <span className={`flex items-center gap-2 font-mono text-[length:var(--t-micro)] ${failed ? 'text-[var(--danger-ink)]' : 'text-[var(--ink-3)]'}`}>
            {loading ? <PixelLoader decorative active={!off} pixelSize={3} gap={1.5} /> : null}
            {failed ? 'error' : state}
          </span>
          {onToggle ? (
            <button
              type="button"
              disabled={off || loading}
              data-forced-state={forced === 'default' ? undefined : forced}
              className="btn focus-ring tactile-press pointer-coarse:min-h-11"
              onClick={onToggle}
            >
              {state === 'listening' ? 'Stop' : 'Start'}
            </button>
          ) : null}
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(amplitude * 100)}
        data-forced-state={forced === 'default' ? undefined : forced}
        className="voice-field rounded-[var(--r-sm)]"
        style={{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: COLUMNS * ROWS }, (_, index) => {
          const column = index % COLUMNS;
          const row = Math.floor(index / COLUMNS);
          const rise = live ? amplitude * (0.45 + ((column * 17) % 10) / 18) : amplitude * 0.2;
          const lit = !failed && ROWS - 1 - row < Math.round(rise * ROWS);
          return (
            <span
              key={index}
              aria-hidden="true"
              className="voice-grain aspect-square"
              data-lit={lit || undefined}
              data-reveal={reduced || !live ? undefined : true}
              style={{ animationDelay: reduced ? undefined : `${column * 24}ms` }}
            />
          );
        })}
      </div>
      {failed ? (
        <p className="mb-0 mt-3 text-[length:var(--t-meta)] text-[var(--danger-ink)]">
          {error ?? 'Input capture failed'}
        </p>
      ) : null}
    </section>
  );
}
