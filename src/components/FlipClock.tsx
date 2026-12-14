import { Fragment, useEffect, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface FlipClockProps {
  time?: Date;
  showSeconds?: boolean;
}

function clockText(date: Date | undefined, seconds: boolean) {
  if (!date || !Number.isFinite(date.getTime())) return seconds ? '--:--:--' : '--:--';
  return [date.getHours(), date.getMinutes(), ...(seconds ? [date.getSeconds()] : [])]
    .map(part => String(part).padStart(2, '0')).join(':');
}

function Digit({ value, animate }: { value: string; animate: boolean }) {
  const [faces, setFaces] = useState({ before: value, now: value });
  if (value !== faces.now || (!animate && faces.before !== value)) {
    setFaces({ before: animate ? faces.now : value, now: value });
  }
  const changing = animate && faces.before !== value && faces.before !== '-' && value !== '-';
  return (
    <span className="clock-digit">
      <span className="clock-top">{value}</span>
      <span className="clock-bottom">{changing ? faces.before : value}</span>
      {changing && (
        <Fragment key={value}>
          <span className="clock-top clock-fall">{faces.before}</span>
          <span className="clock-bottom clock-land" onAnimationEnd={() => setFaces({ before: value, now: value })}>
            {value}
          </span>
        </Fragment>
      )}
    </span>
  );
}

export function FlipClock({ time, showSeconds = true }: FlipClockProps) {
  const state = useForcedState();
  const disabled = state === 'disabled';
  const loading = state === 'loading';
  const reduced = useStudioReducedMotion();
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    if (time) return;
    let timer: number;
    const period = showSeconds ? 1000 : 60000;
    const tick = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const date = new Date();
      setNow(date);
      if (!disabled && !loading) timer = window.setTimeout(tick, period - date.getTime() % period);
    };
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [time, showSeconds, disabled, loading]);

  const text = clockText(time ?? now, showSeconds);
  return (
    <div role="timer" aria-label={text} aria-busy={loading || undefined} aria-disabled={disabled || undefined}
      data-state={state} data-forced-state={state} className="flip-clock glyph-art focus-ring">
      <span aria-hidden="true" className={showSeconds ? undefined : 'clock-short'}>
        {[...text].map((digit, i) => digit === ':' ? <span key={i} className="clock-dots" /> :
          <Digit key={i} value={digit} animate={!reduced && !disabled && !loading} />)}
      </span>
    </div>
  );
}
