const BIN_COUNT = 4096;
const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0').toUpperCase());

// Reusable scratch buffers keep thumbnail clustering allocation-free in the hot loop.
const sumR = new Float64Array(BIN_COUNT);
const sumG = new Float64Array(BIN_COUNT);
const sumB = new Float64Array(BIN_COUNT);
const binWeight = new Float64Array(BIN_COUNT);
const usedKeys = new Int32Array(BIN_COUNT);
const sampleR = new Float64Array(BIN_COUNT);
const sampleG = new Float64Array(BIN_COUNT);
const sampleB = new Float64Array(BIN_COUNT);
const sqrtWeight = new Float64Array(BIN_COUNT);
const minDist = new Float64Array(BIN_COUNT);

/** Cluster a small RGBA thumbnail. Weight alpha, never replace clear pixels with black. */
export function extractColors(pixels: Uint8ClampedArray, limit: number): string[] {
  const maxColors = Number.isFinite(limit) ? Math.floor(limit) : 0;
  if (maxColors <= 0 || pixels.length < 4) return [];

  let usedCount = 0;
  for (let i = 0, end = pixels.length - 3; i < end; i += 4) {
    const weight = pixels[i + 3];
    if (!weight) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    if (binWeight[key] === 0) {
      usedKeys[usedCount++] = key;
    }
    sumR[key] += r * weight;
    sumG[key] += g * weight;
    sumB[key] += b * weight;
    binWeight[key] += weight;
  }

  if (usedCount === 0) return [];

  const order = usedKeys.subarray(0, usedCount);
  order.sort((a, b) => binWeight[b] - binWeight[a]);

  for (let i = 0; i < usedCount; i++) {
    const key = order[i];
    const w = binWeight[key];
    sampleR[i] = sumR[key] / w;
    sampleG[i] = sumG[key] / w;
    sampleB[i] = sumB[key] / w;
    sqrtWeight[i] = Math.sqrt(w);
    minDist[i] = Infinity;
    sumR[key] = 0;
    sumG[key] = 0;
    sumB[key] = 0;
    binWeight[key] = 0;
  }

  const centerIndices: number[] = [0];
  let lastCenter = 0;

  while (centerIndices.length < maxColors) {
    const cr = sampleR[lastCenter];
    const cg = sampleG[lastCenter];
    const cb = sampleB[lastCenter];
    let pick = -1;
    let bestScore = 0;

    for (let i = 0; i < usedCount; i++) {
      const dr = sampleR[i] - cr;
      const dg = sampleG[i] - cg;
      const db = sampleB[i] - cb;
      const dNew = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
      let d = minDist[i];
      if (dNew < d) {
        d = dNew;
        minDist[i] = d;
      }
      if (d > 900) {
        const candidate = d * sqrtWeight[i];
        if (candidate > bestScore) {
          bestScore = candidate;
          pick = i;
        }
      }
    }

    if (pick === -1) break;
    centerIndices.push(pick);
    lastCenter = pick;
  }

  return centerIndices.map((idx) => {
    const r = Math.min(255, Math.max(0, Math.round(sampleR[idx])));
    const g = Math.min(255, Math.max(0, Math.round(sampleG[idx])));
    const b = Math.min(255, Math.max(0, Math.round(sampleB[idx])));
    return '#' + HEX[r] + HEX[g] + HEX[b];
  });
}
