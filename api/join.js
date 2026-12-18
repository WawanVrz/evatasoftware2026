import { put, saveToken, rid, clip, send, readBody } from '../lib/store.js';

// POST /api/join {kode, panggilan, masuk, kadiv} -> {pid, token}
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Pakai POST' });
  const b = await readBody(req);
  const kode = process.env.KODE_ACARA || '';
  if (kode && clip(b.kode, 40).toLowerCase() !== kode.toLowerCase()) return send(res, 403, { error: 'Kode acara salah. Tanya fasilitator.' });
  const panggilan = clip(b.panggilan, 24);
  const masuk = clip(b.masuk, 7);
  if (!panggilan || !/^\d{4}-\d{2}$/.test(masuk)) return send(res, 400, { error: 'Isi nama panggilan dan bulan mulai kerja.' });
  const pid = rid(10), token = rid(32);
  await saveToken(token, pid);
  await put({ ['p:' + pid]: { panggilan, masuk, kadiv: !!b.kadiv } });
  send(res, 200, { pid, token });
}
