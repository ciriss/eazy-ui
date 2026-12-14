import { INK, ramp } from '../artwork/optics';
import { createTerrain, type TerrainView } from '../artwork/terrain';
import { useForcedState } from '../context/ForcedStateContext';
import { SceneCanvas, type CanvasScene } from '../layout/SceneCanvas';

export interface ContourFieldProps {
  label?: string;
  paused?: boolean;
}

function terrain({ width, height, ctx, scale }: Parameters<CanvasScene>[0], spawn?: () => Worker) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const { snow, edge, frost, azure, cobalt, lapis, marine, night } = INK;
  // A small cross-section of the paper. Columns give the height, rows the
  // amount of the lit cut edge covering the pixel.
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 64;
  const ink = tile.getContext('2d')!;
  ink.fillStyle = ramp(ink, 0, 0, 255, 0, [snow, snow, snow, edge, frost, azure, cobalt, lapis, marine, night]);
  ink.fillRect(0, 0, 256, 64);
  ink.fillStyle = ramp(ink, 0, 0, 255, 0, [frost, azure, azure, cobalt, snow, snow, edge, edge, frost, azure]);
  for (let i = 1; i < 64; i++) {
    ink.globalAlpha = i / 63;
    ink.fillRect(0, i, 256, 1);
  }
  const palette = new Uint32Array(ink.getImageData(0, 0, 256, 64).data.buffer);
  const size = { width, height, scale, pixelWidth: w, pixelHeight: h, palette };
  const project = createTerrain(size);
  let mask = ctx.createImageData(w, h);
  let worker: Worker | undefined;
  let first = true;
  let busy = false;
  let latest: TerrainView | undefined;

  function dispose() {
    const active = worker;
    worker = undefined;
    if (!active) return;
    // Detach immediately. A worker still loading or painting can finish its
    // one outstanding request without touching a resized or discarded canvas.
    const stop = () => active.terminate();
    if (busy) {
      active.onmessage = stop;
      active.onerror = stop;
    } else stop();
  }

  function send(frame: TerrainView) {
    if (!worker) return;
    if (busy) {
      latest = frame;
      return;
    }
    worker.postMessage({ ...frame, mask }, [mask.data.buffer]);
    busy = true;
  }

  // Several live surfaces can share a catalog row. Draw the first frame here,
  // then lend one buffer to the worker. Never queue stale pointer positions.
  function startPreview(createWorker: () => Worker) {
    if (typeof Worker === 'undefined') return;
    try {
      worker = createWorker();
      worker.onmessage = ({ data }: MessageEvent<ImageData>) => {
        if (!worker) return;
        mask = data;
        ctx.putImageData(mask, 0, 0);
        busy = false;
        if (latest) {
          send(latest);
          latest = undefined;
        }
      };
      worker.onerror = () => {
        if (!worker) return;
        busy = false;
        dispose();
        latest = undefined;
        mask = ctx.createImageData(w, h);
      };
      worker.postMessage(size);
    } catch {
      // The embedding app can disallow workers. Keep the synchronous path.
      dispose();
    }
  }

  const draw: ReturnType<CanvasScene> = ({ time, focus, still }) => {
    // A card can mount for a single frame during a search or category change.
    if (!first && spawn && !still) {
      startPreview(spawn);
      spawn = undefined;
    }
    if (worker) {
      send({ time, focus });
    } else {
      project({ time, focus, mask });
      ctx.putImageData(mask, 0, 0);
      first = false;
    }
    return true;
  };
  draw.opaque = true;
  draw.dispose = dispose;
  return draw;
}

// Only the Studio supplies a worker. Standalone components have no bundler dependency.
export function createContourField(spawn?: () => Worker) {
  const scene: CanvasScene = surface => terrain(surface, spawn);
  return function ContourField({ label = 'Moving contour lines', paused }: ContourFieldProps) {
    const forced = useForcedState();
    return <SceneCanvas data-state={forced} paused={paused || forced === 'disabled' || forced === 'loading'}
      maxWidth={1560} scene={scene} label={label} className="aspect-[1.6] bg-[var(--bg-sunken)]" />;
  };
}

export const ContourField = createContourField();
