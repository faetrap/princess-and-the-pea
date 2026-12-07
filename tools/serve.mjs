// Tiny static file server for local development: `node tools/serve.mjs [port]`.
// (Python's http.server can stall for a long time on a reverse-DNS lookup at startup.)
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.argv[2]) || 5173;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.md': 'text/plain; charset=utf-8', '.ico': 'image/x-icon', '.webp': 'image/webp',
};

createServer(async (req, res) => {
  // Dev-only: POST a PNG to /__snap?name=foo to save it as .snapshots/foo.png (for checking the canvas).
  if (req.method === 'POST' && req.url.startsWith('/__snap')) {
    const name = (new URL(req.url, 'http://x').searchParams.get('name') || 'snap').replace(/[^\w-]/g, '');
    const chunks = [];
    for await (const c of req) chunks.push(c);
    await mkdir(join(ROOT, '.snapshots'), { recursive: true });
    await writeFile(join(ROOT, '.snapshots', `${name}.png`), Buffer.concat(chunks));
    res.writeHead(204).end();
    return;
  }
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) throw Object.assign(new Error('forbidden'), { code: 'EACCES' });
    if ((await stat(file)).isDirectory()) throw Object.assign(new Error('dir'), { code: 'ENOENT' });
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch (err) {
    res.writeHead(err.code === 'EACCES' ? 403 : 404, { 'Content-Type': 'text/plain' });
    res.end(err.code === 'EACCES' ? 'Forbidden' : 'Not found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Serving ${ROOT} at http://localhost:${PORT}`));
