# PRD — Platform Generator Video Animasi (Remotion)

Dec 4, 2026 · @Fauzi · Revisi 2

Platform pribadi yang mengubah rekaman narasi (atau topik) menjadi video animasi 2D untuk TikTok, Instagram, dan YouTube. Pemilik mengunggah audio narasi, sistem mentranskripsi dan memecahnya menjadi scene secara otomatis, AI memilih visual untuk tiap scene, lalu Remotion merendernya memakai template dan aset yang sudah dirancang.

## 0. Perubahan dari Revisi 1

| Area | Revisi 1 | Revisi 2 |
| --- | --- | --- |
| Sumber audio | TTS per scene, unggah sebagai cadangan | **Audio-dulu:** unggah satu rekaman utuh sebagai jalur utama. TTS jadi jalur kedua (nanti) dengan kontrak keluaran yang sama |
| Urutan pipeline | Naskah → scene → audio | Naskah (opsional) → rekam → unggah → transkripsi → penyelarasan → titik potong → scene → caption |
| Skill LLM | 7 skill LLM | 2 skill LLM: **Naskah** (gabungan Brief + Alur cerita) dan **Scene** (termasuk pilihan karakter). Pacing, Caption, dan Rasio jadi kode biasa |
| Status artefak | 4 status, tetapi "usang" dipakai sebagai status ke-5 | 4 status (kosong, draft, siap, terkunci) dan **flag `usang`** yang terpisah |
| Durasi scene | Kaku 2–5 detik | Mengikuti ritme bicara. 2–6 detik jadi saran. Yang kaku: batas scene harus jatuh di titik potong, dan scene minimal 1,2 detik |
| Rincian artefak | Per tipe per video | Hash, cache, dan status usang **per scene** |
| Istilah | "Project" | **"Seri"**, supaya tidak tertukar dengan proyek kode |
| Struktur kode | Belum ditentukan | Satu monorepo: `packages/video`, `packages/core`, `apps/studio` |
| MVP | Termasuk aplikasi web, biaya, dan versi | Sampai pipeline lengkap lewat **CLI dan Remotion Studio**. Aplikasi web di tahap berikutnya |
| Konten sensitif | Hanya saran AI | **Gerbang tinjauan manual** yang menghalangi render final |
| Audio akhir | -14 LUFS (tanpa cara) | Normalisasi dengan `ffmpeg loudnorm`, ducking lewat `volume` per frame |
| Lip-sync | Buka-tutup per kata | Berbasis amplitudo audio, dengan buka-tutup per kata sebagai cadangan |
| Basis data | SQLite atau PostgreSQL, BullMQ atau antrean sederhana | SQLite dan antrean sederhana berbasis SQLite |

## 1. Ringkasan

- **Masalah:** membuat video edukasi animasi yang rapi dan konsisten memakan waktu, dan hasil dari AI video mentah sulit dikontrol.
- **Solusi:** pipeline berbasis template. Suara berasal dari rekaman pemilik. Sistem mengubah rekaman menjadi kata berwaktu, AI menghasilkan data scene terstruktur (JSON), dan Remotion merendernya memakai aset dan template tetap.
- **Pengguna:** satu orang (pemilik), dipakai di laptop sendiri (Windows), hasil dibagikan ke media sosial.
- **Target kualitas:** gaya video maskot 2D dengan judul animasi, latar bergerak, dan caption yang menyorot kata per kata.
- **Model AI:** BYOK, memakai API key milik sendiri. Transkripsi berjalan lokal.

## 2. Tujuan dan Non-Tujuan

**Tujuan**

1. Satu seri menghasilkan banyak video dengan karakter, gaya, dan suara yang konsisten.
2. Video baru bisa dibuat hanya dengan mengunggah rekaman narasi (dan naskahnya, jika ada).
3. Pemecahan rekaman menjadi scene, caption, dan pilihan visual berjalan otomatis, tetapi setiap hasil bisa diedit.
4. Video tidak bisa dirender sebelum checklist kesiapan terpenuhi.
5. Satu video yang sama bisa dirender ke beberapa rasio platform tanpa generate ulang.

**Non-tujuan (versi awal)**

- Tidak membuat video fotorealistik atau video mentah dari model generatif.
- Tidak ada multi-pengguna, penagihan, atau penerbitan otomatis ke platform.
- Tidak ada editor timeline bebas seperti editor video umum.
- TTS bukan bagian dari MVP.

## 3. Kasus Penggunaan Utama

| Kasus | Contoh | Hasil |
| --- | --- | --- |
| Video dari rekaman | Rekaman 45 detik tentang ginjal rusak diam-diam | Video 9:16 dengan maskot dan caption |
| Video dari topik | Topik "ginjal rusak diam-diam", 45 detik | Naskah siap baca, lalu pemilik merekam dan mengunggah |
| Seri konten | 10 video bertema kesehatan | Semua video mewarisi bible seri |
| Konten panjang | Penjelasan 5 menit untuk YouTube | Video 16:9, visual dirender per bagian lalu digabung |
| Perubahan cepat | Ganti visual satu scene, atau perbaiki satu kata di caption | Hanya scene itu yang diulang |

## 4. Ruang Lingkup

| Area | MVP | Berikutnya |
| --- | --- | --- |
| Seri dan video | Satu seri, banyak video, bible dalam file JSON | Template seri siap pakai |
| Audio | Unggah rekaman utuh, Whisper lokal, penyelarasan dengan naskah | TTS sebagai jalur kedua, ganti audio per rentang scene |
| Skill LLM | Naskah, Scene | Saran perbaikan hook, judul dan deskripsi unggahan |
| Karakter | 1 karakter, 5 ekspresi (SVG), lip-sync amplitudo | Banyak karakter, Rive atau Lottie |
| Template scene | Title, Character, List | Stat, Compare, Quote, transisi tambahan |
| Rasio | 9:16 | 16:9, 1:1, 4:5 |
| Render | Lokal, satu video per job | Antrean, video panjang bertahap |
| Antarmuka | CLI dan Remotion Studio | Aplikasi web: checklist, koreksi transkrip, pratinjau Remotion Player |
| Lainnya | — | Musik latar dan ducking, cover atau thumbnail, judul dan hashtag, ekspor SRT |

## 5. Alur Pengguna

1. Pilih atau buat **seri** (karakter, tema, gaya caption, rasio bawaan tersimpan di bible).
2. Buat **video baru**: isi judul kerja dan kategori, lalu tandai apakah topiknya sensitif.
3. (Opsional) Jalankan skill **Naskah** dari topik dan durasi, lalu rekam naskah tersebut.
4. **Unggah rekaman** narasi utuh, dan naskahnya jika ada.
5. Sistem menjalankan **transkripsi, penyelarasan, dan titik potong**. Pemilik memeriksa dan mengoreksi transkrip bila perlu.
6. Jalankan skill **Scene**: AI menentukan batas scene dari titik potong yang tersedia dan memilih template, heading, ekspresi, serta latar.
7. Sistem membuat **caption** dan menjalankan **pemeriksa kualitas**.
8. Tinjau **checklist**, lalu edit, kunci, atau ulangi artefak yang kurang sesuai. Artefak di hilirnya otomatis ditandai usang.
9. Untuk topik sensitif, centang **"isi sudah ditinjau"**.
10. Lihat **pratinjau**, pilih rasio, lalu **render** dan unduh MP4.

Video baru dirender hanya setelah semua artefak wajib siap, tidak usang, dan pemeriksa kualitas tidak menemukan kegagalan aturan kaku.

## 6. Kebutuhan Fungsional

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| F1 | Membuat dan mengelola seri beserta bible (karakter, tema, gaya caption, rasio bawaan, kecepatan bicara) | P0 |
| F2 | Membuat banyak video dalam satu seri | P0 |
| F3 | Setiap kebutuhan video disimpan sebagai artefak dengan status kosong, draft, siap, atau terkunci, ditambah flag usang | P0 |
| F4 | Render hanya bisa dijalankan jika semua artefak wajib siap atau terkunci, tidak usang, dan lolos aturan kaku | P0 |
| F5 | Setiap artefak dapat digenerate, diedit manual, atau diunggah | P0 |
| F6 | Ketergantungan antar artefak dilacak per scene: perubahan di hulu hanya menandai hilir yang terdampak | P0 |
| F7 | Pemeriksa aturan kaku otomatis sebelum artefak naik ke siap dan sebelum render | P0 |
| F8 | Unggah rekaman narasi utuh (WAV, MP3, M4A) dan praproses otomatis | P0 |
| F9 | Transkripsi lokal dengan Whisper yang menghasilkan kata berwaktu | P0 |
| F10 | Penyelarasan naskah dengan transkrip jika naskah tersedia | P0 |
| F11 | Pencarian titik potong otomatis dari tanda baca dan jeda bicara | P0 |
| F12 | Pemecahan scene otomatis oleh skill Scene, terbatas pada titik potong yang valid | P0 |
| F13 | Caption yang menyorot kata yang sedang diucapkan | P0 |
| F14 | Skill Naskah: topik dan durasi menjadi naskah siap baca | P0 |
| F15 | Cache hasil berdasarkan hash masukan per artefak dan per scene | P0 |
| F16 | Gerbang tinjauan manual untuk video berkategori sensitif | P0 |
| F17 | Render ke MP4 9:16 dan normalisasi loudness | P0 |
| F18 | Pratinjau sebelum render (Remotion Studio di MVP, Remotion Player di aplikasi web) | P0 |
| F19 | API key lewat `.env` di MVP, tersimpan terenkripsi di aplikasi web | P0 / P1 |
| F20 | Layar koreksi transkrip dengan pemutar audio | P1 |
| F21 | Pilihan rasio dan resolusi per platform | P1 |
| F22 | Mode Generate semua yang menjalankan langkah berurutan | P1 |
| F23 | Perkiraan dan batas biaya sebelum menjalankan skill LLM | P1 |
| F24 | Riwayat versi tiap artefak dan kemampuan kembali ke versi lama | P1 |
| F25 | Video panjang dirender bertahap per bagian lalu digabung | P1 |
| F26 | Musik latar dengan ducking otomatis | P1 |
| F27 | TTS sebagai jalur kedua dengan kontrak keluaran yang sama seperti audio unggahan | P2 |
| F28 | Cover atau thumbnail, serta judul, deskripsi, dan hashtag per platform | P2 |
| F29 | Ekspor caption (SRT) | P2 |
| F30 | Library karakter, latar, dan musik yang bisa ditambah | P2 |

## 7. Daftar Skill dan Langkah Pipeline

Satu langkah menghasilkan satu jenis artefak. Langkah LLM didefinisikan dalam satu file berisi nama, masukan, prompt sistem, skema keluaran (zod), dan aturan validasi. Langkah kode cukup berupa fungsi biasa di `packages/core` dengan skema keluaran yang sama ketatnya.

| Langkah | Jenis | Masukan | Keluaran | Pemeriksaan wajib |
| --- | --- | --- | --- | --- |
| Naskah | LLM (opsional) | topik, kategori, durasi, bible | brief singkat, hook, poin utama, penutup, naskah siap baca | ada hook dan penutup, jumlah kata sesuai durasi dan kecepatan bicara |
| Audio | Unggah | berkas rekaman | berkas asli, berkas render, berkas Whisper, durasi | berkas terbaca, durasi lebih dari nol |
| Transkripsi | Kode (Whisper lokal) | berkas Whisper | kata berwaktu mentah | tidak ada kata tanpa waktu |
| Penyelarasan | Kode | kata Whisper, naskah (opsional) | kata final berwaktu | kecocokan dengan naskah minimal 80% |
| Titik potong | Kode | kata final | daftar calon batas scene | minimal satu calon tiap 8 detik audio |
| Scene | LLM | kata final, titik potong, poin naskah, bible, library | daftar scene: rentang kata, peran, template, heading, karakter, ekspresi, latar, ketukan visual | lolos zod, batas di titik potong, semua id ada di library |
| Caption | Kode (`@remotion/captions`) | kata final, gaya bible, rasio | halaman dan baris caption | muat di safe zone, maksimal 2 baris |
| Rasio | Kode | platform tujuan | komposisi, resolusi, safe zone, batas durasi | rasio terdaftar di konfigurasi |
| Pemeriksa kualitas | Kode + LLM (saran) | semua artefak | laporan lolos, gagal, atau peringatan per aturan | semua aturan di bagian 8 |

**Urutan eksekusi:** (Naskah → rekam) → Audio → Transkripsi → Penyelarasan → Titik potong → Scene → Caption → Pemeriksa kualitas → Render. Rasio berdiri sendiri dan dipakai saat render.

**Semua langkah di atas masuk MVP**, kecuali bagian saran AI pada pemeriksa kualitas, yang boleh menyusul.

## 8. Aturan yang Harus Ada

Semua angka di bawah adalah nilai awal. Simpan sebagai konfigurasi, bukan hardcode, karena akan disesuaikan setelah uji coba (terutama setelah tahap 2).

### 8.1 Aturan checklist dan status

1. Keadaan artefak hanya boleh: kosong, draft, siap, terkunci. **Usang** adalah flag terpisah yang bisa menempel pada keadaan mana pun selain kosong.
2. Artefak naik ke **siap** hanya jika lolos semua pemeriksaan langkahnya.
3. Video hanya bisa dirender jika semua artefak wajib berstatus siap atau terkunci dan tidak ada yang usang.
4. Artefak **terkunci** tidak ikut diubah oleh Generate semua atau generate ulang. Jika hulunya berubah, artefak terkunci tetap ditandai usang supaya pemilik memutuskan sendiri.
5. Ketergantungan dilacak **per scene**. Contoh: koreksi satu kata di transkrip hanya membuat caption scene itu usang. Menggeser batas scene membuat dua scene yang bersebelahan usang. Mengganti rekaman membuat semua yang di hilirnya usang.
6. Setiap perubahan artefak menyimpan versi baru (P1: versi lama bisa dipulihkan dari antarmuka).
7. Hash masukan dihitung per artefak dan per scene. Jika hash tidak berubah, hasil lama dipakai tanpa memanggil AI atau Whisper.

### 8.2 Aturan skill LLM

1. LLM hanya menghasilkan **JSON sesuai skema**, bukan kode atau teks bebas.
2. Keluaran wajib lolos validasi zod. Jika gagal, kirim pesan error ke LLM dan coba ulang maksimal 3 kali.
3. Nilai template, ekspresi, karakter, dan latar dibatasi **enum** dari library yang ada. LLM tidak boleh mengarang aset.
4. **Skill Scene tidak boleh menulis ulang narasi.** Ia hanya memilih indeks kata untuk batas scene (dari daftar titik potong) dan atribut visual. Teks narasi selalu diambil dari kata final.
5. Setiap skill hanya membaca masukan yang didefinisikan dan tidak mengubah artefak lain.
6. Prompt sistem disimpan di file dan diberi versi, supaya hasil bisa ditelusuri.
7. Jika setelah percobaan ulang tetap gagal, artefak ditandai draft dengan pesan kesalahan, dan proses berhenti di sana.

### 8.3 Aturan naskah dan scene

1. Scene pertama berperan **hook** dan sebaiknya selesai dalam sekitar 4 detik (saran).
2. Satu scene memuat satu gagasan.
3. **Batas scene wajib jatuh di titik potong** (kaku). Durasi scene mengikuti audio.
4. Scene minimal 1,2 detik (kaku). Durasi ideal 2–6 detik (saran). Scene lebih dari 8 detik wajib punya minimal satu **ketukan visual**, misalnya ganti ekspresi atau poin List baru muncul (saran pada MVP).
5. Heading tidak lebih dari 6 kata (kaku).
6. Naskah dari skill Naskah memakai kalimat pendek, sekitar 12 kata per kalimat (saran). Jumlah kata total = durasi target × kecepatan bicara di bible.
7. Kecepatan bicara bawaan 2,5 kata per detik, lalu **dikalibrasi** dari rekaman sebelumnya di seri yang sama.
8. Video ditutup dengan ajakan atau ringkasan, bukan berhenti mendadak.
9. Bahasa mengikuti bible (bawaan: Bahasa Indonesia, gaya santai dan edukatif).
10. Konten medis atau sensitif wajib berupa informasi umum, tanpa klaim pasti atau saran pengobatan, dan **wajib ditinjau manual** sebelum render final (aturan kaku).

### 8.4 Aturan audio

1. Rekaman diunggah **utuh, satu berkas per video**. Format yang diterima: WAV, MP3, M4A.
2. Praproses: simpan berkas asli, buat salinan 48 kHz untuk render dan salinan 16 kHz mono WAV untuk Whisper. Hening di awal dan akhir yang lebih dari 0,5 detik dipotong (bisa dimatikan).
3. Audio tidak dipotong menjadi berkas per scene. Setiap scene menyimpan rentang waktu, dan Remotion memutar satu track narasi utuh.
4. Teks yang tampil mengikuti naskah atau transkrip yang sudah dikoreksi. Waktu selalu mengikuti hasil Whisper.
5. Musik latar diturunkan sekitar 15–20 dB saat narasi berjalan, dengan transisi sekitar 0,3 detik, memakai callback `volume` per frame di Remotion.
6. Loudness akhir sekitar -14 LUFS, dikerjakan dengan `ffmpeg loudnorm` dua kali proses setelah render.
7. Musik dan SFX hanya dari sumber bebas royalti, dengan sumber dan lisensi dicatat di seri.

### 8.5 Aturan transkripsi, penyelarasan, dan titik potong

1. Whisper berjalan lokal (whisper.cpp) dengan bahasa dipaksa sesuai bible, bukan deteksi otomatis.
2. Model dipilih setelah uji coba di laptop (calon: medium atau large-v3). Hasil transkripsi di-cache per hash audio.
3. **Penyelarasan dengan naskah:** normalisasi kedua sisi (huruf kecil, tanpa tanda baca, angka ditulis sebagai kata), lalu selaraskan per kata dengan algoritma edit distance. Kata yang cocok mengambil waktu dari Whisper. Kata naskah yang tidak cocok mendapat waktu hasil interpolasi dari kata tetangganya dan ditandai.
4. Jika kecocokan di bawah 80%, artefak tetap draft dengan peringatan. Kemungkinan rekamannya tidak sama dengan naskah.
5. **Tanpa naskah:** transkrip Whisper menjadi naskah, dan pemilik mengoreksi ejaan sebelum lanjut. Koreksi teks tidak mengubah waktu.
6. **Titik potong:** akhir kalimat (dari tanda baca naskah) atau jeda 400 ms atau lebih di antara dua kata. Setiap titik potong menyimpan jenis dan panjang jedanya.

### 8.6 Aturan visual dan aset

1. Karakter dibuat dari aset tetap (SVG, Rive, atau Lottie), bukan gambar AI per scene, demi konsistensi.
2. Setiap karakter punya ekspresi minimal: netral, senang, sedih, kaget, bicara.
3. Gaya visual (warna, font, bentuk) mengikuti bible dan tidak berubah antar video dalam satu seri.
4. Hanya 1–2 font per seri, dan keduanya mendukung huruf Indonesia.
5. Kontras teks terhadap latar harus cukup agar terbaca di layar ponsel.
6. Semua aset (font, ikon, musik) harus punya lisensi yang jelas sebelum dipublikasikan.

### 8.7 Aturan caption

1. Caption menyorot **kata yang sedang diucapkan** dengan warna kontras.
2. Maksimal 2 baris dan sekitar 24 karakter per baris pada 9:16 (turun dari 32 setelah uji render tahap 1).
3. Caption berada di dalam **safe zone**. Nilai awal untuk 9:16: sisakan sekitar 10% tinggi di atas dan 20% di bawah.
4. Tidak ada teks penting di area yang tertutup tombol dan keterangan platform.
5. Halaman caption tidak boleh melewati batas scene.

### 8.8 Aturan rasio dan render

| Platform | Rasio | Resolusi | FPS |
| --- | --- | --- | --- |
| TikTok, Reels, Shorts | 9:16 | 1080×1920 | 30 |
| YouTube | 16:9 | 1920×1080 | 30 |
| Feed Instagram | 1:1 atau 4:5 | 1080×1080 atau 1080×1350 | 30 |

1. Scene dan komponen yang sama dipakai untuk semua rasio, dengan layout fleksibel (bukan posisi absolut).
2. Batas durasi tiap platform disimpan di konfigurasi karena sering berubah, dan dicek terhadap total durasi sebelum render.
3. Bundle Remotion dibuat sekali lalu dipakai untuk semua render.
4. Video panjang: visual dirender per bagian (5–10 scene) dengan `frameRange`, digabung dengan ffmpeg concat tanpa encode ulang, lalu audio utuh di-mux sekali di akhir. Hanya bagian yang berubah yang dirender ulang.
5. Hasil render diberi nama berisi seri, video, rasio, dan versi.

### 8.9 Aturan biaya, keamanan, dan BYOK

1. API key tidak pernah ditulis di kode, log, atau berkas hasil. MVP memakai `.env` yang tidak masuk git. Aplikasi web menyimpannya terenkripsi.
2. Setiap panggilan LLM dicatat (skill, model, jumlah token, biaya perkiraan) di tabel job.
3. (P1) Tampilkan perkiraan biaya sebelum menjalankan skill LLM, dan hentikan proses jika batas biaya per video terlampaui.
4. Hasil yang tidak berubah di-cache agar tidak membayar dua kali.

Catatan: dengan audio-dulu, biaya API hanya dari dua skill LLM. Transkripsi dan render berjalan lokal tanpa biaya API.

## 9. Kebutuhan Non-Fungsional

| Aspek | Target awal |
| --- | --- |
| Waktu proses | Video 45 detik 9:16, dari audio diunggah sampai MP4, di bawah 10 menit di laptop |
| Keandalan | Kegagalan satu langkah tidak menghapus artefak lain |
| Pemulihan | Job yang gagal bisa diulang dari artefak terakhir yang siap |
| Penyimpanan | Semua data lokal dalam satu folder `data/`, mudah dicadangkan |
| Keamanan | API key tidak bocor ke log atau berkas. Audio tidak dikirim ke layanan luar |
| Platform | Berjalan di Windows. Remotion, FFmpeg, dan whisper.cpp diuji di Windows sejak tahap 1 |
| Kemudahan | MVP lewat CLI dan Remotion Studio. Aplikasi web menyusul tanpa perlu terminal |

## 10. Arsitektur dan Teknologi

| Lapisan | Pilihan |
| --- | --- |
| Struktur kode | Monorepo (pnpm workspaces) |
| Render video | Remotion (React, TypeScript) dan FFmpeg |
| Karakter dan animasi | SVG (Rive atau Lottie nanti), `spring()` dan `interpolate()` |
| Lip-sync | Amplitudo audio (`getAudioData` + `visualizeAudio`), cadangan buka-tutup per kata |
| Transkripsi | whisper.cpp lokal (lewat `@remotion/install-whisper-cpp`) |
| Caption | `@remotion/captions` |
| Backend dan pipeline | Node.js, di `packages/core` |
| Antrean job | Antrean sederhana berbasis SQLite |
| Database | SQLite |
| Frontend (tahap 4) | React dengan Remotion Player untuk pratinjau |
| LLM | Gemini API atau penyedia lain lewat antarmuka yang sama (BYOK) |
| TTS (nanti) | Penyedia apa pun di belakang antarmuka yang sama. Utamakan yang mengembalikan timestamp per kata |
| Validasi | zod |

**Prinsip desain:**

- LLM menghasilkan data, template menghasilkan tampilan.
- Audio adalah sumber kebenaran untuk waktu. Teks bisa dikoreksi, waktu tidak dikarang.
- Setiap sumber audio (unggah atau TTS) menghasilkan kontrak yang sama: berkas audio + kata berwaktu. Langkah setelahnya tidak perlu tahu audionya dari mana.
- Setiap penyedia (LLM, TTS) berada di belakang antarmuka yang sama supaya mudah diganti.

### 10.1 Struktur repo

```
creative-hub/
├─ packages/
│  ├─ video/      komposisi Remotion, template scene, karakter, caption
│  │              (bisa dibuka di Remotion Studio dengan data contoh)
│  └─ core/       skema zod, aturan validasi, skill LLM, pipeline audio, CLI
├─ apps/
│  └─ studio/     aplikasi web (tahap 4): backend Node + frontend React
│                 Remotion Player mengimpor komposisi dari packages/video
└─ data/          di luar git: SQLite, audio, aset, hasil render per seri
```

Skema zod di `packages/core` dipakai bersama oleh renderer, pipeline, dan aplikasi web, sehingga pratinjau dan hasil render selalu memakai komponen dan data yang sama.

### 10.2 Perintah CLI (MVP)

| Perintah | Fungsi |
| --- | --- |
| `hub seri buat <nama>` | Membuat seri dan bible awal |
| `hub video buat <seri> --judul ... --kategori ... [--sensitif]` | Membuat video baru |
| `hub naskah <video> --topik ... --durasi 45` | Menjalankan skill Naskah |
| `hub audio <video> <berkas> [--naskah <berkas>]` | Unggah, transkripsi, penyelarasan, titik potong |
| `hub scene <video>` | Menjalankan skill Scene lalu Caption |
| `hub cek <video>` | Menjalankan pemeriksa kualitas dan menampilkan checklist |
| `hub tinjau <video>` | Menandai isi sensitif sudah ditinjau |
| `hub render <video> --rasio 9:16` | Render, normalisasi loudness, simpan MP4 |
| `hub studio <video>` | Membuka Remotion Studio dengan data video tersebut |

## 11. Data Model

| Tabel | Isi utama |
| --- | --- |
| seri | id, nama, bible (JSON) |
| video | id, seri\_id, judul, kategori, sensitif, sudah\_ditinjau, status keseluruhan |
| audio | id, video\_id, berkas\_asli, berkas\_render, berkas\_whisper, durasi\_ms, sumber (unggah atau tts), hash |
| artifact | id, video\_id, tipe, item (null atau id scene), keadaan, usang, isi (JSON), input\_hash, versi, diperbarui |
| artifact\_versi | artifact\_id, versi, isi, dibuat |
| job | id, artifact\_id, jenis (skill, whisper, render, gabung), status, percobaan, biaya perkiraan, log |
| asset | id, seri\_id, jenis (karakter, latar, musik, font), berkas, sumber, lisensi |

## 12. Metrik Keberhasilan

| Metrik | Target awal |
| --- | --- |
| Waktu dari audio diunggah ke MP4 | di bawah 10 menit untuk video 45 detik |
| Kecocokan transkrip dengan naskah | di atas 90% untuk rekaman yang bersih |
| Artefak yang lolos pemeriksaan pada percobaan pertama | di atas 80% |
| Video yang perlu diedit manual sebelum dipublikasikan | di bawah 30% |
| Caption yang terasa meleset saat ditonton di ponsel | 0 dari 5 video uji |
| Biaya AI per video 45 detik | tetap di bawah batas yang ditetapkan pemilik |
| Video yang bisa dirender ulang ke rasio lain tanpa generate ulang | 100% |

## 13. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| LLM menghasilkan JSON tidak valid atau aset palsu | Render gagal | Validasi zod, enum aset, percobaan ulang |
| Whisper salah dengar istilah Bahasa Indonesia | Caption salah ejaan | Penyelarasan dengan naskah, model lebih besar, koreksi transkrip |
| Whisper lambat di laptop | Proses lama | Uji model sejak tahap 1, cache per hash audio |
| Batas scene terasa janggal | Ritme video buruk | Batas hanya di titik potong, edit manual batas, ketukan visual untuk scene panjang |
| Rekaman berisik atau volume tidak rata | Kualitas audio buruk | Panduan rekaman, normalisasi loudness, peringatan jika kecocokan rendah |
| Rekaman berbeda dari naskah | Teks tidak sesuai ucapan | Ambang kecocokan 80%, tandai kata yang tidak cocok |
| Karakter tidak konsisten | Video terlihat tidak profesional | Aset tetap, bukan gambar AI per scene |
| Lisensi font atau musik bermasalah | Video diturunkan platform | Catat lisensi aset, hanya sumber bebas royalti |
| Lisensi Remotion untuk penggunaan perusahaan | Pelanggaran lisensi | Cek syarat terbaru sebelum dipakai di luar penggunaan pribadi |
| Konten medis menyesatkan | Informasi keliru | Aturan konten sensitif dan gerbang tinjauan manual |
| Perbedaan perilaku di Windows (path, FFmpeg, build whisper.cpp) | Pipeline gagal | Uji di Windows sejak tahap 1 |

## 14. Roadmap

| Tahap | Fokus | Hasil |
| --- | --- | --- |
| 1 | Monorepo, `packages/video`: 1 karakter, template Title, Character, List, caption dari JSON contoh. Uji FFmpeg dan whisper.cpp di Windows | Video 9:16 dari data manual di Remotion Studio |
| 2 | Pipeline audio di `packages/core`: unggah, praproses, Whisper, penyelarasan, titik potong, caption otomatis. Ukur kecepatan bicara dan akurasi | Rekaman menjadi caption tersinkron |
| 3 | Skill Naskah dan Scene, pemeriksa aturan kaku, gerbang tinjauan, CLI lengkap | **MVP:** rekaman menjadi MP4 tanpa data manual |
| 4 | `apps/studio`: checklist, koreksi transkrip, pratinjau Player, antrean job, biaya | Alur lengkap dari browser |
| 5 | Rasio 16:9, 1:1, 4:5, video panjang bertahap, musik latar, cover, judul dan hashtag | Multi-platform dan video panjang |
| 6 | TTS jalur kedua, template dan karakter tambahan, riwayat versi di antarmuka | Platform siap dipakai untuk banyak seri |

## 15. Spesifikasi Detail Langkah

Semua angka adalah nilai awal yang disimpan sebagai konfigurasi.

### 15.1 Ketentuan umum semua skill LLM

1. **Masukan:** bible seri, artefak hulu yang dibutuhkan, dan pengaturan pengguna.
2. **Keluaran:** objek JSON dengan tiga bagian: `data` (isi artefak), `asumsi` (hal yang diisi skill sendiri karena masukan kosong), dan `peringatan` (hal yang perlu ditinjau pemilik).
3. **Pengaturan model:** suhu rendah (sekitar 0,2–0,4) untuk Scene, sedikit lebih tinggi untuk penulisan hook dan naskah.
4. **Bahasa:** mengikuti bible. Istilah teknis ditulis seperti lazimnya dan tidak diterjemahkan paksa.
5. **Tanpa mengarang:** skill tidak boleh membuat id aset, template, atau karakter yang tidak ada di library.
6. **Jejak:** setiap hasil menyimpan versi prompt, nama model, hash masukan, dan waktu.
7. **Idempoten:** masukan dan versi prompt yang sama memakai hasil tersimpan, kecuali pengguna meminta generate ulang.
8. **Gagal dengan jelas:** jika tidak bisa memenuhi skema setelah percobaan ulang, skill mengembalikan pesan kesalahan yang menyebut kolom yang bermasalah, bukan hasil setengah jadi.

### 15.2 Skill Naskah (LLM, opsional)

- **Tujuan:** mengubah topik mentah menjadi naskah siap baca yang menahan perhatian dari awal sampai akhir.
- **Masukan:** topik, kategori, durasi target, audiens dan tujuan (opsional), bible.
- **Keluaran:** brief singkat (judul kerja, tujuan, audiens, nada, hal yang wajib dan tidak boleh disebut), hook, poin utama berurutan, penutup, dan naskah siap baca.
- **Aturan:** hook menjawab mengapa penonton perlu peduli dalam beberapa detik pertama. Poin berurutan secara logis dan tidak mengulang. Kalimat pendek dan enak diucapkan. Angka dan singkatan ditulis seperti cara mengucapkannya. Konten sensitif mengikuti aturan 8.3 no. 10.
- **Jumlah poin menurut durasi:** sampai 30 detik, 3 poin. Antara 31 dan 60 detik, 4–5 poin. Di atas 60 detik, sekitar satu poin tiap 10–15 detik.
- **Validasi:** ada hook dan penutup, jumlah poin sesuai durasi, jumlah kata dalam kisaran ±10% dari durasi × kecepatan bicara, judul kerja tidak lebih dari 60 karakter.
- **Jika gagal:** coba ulang dengan pesan jumlah poin atau kata yang diharapkan, lalu draft.

### 15.3 Langkah Audio dan Transkripsi (kode)

- **Langkah:** (1) terima berkas dan hitung hash, (2) buat salinan render dan salinan Whisper, potong hening awal dan akhir, (3) jalankan whisper.cpp dengan timestamp per kata, (4) simpan kata mentah beserta tingkat keyakinan.
- **Validasi:** berkas terbaca, durasi lebih dari nol, setiap kata punya waktu mulai dan selesai yang berurutan.
- **Jika gagal:** tampilkan penyebab (format tidak didukung, berkas rusak, Whisper gagal) dan saran mengunggah ulang.

### 15.4 Langkah Penyelarasan (kode)

- **Dengan naskah:** selaraskan sesuai aturan 8.5 no. 3. Keluarannya kata final dari naskah dengan waktu dari Whisper, ditambah daftar kata yang diinterpolasi.
- **Tanpa naskah:** kata Whisper menjadi kata final. Kata dengan keyakinan rendah ditandai untuk dikoreksi.
- **Koreksi:** pemilik boleh mengubah teks kata, menggabung, atau memecah kata. Waktu dibagi proporsional saat kata dipecah.
- **Validasi:** kecocokan minimal 80% (jika ada naskah), tidak ada kata tanpa waktu, waktu tidak saling tumpang tindih.

### 15.5 Langkah Titik potong (kode)

- **Keluaran:** daftar `{ setelah_kata, jenis: "kalimat" | "jeda", jeda_ms }`.
- **Aturan:** sesuai 8.5 no. 6. Jika ada bagian lebih dari 8 detik tanpa calon, ambil jeda terpanjang di bagian itu sebagai calon tambahan dan beri peringatan.

### 15.6 Skill Scene (LLM)

- **Tujuan:** memecah narasi menjadi scene dan memilih visual tiap scene.
- **Masukan:** kata final (dengan indeks), titik potong, poin naskah (jika ada), bible, library aset, daftar template yang tersedia.
- **Keluaran:** daftar scene berisi id, rentang kata (`kata_mulai`, `kata_selesai`), peran, template, heading, karakter dan ekspresi, latar, dan ketukan visual (opsional).
- **Aturan:** batas scene hanya di titik potong. Satu gagasan per scene. Template dipilih menurut peran dan isi (hook memakai Character atau Title, daftar memakai List). Heading tidak lebih dari 6 kata. Ekspresi sesuai emosi narasi, berubah paling banyak sekali per scene kecuali lewat ketukan visual. Hindari tiga scene berturut-turut dengan template yang sama. Template yang belum tersedia tidak boleh dipakai.
- **Turunan otomatis (kode):** `mulai_ms` dan `selesai_ms` dihitung dari rentang kata, teks narasi diambil dari kata final.
- **Validasi:** lolos zod, rentang kata menutupi seluruh narasi tanpa celah atau tumpang tindih, batas di titik potong, semua id ada di library, aturan durasi kaku 8.3.
- **Jika gagal:** coba ulang maksimal 3 kali dengan pesan kesalahan, lalu draft.

### 15.7 Langkah Caption (kode)

- **Tujuan:** menyusun caption yang mudah dibaca dan menyorot kata yang sedang diucapkan.
- **Masukan:** kata final, batas scene, gaya caption dari bible, rasio.
- **Keluaran:** halaman caption (kelompok kata dan baris), gaya (font, ukuran, warna dasar, warna aktif), dan posisi.
- **Aturan:** pengelompokan memakai `@remotion/captions` sebagai dasar. Halaman baru dimulai pada jeda 0,3 detik atau lebih dan pada setiap batas scene. Maksimal 2 baris dan sekitar 24 karakter per baris pada 9:16 (turun dari 32 setelah uji render tahap 1). Ukuran huruf minimal sekitar 48 px pada lebar 1080. Kontras dijaga dengan garis tepi atau bayangan.
- **Validasi:** seluruh teks berada di dalam safe zone, tidak ada baris yang melebihi batas karakter.
- **Jika gagal:** kecilkan huruf bertahap sampai batas minimal, lalu pecah halaman.

### 15.8 Langkah Rasio (kode)

- **Masukan:** satu atau lebih platform tujuan.
- **Keluaran:** id komposisi, resolusi, fps, safe zone, dan batas durasi platform.
- **Aturan:** semua nilai berasal dari tabel konfigurasi. Jika total durasi melebihi batas platform, render ditolak kecuali pemilik memilih mengabaikannya. Satu video boleh memiliki beberapa rasio sekaligus.

### 15.9 Pemeriksa kualitas

- **Tujuan:** menilai seluruh artefak sebelum video boleh dirender.
- **Masukan:** semua artefak video, bible, dan status tinjauan.
- **Keluaran:** laporan berisi tiap aturan, jenisnya, statusnya, artefak terkait, dan pesan.
- **Jenis aturan:** **kaku** (dijalankan dengan kode dan menghalangi render) dan **saran** (tidak menghalangi).
- **Aturan kaku:** semua aturan terukur di bagian 8 yang ditandai kaku, seperti batas scene, panjang heading, keberadaan aset, kelengkapan timestamp, safe zone, total durasi, dan tinjauan konten sensitif.
- **Aturan saran:** durasi ideal scene, ketukan visual pada scene panjang, dan (setelah MVP, dinilai AI) kekuatan hook, kejelasan alur, kecocokan ekspresi, serta kemungkinan klaim berlebihan.
- **Tampilan:** ringkasan jumlah lolos, gagal, dan peringatan, dengan tautan ke artefak yang bermasalah.

## 16. Kontrak Data

Contoh bentuk data utama. Semua dikodekan sebagai skema zod di `packages/core`, dan contoh di bawah hanya ilustrasi.

### 16.1 Bible seri

```json
{
  "bahasa": "id",
  "gaya": {
    "tema": "medis",
    "font_judul": "<nama-font>",
    "font_caption": "<nama-font>",
    "warna_caption": "#FFFFFF",
    "warna_aktif_caption": "#FFD84D"
  },
  "karakter_utama": "ginjal",
  "kecepatan_bicara_kpd": 2.5,
  "rasio_bawaan": ["9:16"],
  "musik": { "id": "<id-musik>", "turun_saat_narasi_db": 18 }
}
```

### 16.2 Artefak Transkrip

```json
{
  "audio": { "id": "a1", "durasi_ms": 46200, "sumber": "unggah" },
  "pakai_naskah": true,
  "kecocokan": 0.94,
  "kata": [
    { "i": 0, "teks": "Penyakit", "mulai_ms": 120, "selesai_ms": 610, "interpolasi": false }
  ],
  "titik_potong": [
    { "setelah_kata": 7, "jenis": "kalimat", "jeda_ms": 520 }
  ],
  "peringatan": []
}
```

### 16.3 Artefak Scene

```json
{
  "id": "s1",
  "peran": "hook",
  "template": "character",
  "heading": "RUSAK DIAM-DIAM",
  "kata_mulai": 0,
  "kata_selesai": 7,
  "mulai_ms": 120,
  "selesai_ms": 3520,
  "karakter": { "id": "ginjal", "ekspresi": "kaget" },
  "ketukan": [
    { "pada_kata": 4, "aksi": "ekspresi", "nilai": "sedih" }
  ],
  "latar": "sel-darah"
}
```

`mulai_ms`, `selesai_ms`, dan teks narasi dihitung dari transkrip, bukan ditulis LLM.

### 16.4 Laporan pemeriksa kualitas

```json
{
  "video_id": "v1",
  "ringkasan": { "lolos": 11, "gagal": 1, "peringatan": 2 },
  "hasil": [
    {
      "aturan": "8.3-3",
      "jenis": "kaku",
      "artefak": "s3",
      "status": "gagal",
      "pesan": "Batas akhir scene di kata 23 bukan titik potong"
    }
  ]
}
```

### 16.5 Job

```json
{
  "id": "j42",
  "artefak": "a7",
  "jenis": "whisper",
  "status": "berjalan",
  "percobaan": 1,
  "biaya_perkiraan": 0,
  "log": []
}
```

Status job: `antri`, `berjalan`, `selesai`, `gagal`, `dibatalkan`.

## 17. User Story dan Kriteria Penerimaan

| ID | Sebagai pemilik, saya ingin | Kriteria penerimaan |
| --- | --- | --- |
| U1 | membuat seri dengan bible | Bible tersimpan dan setiap video baru di seri itu mewarisinya |
| U2 | membuat naskah dari topik | Naskah siap baca sesuai durasi dan kecepatan bicara seri |
| U3 | mengunggah rekaman utuh | Audio diproses, transkrip berwaktu muncul, dan titik potong terdeteksi tanpa langkah manual |
| U4 | mengunggah rekaman beserta naskah | Teks caption mengikuti naskah, waktunya mengikuti rekaman, dan kata yang tidak cocok ditandai |
| U5 | mengoreksi kata di transkrip | Hanya caption scene terkait yang menjadi usang, waktu tidak berubah |
| U6 | mendapat scene otomatis | Semua narasi tertutup scene, batas di titik potong, dan visual memakai aset yang ada |
| U7 | menggeser batas satu scene | Hanya dua scene yang bersebelahan dan caption-nya yang menjadi usang |
| U8 | mengunci scene yang sudah bagus | Scene terkunci tidak berubah oleh generate ulang |
| U9 | melihat checklist kesiapan | Tiap artefak menampilkan keadaan, flag usang, dan alasan jika gagal |
| U10 | dicegah merender topik sensitif yang belum ditinjau | Render ditolak sampai tinjauan ditandai |
| U11 | melihat pratinjau sebelum render | Pratinjau memutar video lengkap dengan audio dan caption dari artefak saat ini |
| U12 | merender ke beberapa rasio | Setiap rasio menghasilkan satu berkas dengan nama sesuai konvensi |
| U13 | membuat video panjang secara bertahap | Hanya bagian yang berubah yang dirender ulang |
| U14 | menyimpan API key | Key tidak pernah tampil utuh di layar, log, atau berkas hasil |

## 18. Spesifikasi Antarmuka (tahap 4)

| Layar | Isi | Aksi utama |
| --- | --- | --- |
| Daftar seri | Kartu seri, jumlah video, aktivitas terakhir | Buat seri, buka seri |
| Detail seri | Bible (karakter, gaya, kecepatan bicara, rasio, musik), library aset | Ubah bible, tambah aset |
| Daftar video | Video dalam seri dengan status keseluruhan | Buat video baru, duplikat, hapus |
| Halaman video | Checklist artefak di kiri, pratinjau di kanan, ringkasan laporan kualitas | Unggah audio, Generate semua, render |
| Koreksi transkrip | Teks per kata dengan pemutar audio, kata yang tidak cocok atau berkeyakinan rendah disorot, titik potong | Ubah kata, gabung atau pecah kata, simpan |
| Editor scene | Daftar scene di garis waktu audio, atribut visual per scene | Geser batas, ubah template atau ekspresi, kunci, generate ulang |
| Antrean job | Daftar job, status, log, biaya | Batalkan, ulangi |
| Pengaturan | API key, model Whisper, batas biaya, konfigurasi platform | Simpan, uji koneksi |

**Keadaan yang harus ditangani di setiap layar:**

- **Kosong:** pesan singkat dan satu tombol untuk memulai.
- **Memuat:** indikator progres, dan untuk job tampilkan langkah yang sedang berjalan.
- **Gagal:** pesan dalam bahasa sederhana, penyebab, dan tombol ulangi.
- **Usang:** penanda yang jelas pada artefak dan alasannya (artefak hulu mana yang berubah).
- **Terkunci:** ikon kunci dan tombol buka kunci.

**Aturan antarmuka:**

1. Tombol Render nonaktif sampai checklist terpenuhi, dan menampilkan alasan jika diarahkan kursor.
2. Perubahan yang belum disimpan memberi peringatan sebelum pengguna meninggalkan layar.
3. Aksi yang menghapus atau menimpa meminta konfirmasi dan menyebut dampaknya (misalnya jumlah scene yang menjadi usang).
4. Pratinjau selalu memakai data artefak terbaru tanpa perlu render.

## 19. Spesifikasi Template Scene, Karakter, dan Caption

### 19.1 Template scene

| Template | Dipakai untuk | Isi | Animasi masuk | Batas | Tahap |
| --- | --- | --- | --- | --- | --- |
| Title | Pembuka atau penegasan satu gagasan | heading, subjudul opsional | heading muncul dengan spring | heading sampai 6 kata | MVP |
| Character | Karakter berbicara atau bereaksi | heading kecil, karakter, ekspresi | karakter masuk dengan spring sekitar 0,5 detik, lalu idle | heading sampai 6 kata | MVP |
| List | Daftar poin | judul, 2–5 poin | tiap poin muncul saat kata pertamanya diucapkan | sampai 8 kata per poin | MVP |
| Stat | Angka atau statistik penting | angka besar, label | angka naik dari nol sekitar 0,8 detik | angka harus ada di narasi | Berikutnya |
| Compare | Perbandingan dua sisi | dua judul, poin tiap sisi | dua sisi muncul bergantian | sampai 3 poin per sisi | Berikutnya |
| Quote | Kutipan | kutipan, sumber | muncul dengan fade | kutipan sampai 20 kata | Berikutnya |
| Transisi | Antar scene | jenis: fade, slide, zoom | sekitar 0,3 detik | dipilih dari bible | MVP: fade |

### 19.2 Karakter

- Setiap ekspresi adalah satu SVG dengan **viewBox yang sama**, sehingga bisa ditukar tanpa karakter melompat.
- Lapisan diberi nama tetap: badan, mata, pupil, mulut, pipi, dan detail.
- Ekspresi wajib: netral, senang, sedih, kaget, bicara.
- **Lip-sync:** bukaan mulut mengikuti amplitudo audio narasi per frame (`visualizeAudio`), diberi ambang dan penghalusan supaya tidak bergetar. Cadangan: mulut terbuka selama sebuah kata berlangsung dan menutup di antara kata.
- **Idle:** mengambang naik-turun dengan amplitudo kecil dan periode sekitar 3 detik, serta berkedip tiap 3–5 detik.
- Semua gerakan dihitung dari nomor frame, tanpa angka acak bebas, supaya hasil render selalu sama.

### 19.3 Latar

- Gradien dua sampai tiga warna dari tema bible, ditambah partikel yang bergerak pelan (sekitar 12–30 buah).
- Posisi partikel memakai fungsi acak berbasis seed tetap (`random('seed')` dari Remotion) agar deterministik.
- Latar boleh berganti antar scene dengan transisi fade.

### 19.4 Caption

- Warna dasar putih dan warna kata aktif kuning. Keduanya bisa diubah di bible.
- Garis tepi atau bayangan tipis untuk kontras di atas latar apa pun.
- Kata aktif bisa diberi sedikit penskalaan (sekitar 5%) agar lebih terasa.
- Posisi default di bawah-tengah di dalam safe zone, tetapi menyesuaikan rasio.
- Halaman caption berganti tepat pada kata pertama halaman berikutnya.

### 19.5 Audio saat render

- Satu track narasi utuh diputar di komposisi utama. Scene hanya mengatur visual di dalam `<Sequence>` sesuai rentang waktunya.
- Musik latar (P1) diturunkan 15–20 dB saat ada narasi, dengan transisi halus sekitar 0,3 detik lewat callback `volume`.
- Setelah render, hasil akhir dinormalisasi mendekati -14 LUFS dengan `ffmpeg loudnorm` dua kali proses.

## 20. Pipeline Job dan Penanganan Error

### 20.1 Jenis job

| Job | Masukan | Keluaran | Percobaan ulang | Batas waktu awal |
| --- | --- | --- | --- | --- |
| Praproses audio | Berkas rekaman | Salinan render dan Whisper | 1 | 60 detik |
| Whisper | Salinan Whisper | Kata berwaktu mentah | 1 | 10 menit (tergantung model) |
| Penyelarasan dan titik potong | Kata mentah, naskah | Transkrip final | 0 | 10 detik |
| Skill LLM | Artefak hulu dan bible | Artefak berstatus draft atau siap | 3 (khusus kegagalan validasi) | 60 detik |
| Caption dan pemeriksa kualitas | Semua artefak | Caption dan laporan | 0 | 30 detik |
| Render | Scene JSON, audio, aset | MP4 (atau MP4 per bagian) | 1 | 20 menit |
| Gabung dan loudness | MP4 per bagian, audio | MP4 akhir | 1 | 5 menit |

### 20.2 Aturan eksekusi

1. Langkah berjalan berurutan sesuai ketergantungan di bagian 7.
2. Whisper dan render masing-masing berjalan satu job pada satu waktu karena berat di CPU.
3. Job bersifat **idempoten**: menjalankan ulang dengan masukan yang sama tidak menghasilkan duplikat.
4. Job yang sedang berjalan saat aplikasi mati dikembalikan ke antrean ketika aplikasi menyala lagi.
5. Setiap job menyimpan log langkah, durasi, dan biaya perkiraan.
6. Progres Whisper dan render dilaporkan dalam persen, dan job dapat dibatalkan.

### 20.3 Penanganan error

| Kondisi | Penyebab umum | Penanganan |
| --- | --- | --- |
| Format audio tidak didukung atau rusak | Berkas salah atau terpotong | Tolak dengan pesan jelas dan saran format |
| Kecocokan transkrip rendah | Rekaman berbeda dari naskah, berisik, atau istilah asing | Tandai kata yang tidak cocok, minta koreksi atau rekam ulang |
| Whisper terlalu lama | Model terlalu besar untuk laptop | Sarankan model lebih kecil di pengaturan |
| JSON tidak lolos skema | LLM menyimpang dari format | Percobaan ulang dengan pesan kesalahan, lalu artefak draft |
| Batas scene bukan titik potong | LLM memilih indeks yang salah | Tolak, minta ulang dengan daftar titik potong yang valid |
| Aset tidak ditemukan | LLM memakai id yang tidak ada | Tolak, minta ulang dengan daftar id yang valid |
| Render gagal | Aset hilang, memori habis, kode template bermasalah | Simpan log, tampilkan penyebab, ulangi sekali |
| Durasi melebihi batas platform | Rekaman terlalu panjang | Tolak render, atau pemilik memilih mengabaikan |
| Konten sensitif belum ditinjau | Tinjauan belum ditandai | Tolak render dan arahkan ke langkah tinjauan |
| API key salah atau kedaluwarsa | Key diganti atau dicabut | Hentikan job, minta pemilik memperbarui key |
| Disk hampir penuh | Banyak hasil render | Peringatan sebelum render dan saran membersihkan hasil lama |

## 21. API Internal (tahap 4)

Endpoint antara frontend dan backend. Setiap endpoint memanggil fungsi yang sama dengan CLI di `packages/core`.

| Metode dan jalur | Fungsi |
| --- | --- |
| `POST /seri` | Membuat seri beserta bible |
| `GET /seri/:id` | Mengambil detail seri |
| `PUT /seri/:id/bible` | Mengubah bible |
| `POST /seri/:id/videos` | Membuat video baru |
| `GET /videos/:id` | Mengambil video, artefak, dan status checklist |
| `POST /videos/:id/naskah` | Menjalankan skill Naskah |
| `POST /videos/:id/audio` | Mengunggah rekaman (dan naskah opsional), memulai praproses dan transkripsi |
| `PUT /videos/:id/transkrip` | Menyimpan koreksi transkrip |
| `POST /videos/:id/scene` | Menjalankan skill Scene dan Caption |
| `PUT /artifacts/:id` | Menyimpan hasil edit manual |
| `POST /artifacts/:id/regenerate` | Menjalankan ulang langkah untuk satu artefak atau scene |
| `POST /artifacts/:id/lock` | Mengunci atau membuka kunci artefak |
| `POST /artifacts/:id/restore` | Memulihkan versi lama |
| `POST /videos/:id/tinjau` | Menandai isi sensitif sudah ditinjau |
| `GET /videos/:id/estimate` | Perkiraan biaya |
| `POST /videos/:id/render` | Memulai render (rasio dipilih) |
| `GET /jobs/:id` | Status dan log job |
| `POST /jobs/:id/cancel` | Membatalkan job |
| `GET /videos/:id/events` | Aliran progres (server-sent events) |

## 22. Estimasi Biaya dan Batas

| Komponen | Cara dihitung | Catatan |
| --- | --- | --- |
| Skill Naskah | Perkiraan token masukan dan keluaran dikalikan harga model | Opsional, sekali per video |
| Skill Scene | Perkiraan token masukan dan keluaran dikalikan harga model | Sekali per video, plus generate ulang |
| Whisper | Berjalan lokal | Tanpa biaya API, hanya waktu CPU |
| Render | Berjalan lokal | Tanpa biaya API, hanya waktu CPU dan listrik |
| TTS (nanti) | Jumlah karakter dikalikan harga penyedia | Hanya jika jalur TTS dipakai |
| Percobaan ulang | Dihitung sebagai panggilan tambahan | Termasuk dalam total |

**Aturan:**

1. Harga model disimpan di konfigurasi beserta tanggal terakhir diperbarui.
2. Biaya aktual per job dicatat sejak MVP, sehingga perkiraan bisa dibandingkan dengan kenyataan.
3. (P1) Perkiraan ditampilkan sebelum skill berbiaya berjalan. Peringatan muncul pada 80% batas, dan proses berhenti pada 100% sampai pemilik mengonfirmasi.

## 23. Strategi Pengujian

| Jenis uji | Yang diuji | Cara |
| --- | --- | --- |
| Unit | Skema zod, validator aturan kaku, perhitungan durasi dan safe zone | Uji otomatis dengan data benar dan salah |
| Penyelarasan | Naskah vs transkrip dengan kata hilang, tambahan, salah ejaan, dan angka | Data sintetis dengan hasil yang diharapkan |
| Titik potong | Deteksi akhir kalimat dan jeda | Transkrip contoh dengan jeda yang diketahui |
| Integrasi skill | Tiap skill LLM menghasilkan artefak valid | LLM tiruan dengan jawaban tetap, termasuk jawaban yang salah format |
| Ketergantungan | Perubahan hulu menandai hilir yang tepat sebagai usang, per scene | Skenario ubah artefak lalu cek status |
| Visual | Template dan caption tampil benar | Render beberapa frame sampel dan bandingkan dengan gambar acuan |
| Uji ujung ke ujung | Rekaman sampai MP4 | 5 rekaman uji dari kategori berbeda |
| Regresi | Perubahan template tidak merusak video lama | Render ulang video contoh dan cek hasilnya |
| Ponsel | Keterbacaan caption, sinkronisasi, dan safe zone | Tonton hasil di layar ponsel sungguhan |

**Data uji:** siapkan 5 rekaman uji beserta naskahnya, termasuk satu topik sensitif, satu dengan banyak angka dan istilah teknis, satu yang sengaja menyimpang dari naskah, satu tanpa naskah, dan satu panjang. Simpan hasil yang disetujui sebagai acuan.

## 24. Keamanan, Privasi, dan Operasional

1. **API key:** tidak pernah dicatat di log atau dikirim ke frontend secara utuh.
2. **Log:** isi prompt dan naskah boleh dicatat, tetapi key dibuang sebelum disimpan.
3. **Data keluar:** hanya teks yang diperlukan dikirim ke penyedia LLM. Audio tidak keluar dari laptop.
4. **Penyimpanan:** folder `data/` berisi database dan satu subfolder per seri (audio, aset, hasil render), sehingga mudah dicadangkan.
5. **Pencadangan:** salin folder data secara berkala. Pulihkan dengan menyalin kembali dan menjalankan pemeriksaan integritas.
6. **Retensi:** hasil render lama bisa dihapus tanpa menghapus artefak, karena video dapat dirender ulang. Rekaman asli tidak dihapus otomatis.
7. **Lisensi aset:** tiap aset mencatat sumber dan lisensi, dan aset tanpa lisensi tidak bisa dipakai pada video yang akan dipublikasikan.
8. **Konten sensitif:** video berkategori sensitif tidak bisa dirender final sebelum tinjauan ditandai.
9. **Pembaruan dependensi:** versi Remotion dan paket terkait dikunci, diperbarui terencana, lalu diuji dengan video contoh.

## 25. Glosarium dan Definisi Selesai

### 25.1 Glosarium

| Istilah | Arti |
| --- | --- |
| Seri | Wadah sekumpulan video dengan bible yang sama |
| Bible | Pengaturan bersama seri: karakter, gaya, kecepatan bicara, rasio, musik |
| Artefak | Satu kebutuhan video yang disimpan dengan keadaan, flag usang, dan versi |
| Skill | Definisi tugas AI yang menghasilkan satu jenis artefak |
| Checklist | Daftar status semua artefak wajib sebuah video |
| Usang | Flag artefak yang hulunya berubah dan perlu diperbarui |
| Kata berwaktu | Kata dengan waktu mulai dan selesai di dalam audio |
| Penyelarasan | Mencocokkan kata naskah dengan kata hasil Whisper untuk mendapatkan teks yang benar dengan waktu yang tepat |
| Titik potong | Posisi di antara dua kata yang boleh menjadi batas scene |
| Ketukan visual | Perubahan visual di tengah scene, misalnya ganti ekspresi atau poin baru |
| Safe zone | Area layar yang aman dari tombol dan keterangan platform |
| BYOK | Memakai API key milik pengguna sendiri |
| Hook | Bagian pembuka yang menahan perhatian dalam beberapa detik pertama |

### 25.2 Definisi selesai (MVP, akhir tahap 3)

MVP dianggap selesai jika semua hal berikut terpenuhi lewat CLI dan Remotion Studio:

1. Satu seri dengan bible dapat dibuat, dan video baru mewarisinya.
2. Skill Naskah menghasilkan naskah siap baca dari topik dan durasi.
3. Rekaman utuh dapat diunggah, ditranskripsi lokal, diselaraskan dengan naskah (jika ada), dan dipecah menjadi titik potong.
4. Skill Scene menghasilkan scene yang lolos validasi, dengan batas hanya di titik potong.
5. Caption menyorot kata dengan waktu yang terasa tepat saat ditonton di ponsel.
6. Pemeriksa kualitas menghalangi render saat aturan kaku gagal, termasuk tinjauan konten sensitif.
7. Perubahan artefak hanya menandai scene yang terdampak sebagai usang.
8. Satu video 9:16 sepanjang sekitar 45 detik dapat dibuat dari rekaman sampai MP4 tanpa mengedit file manual, selain koreksi transkrip dan bible.
9. Lima rekaman uji lolos uji ujung ke ujung.

## 26. Pertanyaan Terbuka

- Model Whisper mana yang cukup akurat untuk Bahasa Indonesia dan cukup cepat di laptop?
- Perangkat dan tempat rekaman apa yang akan dipakai, dan apakah perlu peredam bising otomatis?
- Apakah karakter dibuat sendiri, atau memakai aset siap pakai yang berlisensi?
- Kapan jalur TTS benar-benar dibutuhkan, dan penyedia mana yang memberi timestamp per kata untuk Bahasa Indonesia?
- Batas biaya per video yang nyaman untuk pemilik berapa?
- Apakah platform akan dibuka untuk pengguna lain di masa depan? Jika ya, BYOK dan isolasi data perlu dirancang ulang.
