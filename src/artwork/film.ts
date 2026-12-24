import { GRAPHITE, threshold } from './optics';

const { night, marine, shadow, lapis, cobalt, azure, edge, frost, snow } = GRAPHITE;

const stops = (colors: string[]) => {
  const denom = Math.max(1, colors.length - 1);
  return colors.map((color, i) =>
    `<stop offset="${(i / denom).toFixed(2)}" stop-color="${color}"/>`
  ).join('');
};

type Format = 'wide' | 'square' | 'portrait';
const sky = stops([night, shadow, marine, lapis, cobalt]);
const glass = stops([shadow, lapis, cobalt, azure, frost, snow]);
const rim = stops([azure, edge, snow]);

type Motif = 'curtain' | 'thumbnail' | 'fan';

// Printed rows share a blade's local coordinates, right down to the
// small square preview. The centre of each arc follows the hinge.
function engraving(kind: Motif) {
  const count = kind === 'curtain' ? 31 : kind === 'fan' ? 16 : 12;
  const rows = Array.from({ length: count }, (_, n) => {
    const t = n / (count - 1);
    const strength = Math.sin(t * Math.PI) ** 2;
    const r = kind === 'curtain' ? 27 + n * 4 : kind === 'fan' ? 47 + n * 5 : 51 + n * 6;
    const arc = kind === 'curtain' ? `M${114 - 2 * r}-118a${r * 2} ${r * 2} 0 0 0 ${r * 2} ${r * 2}`
      : kind === 'fan' ? `M-79 ${43 - r}q112 -7 166 -104` : `M-119 ${32 - r}l240 46`;
    const ink = n < count * 0.63 ? marine : edge;
    const opacity = (0.17 + strength * 0.63).toFixed(2);
    const offset = (threshold(n, 2) * 5).toFixed(1);
    const size = ((kind === 'thumbnail' ? 5.7 : 3.91) * (0.32 + 0.68 * strength)).toFixed(2);
    return `<path d="${arc}" stroke="${ink}" stroke-opacity="${opacity}" stroke-width="${size}" stroke-dashoffset="${offset}"/>`;
  }).join('');
  return `<pattern id="weave" x="-150" y="-215" width="320" height="370" patternUnits="userSpaceOnUse" viewBox="-150 -215 320 370"
    fill="none" stroke-linecap="round" stroke-dasharray=".1 ${kind === 'thumbnail' ? 8 : 5}">
    <rect x="-150" y="-215" width="320" height="370" fill="url(#glass)"/>
    ${rows}
  </pattern>`;
}

const fabrics = { curtain: engraving('curtain'), thumbnail: engraving('thumbnail'), fan: engraving('fan') };

const comparisonCache = new Map<string, string>();
const filmstripCache = new Map<string, string>();

export function comparisonPrint(kind: 'curtain' | 'thumbnail', draft: boolean) {
  const key = `${kind}:${draft ? 1 : 0}`;
  const cached = comparisonCache.get(key);
  if (cached) return cached;
  const square = kind === 'thumbnail';
  const leaf = square
    ? 'M-112 47Q-102-114 94-84Q93 41-112 47Z'
    : 'M-112-108Q20-155 97-61Q133-11 110 86Q-32 136-93 60Q-131 13-112-108Z';
  const uri = renderFrame(kind, leaf, square ? 8 : 20, 0.48, draft, square ? 'square' : 'wide', (_, r) =>
    square
      ? `translate(${(332 - 34 * r).toFixed(1)} ${(142 + 148 * r).toFixed(1)}) rotate(${(-11 - 25 * r).toFixed(1)})`
      : `translate(${(406 - 194 * r).toFixed(1)} ${(168 + 23 * r).toFixed(1)}) rotate(${(-18 - 136 * r).toFixed(1)}) scale(.89 .87)`
  );
  comparisonCache.set(key, uri);
  return uri;
}

/** A stack pivots around a moving spine. Only the material changes for a proof. */
export function filmstripPrint(progress: number, format: Format, draft = false) {
  const key = `${progress}|${format}|${draft ? 1 : 0}`;
  const cached = filmstripCache.get(key);
  if (cached) return cached;
  const turn = progress * Math.PI;
  const spread = 16 + Math.sin(turn) * 165;
  const leaf = 'M-45 38Q-135-117 38-185Q79-61-45 38Z';
  const uri = renderFrame('fan', leaf, format === 'square' ? 12 : 22, progress, draft, format, (t, r) => {
    const angle = 63 - progress * 108 + (0.4 - r) * spread;
    const x = 293 + (t - 0.5) * 71 - Math.cos(turn) * 86;
    const y = 206 + 37 * Math.sin(turn) + r * 15;
    return `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)})`;
  });
  if (filmstripCache.size >= 256) filmstripCache.clear();
  filmstripCache.set(key, uri);
  return uri;
}

function renderFrame(kind: Motif, leaf: string, count: number, progress: number, draft: boolean, format: Format,
  project: (t: number, r: number) => string) {
  const portrait = format === 'portrait';
  const square = format === 'square';
  const box = portrait ? '0 0 360 640' : square ? '140 0 360 360' : '0 0 640 360';
  const size = portrait ? 'width="360" height="640"' : 'width="640" height="360"';
  const projection = portrait
    ? 'translate(180 320) rotate(-90) scale(.88)'
    : `translate(320 180) scale(${square ? 0.75 : 0.94})`;
  const layers = Array.from({ length: count }, (_, n) => {
    const t = n / (count - 1);
    const alpha = draft ? 0.46 + t * 0.52 : 0.21 + t * 0.78;
    return `<use href="#leaf" transform="${project(t, 1 - t)}" opacity="${alpha.toFixed(2)}"/>`;
  }).join('');
  const material = draft
    ? `fill="${night}" fill-opacity=".72" stroke="${frost}"`
    : 'fill="url(#weave)" stroke="url(#rim)"';
  const finish = draft
    ? `<pattern id="finish" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="${frost}" opacity=".21"/></pattern>`
    : fabrics[kind];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">
    <defs>
      <linearGradient id="sky" x1=".18" y1=".79" x2="${(1.13 - progress * 0.5).toFixed(2)}" y2=".1">${sky}</linearGradient>
      <linearGradient id="glass" gradientUnits="userSpaceOnUse" x1="-74" y1="76" x2="53" y2="${kind === 'fan' ? -182 : -127}">${glass}</linearGradient>
      <linearGradient id="rim" x2=".68" y2="-.1">${rim}</linearGradient>
      ${finish}
      <path id="leaf" d="${leaf}" ${material} stroke-linejoin="round" stroke-width="${square ? 3.8 : 1.65}"/>
    </defs>
    <rect ${size} fill="${draft ? shadow : 'url(#sky)'}"/>
    ${draft ? `<rect ${size} fill="url(#finish)"/>` : ''}
    <g transform="${projection} translate(-320 -180)">${layers}</g>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
