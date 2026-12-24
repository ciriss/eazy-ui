const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0').toUpperCase());

function hexByte(value: number): string {
  if (!Number.isFinite(value)) return '00';
  const rounded = Math.round(value);
  return HEX[rounded <= 0 ? 0 : rounded >= 255 ? 255 : rounded];
}

function hexNibble(code: number): number {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}

export function toHex([hue, saturation, brightness]: [number, number, number]): string {
  const h = Number.isFinite(hue) ? ((hue % 360) + 360) % 360 : 0;
  const s = Number.isFinite(saturation) ? Math.min(100, Math.max(0, saturation)) / 100 : 0;
  const high = Number.isFinite(brightness) ? Math.min(100, Math.max(0, brightness)) / 100 : 0;
  const chroma = high * s;
  const sector = h / 60;
  const k5 = (5 + sector) % 6;
  const k3 = (3 + sector) % 6;
  const k1 = (1 + sector) % 6;
  const r = high - chroma * Math.max(0, Math.min(k5, 4 - k5, 1));
  const g = high - chroma * Math.max(0, Math.min(k3, 4 - k3, 1));
  const b = high - chroma * Math.max(0, Math.min(k1, 4 - k1, 1));
  return '#' + hexByte(r * 255) + hexByte(g * 255) + hexByte(b * 255);
}

export function fromHex(source: string, lastHue = 0): [number, number, number] | null {
  const trimmed = source.trim();
  const start = trimmed.charCodeAt(0) === 35 ? 1 : 0;
  const len = trimmed.length - start;
  let r8: number;
  let g8: number;
  let b8: number;
  if (len === 3) {
    const n0 = hexNibble(trimmed.charCodeAt(start));
    const n1 = hexNibble(trimmed.charCodeAt(start + 1));
    const n2 = hexNibble(trimmed.charCodeAt(start + 2));
    if ((n0 | n1 | n2) < 0) return null;
    r8 = (n0 << 4) | n0;
    g8 = (n1 << 4) | n1;
    b8 = (n2 << 4) | n2;
  } else if (len === 6) {
    const n0 = hexNibble(trimmed.charCodeAt(start));
    const n1 = hexNibble(trimmed.charCodeAt(start + 1));
    const n2 = hexNibble(trimmed.charCodeAt(start + 2));
    const n3 = hexNibble(trimmed.charCodeAt(start + 3));
    const n4 = hexNibble(trimmed.charCodeAt(start + 4));
    const n5 = hexNibble(trimmed.charCodeAt(start + 5));
    if ((n0 | n1 | n2 | n3 | n4 | n5) < 0) return null;
    r8 = (n0 << 4) | n1;
    g8 = (n2 << 4) | n3;
    b8 = (n4 << 4) | n5;
  } else {
    return null;
  }
  const r = r8 / 255;
  const g = g8 / 255;
  const b = b8 / 255;
  const max = r >= g ? (r >= b ? r : b) : (g >= b ? g : b);
  const min = r <= g ? (r <= b ? r : b) : (g <= b ? g : b);
  const delta = max - min;
  const hue = !delta ? lastHue : (60 * (max === r ? (g - b) / delta
    : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta) + 360) % 360;
  return [hue, max ? 100 * delta / max : 0, max * 100];
}
