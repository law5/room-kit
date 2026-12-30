// 手元で見るための小さなサーバー。npm start → http://localhost:8080/?room=studio
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +(process.env.PORT ?? 8080), type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.json': 'application/json; charset=utf-8' };
http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400).end(); return; }
  const f = path.join(root, p === '/' ? 'index.html' : p); if (!f.startsWith(root + path.sep) || !type[path.extname(f)]) { r.writeHead(404).end(); return; }
  fs.readFile(f, (e, b) => e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': type[path.extname(f)], 'cache-control': 'no-cache' }).end(b));
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/ をブラウザで開いてください`));
