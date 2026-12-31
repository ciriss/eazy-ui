import { Fragment, useEffect, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface FlipClockProps {
  time?: Date;
  showSeconds?: boolean;
  hour12?: boolean;
  timeZone?: string;
}

function pad(value: string | number) {
  return String(value).padStart(2, '0');
}

function clockParts(date: Date | undefined, seconds: boolean, hour12: boolean, timeZone?: string) {
  if (!date || !Number.isFinite(date.getTime())) {
    return { text: seconds ? '--:--:--' : '--:--', period: '' };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      ...(seconds ? { second: '2-digit' as const } : {}),
      hourCycle: hour12 ? 'h12' : 'h23',
      ...(timeZone ? { timeZone } : {}),
    }).formatToParts(date);
    const read = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '';
    const hour = pad(read('hour') === '24' ? '00' : read('hour'));
    const text = [hour, pad(read('minute')), ...(seconds ? [pad(read('second'))] : [])].join(':');
    const period = hour12 ? read('dayPeriod').toUpperCase() : '';
    return { text, period };
  } catch {
    const hour24 = date.getHours();
    const hour = hour12 ? pad(((hour24 + 11) % 12) + 1) : pad(hour24);
    const text = [hour, pad(date.getMinutes()), ...(seconds ? [pad(date.getSeconds())] : [])]
      .join(':');
    return { text, period: hour12 ? (hour24 >= 12 ? 'PM' : 'AM') : '' };
  }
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

export function FlipClock({ time, showSeconds = true, hour12 = false, timeZone }: FlipClockProps) {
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

  const { text, period } = clockParts(time ?? now, showSeconds, hour12, timeZone);
  const label = period ? `${text} ${period}` : text;
  return (
    <div role="timer" aria-label={label} aria-busy={loading || undefined} aria-disabled={disabled || undefined}
      data-state={state} data-forced-state={state} className="flip-clock glyph-art focus-ring">
      <span aria-hidden="true" className={showSeconds ? undefined : 'clock-short'}>
        {[...text].map((digit, i) => digit === ':' ? <span key={i} className="clock-dots" /> :
          <Digit key={i} value={digit} animate={!reduced && !disabled && !loading} />)}
        {period ? <span className="clock-period">{period}</span> : null}
      </span>
    </div>
  );
}
