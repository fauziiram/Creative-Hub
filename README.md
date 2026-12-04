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

## Dari rekaman ke video (`hub`)

Setiap video adalah satu folder di `konten/video/`. `<video>` boleh id lengkap atau potongan uniknya.

```console
npm run hub -- cek redis           # periksa storyboard dengan aturan PRD
npm run hub -- still redis         # satu gambar per scene ke 05-render/still/
npm run hub -- studio redis        # buka video ini di Studio (dengan audionya)
npm run hub -- suara redis         # rekaman di 04-suara/ → transkrip.json + laporan.md
npm run hub -- render redis        # MP4 ke 05-render/, kenyaringan -14 LUFS
```

`hub suara`:

1. Ambil rekaman terbaru di `04-suara/` (wav, mp3, m4a, flac, ogg, opus, webm), atau path yang kamu sebut.
2. Potong hening awal dan akhir, buat `narasi.wav` (48 kHz) dan salinan 16 kHz untuk Whisper.
3. Transkripsi dengan whisper.cpp. Pemakaian pertama mengunduh whisper.cpp dan model ke `data/whisper/`
   (model `medium` sekitar 1,5 GB). Glosarium seri dipakai sebagai prompt. Hasil disimpan di cache,
   jadi rekaman yang sama tidak ditranskripsi ulang.
4. Selaraskan dengan naskah terkunci: teks selalu dari naskah, waktu dari rekaman. Kata yang tidak terdengar
   diberi waktu interpolasi. Kecocokan di bawah 80% ditolak (`--paksa` untuk tetap menyimpan).

Pilih model dengan `--model small|medium|large-v3-turbo`. Tanpa rekaman, `cek`, `still`, `studio`, dan
`render` memakai waktu perkiraan dari kecepatan bicara seri.

ffmpeg tidak perlu dipasang: `hub` memakai ffmpeg bawaan Remotion. Variabel opsional: `CH_FFMPEG`,
`CH_WHISPER_MODEL`, `CH_WHISPER_VERSI` (bawaan 1.7.6), `CH_KONTEN`.
