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

## Dari ide ke storyboard (skill AI)

Salin `env.contoh` menjadi `.env`, isi kunci dan base URL OpenCode Go serta nama model. Lalu:

```console
npm run hub -- baru "Kenapa index database bikin query cepat" --seri system-design-santai --format 9:16 --durasi 60
npm run hub -- alur index          # 02-naskah/alur.json, tinjau dan edit
npm run hub -- naskah index        # 02-naskah/naskah.md + catatan-naskah.md (klaim yang perlu dicek)
npm run hub -- revisi index 2 "lebih singkat, tambah analogi rak buku"
npm run hub -- kunci index         # naskah dikunci, siap direkam
npm run hub -- storyboard index    # 03-storyboard/storyboard.json
npm run hub -- aset index          # data kode, terminal, diagram, compare, … per scene
npm run hub -- still index         # tinjau, lalu rekam dan jalankan hub suara
```

Setiap jawaban AI divalidasi skema dan aturan PRD; kalau melanggar, kesalahannya dikirim balik dan AI
mencoba lagi (maksimal 3 kali). Kode diperiksa parser (JSON, JS/TS, Python) lalu diberi warna. Terminal
selalu berstatus "perlu cek". Semua file bisa kamu edit tangan di antara tahap. Hasil AI disimpan di cache
`data/llm-cache/` (pakai `--ulang` untuk meminta jawaban baru), dan setiap panggilan dicatat di
`data/llm-log.jsonl` (`npm run hub -- biaya`).
