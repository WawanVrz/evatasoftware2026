// Penyimpanan: Upstash Redis (dari Vercel Marketplace) kalau env-nya ada,
// kalau tidak ada (tes lokal) pakai memori.
import { Redis } from '@upstash/redis';

const D = 'ev:data';   // hash: semua data acara
const V = 'ev:ver';    // angka versi, naik tiap ada perubahan
const T = 'ev:tok';    // hash: token -> id peserta (tidak pernah dikirim ke browser)

let client = null;

function memRedis() {
  const m = new Map();
  const h = k => { if (!m.has(k)) m.set(k, new Map()); return m.get(k); };
  const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  return {
    async get(k) { return m.has(k) ? clone(m.get(k)) : null; },
    async incr(k) { const v = (m.get(k) || 0) + 1; m.set(k, v); return v; },
    async hgetall(k) { const x = h(k); if (!x.size) return null; return Object.fromEntries([...x].map(([a, b]) => [a, clone(b)])); },
    async hget(k, f) { return clone(h(k).get(f)); },
    async hset(k, obj) { for (const [a, b] of Object.entries(obj)) h(k).set(a, clone(b)); return 1; },
    async hdel(k, ...fs) { fs.forEach(f => h(k).delete(f)); return fs.length; },
  };
}

export function db() {
  if (client) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  client = url && token ? new Redis({ url, token }) : memRedis();
  return client;
}

export const usingMemory = () => !(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL);

export async function version() { return Number((await db().get(V)) || 0); }
export async function all() { return (await db().hgetall(D)) || {}; }
export async function getField(f) { return db().hget(D, f); }
export async function put(fields) { await db().hset(D, fields); return db().incr(V); }
export async function del(...fs) { if (fs.length) await db().hdel(D, ...fs); return db().incr(V); }
export async function tokenOwner(tok) { if (!tok || typeof tok !== 'string' || tok.length > 80) return null; return db().hget(T, tok); }
export async function saveToken(tok, pid) { return db().hset(T, { [tok]: pid }); }

export function rid(n = 12) {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  const b = crypto.getRandomValues(new Uint8Array(n));
  for (const x of b) s += a[x % a.length];
  return s;
}

export const isAdmin = req => {
  const pin = process.env.ADMIN_PIN || (usingMemory() ? '1234' : '');
  const got = req.headers['x-pin'];
  return !!pin && typeof got === 'string' && got === pin;
};

export const clip = (v, n) => String(v ?? '').trim().slice(0, n);

export function send(res, code, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(code).json(body);
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
