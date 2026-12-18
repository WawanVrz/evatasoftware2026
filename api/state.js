import { version, all, tokenOwner, isAdmin, send, usingMemory } from '../lib/store.js';

// GET /api/state?v=<versi terakhir>
// Kalau tidak ada perubahan, cuma balas {same:true}. Satu kali baca Redis.
export default async function handler(req, res) {
  try {
    const known = Number(req.query.v || 0);
    const v = await version();
    const now = Date.now();
    if (known && known === v) return send(res, 200, { same: true, v, now });

    const pid = await tokenOwner(req.headers['x-token']);
    const admin = isAdmin(req);
    const d = await all();
    // Catatan 3B dan kursi dengar cuma buat fasilitator dan kepala divisi
    const priv = admin || !!(pid && d['p:' + pid] && d['p:' + pid].kadiv);
    const out = {
      v, now, admin, priv, me: pid || null, mem: usingMemory(),
      ctl: d.ctl || {}, peserta: {}, setujuN: 0, setujuMe: false,
      kata: [], momen: [], refleksi: [], usulan: [], sebab: [], ide: [], suara: [], tally: [], kandidat: {}, kartuMasuk: [], kartuKirim: {}, kartuN: 0,
      vote: { totals: {}, voters: 0, done: 0, mine: {} },
    };
    for (const [k, val] of Object.entries(d)) {
      const i = k.indexOf(':');
      if (i < 0) continue;
      const t = k.slice(0, i), id = k.slice(i + 1);
      switch (t) {
        case 'p': out.peserta[id] = { panggilan: val.panggilan, masuk: val.masuk, kadiv: !!val.kadiv }; break;
        case 'ok': out.setujuN++; if (id === pid) out.setujuMe = true; break;
        case 'kata': out.kata.push({ kata: val.kata, mine: id === pid }); break;
        case 'mo': out.momen.push({ id, bulan: val.bulan, w: val.w, teks: val.teks, mine: val.o === pid }); break;
        case 'rf': if (priv || ((out.ctl.fase || {}).s1 === 'refleksi' && out.ctl.sesi === 's1')) out.refleksi.push({ q: val.q, teks: val.teks }); break;
        case 'us': out.usulan.push({ id, teks: val.teks }); break;
        case 'sb': out.sebab.push({ id, no: val.no, teks: val.teks, pilih: !!val.pilih }); break;
        case 'id': out.ide.push({ id, no: val.no, teks: val.teks }); break;
        case 'su': if (priv) out.suara.push({ kat: val.kat, teks: val.teks, mine: val.o === pid }); else out.suara.push({ kat: val.kat, mine: val.o === pid }); break;
        case 'ta': if (priv) out.tally.push({ id, kat: val.kat, teks: val.teks, n: val.n || 0 }); break;
        case 'kr': {
          out.kartuN++;
          // Isi kartu cuma dikirim ke penerima dan penulisnya sendiri
          if (pid && val.to === pid) out.kartuMasuk.push({ id, hargai: val.hargai, saran: val.saran, dari: val.nama && d['p:' + val.from] ? d['p:' + val.from].panggilan : null });
          if (pid && val.from === pid) out.kartuKirim[val.to] = { hargai: val.hargai, saran: val.saran, nama: !!val.nama };
          break;
        }
        case 'kk': if (priv) out.kandidat[id] = val; break;
        case 'v': {
          const p = val.p || {};
          let used = 0;
          for (const [no, c] of Object.entries(p)) { const n = Number(c) || 0; used += n; out.vote.totals[no] = (out.vote.totals[no] || 0) + n; }
          if (used > 0) out.vote.voters++;
          if (used >= 5) out.vote.done++;
          if (id === pid) out.vote.mine = p;
          break;
        }
      }
    }
    // Hasil voting baru dibuka kalau fasilitator sudah pindah ke tahap "hasil" atau setelahnya
    const f = (out.ctl.fase || {}).s3a;
    if (!admin && f !== 'hasil' && f !== 'sebab') out.vote.totals = {};
    send(res, 200, out);
  } catch (e) {
    send(res, 500, { error: 'Server gagal membaca data. Cek koneksi database di Vercel.' });
  }
}
