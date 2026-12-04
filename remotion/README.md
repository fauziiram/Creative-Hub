# Creative Hub — Renderer Video (Remotion)

Bagian renderer dari Creative Hub (lihat `../PRD.md`). Isinya komposisi Remotion, template scene, karakter, ikon, latar, dan caption. Skema data, aturan, tema, dan library id ada di `../core` (`@creative-hub/core`); renderer hanya mengimpornya.

Status: **Tahap 1** — video 9:16 dari data manual.

## Perintah

Jalankan dari folder root `Creative Hub/` (workspace npm), bukan dari sini:

```console
npm i                  # pasang dependensi semua paket
npm run dev            # buka Remotion Studio
npm run render         # render contoh 9:16 ke out/contoh-ginjal.mp4
npm run contoh         # buat ulang data contoh di src/data/
npm run cek            # typecheck, uji core, lint renderer
```

Render dengan data lain:

```console
npx remotion render Video-9x16 out/video.mp4 --props=path/ke/data.json
```

## Komposisi di Studio

| Id | Isi |
| --- | --- |
| `Video/Video-9x16` | Contoh "Ginjal rusak diam-diam", tema Merah Muda |
| `Video/Video-16x9` | Contoh "Kenapa Redis cepat?", tema Cetak Biru |
| `Video/Video-9x16-Pesan` | Contoh "Bagaimana pesan WhatsApp sampai?", template Chat dan Alur, tema Terminal Malam |
| `Video/Video-9x16-SafeZone` | Contoh 9:16 dengan penanda safe zone (merah), area konten (biru), dan area caption (hijau) |
| `Aset/Galeri-Karakter` | Semua karakter terdaftar dan ekspresinya |
| `Aset/Tema-<id>` | Lembar tema: warna, maskot, ikon, kode, terminal, caption |

## Tema dan aset bersama

Konsistensi antar video dijaga oleh **paket tema** di `core/src/tema/`. Bible seri hanya memilih satu tema (`bible.tema`); warna, font, gaya heading, tema kode, latar bawaan, dan warna maskot semuanya datang dari tema itu.

| Tema | Untuk | Latar | Maskot |
| --- | --- | --- | --- |
| `cetak-biru` | Arsitektur, system design (16:9) | grid | Kursor kuning |
| `terminal-malam` | Tips kode singkat (9:16) | titik | Kursor oranye |
| `cabang` | Git dan alur kerja tim | sirkuit | Kursor hijau |
| `log-debug` | Cerita bug dan insiden | titik | Kursor biru |
| `langit-pagi` | Sains dan topik umum | gelembung | Kursor kuning |
| `merah-muda` | Kesehatan ringan | sel darah | Ginjal |

Aset bersama yang dipakai semua tema:

- **Karakter plug-in** (`src/characters/<id>/`): Kursor (warna dari tema) dan Ginjal. Menambah karakter: buat folder, tambahkan metadatanya di `core/src/library/index.ts`, daftarkan di `characters/registry.ts`.
- **Ikon** (`src/ikon/`): 30 ikon garis orisinal untuk konten teknologi. Logo merek sengaja tidak ada.
- **Latar** (`components/Latar.tsx`): grid, titik, sirkuit, polos, gelembung, sel darah, bintik.
- **Font** (dibundel lokal, semua SIL OFL): Space Grotesk, Plus Jakarta Sans, JetBrains Mono, Fredoka, Nunito.

## Ilustrasi sesuai topik

Untuk topik spesifik (Redis, WhatsApp, Docker, dan lainnya), visual dibuat dari **template animasi topik** yang diisi data, bukan dari gambar AI:

- **Chat** (`templates/ChatScene.tsx`): ponsel generik dengan pesan yang muncul mengikuti narasi, indikator mengetik, dan status terkirim/dibaca.
- **Alur** (`templates/AlurScene.tsx`): node (ponsel, server, database, ...) dan paket data yang bergerak di antaranya tepat saat narasi menyebutnya. Mendatar di 16:9, bersusun ke bawah di 9:16.

Node dan header bisa memakai ikon library atau **logo**. Logo tidak digambar ulang: unduh logo resmi dari brand kit pemiliknya ke `public/logo/`, lalu catat berkas, sumber, dan aturannya di `core/src/logo/index.ts` (lihat `public/logo/BACA.md`). Selama berkas belum ada, video menampilkan slot bertuliskan nama produk.

Menambah tema: salin satu entri di `core/src/tema/index.ts`, ganti warnanya, tambahkan id-nya ke `TEMA_IDS`, lalu cek lembarnya di `Aset/Tema-<id>`.

## Struktur

```
src/
├─ Root.tsx              daftar komposisi
├─ Video.tsx             komposisi utama + validasi (calculateMetadata)
├─ GaleriKarakter.tsx
├─ LembarTema.tsx        lembar tinjauan satu tema
├─ fonts.ts              font dibundel lokal (OFL)
├─ ikon/                 set ikon garis orisinal
├─ lib/
│  ├─ lipsync.ts         lip-sync dari amplitudo audio, cadangan per kata
│  └─ tata-letak.ts      ukuran turunan dari rasio (tanpa posisi absolut)
├─ characters/           karakter plug-in (kursor/, ginjal/), registry.ts, Karakter.tsx (idle, kedip, lip-sync)
├─ components/           Latar, Caption, Heading, SafeZoneOverlay
├─ templates/            Title, Character, List
└─ data/                 contoh-ginjal.json, contoh-redis.json
scripts/buat-contoh.mjs  pembuat data contoh dengan waktu kata tiruan
```

## Cara kerja singkat

- **Audio adalah sumber waktu.** Scene tidak menyimpan detik. Scene menyimpan rentang kata (`kata_mulai`–`kata_selesai`), dan waktunya dihitung dari transkrip. Scene pertama mulai di 0, setiap scene berlangsung sampai kata pertama scene berikutnya.
- **Validasi sebelum render.** `calculateMetadata` mem-parse data dengan zod lalu menjalankan `periksaVideo`. Jika ada aturan kaku yang gagal (batas scene bukan titik potong, heading lebih dari 6 kata, poin list di luar rentang, ekspresi tidak ada di library, dll.), render berhenti dengan pesan yang menyebut scene dan nomor aturannya. Aturan saran hanya muncul sebagai peringatan di log.
- **Deterministik.** Semua gerak dihitung dari nomor frame. Partikel latar dan jadwal kedip memakai `random()` dengan seed tetap.
- **Audio.** Isi `transkrip.audio.berkas` dengan path relatif ke folder `public/` (misalnya `audio/v1.wav`). Jika diisi, audio diputar dan lip-sync memakai amplitudo audio. Jika `null`, lip-sync memakai waktu kata.

## Catatan untuk tahap berikutnya

- Ambang lip-sync amplitudo di `lib/lipsync.ts` perlu disetel dengan rekaman asli.
- Batas caption 9:16 diturunkan dari ~32 ke 24 karakter per baris setelah uji render, karena 32 karakter tidak muat di dalam safe zone. Jika baris tetap terlalu lebar, huruf dikecilkan otomatis sampai minimal 48 px.
- Pengelompokan caption masih greedy, jadi kadang ada halaman berisi satu kata di akhir kalimat.

## Lisensi

Semua font memakai SIL Open Font License 1.1. Karakter Kursor dan Ginjal serta set ikon dibuat khusus untuk proyek ini. Untuk sebagian entitas (perusahaan), Remotion butuh lisensi perusahaan: [baca syaratnya](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md).
