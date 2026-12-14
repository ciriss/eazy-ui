/**
 * Minimal production-build static server for the visual verifier.
 *
 * The verifier must not depend on `vite preview` (or a dev server), so it serves
 * `dist/` itself with node:http. Responsibilities:
 *   - correct MIME types for every artifact a Vite build emits,
 *   - path containment (no traversal outside the dist root),
 *   - SPA fallback to index.html for extensionless routes,
 *   - 404 (never an HTML fallback) for missing hashed asset paths.
 *
 * A random free port is used so parallel verification runs never collide.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const MIME_TYPES = new Map(
  Object.entries({
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.eot': 'application/vnd.ms-fontobject',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.wasm': 'application/wasm',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.webmanifest': 'application/manifest+json',
  }),
);

const DEFAULT_MIME = 'application/octet-stream';

/** True when `target` is the root itself or lexically inside it. */
export function isInsideRoot(root, target) {
  return target === root || target.startsWith(`${root}${path.sep}`);
}

function send(res, status, body, extraHeaders = {}) {
  const payload = Buffer.from(body, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': payload.byteLength,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(payload);
}

function serveFile(req, res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES.get(ext) ?? DEFAULT_MIME;
  let stats;
  try {
    stats = fs.statSync(filePath);
  } catch {
    send(res, 404, `Not found: ${path.basename(filePath)}`);
    return;
  }
  if (!stats.isFile()) {
    send(res, 404, `Not found: ${path.basename(filePath)}`);
    return;
  }
  // Browsers need byte ranges to seek within a media resource, even when fully buffered.
  const media = /^(audio|video)\//.test(contentType);
  const range = media && req.method === 'GET'
    ? /^bytes=(\d*)-(\d*)$/i.exec(req.headers.range ?? '')
    : null;
  let slice;
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, stats.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), stats.size - 1) : stats.size - 1;
    if (start > end) {
      send(res, 416, 'Range not satisfiable', { 'Content-Range': `bytes */${stats.size}` });
      return;
    }
    slice = { start, end };
  }
  res.writeHead(slice ? 206 : 200, {
    'Content-Type': contentType,
    'Content-Length': slice ? slice.end - slice.start + 1 : stats.size,
    ...(media ? { 'Accept-Ranges': 'bytes' } : {}),
    ...(slice ? { 'Content-Range': `bytes ${slice.start}-${slice.end}/${stats.size}` } : {}),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...(ext === '.html' ? { 'X-Robots-Tag': 'noindex' } : {}),
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath, slice).pipe(res);
}

/**
 * @param {{ rootDir: string, host?: string }} options
 * @returns {Promise<{ origin: string, port: number, close: () => Promise<void> }>}
 */
export async function createStaticServer({ rootDir, host = '127.0.0.1' }) {
  const root = path.resolve(rootDir);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`Static server root does not exist: ${root}`);
  }
  const indexPath = path.join(root, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`Static server root has no index.html: ${root}`);
  }

  const server = http.createServer((req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        send(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
        return;
      }

      const requestUrl = req.url ?? '/';
      let pathname;
      try {
        // URL normalises literal dot segments; percent-encoded separators survive
        // until decodeURIComponent, which is where traversal has to be caught.
        pathname = decodeURIComponent(new URL(requestUrl, 'http://127.0.0.1').pathname);
      } catch {
        send(res, 400, 'Bad request');
        return;
      }
      if (pathname.includes('\0')) {
        send(res, 400, 'Bad request');
        return;
      }

      const relativePath = pathname.replace(/^\/+/, '');
      let targetPath = path.resolve(root, relativePath);
      if (!isInsideRoot(root, targetPath)) {
        send(res, 403, 'Forbidden');
        return;
      }

      if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
        targetPath = path.join(targetPath, 'index.html');
      }

      if (fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
        serveFile(req, res, targetPath);
        return;
      }

      // A missing file with an extension is a real 404, never an HTML fallback:
      // an HTML SPA fallback served as a .js/.mp4 would hide broken asset paths.
      if (path.extname(pathname)) {
        send(res, 404, `Not found: ${pathname}`);
        return;
      }

      // SPA fallback for hash routes that arrive as pathnames.
      serveFile(req, res, indexPath);
    } catch (error) {
      send(res, 500, `Static server error: ${error instanceof Error ? error.message : String(error)}`);
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, host, () => {
      server.off('error', reject);
      resolve();
    });
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Static server did not expose a TCP port');
  }
  const port = address.port;

  return {
    origin: `http://${host}:${port}`,
    port,
    close: async () => {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
