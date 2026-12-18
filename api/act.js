import { put, del, getField, tokenOwner, rid, clip, send, readBody } from '../lib/store.js';

// POST /api/act {type, ...}  — kiriman peserta, butuh header x-token
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Pakai POST' });
  const pid = await tokenOwner(req.headers['x-token']);
  if (!pid) return send(res, 401, { error: 'Sesi kamu habis. Daftar ulang ya.' });
  const b = await readBody(req);
  const ctl = (await getField('ctl')) || {};
  const fase = (ctl.fase || {});
  try {
    switch (b.type) {
      case 'profil': {
        const panggilan = clip(b.panggilan, 24), masuk = clip(b.masuk, 7);
        if (!panggilan || !/^\d{4}-\d{2}$/.test(masuk)) return send(res, 400, { error: 'Isi nama panggilan dan bulan mulai kerja.' });
        await put({ ['p:' + pid]: { panggilan, masuk, kadiv: !!b.kadiv } }); break;
      }
      case 'setuju': await put({ ['ok:' + pid]: 1 }); break;
      case 'kata': { const k = clip(String(b.kata || '').split(/\s+/)[0], 20); if (!k) return send(res, 400, { error: 'Kosong' }); await put({ ['kata:' + pid]: { kata: k } }); break; }
      case 'momen': {
        const bulan = Math.round(Number(b.bulan)); const w = ['h', 'm', 'k'].includes(b.w) ? b.w : null;
        const teks = clip(String(b.teks || '').split(/\s+/).slice(0, 6).join(' '), 48);
        if (!w || !(bulan >= 1 && bulan <= 12) || !teks) return send(res, 400, { error: 'Isi warna, bulan, dan kejadiannya.' });
        await put({ ['mo:' + rid()]: { bulan, w, teks, o: pid } }); break;
      }
      case 'hapusMomen': {
        const f = 'mo:' + clip(b.id, 20); const m = await getField(f);
        if (!m || m.o !== pid) return send(res, 403, { error: 'Bukan momen kamu.' });
        await del(f); break;
      }
      case 'refleksi': { const q = Number(b.q); const teks = clip(b.teks, 280); if (![0, 1, 2].includes(q) || !teks) return send(res, 400, { error: 'Kosong' }); await put({ ['rf:' + rid()]: { q, teks } }); break; }
      case 'usulan': { const teks = clip(b.teks, 80); if (!teks) return send(res, 400, { error: 'Kosong' }); await put({ ['us:' + rid()]: { teks } }); break; }
      case 'sebab': { const no = Number(ctl.s3aNo); const teks = clip(b.teks, 120); if (!no || !teks) return send(res, 400, { error: 'Fasilitator belum milih masalahnya.' }); await put({ ['sb:' + rid()]: { no, teks, pilih: false } }); break; }
      case 'ide': { const teks = clip(b.teks, 120); if (!teks) return send(res, 400, { error: 'Kosong' }); await put({ ['id:' + rid()]: { no: Number(ctl.s3aNo) || 0, teks } }); break; }
      case 'suara': { const kat = ['diri', 'tim', 'pendam'].includes(b.kat) ? b.kat : 'pendam'; const teks = clip(b.teks, 400); if (!teks) return send(res, 400, { error: 'Kosong' }); await put({ ['su:' + rid()]: { kat, teks, o: pid } }); break; }
      case 'kartu': {
        const to = clip(b.to, 20).replace(/[^a-z0-9]/gi, ''); const hargai = clip(b.hargai, 300), saran = clip(b.saran, 300);
        if (!to || to === pid || !(await getField('p:' + to))) return send(res, 400, { error: 'Pilih rekan yang mau dikasih kartu.' });
        if (!hargai || !saran) return send(res, 400, { error: 'Dua bagian kartu wajib diisi.' });
        await put({ ['kr:' + pid + '_' + to]: { from: pid, to, hargai, saran, nama: !!b.nama } }); break;
      }
      case 'vote': {
        if (fase.s3a !== 'voting') return send(res, 409, { error: 'Voting belum dibuka atau sudah ditutup.' });
        const p = {}; let used = 0;
        for (const [no, c] of Object.entries(b.p || {})) {
          const n = Math.round(Number(c)); const k = Number(no);
          if (!(k >= 1 && k <= 40) || !(n >= 0 && n <= 2)) return send(res, 400, { error: 'Maksimal 2 stiker per masalah.' });
          if (n) { p[k] = n; used += n; }
        }
        if (used > 5) return send(res, 400, { error: 'Maksimal 5 stiker.' });
        await put({ ['v:' + pid]: { p } }); break;
      }
      default: return send(res, 400, { error: 'Aksi tidak dikenal' });
    }
    send(res, 200, { ok: true });
  } catch (e) { send(res, 500, { error: 'Gagal menyimpan. Coba lagi.' }); }
}
