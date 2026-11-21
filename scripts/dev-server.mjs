import { loadServerEnv } from './server-env.mjs';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { localDatabase } from './local-db.mjs';
await mkdir('.local', { recursive: true });
await build({
  entryPoints: ['server/worker.ts'],
  outfile: '.local/worker.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
});
const { default: worker } = await import('../.local/worker.mjs');
const vars = loadServerEnv();
const remote =
  !!vars.DATABASE_URL &&
  !/YOUR_PASSWORD|PROJECT_REF|YOUR_HOST/.test(vars.DATABASE_URL);
const DB = remote ? undefined : localDatabase('.local/hartlink.db');
if (remote && vars.DATABASE_CA_FILE)
  vars.DATABASE_CA = await readFile(vars.DATABASE_CA_FILE, 'utf8');
const root = path.resolve('dist');
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};
const ASSETS = {
  async fetch(request) {
    const pathname = decodeURIComponent(new URL(request.url).pathname);
    let filename = path.resolve(root, '.' + pathname);
    if (!filename.startsWith(root + path.sep) && filename !== root)
      return new Response('Forbidden', { status: 403 });
    let content;
    try {
      if (pathname === '/' || !path.extname(filename))
        filename = path.join(root, 'index.html');
      content = await readFile(filename);
    } catch {
      return new Response('Build the app first with npm run build.', {
        status: 404,
      });
    }
    return new Response(content, {
      headers: {
        'Content-Type':
          mime[path.extname(filename)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'Referrer-Policy': 'no-referrer',
      },
    });
  },
};
const env = {
  DB,
  ASSETS,
  ...vars,
  ...(!remote ? { DATABASE_URL: undefined } : {}),
};
const port = Number(process.env.HARTLINK_PORT ?? 8787);
const server = createServer(async (req, res) => {
  try {
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > (req.url === '/api/photos' ? 220000 : 16000)) {
        res.writeHead(413);
        res.end('Request too large');
        return;
      }
      chunks.push(chunk);
    }
    const origin = [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      `http://localhost:${port}`,
      `http://127.0.0.1:${port}`,
    ].includes(req.headers.origin)
      ? req.headers.origin
      : `http://127.0.0.1:${port}`;
    const request = new Request(origin + req.url, {
      method: req.method,
      headers: req.headers,
      body: ['GET', 'HEAD'].includes(req.method)
        ? undefined
        : Buffer.concat(chunks),
    });
    const result = await worker.fetch(request, env);
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch {
    res.writeHead(500);
    res.end('Local server error. Check the terminal.');
  }
});
server.listen(port, '127.0.0.1', () =>
  console.log(
    `Heartlink dev server: http://127.0.0.1:${port} (${remote ? 'Supabase: real shared data' : 'local demo data'}; use HTTPS on iPhone).`,
  ),
);
const timer = setInterval(
  () =>
    worker.scheduled(null, env, {
      waitUntil: (task) => {
        void task.catch(() => console.error('Local reminder check failed.'));
      },
    }),
  60000,
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    clearInterval(timer);
    server.close(() => {
      DB?.close();
      process.exit(0);
    });
  });
