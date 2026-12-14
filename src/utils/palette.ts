type Sample = { r: number; g: number; b: number; weight: number };

function distance(a: Sample, b: Sample) {
  return 2 * (a.r - b.r) ** 2 + 4 * (a.g - b.g) ** 2 + 3 * (a.b - b.b) ** 2;
}

/** Cluster a small RGBA thumbnail. Weight alpha, never replace clear pixels with black. */
export function extractColors(pixels: Uint8ClampedArray, limit: number) {
  const bins = new Map<number, Sample>();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const weight = pixels[i + 3];
    if (!weight) continue;
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const key = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4);
    let sample = bins.get(key);
    if (!sample) {
      sample = { r: 0, g: 0, b: 0, weight: 0 };
      bins.set(key, sample);
    }
    sample.r += r * weight;
    sample.g += g * weight;
    sample.b += b * weight;
    sample.weight += weight;
  }
  const samples = [...bins.values()].sort((a, b) => b.weight - a.weight);
  for (const sample of samples) {
    sample.r /= sample.weight;
    sample.g /= sample.weight;
    sample.b /= sample.weight;
  }
  if (!samples.length) return [];
  const centers = [samples[0]];
  while (centers.length < limit) {
    let pick: Sample | undefined;
    let score = 0;
    for (const s of samples) {
      const d = Math.min(...centers.map(c => distance(s, c)));
      const candidate = d * Math.sqrt(s.weight);
      if (candidate > score && d > 900) {
        pick = s;
        score = candidate;
      }
    }
    if (!pick) break;
    centers.push(pick);
  }
  return centers.map(s => '#' + [s.r, s.g, s.b].map(n => Math.round(n).toString(16).padStart(2, '0')).join('').toUpperCase());
}
