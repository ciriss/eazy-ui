export function toHex([hue, saturation, brightness]: [number, number, number]) {
  const high = brightness / 100;
  const chroma = high * saturation / 100;
  return '#' + [5, 3, 1].map(offset => {
    const k = (offset + hue / 60) % 6;
    const channel = high - chroma * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(channel * 255).toString(16).padStart(2, '0');
  }).join('').toUpperCase();
}

export function fromHex(source: string, lastHue = 0): [number, number, number] | null {
  let digits = source.trim().replace(/^#/, '');
  if (/^[\da-f]{3}$/i.test(digits)) digits = digits.split('').map(digit => digit + digit).join('');
  if (!/^[\da-f]{6}$/i.test(digits)) return null;
  const [r, g, b] = [0, 2, 4].map(i => Number.parseInt(digits.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  const hue = !delta ? lastHue : (60 * (max === r ? (g - b) / delta
    : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta) + 360) % 360;
  return [hue, max ? 100 * delta / max : 0, max * 100];
}
