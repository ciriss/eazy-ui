export interface TerrainSize {
  // CSS size and backing pixels differ on high-density and capped surfaces.
  width: number;
  height: number;
  scale: number;
  pixelWidth: number;
  pixelHeight: number;
  palette: Uint32Array;
}

export interface TerrainView {
  time: number;
  focus: { x: number; y: number; strength: number };
}

export interface TerrainFrame extends TerrainView {
  mask: ImageData;
}

// Use the same projection in the preview worker, on the stage and for stills.
export function createTerrain({ width, height, scale, pixelWidth: w, pixelHeight: h, palette }: TerrainSize) {
  const cols = 224;
  const rows = 140;
  const field = new Float32Array((cols + 1) * (rows + 1));
  // The flow map is advected with the terrain, including the pointer-induced ridge.
  const warp = new Float32Array(field.length);
  const density = Math.max(0.64, Math.min(1.13, width / 704));
  const pitch = Math.max(3.2, Math.min(4, width / 176)) * scale;

  return ({ time, focus, mask }: TerrainFrame) => {
    const pixels = new Uint32Array(mask.data.buffer);
    const t = time * 0.34;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const dy = (v - focus.y / height) * 3;
      for (let i = 0; i <= cols; i++) {
        const u = i / cols;
        const dx = (u - focus.x / width) * 4.8;
        const lift = focus.strength * Math.max(0, 1 - dx * dx - dy * dy) ** 2;
        const x = u * 1.6 + 0.09 * Math.sin(v * 6.2 + u * 4 + t) + 0.026 * Math.cos(v * 13 + t);
        const y = v + 0.065 * Math.cos(u * 7.3 - v * 3.8 - t) + 0.023 * Math.sin(u * 24 + v * 3);
        const ridge = y + x * 0.45 - 0.9 - 0.12 * Math.cos(5.1 * x + t);
        const p = j * (cols + 1) + i;
        warp[p] = 0.45 * Math.sin(2.1 * x + y * 4.3 + t * 1.15) + 0.5 * Math.cos(5.5 * y - 2.8 * x - t);
        field[p] = density * (14 * Math.exp(-ridge * ridge * 19) + 5.2 * Math.sin(x * 5 + t) +
          3 * Math.cos(y * 7.5 - t) + 1.7 * Math.sin(9 * x - 5 * y) + 10 * lift);
      }
    }

    // Convert elevation differences to screen distance so even steep slopes keep fine, continuous lines.
    const sx = cols / w, sy = rows / h;
    const elevation = 8.6 / density;
    for (let y = 0, p = 0; y < h; y++) {
      const row = Math.floor((y + 0.5) * sy);
      const fy = (y + 0.5) * sy - row;
      let x = 0;
      for (let col = 0; col < cols; col++) {
        const i = row * (cols + 1) + col;
        const a = field[i], b = field[i + 1];
        const rise = field[i + cols + 1] - a;
        const delta = field[i + cols + 2] - b - rise;
        const step = b - a + delta * fy;
        const dx = step * sx;
        const low = warp[i] + fy * (warp[i + cols + 1] - warp[i]);
        const across = warp[i + 1] + fy * (warp[i + cols + 2] - warp[i + 1]) - low;
        const end = Math.round((col + 1) / sx);
        for (; x < end; x++, p++) {
          const fx = (x + 0.5) * sx - col;
          const z = a + rise * fy + step * fx;
          const level = Math.round(z);
          const dy = (rise + delta * fx) * sy;
          const slope = Math.sqrt(dx * dx + dy * dy) + 0.00001;
          const distance = Math.abs(z - level);
          const flow = low + across * fx;
          // Vary the size and position of grains across each contour. Keep major
          // isolines readable even where the intermediate ones dissolve.
          const path = 0.61 * (z / density) + flow * 2.63;
          const shoulder = Math.abs(path * 0.17 - Math.round(path * 0.17));
          const opening = Math.max(0, 1 - shoulder * 5.53);
          let inkLevel = 53 + level * elevation;
          if (opening > 0) {
            const px = x / pitch + flow * 5.85 + z * 0.13 + y * (0.25 / pitch);
            const py = y / pitch - flow * 4.41 + z * 0.16;
            const du = px - Math.round(px), dv = py - Math.round(py);
            const coverage = Math.min(1, Math.max(0, 0.5 + (0.44 * opening - Math.sqrt(du * du + dv * dv)) * pitch));
            inkLevel += (inkLevel > 136 ? -142 : 84) * coverage * Math.min(1, opening * 3);
          }
          const heightIndex = Math.min(255, Math.max(0, inkLevel)) | 0;
          let edgeIndex = 0;
          if (distance <= (0.54 + 0.57 * scale) * slope) {
            const major = level % 5 === 0;
            const weight = (major ? 0.57 : 0.36) * scale;
            const shade = 0.752 + 0.17 * (dx + dy) / slope;
            const coverage = Math.min(1, Math.max(0, 0.54 + weight - distance / slope));
            edgeIndex = Math.round(coverage * (major ? 60 : 46) * shade * (1 - (major ? 0.22 : 0.92) * opening));
          }
          pixels[p] = palette[edgeIndex * 256 + heightIndex];
        }
      }
    }
  };
}
