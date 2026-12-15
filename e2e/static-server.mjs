// Petit serveur statique de test : sert `dist/` sous un sous-chemin arbitraire (SPEC §7.4),
// comme un hébergement statique ou l'iframe d'un artifact. Usage : node e2e/static-server.mjs <port> <sous-chemin>
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const port = Number(process.argv[2] ?? 4174);
const base = `/${(process.argv[3] ?? 'un/sous/chemin').replace(/^\/+|\/+$/g, '')}/`;
const root = resolve(process.cwd(), 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
    return;
  }
  if (!url.pathname.startsWith(base)) {
    res.writeHead(404).end('hors du sous-chemin');
    return;
  }
  const rel = normalize(decodeURIComponent(url.pathname.slice(base.length)) || 'index.html');
  const file = join(root, rel);
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404).end('introuvable');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`dist/ servi sur http://localhost:${port}${base}`));
