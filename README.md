# App evaluasi villa (Vercel + Upstash Redis)

Peserta buka link di HP, daftar pakai **kode acara**, lalu ngirim isian sesi.
Fasilitator masuk pakai **PIN** dan ngatur sesi, tahap, timer, dan giliran dari HP/laptop.
Layar TV dan laporan update sendiri tiap 2 detik.

## Isi project

```
index.html        halaman app (HP, Layar TV, Laporan)
api/state.js      GET  data terbaru (cuma 1 baca Redis kalau gak ada perubahan)
api/join.js       POST daftar peserta -> token
api/act.js        POST kiriman peserta (kata, momen, voting, penyebab, dll.)
api/admin.js      POST kontrol fasilitator (butuh PIN)
lib/store.js      koneksi Upstash Redis (tanpa env: pakai memori, buat tes lokal)
scripts/dev.mjs   server lokal buat nyoba: node scripts/dev.mjs
```

## Deploy (±10 menit)

Butuh Node.js 20+ di laptop.

```bash
npm i -g vercel                 # sekali aja
cd evaluasi-villa
npm install
vercel login
vercel link                     # bikin project baru, framework: Other
vercel install upstash          # pilih Upstash for Redis, plan Free; env-nya otomatis tersambung
vercel env add ADMIN_PIN production     # PIN fasilitator, misal 6 angka
vercel env add KODE_ACARA production    # kode buat peserta, misal villa2026
vercel --prod
```

Kalau `vercel install upstash` gak jalan, lewat dashboard: buka project di vercel.com
→ **Storage** → **Create Database** → **Upstash for Redis** (Free) → **Connect** ke project ini,
lalu `vercel --prod` lagi. Kode ini membaca `KV_REST_API_URL`/`KV_REST_API_TOKEN`
atau `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`, mana pun yang diisi Vercel.

## Cek setelah deploy

1. Buka link produksi. Di bawah halaman **gak boleh** ada tulisan kuning "Mode tes". Kalau ada, Redis belum tersambung.
2. Ketuk **Masuk sebagai fasilitator**, isi PIN. Panel kuning "Kontrol fasilitator" muncul.
3. Dari HP lain, daftar pakai kode acara. Ganti sesi dari panel fasilitator: HP itu harus ikut pindah dalam 2 detik.
4. Buka tab **Layar TV** di laptop yang tersambung ke TV.

## Catatan

- Satu HP = satu peserta. "Keluar dari HP ini" bikin peserta daftar ulang sebagai orang baru. Kalau dobel, fasilitator bisa hapus di panel → "Peserta terdaftar".
- Isian dikirim tanpa nama: server menyimpan pemilik momen dan catatan tertulis cuma buat tombol "hapus" dan hitungan "kamu sudah kirim", tidak pernah dikirim ke browser lain. Orang yang punya akses ke database Upstash tetap bisa melihatnya.
- Tab Laporan cuma muncul buat fasilitator (PIN) dan peserta yang terdaftar sebagai kepala divisi.
- Catatan notulen dan catatan tertulis Sesi 3B + kursi dengar cuma dikirim ke fasilitator (PIN) dan peserta yang terdaftar sebagai kepala divisi.
- Hasil voting baru dikirim ke HP peserta setelah fasilitator pindah ke tahap "Hasil".
- Kartu rekan (Sesi 2): peserta pilih rekan, tulis, kirim. Isi kartu cuma dikirim server ke penerima dan penulisnya; fasilitator dan kepala divisi tidak bisa membaca kartu orang lain. Kartu masuk cuma tampil selama Sesi 2 aktif.
- Pemakaian Redis: tiap HP 1 perintah per 2 detik saat gak ada perubahan. 20 HP × 5 jam ≈ 180 ribu perintah, harusnya masih masuk kuota gratis Upstash (cek angkanya di dashboard Upstash). Tutup tab yang gak dipakai setelah acara.
- Hapus semua data setelah acara: hapus database dari dashboard Upstash/Vercel.

## Tes lokal

```bash
npm install
node scripts/dev.mjs     # http://localhost:3000, PIN 1234, kode acara bebas
```
