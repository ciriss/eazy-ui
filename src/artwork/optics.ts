// token-lint-allow: decorative SVG illustration palette
// Inks from the studio cover. Used only inside canvas/print artwork, never as UI roles.
// Illustrations consume DIAGRAM_* CSS-token paints instead of this fixed cobalt ramp.
export const INK = {
  night: '#061030', shadow: '#0a1951', marine: '#0e2471', lapis: '#1832bd',
  cobalt: '#244dff', azure: '#3c89ff', mist: '#839aff', frost: '#bcdbff',
  edge: '#d3eeff', snow: '#f6fbff',
} as const;

// Cool graphite for media frames and crop samples. Same ranks as INK, less chroma.
export const GRAPHITE = {
  night: '#121318', shadow: '#1b1d24', marine: '#2c303a', lapis: '#434854',
  cobalt: '#5d6370', azure: '#8b919d', mist: '#a7acb6', frost: '#c8ccd3',
  edge: '#dee1e6', snow: '#f3f4f6',
} as const;

const GLASS = [INK.marine, INK.lapis, INK.cobalt, INK.azure, INK.frost, INK.snow];

export function ramp(ctx: CanvasRenderingContext2D, x: number, y: number, x2: number, y2: number,
  colors: readonly string[] = GLASS) {
  const gradient = ctx.createLinearGradient(x, y, x2, y2);
  const denom = Math.max(1, colors.length - 1);
  colors.forEach((color, i) => gradient.addColorStop(i / denom, color));
  return gradient;
}

// Ordered ranks for staggered samples in local surface coordinates.
export function threshold(x: number, y: number) {
  let index = 0;
  for (let bit = 0; bit < 3; bit++) {
    index = index * 4 + (y & 1) + ((x ^ y) & 1) * 2;
    x >>= 1;
    y >>= 1;
  }
  return (index + 0.5) / 64;
}

/** Dual-theme diagram paints. Values are CSS custom properties, not hex. */
export const DIAGRAM_PAINT = {
  panel: 'var(--bg-panel)',
  sunken: 'var(--bg-sunken)',
  surface: 'var(--bg-surface)',
  raised: 'var(--bg-raised)',
  line: 'var(--line)',
  lineSoft: 'var(--line-soft)',
  lineStrong: 'var(--line-strong)',
  ink1: 'var(--ink-1)',
  ink2: 'var(--ink-2)',
  ink3: 'var(--ink-3)',
  ink4: 'var(--ink-4)',
  accent: 'var(--accent)',
  accentInk: 'var(--accent-ink)',
  accentTint: 'var(--accent-tint)',
  inkOnAccent: 'var(--ink-on-accent)',
} as const;

/** Shared SVG stroke contract for engineering-diagram illustrations. */
export const DIAGRAM_STROKE = {
  vectorEffect: 'non-scaling-stroke',
  strokeLinecap: 'butt',
  strokeLinejoin: 'miter',
  primary: 1,
  emphasis: 1.5,
} as const;

/** Panel radii aligned to --r-md / --r-sm. */
export const DIAGRAM_RADIUS = {
  panel: 14,
  control: 9,
  chip: 6,
} as const;
