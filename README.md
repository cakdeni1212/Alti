# Website ALTI Kabupaten Probolinggo

Website profil ALTI Kab. Probolinggo + sistem pendaftaran event/latber (transfer manual + upload bukti + verifikasi panitia).

## Fitur

- **Publik:** Beranda, Profil & Pengurus, Event (filter buka/segera/selesai), detail event, Galeri, Kontak.
- **Pendaftaran:** pilih kategori → isi data → transfer (nominal + kode unik 3 digit) → upload bukti → dapat kode registrasi.
- **Cek pendaftaran:** peserta cek status pakai kode registrasi + nomor WA.
- **Admin (`/admin`):** statistik & kuota, filter/cari peserta, lihat bukti transfer, terima/tolak, kirim WA, export CSV (buka di Excel).
- **Event (`/admin/event`):** tambah, edit, sembunyikan, atau hapus event — kategori (jarak, elevasi, cut-off, biaya, kuota, batas usia, fasilitas), rute + checkpoint, rundown, ketentuan, FAQ, poster.
- **Timing & hasil (`/admin/hasil`):** BIB otomatis (huruf depan per event, mis. B001) + QR code peserta, halaman scan petugas `/timing/<event>` (start/checkpoint/finish, jalan offline), gun start, koreksi manual, status DNF/DNS/DQ, cetak BIB, halaman hasil publik (live/official, juara per gender) dan sertifikat finisher.
- **Pengaturan (`/admin/pengaturan`):** upload beberapa foto background banner beranda (bergantian otomatis), atur kejelasan foto & jeda ganti foto.

## Jalankan di laptop

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Admin: http://localhost:3000/admin (password ada di file `.env.local`).

Tanpa Supabase, data uji coba disimpan di folder `.data/` (otomatis, tidak ikut ter-upload).

## Mengubah konten

**Event** dikelola lewat **Admin → Event** (tidak perlu edit kode).

Teks profil, rekening, pengurus, dan kontak ada di **`src/content/site.ts`**.
Baris bertanda `// CONTOH` masih data sementara.

- **Foto galeri:** taruh di `public/galeri/`, lalu daftarkan di `gallery` pada `site.ts`.
- **QRIS:** taruh gambar di `public/qris.png`, isi `payment.qrisImage: "/qris.png"`.

## Foto background

Foto bawaan `public/bromo.jpg` — "Gunung Bromo sunrise - Indonesia" oleh Thomas Fuhrmann, Wikimedia Commons, lisensi CC BY-SA 4.0 (kredit tampil di banner). Dipakai selama belum ada foto upload di Admin → Pengaturan.

## Online-kan (gratis)

1. **Supabase** — buat project di https://supabase.com → SQL Editor → jalankan isi `supabase/schema.sql`.
2. Ambil `Project URL` dan `service_role` key (Project Settings → API).
3. **Vercel** — upload project ke GitHub, import di https://vercel.com, isi Environment Variables:
   - `ADMIN_PASSWORD`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (rahasia — jangan dibagikan)
4. Deploy. Domain sendiri (mis. `altiprobolinggo.id`) bisa dipasang di Vercel → Settings → Domains.

> Mode lokal (`.data/`) **tidak** bisa dipakai di Vercel — wajib isi Supabase saat online.
