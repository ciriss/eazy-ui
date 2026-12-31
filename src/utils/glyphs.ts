// Keep grain attached to a particle as it moves.
export function grain(index: number) {
  const x = Math.imul(index + 1, 0x9e3779b1);
  return (Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0) / 4294967296;
}
