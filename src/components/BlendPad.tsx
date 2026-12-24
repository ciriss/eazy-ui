import { useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { ControlPlane } from '../layout/ControlPlane';

export interface BlendPadProps {
  /** Top left, top right, bottom left, bottom right. */
  labels: [string, string, string, string];
  value?: [number, number];
  defaultValue?: [number, number];
  onChange?: (point: [number, number], weights: [number, number, number, number]) => void;
  disabled?: boolean;
}

function weights([x, y]: [number, number]): [number, number, number, number] {
  return [(100 - x) * y / 100, x * y / 100, (100 - x) * (100 - y) / 100, x * (100 - y) / 100];
}

const colors = ['--viz-1', '--viz-4', '--accent', '--viz-2'];

export function BlendPad({ labels, value, defaultValue = [50, 50], onChange, disabled }: BlendPadProps) {
  const forced = useForcedState();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const [own, setOwn] = useState(defaultValue);
  const position = value ?? own;
  const [x, y] = position.map(v => Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 50);
  const mix = weights([x, y]);
  // Round cumulative boundaries so the four displayed percentages always sum to 100.
  const legend = (index: number) => {
    const start = mix.slice(0, index).reduce((a, b) => a + b, 0);
    return (
      <span key={index} className="flex min-w-0 items-center gap-1.5">
        <span aria-hidden="true" className="grain-dot size-2" style={{ backgroundColor: `var(${colors[index]})` }} />
        <span className="truncate">{labels[index]}</span>
        <span className="font-mono text-[length:var(--t-meta)] text-[var(--ink-3)]">{Math.round(start + mix[index]) - Math.round(start)}%</span>
      </span>
    );
  };

  return (
    <div className="blend-pad control-group" data-state={forced} aria-disabled={off || undefined} aria-busy={loading || undefined}>
      <div>{legend(0)}{legend(1)}</div>
      <ControlPlane axes={['Horizontal blend', 'Vertical blend']} point={[x, y]} disabled={Boolean(off || loading)} state={forced}
        onChange={point => {
          if (!value) setOwn(point);
          onChange?.(point, weights(point));
        }}
      >
        <div className="blend-field" aria-hidden="true" style={{
          backgroundImage: colors.map((color, i) =>
            `radial-gradient(ellipse ${58 + mix[i] * 0.45}% ${78 + mix[i] * 0.45}% at ${i % 2 * 100}% ${i > 1 ? 100 : 0}%, color-mix(in srgb, var(${color}) 78%, var(--bg-media)), transparent)`,
          ).join(','),
        }} />
        <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true">
          {Array.from({ length: 21 }, (_, i) => (
            <path key={i} d={`M0 ${i * 6 - 10} C${x * 0.85} ${i * 7 - y}, ${15 + x * 0.85} ${i * 7 + 60 - y}, 100 ${i * 6 - 10}`}
              stroke="var(--ink-on-media)" strokeOpacity={i % 5 ? 0.18 : 0.35} strokeWidth={0.75} vectorEffect="non-scaling-stroke" />
          ))}
          <path d={`M0 ${100 - y} H100 M${x} 0 V100`} stroke="var(--ink-on-media)" strokeOpacity={0.55}
            strokeWidth={1} vectorEffect="non-scaling-stroke" />
        </svg>
      </ControlPlane>
      <div>{legend(2)}{legend(3)}</div>
    </div>
  );
}
