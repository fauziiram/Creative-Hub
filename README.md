# Creative Hub

Platform pribadi untuk membuat video animasi 2D, terutama konten teknologi, dari ide sampai MP4.
Spesifikasi lengkap ada di [PRD.md](PRD.md).

## Struktur

```
Creative Hub/
├─ PRD.md            spesifikasi produk
├─ core/             @creative-hub/core: skema data, aturan, tema, library, logika waktu dan caption
├─ remotion/         @creative-hub/remotion: renderer (template, karakter, ikon, latar)
├─ studio/           @creative-hub/studio: aplikasi web (server Node + React + Remotion Player)
├─ konten/           satu folder per seri dan per video (sumber kebenaran)
├─ lembar-tema/      gambar tinjauan setiap tema
└─ data/             cache LLM, log biaya, whisper, bundel render (dibuat otomatis, tidak masuk git)
```

## Mulai

Butuh Node 20.19+ atau 22.13+.

```console
npm i              # sekali, dari folder ini (bukan dari remotion/)
npm run studio     # Studio web di http://127.0.0.1:4310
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

### Suara AI (tanpa rekaman)

```console
npm run hub -- tts redis --suara nova --kecepatan 1.05   # naskah terkunci → narasi.wav + transkrip.json
```

`hub tts` (atau tab "Suara AI" di layar Suara Studio) membacakan naskah terkunci lewat API TTS gaya OpenAI
(`POST <base>/audio/speech`). Isi `TTS_BASE_URL`, `TTS_API_KEY`, `TTS_MODEL`, dan `TTS_SUARA` di `.env`;
kalau kosong, base URL dan kunci OpenCode dipakai. Hanya teks naskah yang dikirim, tidak pernah rekaman.

- Satu potong audio per kalimat, jadi waktu kalimat dan scene pasti tanpa Whisper. Waktu kata di dalam
  kalimat dibagi menurut panjang kata. Jeda 320 ms antar kalimat, 650 ms antar bagian naskah.
- Audio tiap kalimat di-cache di `data/tts-cache/` menurut suara, kecepatan, dan teksnya. Setelah revisi
  kecil, hanya kalimat yang berubah yang disintesis ulang. Pemakaian dicatat di `data/tts-log.jsonl`.
- Istilah yang salah ucap diberi cara baca di `seri.json`: `"lafal": { "SQL": "es-kyu-el" }`. Hanya teks
  yang dikirim ke TTS yang diganti; naskah, caption, dan transkrip tetap memakai tulisan aslinya.
- Rekaman sendiri dan suara AI saling menggantikan: yang terakhir diproses yang dipakai render.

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

## Gerbang dan pemeriksa kualitas (MVP: ide sampai MP4)

Empat gerbang: **alur, naskah (terkunci), storyboard, render**. Gerbang hanya bisa disetujui kalau
artefak tahapnya siap dan tidak usang. `hub` menulis ulang `README.md` setiap video setelah perintah
apa pun: status gerbang, yang perlu dikerjakan, dan perintah berikutnya.

```console
npm run hub -- seri-baru belajar-git --tema cabang --format 9:16   # seri + bible
npm run hub -- daftar                       # semua video dan langkah berikutnya
npm run hub -- status index                 # gerbang dan tindakan satu video
npm run hub -- cek-aset index               # tampilkan kode/terminal yang perlu kamu cek
npm run hub -- cek-aset index s03 s05       # tandai sudah dicek
npm run hub -- setujui index storyboard     # gerbang storyboard (aset perlu cek menghalangi)
npm run hub -- suara index                  # rekaman → waktu kalimat
npm run hub -- render index                 # render final, ditolak kalau ada aturan kaku gagal
npm run hub -- setujui index render         # setelah MP4 ditonton
```

- **Usang** dihitung dari sidik (hash) isi folder, jadi edit tangan juga terdeteksi. Mengubah aset satu
  scene hanya membuat scene itu usang; mengubah kalimat naskah membuat scene pemakainya dan rekaman usang.
  Scene yang kalimatnya berubah bisa dibuat ulang asetnya (`hub aset index --scene s04`) atau diterima apa
  adanya (`hub setujui index storyboard --terima-usang`).
- **Pemeriksa kualitas** (`hub cek`, juga otomatis sebelum render) menulis `05-render/laporan-qc.md`:
  aturan scene dan aset, gerbang, kecocokan rekaman ≥ 80%, tinjauan manual untuk konten sensitif
  (`hub baru ... --sensitif` atau kategori seri medis/hukum/keuangan, lalu `hub setujui index tinjauan`),
  logo tanpa sumber brand kit, lisensi aset, dan batas durasi platform.
- Kode yang lolos parser tetap perlu dicek, kecuali bahasanya kamu tandai aman di `seri.json`
  (`"bahasa_aman": ["json"]`). Terminal selalu perlu dicek.
- Berkas yang kamu taruh di `aset/manual/`, `aset/unduhan/`, atau `aset/ai/` didaftarkan otomatis ke
  `aset/aset.json` dengan status "perlu dilengkapi"; isi lisensinya. Aset tanpa lisensi yang dipakai scene
  menolak render final.
- Nama hasil render: `<seri>-<video>-<rasio>-v<n>.mp4`. `hub render --draf` merender pratinjau walau gerbang
  belum lengkap (hanya data rusak yang menghalangi), tanpa menyentuh gerbang render.

## Studio web

```console
npm run studio                              # dev, dengan Vite (hot reload)
npm run build -w @creative-hub/studio && npm run start -w @creative-hub/studio   # build produksi
```

Alur lengkap dari browser: beranda (video yang menunggu, seri), editor seri dan bible, ide, alur dan
naskah (revisi per bagian, kunci), storyboard (gambar tiap scene dari renderer yang sama, cek aset),
suara (unggah rekaman, gelombang dengan pita scene, laporan kecocokan), dan render (Remotion Player,
daftar siap render, draf dan final, setujui).

- Server hanya mendengar di `127.0.0.1` (port `CH_PORT`, bawaan 4310). Tidak ada login: jangan dibuka ke jaringan.
- Folder `konten/` tetap sumber kebenaran. `data/indeks.sqlite` hanya indeks (seri, video, job) yang
  dibangun ulang dari folder setiap server mulai; aman dihapus.
- Langkah panjang (skill AI, Whisper, render) masuk antrean job SQLite dan dikerjakan satu per satu.
  Progres dan log tampil di halaman; job yang gagal bisa diulang. Job yang sedang jalan saat server mati
  ditandai gagal.
- CLI `hub` dan Studio memakai pipeline yang sama (`core/src/node/pipeline.ts`), jadi keduanya bisa dipakai
  bergantian pada video yang sama.

## Bahan unggah: metadata dan thumbnail

```console
npm run hub -- metadata index               # judul, deskripsi, chapter, tag → 05-render/metadata.md
npm run hub -- thumbnail index --scene s03 --posisi 0.6   # → 05-render/thumbnail-16x9.jpg
```

- Judul, deskripsi, judul chapter, tag, dan tagar ditulis AI dari naskah terkunci. **Waktu chapter dihitung
  kode** dari scene pertama tiap bagian naskah, jadi selalu mengikuti scene. Setelah `hub suara`, waktunya
  disegarkan otomatis dari rekaman tanpa memanggil AI lagi; naskah yang berubah membuat metadata usang.
- Chapter hanya dimasukkan ke deskripsi kalau memenuhi syarat YouTube (minimal 3, masing-masing minimal
  10 detik, mulai 0:00). Video pendek biasanya tidak memenuhi, dan itu tidak apa-apa.
- `metadata.md` siap tempel; `metadata.json` boleh disunting (atau lewat Studio, layar Render).
- Thumbnail adalah satu frame scene pilihan tanpa caption, dari renderer yang sama dengan video.
  16:9 diperkecil ke 1280×720; potret ukuran penuh. Di Studio, pratinjaunya tampil langsung saat memilih scene.

## Versi rasio lain (turunan)

Storyboard dibuat untuk format yang dipilih di Ide. Versi rasio lain (misalnya 9:16 dari video 16:9) adalah
turunan: template menyusun ulang tata letaknya dari ukuran frame, tetapi setiap scene **wajib kamu lihat**
di rasio itu sebelum render final.

```console
npm run hub -- turunan index --rasio 9:16                 # status per scene dan yang belum muat
npm run hub -- still index --rasio 9:16                   # gambar tiap scene untuk direview
npm run hub -- turunan index aset s06 --rasio 9:16        # AI menyusun ulang aset untuk batas 9:16
npm run hub -- turunan index heading s09 "Tiga alasannya" --rasio 9:16
npm run hub -- turunan index setujui s01 s02 --rasio 9:16
npm run hub -- render index --rasio 9:16                  # ditolak sampai semua scene disetujui
npm run hub -- turunan index render --rasio 9:16          # setujui hasilnya setelah ditonton
```

- Batas aset per rasio (baris dan lebar kode, baris terminal, jumlah node) berlaku penuh: kode 14 baris yang
  muat di 16:9 ditolak di 9:16 sampai asetnya disusun ulang.
- Heading pendek dan aset yang disusun ulang disimpan di `03-storyboard/turunan-9x16.json` dan hanya dipakai
  untuk rasio itu. Scene utama tidak berubah.
- Persetujuan per scene ikut sidik isinya: kalau scene utama atau data turunannya berubah, scene itu perlu
  dilihat lagi.
- Render turunan dicatat di berkas turunannya dan tidak menyentuh gerbang render format utama.
- Di Studio: layar Render → "Versi rasio lain".
