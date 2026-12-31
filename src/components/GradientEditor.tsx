import { useState } from 'react';
import { Minus, Plus } from '@phosphor-icons/react';
import { useForcedState } from '../context/ForcedStateContext';
import { fromHex, toHex } from '../utils/color';
import { CopyButton } from './CopyButton';

export interface GradientValue {
  angle: number;
  colors: string[];
}

export interface GradientEditorProps {
  value?: GradientValue;
  defaultValue?: GradientValue;
  onChange?: (next: GradientValue, css: string) => void;
  disabled?: boolean;
}

const initial: GradientValue = {
  angle: 132, colors: [toHex([36, 76, 100]), toHex([337, 66, 100]), toHex([258, 46, 99])],
};

function cssGradient({ angle, colors }: GradientValue) {
  return `linear-gradient(${angle}deg, ${colors.join(', ')})`;
}

export function GradientEditor({ value, defaultValue = initial, onChange, disabled }: GradientEditorProps) {
  const state = useForcedState();
  const busy = state === 'loading';
  const off = disabled || state === 'disabled' || (value !== undefined && !onChange);
  const [own, setOwn] = useState(defaultValue);
  const source = value ?? own;
  const valid = source.colors.map(s => fromHex(s)).filter(c => c !== null).map(c => toHex(c));
  const colors = valid.length >= 2 ? valid.slice(0, 6) : initial.colors;
  const angle = Number.isFinite(source.angle) ? (Math.round(source.angle) % 360 + 360) % 360 : 0;
  const css = cssGradient({ colors, angle });
  function commit(next: GradientValue) {
    if (value === undefined) setOwn(next);
    onChange?.(next, cssGradient(next));
  }
  const stop = colors[colors.length - 1];
  function add() {
    const [hue, saturation, brightness] = fromHex(stop)!;
    commit({ angle, colors: [...colors, toHex([(hue + 36) % 360, saturation, brightness])] });
  }
  return (
    <fieldset className="control-group gradient-editor" data-state={state} aria-label="Linear gradient"
      aria-busy={busy || undefined} aria-disabled={off || undefined} disabled={off || busy}>
      <div className="gradient-sample" style={{ backgroundImage: css }} />
      <div className="gradient-stops">
        {colors.map((color, i) => (
          <label key={i} data-forced-state={i === 0 ? state : undefined} style={{ backgroundColor: color }}>
            <input aria-label={`Color ${i + 1}`} type="color" value={color} disabled={off || busy}
              onChange={e => commit({ angle, colors: colors.map((s, j) => i === j ? e.target.value.toUpperCase() : s) })} />
          </label>
        ))}
        <button type="button" className="btn-quiet focus-ring tactile-press" aria-label="Remove last color"
          disabled={off || busy || colors.length <= 2}
          onClick={() => commit({ angle, colors: colors.slice(0, -1) })}><Minus size={16} /></button>
        <button type="button" className="btn-quiet focus-ring tactile-press" aria-label="Add color"
          disabled={off || busy || colors.length >= 6} onClick={add}>
          <Plus size={16} />
        </button>
      </div>
      <div className="flex items-center gap-3">
        <input aria-label="Gradient angle" type="range" min={0} max={359} value={angle} disabled={off || busy}
          className="crop-zoom focus-ring h-11 min-w-0 flex-1"
          data-forced-state={state === 'default' ? undefined : state}
          style={{ backgroundSize: `${(angle / 359) * 100}% 4px, 100% 4px` }}
          onChange={e => commit({ colors, angle: e.target.valueAsNumber })} />
        <output className="min-w-[4ch] text-right font-mono">{angle}°</output>
        <CopyButton text={css} label="Copy CSS" disabled={off || busy} />
      </div>
    </fieldset>
  );
}
