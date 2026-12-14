import { createTerrain, type TerrainFrame, type TerrainSize } from './terrain';

let project: ReturnType<typeof createTerrain>;

self.onmessage = ({ data }: MessageEvent<TerrainSize | TerrainFrame>) => {
  if ('palette' in data) {
    project = createTerrain(data);
    return;
  }
  project(data);
  self.postMessage(data.mask, { transfer: [data.mask.data.buffer] });
};
