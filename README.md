# Creative Hub

Platform pribadi untuk membuat video animasi 2D, terutama konten teknologi, dari ide sampai MP4.
Spesifikasi lengkap ada di [PRD.md](PRD.md).

## Struktur

```
Creative Hub/
├─ PRD.md            spesifikasi produk
├─ core/             @creative-hub/core: skema data, aturan, tema, library, logika waktu dan caption
├─ remotion/         @creative-hub/remotion: renderer (template, karakter, ikon, latar)
├─ konten/           satu folder per seri dan per video (sumber kebenaran)
├─ lembar-tema/      gambar tinjauan setiap tema
└─ data/             indeks dan antrean job (dibuat otomatis, tidak masuk git)
```

`studio/` (aplikasi web) menyusul di M5.

## Mulai

Butuh Node 20.19+ atau 22.13+.

```console
npm i              # sekali, dari folder ini (bukan dari remotion/)
npm run dev        # buka Remotion Studio
npm run cek        # typecheck, uji core, lint renderer
npm run render     # render contoh 9:16 ke remotion/out/
npm run contoh     # buat ulang data video contoh
```

Salin `env.contoh` menjadi `.env` saat mulai memakai skill AI (M3).
