// Server lokal buat nyoba tanpa Vercel: node scripts/dev.mjs  -> http://localhost:3000
// Data disimpan di memori (hilang kalau server dimatikan). PIN fasilitator: 1234.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const routes = {};
for (const n of ['state', 'join', 'act', 'admin']) routes['/api/' + n] = (await import(path.join(root, 'api', n + '.js'))).default;
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (routes[u.pathname]) {
    let raw = ''; for await (const c of req) raw += c;
    req.query = Object.fromEntries(u.searchParams);
    try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = {}; }
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
    return routes[u.pathname](req, res);
  }
  if (u.pathname === '/' || u.pathname === '/index.html') {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return res.end(await readFile(path.join(root, 'index.html')));
  }
  res.statusCode = 404; res.end('not found');
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
