import { readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

/**
 * A minimal static server for the production build, for tests that need control the
 * Vite preview server does not give: switching releases mid-test, and gzip like
 * GitHub Pages. Unknown paths fall back to index.html, like 404.html on Pages.
 */
const DIST = resolve('dist');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg']);

export interface StaticServer {
  url: string;
  /** Rewrites a response body, for example to simulate a new release. */
  transform: (path: string, body: Buffer) => Buffer;
  close: () => Promise<void>;
}

export function startStaticServer(port: number): Promise<StaticServer> {
  const handle: StaticServer = {
    url: `http://localhost:${port}`,
    transform: (_path, body) => body,
    close: () => Promise.resolve(),
  };

  const server: Server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', handle.url).pathname;
    let file = normalize(join(DIST, decodeURIComponent(path)));
    if (!file.startsWith(DIST)) {
      res.writeHead(403).end();
      return;
    }
    try {
      if (!statSync(file).isFile()) throw new Error('not a file');
    } catch {
      file = join(DIST, 'index.html');
    }
    let body = handle.transform(path, readFileSync(file));
    const headers: Record<string, string> = {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
    };
    if (COMPRESSIBLE.has(extname(file)) && /\bgzip\b/.test(String(req.headers['accept-encoding']))) {
      body = gzipSync(body);
      headers['Content-Encoding'] = 'gzip';
    }
    res.writeHead(200, headers);
    res.end(body);
  });

  handle.close = () => new Promise((done) => server.close(() => done()));
  return new Promise((done) => server.listen(port, () => done(handle)));
}
