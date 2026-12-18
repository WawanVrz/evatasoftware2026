import { put, del, getField, all, isAdmin, rid, clip, send, readBody } from '../lib/store.js';

const SESI = ['s0', 's1', 's2', 's3a', 's3b', 'kd', 'tutup'];
const FASE = { s1: ['nulis', 'refleksi'], s3a: ['tambah', 'voting', 'hasil', 'sebab'] };
const KAT = ['diri', 'tim', 'pendam', 'pert', 'ubah'];

// POST /api/admin {type, ...} — khusus fasilitator, butuh header x-pin
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Pakai POST' });
  if (!isAdmin(req)) return send(res, 401, { error: 'PIN fasilitator salah.' });
  const b = await readBody(req);
  const ctl = (await getField('ctl')) || {};
  const saveCtl = patch => put({ ctl: { ...ctl, ...patch } });
  try {
    switch (b.type) {
      case 'check': break;
      case 'sesi': if (!SESI.includes(b.sesi)) return send(res, 400, { error: 'Sesi?' }); await saveCtl({ sesi: b.sesi, timer: { end: 0, dur: 0 } }); break;
      case 'fase': {
        if (!(FASE[b.sesi] || []).includes(b.fase)) return send(res, 400, { error: 'Tahap?' });
        await saveCtl({ fase: { ...(ctl.fase || {}), [b.sesi]: b.fase } }); break;
      }
      case 'timer': {
        const m = Number(b.menit);
        if (!(m > 0 && m <= 120)) await saveCtl({ timer: { end: 0, dur: 0 } });
        else await saveCtl({ timer: { end: Date.now() + m * 60000, dur: m * 60000 } });
        break;
      }
      case 's3aNo': await saveCtl({ s3aNo: Number(b.no) || 0 }); break;
      case 'tambahUsulan': {
        const f = 'us:' + clip(b.id, 20); const u = await getField(f); if (!u) break;
        const tb = [...(ctl.tambahan || [])]; const no = Math.max(14, ...tb.map(x => x.no)) + 1;
        tb.push({ no, t: clip(u.teks, 80) });
        await saveCtl({ tambahan: tb }); await del(f); break;
      }
      case 'hapusUsulan': await del('us:' + clip(b.id, 20)); break;
      case 'pilihSebab': {
        const f = 'sb:' + clip(b.id, 20); const x = await getField(f); if (!x) break;
        if (!x.pilih) {
          const d = await all();
          const n = Object.entries(d).filter(([k, v]) => k.startsWith('sb:') && v.no === x.no && v.pilih).length;
          if (n >= 3) return send(res, 409, { error: 'Maksimal 3 penyebab per masalah.' });
        }
        await put({ [f]: { ...x, pilih: !x.pilih } }); break;
      }
      case 'tallyAdd': { const kat = KAT.includes(b.kat) ? b.kat : 'diri'; const teks = clip(b.teks, 80); if (!teks) break; await put({ ['ta:' + rid()]: { kat, teks, n: 1 } }); break; }
      case 'tallyInc': {
        const f = 'ta:' + clip(b.id, 20); const t = await getField(f); if (!t) break;
        const n = Math.max(0, (t.n || 0) + (Number(b.d) > 0 ? 1 : -1));
        if (n) await put({ [f]: { ...t, n } }); else await del(f); break;
      }
      case 'giliran': {
        const s = ctl.sesi; const g = ctl.giliran || {};
        const dur = s === 'kd' ? 90000 : 300000;
        if (b.op === 'susun') {
          const d = await all();
          const ps = Object.entries(d).filter(([k, v]) => k.startsWith('p:') && !v.kadiv).map(([k, v]) => ({ id: k.slice(2), masuk: v.masuk || '' }))
            .sort((a, z) => z.masuk.localeCompare(a.masuk));
          await saveCtl({ giliran: { mode: s, order: ps.map(p => p.id), idx: 0, lewat: [], aktif: false, selesai: false, end: 0 } }); break;
        }
        if (g.mode !== s || !(g.order || []).length) return send(res, 409, { error: 'Tekan "Susun urutan" dulu.' });
        if (b.op === 'mulai') {
          let idx = g.aktif ? (g.idx || 0) + 1 : (g.idx || 0); let order = [...g.order], lewat = [...(g.lewat || [])];
          if (idx >= order.length && lewat.length) { order = order.concat(lewat); lewat = []; }
          if (idx >= order.length) await saveCtl({ giliran: { ...g, aktif: false, selesai: true, end: 0 } });
          else await saveCtl({ giliran: { ...g, order, lewat, idx, aktif: true, selesai: false, end: Date.now() + dur } });
        } else if (b.op === 'lewat' && g.aktif) {
          await saveCtl({ giliran: { ...g, lewat: [...(g.lewat || []), g.order[g.idx]], aktif: false, idx: (g.idx || 0) + 1, end: 0 } });
        } else if (b.op === 'selesai') {
          await saveCtl({ giliran: { ...g, aktif: false, selesai: true, end: 0 } });
        }
        break;
      }
      case 'ringkasan': await saveCtl({ ringkasan: clip(b.teks, 900) }); break;
      case 'kandidat': {
        const key = clip(b.key, 30).replace(/[^a-z0-9]/gi, ''); const f = ['turus', 'survei', 'bulan', 'angka', 'kendali'].includes(b.f) ? b.f : null;
        if (!key || !f) break;
        const cur = (await getField('kk:' + key)) || {};
        await put({ ['kk:' + key]: { ...cur, [f]: clip(b.val, 160) } }); break;
      }
      case 'hapusPeserta': await del('p:' + clip(b.pid, 20), 'v:' + clip(b.pid, 20), 'ok:' + clip(b.pid, 20), 'kata:' + clip(b.pid, 20)); break;
      default: return send(res, 400, { error: 'Aksi tidak dikenal' });
    }
    send(res, 200, { ok: true });
  } catch (e) { send(res, 500, { error: 'Gagal menyimpan. Coba lagi.' }); }
}
