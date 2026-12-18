// Serveur statique local pour le tournage : l'appli Angular (avec repli SPA), la page de mise en scène (/__stage/)
// et la documentation Swagger relayée depuis l'API (/api/docs), pour qu'elle s'affiche dans l'iframe.
// Usage : node serve.mjs <build Angular> <dossier stage> [port]
import { createServer, request } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const APP = process.argv[2];
const STAGE = process.argv[3];
const PORT = Number(process.argv[4] ?? 8092);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4',
};

async function send(res, file) {
  const body = await readFile(file);
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(body);
}

createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  // /api/docs : relayé depuis l'API, pour que la documentation Swagger s'affiche dans l'iframe (même origine).
  if (path.startsWith('/api/docs')) {
    const up = request({ host: 'localhost', port: 3000, path: req.url, method: req.method, headers: { ...req.headers, host: 'localhost:3000' } }, (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(res);
    });
    up.on('error', () => { res.writeHead(502); res.end('API injoignable'); });
    return req.pipe(up);
  }
  try {
    if (path.startsWith('/__stage/')) return await send(res, join(STAGE, path.slice('/__stage/'.length) || 'index.html'));
    const file = join(APP, path);
    if (file.startsWith(APP) && (await stat(file).catch(() => null))?.isFile()) return await send(res, file);
    return await send(res, join(APP, 'index.html'));
  } catch {
    res.writeHead(404);
    res.end('introuvable');
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
