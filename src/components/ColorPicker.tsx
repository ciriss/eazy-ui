import { useId, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { ControlPlane } from '../layout/ControlPlane';
import { fromHex, toHex } from '../utils/color';

export interface ColorPickerProps {
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (hex: string) => void;
  disabled?: boolean;
}

const SPECTRUM = Array.from({ length: 7 }, (_, i) => toHex([i * 60, 100, 100])).join(',');
const INITIAL = toHex([246, 64, 96]);

export function ColorPicker({ label, value, defaultValue = INITIAL, onChange, disabled }: ColorPickerProps) {
  const forced = useForcedState();
  const id = useId();
  const loading = forced === 'loading';
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const [local, setLocal] = useState(() => fromHex(value ?? defaultValue) ?? fromHex(INITIAL)!);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  // Preserve the last hue and saturation at black, where hex loses both channels.
  const external = value !== undefined ? fromHex(value, local[0]) : null;
  const hsv = external && toHex(external) !== toHex(local) ? external : local;
  const [hue, saturation, brightness] = hsv;
  const hex = toHex(hsv);

  function cancel() {
    setDraft(null);
    setInvalid(false);
  }
  function change(next: [number, number, number]) {
    if (off || loading) return;
    cancel();
    setLocal(next);
    const output = toHex(next);
    if (output !== hex) onChange?.(output);
  }
  function commit() {
    if (draft === null) return;
    const next = fromHex(draft, hue);
    if (!next) setInvalid(true);
    else change(next);
  }
  return (
    <div role="group" aria-label={label} data-state={forced} aria-busy={loading || undefined}
      aria-disabled={off || undefined} className="control-group color-picker">
      <ControlPlane axes={['Saturation', 'Brightness']} disabled={Boolean(off || loading)} state={forced}
        point={[Math.round(saturation), Math.round(brightness)]} onChange={([s, v]) => change([hue, s, v])}>
        <div className="color-field-grain absolute inset-0 rounded-[inherit]"
          style={{ background: `linear-gradient(transparent, black), linear-gradient(to right, white, transparent), ${toHex([hue, 100, 100])}` }} />
      </ControlPlane>
      <input type="range" min={0} max={360} className="hue-strip focus-ring" aria-label="Hue"
        value={Math.round(hue)} aria-valuetext={`${Math.round(hue)}°`}
        style={{ backgroundImage: `linear-gradient(to right, ${SPECTRUM})` }}
        disabled={off || loading} onChange={e => change([e.currentTarget.valueAsNumber, saturation, brightness])} />
      <label className="field-well flex h-11 min-w-0 items-center gap-2 rounded-[var(--r-sm)] px-3">
        <span className="grain-swatch size-5 shrink-0 rounded-[var(--r-xs)] shadow-[var(--rim-full)]" style={{ backgroundColor: hex }} />
        <span className="text-[var(--ink-3)]">Hex</span>
        <input
          disabled={off || loading}
          value={draft ?? hex}
          onChange={e => { setDraft(e.target.value); setInvalid(false); }}
          onFocus={e => e.currentTarget.select()}
          onBlur={commit}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') { e.preventDefault(); commit(); }
            if (e.key === 'Escape') { e.stopPropagation(); cancel(); }
          }}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? id : undefined}
          className="h-full min-w-0 flex-1 text-right font-mono outline-none"
          spellCheck={false}
          autoComplete="off"
        />
      </label>
      {invalid && <span id={id} role="alert" className="text-[length:var(--t-meta)] text-[var(--danger-ink)]">Use 3 or 6 hex digits.</span>}
    </div>
  );
}
