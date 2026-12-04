# PRD — Creative Hub: Platform Generator Video Animasi (Remotion)

Dec 5, 2026 · @Fauzi · Revisi 3

Platform pribadi untuk membuat video animasi 2D, terutama **konten teknologi** (kode, perintah terminal, konsep arsitektur), untuk TikTok, Instagram, dan YouTube. Alurnya lima tahap: pemilik menulis **ide**, AI menyusun **naskah** yang direview pemilik, AI memecah naskah menjadi **storyboard** lengkap dengan asetnya, pemilik merekam **suara** yang otomatis disinkronkan, lalu sistem memeriksa dan **merender** video. Semua visual dibuat oleh template Remotion dari data terstruktur, bukan oleh model video generatif.

Mockup antarmuka: [Creative Hub — Mockup Aplikasi](https://claude.ai/artifact/RPCHr5RvfZGPCCSC1somr2).

## 0. Perubahan dari Revisi 2

| Area | Revisi 2 | Revisi 3 |
| --- | --- | --- |
| Alur utama | Rekaman dulu, lalu scene dipecah dari audio | **Ide → Naskah → Storyboard → Suara → Render.** Storyboard dibuat sebelum rekaman |
| Titik review | Checklist umum | Empat gerbang: **alur, naskah (terkunci), storyboard, render** |
| Jangkar scene | Indeks kata dan titik potong dari jeda audio | **Indeks kalimat naskah.** Waktu diisi setelah rekaman diselaraskan |
| Skill LLM | Naskah, Scene | **Alur, Naskah, Storyboard, Aset**, dan Metadata (P1) |
| Fokus konten | Umum, contoh kesehatan | **Teknologi** sebagai fokus utama, topik lain tetap bisa |
| Template MVP | Title, Character, List | Ditambah **Code, Terminal, Diagram, Compare** |
| Aset | Library tetap | Aset teknologi berupa **data yang digambar template**. Kode dan perintah buatan AI wajib dicek |
| Rasio MVP | 9:16 | **9:16 dan 16:9** |
| Karakter | Ginjal (contoh) | Sistem karakter plug-in, maskot umum bawaan **Kursor** |
| Metadata unggah | Nanti | Judul, deskripsi, chapter, tag dari naskah (P1) |
| Struktur kode | `packages/video`, `packages/core`, `apps/studio` | `remotion/`, `core/`, `studio/` di satu workspace |
| Status | Rencana | Tahap renderer dasar (Tahap 1 lama) sudah jalan di `remotion/` |

## 1. Ringkasan

- **Masalah:** membuat video edukasi teknologi yang rapi butuh waktu lama: menulis naskah, menggambar diagram, menyiapkan potongan kode, merekam, lalu menyunting. Video AI mentah tidak bisa menampilkan kode atau diagram dengan akurat.
- **Solusi:** AI mengerjakan bagian yang berulang (menyusun alur, menulis naskah, memecah scene, membuat data aset), pemilik memutuskan di setiap gerbang, dan Remotion merender visual dari template yang konsisten.
- **Pengguna:** satu orang (pemilik, software engineer), dipakai di laptop sendiri (Windows).
- **Target kualitas:** maskot 2D, judul animasi, kode dan diagram yang muncul mengikuti narasi, caption yang menyorot kata per kata.
- **Model AI:** BYOK, memakai API key milik sendiri. Transkripsi berjalan lokal.

## 2. Tujuan dan Non-Tujuan

**Tujuan**

1. Video baru bisa dimulai hanya dengan ide, durasi, dan format.
2. Pemilik memegang kendali di setiap gerbang: tidak ada tahap berikutnya yang berjalan sebelum tahap sebelumnya disetujui.
3. Kode, perintah, dan klaim teknis yang tampil di video sudah dicek, oleh mesin bila bisa dan oleh pemilik bila tidak.
4. Satu seri menghasilkan banyak video dengan karakter, warna, dan gaya yang konsisten.
5. Video bisa dibuat dalam format portrait (9:16) dan landscape (16:9).
6. Perubahan kecil hanya mengulang bagian yang terdampak.

**Non-tujuan (versi awal)**

- Tidak membuat video fotorealistik atau gambar dengan model generatif.
- Tidak ada multi-pengguna, penagihan, atau penerbitan otomatis ke platform.
- Tidak ada editor timeline bebas seperti editor video umum.
- Tidak menggambar ulang logo atau meniru tampilan aplikasi pihak lain (lihat §8.5).

## 3. Kasus Penggunaan Utama

| Kasus | Contoh | Hasil |
| --- | --- | --- |
| Tips kode singkat | "Nullish coalescing di JavaScript", 45 detik | Video 9:16 dengan scene Code dan caption |
| Konsep arsitektur | "Kenapa Redis cepat?", 90 detik | Video 16:9 dengan Diagram, Compare, Terminal, chapter YouTube |
| Cerita bug | "Bug zona waktu di production", 60 detik | Video 9:16 dengan Terminal dan Code |
| Seri konten | 10 video git | Semua video mewarisi bible seri |
| Topik non-teknologi | "Kenapa langit biru?" | Seri terpisah dengan maskot dan warna sendiri |
| Perubahan cepat | Ganti diagram satu scene | Hanya scene itu yang diulang |

## 4. Ruang Lingkup

| Area | MVP | Berikutnya |
| --- | --- | --- |
| Seri | Banyak seri, bible per seri | Template seri siap pakai |
| Alur | 5 tahap dengan 4 gerbang review | Mode cepat: lewati review alur |
| Skill LLM | Alur, Naskah, Storyboard, Aset | Metadata unggah, revisi berbasis instruksi per bagian |
| Suara | Rekam sendiri dan unggah, Whisper lokal, penyelarasan dengan naskah | Rekam di browser, TTS, rekam ulang per scene |
| Karakter | Sistem plug-in, maskot Kursor dengan 5 ekspresi | Banyak karakter per seri, Rive atau Lottie |
| Template | Title, Character, List, Code, Terminal, Diagram, Compare, **Chat, Alur** | Template topik lanjutan: Key-Value/Cache, Request HTTP, Antrean, Kontainer, Query database, Browser; Stat, Quote, Timeline |
| Rasio | 9:16 dan 16:9 | 1:1, 4:5, versi portrait turunan dari landscape |
| Output | MP4, caption SRT | Thumbnail, judul, deskripsi, chapter, tag |
| Antarmuka | CLI dan Remotion Studio | Aplikasi web Studio sesuai mockup |

## 5. Alur Pengguna

| Tahap | Pelaku | Isi | Gerbang |
| --- | --- | --- | --- |
| 01 Ide | Pemilik | Ide, seri, durasi, format, penonton, sumber suara | — |
| 02 Naskah | AI lalu pemilik | AI menyusun alur (hook, poin, penutup). Setelah alur disetujui, AI menulis naskah lengkap per bagian | **Alur disetujui**, lalu **naskah disetujui dan dikunci** |
| 03 Storyboard | AI lalu pemilik | AI memecah naskah menjadi scene berdasarkan kalimat, memilih template, dan membuat data aset. Aset hasil AI yang berisiko ditandai "perlu cek" | **Storyboard disetujui**, semua aset "perlu cek" sudah dicek |
| 04 Suara | Pemilik lalu sistem | Pemilik merekam naskah dan mengunggah. Sistem mentranskripsi, menyelaraskan dengan naskah, dan mengisi waktu setiap scene | Otomatis, kecuali ada kata atau scene yang meragukan |
| 05 Render | Sistem lalu pemilik | Pemeriksa kualitas, pratinjau, pilihan output, render | **Pemilik menekan render** |

Aturan alur:

1. Tahap berikutnya hanya bisa dibuka setelah gerbang tahap sebelumnya lolos.
2. **Naskah yang disetujui terkunci.** Membuka kuncinya membuat storyboard dan suara menjadi usang, dan pemilik diperingatkan bahwa rekaman mungkin perlu diulang.
3. Storyboard dibuat sebelum rekaman karena batas scene mengikuti kalimat naskah, bukan detik. Durasi per scene di storyboard masih perkiraan (jumlah kata ÷ kecepatan bicara seri).
4. Jalur cadangan (P1): pemilik mengunggah rekaman tanpa naskah. Transkrip yang sudah dikoreksi menjadi naskah terkunci, lalu alur berlanjut ke storyboard.

## 6. Kebutuhan Fungsional

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| F1 | Membuat dan mengelola seri beserta bible (maskot, warna, font, format bawaan, template aktif, glosarium, kecepatan bicara) | P0 |
| F2 | Membuat video baru dari ide, seri, durasi, format, dan penonton | P0 |
| F3 | Skill Alur: ide menjadi hook, poin utama, dan penutup | P0 |
| F4 | Skill Naskah: alur menjadi naskah lengkap per bagian, dengan catatan asumsi, hal yang dihindari, dan klaim yang perlu dicek | P0 |
| F5 | Revisi naskah per bagian (tulis ulang, pendekkan) dan seluruhnya, lewat instruksi teks | P0 |
| F6 | Mengunci naskah dan memecahnya menjadi kalimat bernomor | P0 |
| F7 | Skill Storyboard: kalimat naskah menjadi scene dengan template, heading, ekspresi, dan spesifikasi aset | P0 |
| F8 | Skill Aset: membuat data aset per scene (kode, perintah terminal, diagram, perbandingan, daftar) | P0 |
| F9 | Validasi aset otomatis (parser bahasa bila tersedia, batas baris dan karakter) dan penandaan "perlu cek" | P0 |
| F10 | Unggah rekaman narasi utuh (WAV, MP3, M4A) dan praproses | P0 |
| F11 | Transkripsi lokal dengan Whisper, memakai glosarium seri sebagai petunjuk | P0 |
| F12 | Penyelarasan naskah dengan transkrip dan pemetaan kalimat ke waktu | P0 |
| F13 | Caption yang menyorot kata yang sedang diucapkan | P0 |
| F14 | Pemeriksa aturan kaku sebelum setiap gerbang dan sebelum render | P0 |
| F15 | Gerbang tinjauan manual untuk video berkategori sensitif | P0 |
| F16 | Render MP4 9:16 dan 16:9, normalisasi loudness | P0 |
| F17 | Pratinjau sebelum render (Remotion Studio di MVP, Remotion Player di Studio web) | P0 |
| F18 | Cache hasil berdasarkan hash masukan, per artefak dan per scene | P0 |
| F19 | Status artefak (kosong, draft, siap, terkunci) dengan flag usang per scene | P0 |
| F20 | Sistem karakter plug-in (satu folder per karakter, 5 ekspresi wajib) | P0 |
| F21 | Ekspor caption SRT | P1 |
| F22 | Skill Metadata: judul, deskripsi, chapter dari scene, tag | P1 |
| F23 | Thumbnail dari scene pilihan | P1 |
| F24 | Perkiraan dan batas biaya AI per video | P1 |
| F25 | Riwayat versi artefak dan pemulihan | P1 |
| F26 | Jalur rekaman tanpa naskah | P1 |
| F27 | Musik latar dengan ducking | P1 |
| F28 | Video panjang dirender per bagian | P1 |
| F29 | Versi portrait turunan dari video landscape (layout disusun ulang, wajib review) | P2 |
| F30 | TTS sebagai jalur suara kedua | P2 |
| F31 | Studio web sesuai mockup | P1 |

## 7. Skill dan Langkah Pipeline

Satu langkah menghasilkan satu jenis artefak. Langkah LLM didefinisikan dalam satu file berisi nama, masukan, prompt sistem (berversi), skema keluaran (zod), dan aturan validasi. Langkah kode adalah fungsi biasa di `core/` dengan skema keluaran yang sama ketatnya.

| Langkah | Jenis | Masukan | Keluaran | Gerbang / pemeriksaan |
| --- | --- | --- | --- | --- |
| Alur | LLM | ide, seri, durasi, format, penonton, bible | brief singkat, hook, poin utama, penutup | jumlah poin sesuai durasi · **review pemilik** |
| Naskah | LLM | alur yang disetujui, bible, glosarium | naskah per bagian, catatan AI | jumlah kata sesuai durasi · **review dan kunci** |
| Kalimat | Kode | naskah terkunci | kalimat bernomor dengan indeks kata | setiap kalimat ≤ 25 kata (saran) |
| Storyboard | LLM | kalimat, bible, template aktif, library | daftar scene: rentang kalimat, peran, template, heading, ekspresi, spesifikasi aset | lolos zod, cakupan kalimat lengkap · **review pemilik** |
| Aset | LLM + kode | spesifikasi aset per scene, bible | data aset (kode, terminal, diagram, compare, list) | validasi per jenis aset (§8.5), "perlu cek" harus dicentang |
| Audio | Kode | berkas rekaman | salinan render dan Whisper, durasi | berkas terbaca |
| Transkripsi | Kode (Whisper lokal) | salinan Whisper, glosarium | kata berwaktu mentah | tidak ada kata tanpa waktu |
| Penyelarasan | Kode | kata Whisper, naskah terkunci | kata final berwaktu, waktu per kalimat | kecocokan ≥ 80% |
| Caption | Kode | kata final, gaya, rasio | halaman dan baris caption | safe zone, batas baris |
| Rasio | Kode | format video | komposisi, resolusi, safe zone | terdaftar di konfigurasi |
| Pemeriksa kualitas | Kode + LLM (saran) | semua artefak | laporan per aturan | semua aturan kaku lolos |
| Metadata (P1) | LLM | naskah, scene, waktu | judul, deskripsi, chapter, tag | panjang judul, chapter mengikuti scene |

## 8. Aturan

Semua angka adalah nilai awal dan disimpan sebagai konfigurasi.

### 8.1 Status dan gerbang

1. Keadaan artefak: kosong, draft, siap, terkunci. **Usang** adalah flag terpisah.
2. Artefak naik ke siap hanya jika lolos pemeriksaan langkahnya.
3. Gerbang hanya bisa disetujui jika artefak tahap itu siap dan tidak usang.
4. Artefak terkunci tidak diubah oleh generate ulang. Jika hulunya berubah, artefak terkunci tetap ditandai usang.
5. Ketergantungan dilacak per scene. Mengubah aset satu scene hanya membuat scene itu usang. Mengubah kalimat naskah membuat semua scene yang memakai kalimat itu usang, ditambah suara.
6. Setiap perubahan artefak menyimpan versi baru.
7. Hash masukan dihitung per artefak dan per scene. Hash yang sama memakai hasil lama.

### 8.2 Skill LLM

1. LLM hanya menghasilkan JSON sesuai skema.
2. Keluaran wajib lolos zod. Jika gagal, pesan kesalahan dikirim balik dan dicoba ulang maksimal 3 kali.
3. Template, ekspresi, karakter, latar, dan ikon dibatasi enum dari library dan template aktif seri.
4. Skill Storyboard tidak boleh mengubah naskah. Ia hanya memilih rentang kalimat dan atribut visual.
5. Prompt disimpan di file dan diberi versi.
6. Setiap keluaran punya bagian `data`, `asumsi`, dan `peringatan`. Skill Naskah juga mengisi `klaim_perlu_dicek`.
7. Gagal setelah percobaan ulang: artefak tetap draft dengan pesan yang menyebut kolom bermasalah.

### 8.3 Naskah

1. Bagian pertama adalah hook yang menjawab mengapa penonton perlu peduli.
2. Satu poin memuat satu gagasan.
3. Jumlah kata total = durasi × kecepatan bicara seri (bawaan 2,5 kata/detik, dikalibrasi dari rekaman), toleransi ±10%.
4. Jumlah poin: sampai 30 detik 3 poin, 31–60 detik 4–5 poin, di atas 60 detik sekitar satu poin per 15 detik.
5. Kalimat pendek dan enak diucapkan. Istilah teknis ditulis seperti lazimnya dan tidak diterjemahkan paksa.
6. Tanpa angka benchmark spesifik kecuali pemilik memberikannya di ide. Klaim teknis yang bisa salah dimasukkan ke `klaim_perlu_dicek`.
7. Penutup berisi ringkasan atau ajakan.
8. Konten medis, hukum, atau keuangan: informasi umum, tanpa saran pasti, dan wajib ditinjau manual (aturan kaku).

### 8.4 Storyboard dan scene

1. Scene pertama berperan hook.
2. Batas scene **wajib** di batas kalimat (kaku).
3. Satu scene berisi 1–3 kalimat dan satu gagasan.
4. Durasi ideal per scene (saran): 9:16 2–6 detik, 16:9 3–10 detik. Scene minimal 1,2 detik (kaku, dicek setelah suara).
5. Scene lebih panjang dari 8 detik (9:16) atau 12 detik (16:9) sebaiknya punya ketukan visual: baris kode disorot, node diagram muncul, atau ekspresi berganti.
6. Heading maksimal 6 kata (kaku).
7. Hindari tiga scene berturut-turut dengan template yang sama (saran).

### 8.5 Aset

Aset adalah data yang digambar template, bukan gambar.

| Jenis | Isi | Batas (9:16 / 16:9) | Validasi otomatis | Perlu cek pemilik |
| --- | --- | --- | --- | --- |
| Code | bahasa, baris kode, baris yang disorot per ketukan | ≤ 8 baris × 32 karakter / ≤ 14 baris × 60 karakter | Parser bahasa bila tersedia (JSON, JavaScript, TypeScript, Python). Bahasa lain tanpa parser | Selalu, kecuali lolos parser dan pemilik menandai bahasa itu aman |
| Terminal | prompt, perintah, output contoh | ≤ 6 baris / ≤ 12 baris | Tidak ada perintah berbahaya dari daftar blokir (misalnya `rm -rf /`) | **Selalu**, karena output ditulis AI |
| Diagram | node (label, ikon), edge (arah, label), urutan muncul | ≤ 5 node / ≤ 8 node, label ≤ 3 kata | Semua edge merujuk node yang ada, graf terhubung | Tidak, kecuali ada label teknis baru |
| Compare | dua atau tiga sisi, poin per sisi, batang relatif opsional | ≤ 3 poin per sisi | Angka hanya boleh muncul jika ada di naskah | Jika memakai batang relatif |
| List | 2–5 poin, kata pemicu per poin | ≤ 8 kata per poin | Kata pemicu ada di rentang kalimat scene | Tidak |

Aturan tambahan:

1. Ikon hanya dari library ikon berlisensi jelas.
2. **Logo produk** (Redis, WhatsApp, Docker, dan lainnya) boleh tampil untuk menyebut produk yang dibahas, dengan syarat: berkasnya diunduh dari brand kit resmi pemiliknya ke `public/logo/`, tidak digambar ulang atau diubah, dan sumber serta aturan pemakaiannya dicatat di registri logo. Logo tidak boleh menyiratkan kerja sama atau dukungan resmi. Selama berkas belum ada, template menampilkan slot bernama produk. Video yang akan dipublikasikan dengan logo tanpa sumber ditolak (aturan kaku).
3. Tampilan aplikasi pihak lain tidak ditiru persis. Template Chat dan sejenisnya memakai tampilan generik dengan warna tema.
4. Kode dan perintah ditampilkan dengan font monospace dan warna kode dari tema.
5. Aset bertanda "perlu cek" menghalangi gerbang storyboard sampai pemilik mencentangnya.

### 8.6 Visual dan karakter

1. Karakter dibuat dari aset tetap (SVG, nanti Rive atau Lottie), satu folder per karakter, dengan viewBox yang sama untuk semua ekspresi.
2. Ekspresi wajib: netral, senang, sedih, kaget, bicara.
3. Maskot bawaan **Kursor** bersifat umum (tidak terikat topik) dan menjadi pilihan awal seri teknologi.
4. Gaya visual (warna, font, tema kode, latar, gaya heading, warna maskot) berasal dari **paket tema** yang dipilih bible. Tema awal: Cetak Biru, Terminal Malam, Cabang, Log Debug, Langit Pagi, Merah Muda. Semua video dalam satu seri memakai tema yang sama.
5. Maksimal 2 font untuk teks ditambah 1 font monospace, semuanya mendukung huruf Indonesia dan berlisensi jelas.
6. Kontras teks dan kode cukup untuk layar ponsel.

### 8.7 Suara, transkripsi, dan penyelarasan

1. Rekaman diunggah utuh, satu berkas per video. Format: WAV, MP3, M4A.
2. Praproses: simpan berkas asli, buat salinan 48 kHz untuk render dan 16 kHz mono WAV untuk Whisper, potong hening awal dan akhir di atas 0,5 detik.
3. Whisper berjalan lokal dengan bahasa dipaksa sesuai bible dan glosarium seri sebagai prompt awal.
4. Penyelarasan: normalisasi kedua sisi (huruf kecil, tanpa tanda baca, angka ditulis sebagai kata), lalu selaraskan per kata dengan edit distance. Kata yang cocok mengambil waktu Whisper. Kata naskah yang tidak cocok mendapat waktu interpolasi dan ditandai.
5. Waktu kalimat = mulai kata pertama sampai selesai kata terakhir. Waktu scene diturunkan dari kalimatnya.
6. Kecocokan di bawah 80%: tahap suara tidak lolos, pemilik diminta merekam ulang atau mengoreksi.
7. Teks caption selalu dari naskah. Waktu selalu dari rekaman.
8. Loudness akhir sekitar -14 LUFS dengan `ffmpeg loudnorm` dua kali proses setelah render.
9. Musik latar (P1) diturunkan 15–20 dB saat narasi, hanya dari sumber bebas royalti dengan lisensi tercatat.

### 8.8 Caption

1. Caption menyorot kata yang sedang diucapkan.
2. Maksimal 2 baris. Batas karakter per baris: 9:16 sekitar 24, 16:9 sekitar 42.
3. Caption di dalam safe zone. 9:16: sisakan sekitar 10% atas, 20% bawah, 12% kanan.
4. Halaman baru pada jeda ≥ 0,3 detik, akhir kalimat, dan batas scene. Hindari halaman berisi satu kata (saran).
5. Ukuran huruf minimal 48 px pada sisi pendek 1080. Huruf dikecilkan otomatis bila baris tidak muat.

### 8.9 Rasio dan render

| Format | Rasio | Resolusi | FPS | Status |
| --- | --- | --- | --- | --- |
| Portrait (TikTok, Reels, Shorts) | 9:16 | 1080×1920 | 30 | MVP |
| Landscape (YouTube) | 16:9 | 1920×1080 | 30 | MVP |
| Feed Instagram | 1:1 atau 4:5 | 1080×1080 atau 1080×1350 | 30 | Berikutnya |

1. Template yang sama dipakai untuk semua rasio dengan tata letak turunan dari ukuran frame, bukan posisi absolut.
2. Format dipilih di tahap Ide. Storyboard dibuat untuk format itu. Versi format lain adalah turunan yang wajib direview (P2).
3. Batas durasi platform disimpan di konfigurasi dan dicek sebelum render.
4. Hasil render diberi nama berisi seri, video, rasio, dan versi.

### 8.10 Biaya dan keamanan

1. API key tidak pernah ditulis di kode, log, atau berkas hasil. MVP memakai `.env` yang tidak masuk git. Studio web menyimpannya terenkripsi.
2. Setiap panggilan LLM dicatat (skill, model, token, biaya perkiraan).
3. Hasil yang tidak berubah di-cache.
4. (P1) Perkiraan biaya tampil sebelum skill berjalan, dengan batas biaya per video.
5. Audio tidak dikirim ke layanan luar. Hanya teks yang diperlukan dikirim ke penyedia LLM.

## 9. Kebutuhan Non-Fungsional

| Aspek | Target |
| --- | --- |
| Waktu proses | Video 60 detik: setiap skill LLM di bawah 1 menit, transkripsi dan render masing-masing di bawah 5 menit di laptop |
| Waktu total | Dari ide sampai MP4 di bawah 45 menit untuk video 60 detik, termasuk review dan rekam |
| Keandalan | Kegagalan satu langkah tidak menghapus artefak lain |
| Pemulihan | Job gagal bisa diulang dari artefak terakhir yang siap |
| Penyimpanan | Semua bahan video lokal di `konten/`, satu folder per video, mudah dicadangkan |
| Platform | Berjalan di Windows. Remotion, FFmpeg, dan whisper.cpp diuji di Windows |
| Kemudahan | MVP lewat CLI dan Remotion Studio. Studio web menyusul |

## 10. Arsitektur dan Teknologi

### 10.1 Struktur repo

```
Creative Hub/
├─ PRD.md
├─ package.json        npm workspaces: remotion, core, studio
├─ remotion/           komposisi, template, karakter, caption (sudah ada)
├─ core/               skema zod, aturan, skill LLM, pipeline audio, penyimpanan, CLI
├─ studio/             aplikasi web (server + UI), tahap akhir
├─ konten/             satu folder per seri dan per video (lihat §11)
└─ data/               di luar git: indeks SQLite dan antrean job
```

`core/` adalah satu-satunya pemilik skema data. `remotion/` dan `studio/` mengimpornya.

### 10.2 Teknologi

| Lapisan | Pilihan |
| --- | --- |
| Render | Remotion 4 (React, TypeScript), FFmpeg |
| Animasi | `spring()`, `interpolate()`, deterministik dari nomor frame |
| Karakter | SVG plug-in (nanti Rive atau Lottie) |
| Syntax highlight kode | Library highlight yang berjalan saat build data (misalnya Shiki), hasilnya disimpan sebagai token berwarna |
| Transkripsi | whisper.cpp lokal |
| Validasi | zod |
| Basis data | SQLite |
| Antrean job | Tabel job di SQLite |
| LLM | OpenCode Go sebagai penyedia pertama (BYOK), di belakang antarmuka penyedia yang sama supaya bisa diganti |
| Studio web | Server Node ringan dan React dengan Remotion Player |
| Uji | Vitest, render frame sampel untuk uji visual |

**Prinsip desain:**

- LLM menghasilkan data, template menghasilkan tampilan.
- Naskah adalah sumber kebenaran untuk teks. Rekaman adalah sumber kebenaran untuk waktu.
- Setiap penyedia (LLM, TTS nanti) berada di belakang antarmuka yang sama.

## 11. Penyimpanan: folder per video

**Folder adalah sumber kebenaran.** Setiap seri dan setiap video punya foldernya sendiri di `konten/`, berisi semua bahan dan dokumentasinya. SQLite hanya indeks dan antrean job, dan bisa dibangun ulang dari folder. Dengan begitu pemilik, skill AI di Creative Hub, dan agen coding seperti OpenCode bisa membaca dan mengubah isi video langsung lewat file, dan semuanya mudah dicadangkan atau dimasukkan ke git.

```
konten/
├─ seri/<id-seri>/
│  ├─ seri.json           bible: tema, maskot, format, template aktif, glosarium
│  └─ aset/               aset bersama seri + aset.json (ai/, unduhan/, manual/)
└─ video/<tanggal>-<slug>/
   ├─ video.json          ide, seri, format, durasi, tahap aktif, status gerbang
   ├─ README.md           ringkasan otomatis: gerbang, tindakan yang perlu, daftar aset
   ├─ 01-ide.md
   ├─ 02-naskah/          alur.json, naskah.md (boleh diedit tangan), riwayat/
   ├─ 03-storyboard/      storyboard.json, aset/<id>.json (data Code, Terminal, Alur, ...)
   ├─ aset/               aset.json + ai/ + unduhan/ + manual/
   ├─ 04-suara/           rekaman, transkrip.json, laporan.md
   ├─ 05-render/          MP4, thumbnail, SRT, metadata.md, laporan-qc.md
   └─ catatan/            riset dan referensi; dibaca AI saat menulis naskah
```

**Tiga cara aset masuk**

| Asal | Folder | Oleh | Wajib dicatat di `aset.json` |
| --- | --- | --- | --- |
| Dibuat AI | `aset/ai/` | Skill Aset | skill dan versi prompt pembuat, `status_cek` (awal: perlu cek) |
| Diambil dari web | `aset/unduhan/` | AI lewat browser atau pemilik | URL sumber, lisensi, tanggal diambil |
| Ditambah manual | `aset/manual/` | Pemilik | lisensi atau "milik sendiri" |

Aturan:

1. File yang ditaruh langsung di folder aset dideteksi otomatis dan didaftarkan dengan status "perlu dilengkapi".
2. Pengambilan dari web hanya dari sumber berlisensi jelas: brand kit resmi (logo), Wikimedia Commons, set ikon open source, dokumentasi berlisensi terbuka. Bukan hasil pencarian gambar acak.
3. Aset tanpa lisensi boleh dipakai di pratinjau, tetapi render untuk dipublikasikan ditolak (aturan kaku).
4. Perubahan file oleh pemilik atau agen lain terdeteksi lewat hash, lalu artefak yang terdampak ditandai usang seperti biasa.
5. Render memakai folder video sebagai `publicDir` Remotion, jadi aset dirujuk dengan path relatif folder video.
6. Media besar (audio, video) tidak masuk git.

**Indeks SQLite** (bisa dibangun ulang): `seri`, `video`, `artifact` (path, hash, versi, keadaan, usang), `gerbang`, `job`, `asset` (path, asal, lisensi, status).

## 12. Kontrak Data

Contoh bentuk data. Semua dikodekan sebagai skema zod di `core/`.

### 12.1 Ide

```json
{
  "teks": "Jelaskan kenapa Redis cepat: di memori, satu thread dengan event loop, struktur data sederhana. Tutup dengan kapan tidak pakai Redis.",
  "seri_id": "system-design-santai",
  "durasi_detik": 90,
  "format": "16:9",
  "penonton": "pemula",
  "sumber_suara": "rekam"
}
```

### 12.2 Naskah (terkunci)

```json
{
  "versi": 3,
  "bagian": [
    { "id": "hook", "peran": "hook", "judul": null, "teks": "Banyak aplikasi menaruh Redis di depan database-nya supaya respons terasa instan. Kenapa Redis bisa secepat itu? Ada tiga alasan." }
  ],
  "kalimat": [
    { "i": 0, "bagian": "hook", "teks": "Banyak aplikasi menaruh Redis di depan database-nya supaya respons terasa instan.", "kata_mulai": 0, "kata_selesai": 10 }
  ],
  "catatan": {
    "asumsi": ["Penonton tahu apa itu database dan cache."],
    "dihindari": ["Angka latensi spesifik."],
    "klaim_perlu_dicek": ["Eksekusi perintah Redis berjalan di satu thread."]
  }
}
```

### 12.3 Scene (storyboard)

```json
{
  "id": "s05",
  "peran": "isi",
  "template": "diagram",
  "heading": "Satu thread, event loop",
  "kalimat_mulai": 9,
  "kalimat_selesai": 10,
  "karakter": { "id": "kursor", "ekspresi": "bicara" },
  "latar": "polos",
  "aset": "a05",
  "ketukan": [
    { "pada_kata": 112, "aksi": "munculkan", "target": "n3" }
  ]
}
```

Setelah tahap suara, kode menambahkan `mulai_ms` dan `selesai_ms` dari waktu kalimat.

### 12.4 Aset

```json
{ "id": "a05", "jenis": "diagram",
  "node": [ { "id": "n1", "label": "SET" }, { "id": "n2", "label": "GET" }, { "id": "n3", "label": "INCR" }, { "id": "n4", "label": "thread utama", "sorot": true } ],
  "edge": [ { "dari": "n3", "ke": "n4" } ],
  "urutan": ["n1", "n2", "n3", "n4"],
  "status_cek": "lolos-otomatis" }
```

```json
{ "id": "a04", "jenis": "terminal",
  "baris": [
    { "tipe": "perintah", "teks": "redis-cli SET user:42 \"Fauzi\"" },
    { "tipe": "output", "teks": "OK" }
  ],
  "status_cek": "perlu-cek" }
```

```json
{ "id": "a06", "jenis": "code", "bahasa": "javascript",
  "baris": ["const nama = input ?? 'tamu';"],
  "sorot": [ { "baris": 1, "pada_kata": 140 } ],
  "status_cek": "lolos-parser" }
```

### 12.5 Transkrip

```json
{
  "audio": { "id": "a1", "durasi_ms": 89300, "sumber": "unggah" },
  "kecocokan": 0.97,
  "kata": [ { "i": 0, "teks": "Banyak", "mulai_ms": 120, "selesai_ms": 480, "interpolasi": false } ],
  "kalimat": [ { "i": 0, "mulai_ms": 120, "selesai_ms": 4310 } ],
  "dikoreksi": [ { "i": 3, "dengar": "radis", "jadi": "Redis" } ]
}
```

### 12.6 Laporan pemeriksa kualitas

```json
{
  "video_id": "v1",
  "ringkasan": { "lolos": 18, "gagal": 0, "saran": 1 },
  "hasil": [
    { "aturan": "8.4-5", "jenis": "saran", "artefak": "s05", "status": "saran", "pesan": "Scene 15,2 detik tanpa ketukan visual" }
  ]
}
```

## 13. Template Scene

| Template | Dipakai untuk | Isi | Animasi | Batas | Tahap |
| --- | --- | --- | --- | --- | --- |
| Title | Pembuka, penegasan | heading, subjudul | heading masuk dengan spring | heading ≤ 6 kata | MVP |
| Character | Maskot bicara atau bereaksi | heading kecil, karakter, ekspresi | karakter masuk ~0,5 detik, idle, lip-sync | heading ≤ 6 kata | MVP |
| List | Daftar poin | judul, 2–5 poin | poin muncul saat kata pemicunya diucapkan | ≤ 8 kata per poin | MVP |
| Code | Potongan kode | bahasa, baris, sorotan | baris disorot sesuai ketukan, sisanya redup | §8.5 | MVP |
| Terminal | Perintah dan output | prompt, perintah, output | perintah diketik per karakter, output muncul setelahnya | §8.5 | MVP |
| Diagram | Arsitektur, alur data | node, edge, urutan | node dan edge muncul sesuai urutan dan ketukan | §8.5 | MVP |
| Compare | A vs B | 2–3 sisi, poin, batang relatif | sisi muncul bergantian | §8.5 | MVP |
| Chat | Percakapan di aplikasi pesan | ponsel generik, 1–6 pesan kiri/kanan, status terkirim/dibaca, ikon atau logo di header | pesan muncul saat kata pemicunya, indikator mengetik sebelum pesan masuk | ≤ 80 karakter per pesan | MVP (prototipe ada) |
| Alur | Perjalanan data antar komponen | 2–4 node (ikon atau logo), langkah berupa paket berjalan atau aksi di node | paket bergerak tepat saat narasi menyebutnya; mendatar di 16:9, bersusun di 9:16 | label langkah ≤ 3 kata, ≤ 8 langkah | MVP (prototipe ada) |
| Stat | Angka penting | angka, label | angka naik dari nol | angka harus ada di naskah | Berikutnya |
| Quote | Kutipan | kutipan, sumber | fade | ≤ 20 kata | Berikutnya |
| Transisi | Antar scene | fade | ~0,3 detik, crossfade tanpa layar kosong | — | MVP |

Karakter: lapisan bernama tetap (badan, mata, pupil, mulut, pipi, detail), lip-sync dari amplitudo audio dengan cadangan per kata, idle mengambang, kedip tiap 3–5 detik, semua dihitung dari nomor frame.

Latar: gradien atau warna polos dari bible, partikel pelan dengan seed tetap. Seri teknologi memakai latar gelap yang tenang agar kode terbaca.

## 14. Antarmuka (Studio web)

Mengikuti mockup. Bahasa visual: latar terang hangat, garis tipis sebagai pemisah, tombol utama hitam, oranye hanya untuk tahap aktif dan aksi berikutnya, font Geist dan Geist Mono.

| Layar | Isi | Aksi utama |
| --- | --- | --- |
| Studio | Video yang menunggu tindakan (tahap dan status), daftar seri | Video baru, buka video, buka seri |
| Seri (bible) | Maskot dan ekspresinya, format bawaan, warna, template aktif, glosarium, aset dan lisensi | Simpan, video baru di seri ini |
| 01 Ide | Form ide, seri, format, durasi, penonton, suara; ringkasan langkah berikutnya | Buat alur |
| 02 Naskah | Tab alur dan naskah lengkap, bagian dengan perkiraan waktu, usulan revisi AI, catatan AI, istilah, instruksi revisi | Setujui alur, setujui naskah |
| 03 Storyboard | Kartu scene dengan pratinjau, narasi, aset dan statusnya, template aktif | Setujui storyboard, buat ulang |
| 04 Suara | Berkas rekaman, scene di atas gelombang audio, rencana vs rekaman, koreksi otomatis, kata meragukan | Lanjut ke render |
| 05 Render | Pratinjau, gerbang, saran, pilihan output, judul, chapter, tag | Render |

Keadaan yang ditangani di setiap layar: kosong, memuat (dengan langkah yang sedang berjalan), gagal (penyebab dan tombol ulangi), usang (dengan alasan), terkunci.

## 15. Metrik Keberhasilan

| Metrik | Target |
| --- | --- |
| Waktu dari ide sampai MP4 (60 detik) | di bawah 45 menit, termasuk review dan rekam |
| Naskah disetujui tanpa tulis ulang penuh | di atas 70% |
| Storyboard disetujui dengan ≤ 2 perubahan scene | di atas 70% |
| Aset kode yang lolos parser pada percobaan pertama | di atas 90% |
| Kecocokan rekaman dengan naskah | di atas 90% |
| Kesalahan teknis yang lolos ke video terbit | 0 |

## 16. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Kode atau perintah yang ditulis AI salah | Kredibilitas rusak | Parser, daftar blokir, "perlu cek" menghalangi gerbang |
| Klaim teknis keliru di naskah | Informasi salah | `klaim_perlu_dicek`, larangan angka benchmark tanpa sumber |
| Whisper salah mendengar istilah teknis | Waktu caption meleset | Glosarium sebagai prompt, penyelarasan dengan naskah |
| Rekaman menyimpang dari naskah | Scene tidak cocok | Ambang kecocokan, penandaan kata, rekam ulang |
| Kode terlalu panjang untuk layar ponsel | Tidak terbaca | Batas baris dan karakter per rasio |
| Template tidak rapi di salah satu rasio | Video jelek | Uji visual kedua rasio untuk setiap template |
| Logo dan merek pihak lain | Masalah merek dagang | Hanya logo resmi dari brand kit dengan sumber tercatat, dipakai apa adanya; tanpa sumber, render terbit ditolak |
| Lisensi font, ikon, atau musik | Video diturunkan | Lisensi tercatat, aset tanpa lisensi diblokir |
| Lisensi Remotion | Pelanggaran lisensi | Cek syarat bila dipakai di luar penggunaan pribadi |
| Biaya API | Biaya membengkak | Cache, catatan biaya, batas per video |

## 17. Roadmap

Rincian tugas, kriteria selesai, dan estimasi ada di dokumen rencana development.

| Milestone | Fokus | Hasil |
| --- | --- | --- |
| M0 | Fondasi workspace | `core/` berdiri, skema pindah dari `remotion/` |
| M1 | Renderer siap teknologi | 16:9, karakter plug-in + Kursor, template Code, Terminal, Diagram, Compare, scene berbasis kalimat |
| M2 | Pipeline suara | Rekaman menjadi waktu kalimat dan caption |
| M3 | Skill LLM | Ide menjadi alur, naskah, storyboard, dan aset |
| M4 | Penyimpanan, gerbang, pemeriksa kualitas | **MVP:** ide sampai MP4 lewat CLI |
| M5 | Studio web | Alur lengkap dari browser |
| M6 | Penyempurnaan | Metadata, thumbnail, versi portrait turunan, TTS |

Sudah selesai: proyek `remotion/` dengan template Title, Character, List, caption, skema zod, pemeriksa aturan kaku dasar, 6 paket tema, maskot Kursor dengan sistem karakter plug-in, 30 ikon garis orisinal, dan latar grid, titik, sirkuit. Diuji render 9:16 dan 16:9.

## 18. Glosarium

| Istilah | Arti |
| --- | --- |
| Seri | Wadah video dengan bible yang sama |
| Bible | Pengaturan seri: tema, maskot, format, template aktif, glosarium |
| Tema | Paket visual bersama: warna, font, tema kode, latar, gaya heading, warna maskot |
| Gerbang | Titik review yang harus disetujui pemilik sebelum tahap berikutnya |
| Alur | Kerangka video: hook, poin utama, penutup |
| Naskah terkunci | Naskah yang sudah disetujui; sumber teks untuk storyboard dan caption |
| Storyboard | Daftar scene beserta template dan asetnya |
| Aset | Data yang digambar template: kode, terminal, diagram, compare, list |
| Perlu cek | Tanda pada aset atau klaim yang wajib diperiksa pemilik |
| Ketukan visual | Perubahan visual di tengah scene |
| Penyelarasan | Mencocokkan kata naskah dengan kata rekaman untuk mendapat waktu |
| Usang | Flag artefak yang hulunya berubah |
| Safe zone | Area layar yang aman dari tombol platform |
| BYOK | Memakai API key sendiri |

## 19. Definisi Selesai MVP (akhir M4)

1. Seri dengan bible bisa dibuat. Video baru mewarisinya.
2. Dari ide, skill Alur dan Naskah menghasilkan naskah yang bisa direvisi dan dikunci.
3. Skill Storyboard dan Aset menghasilkan scene dengan template teknologi. Aset "perlu cek" menghalangi gerbang.
4. Rekaman diunggah, ditranskripsi lokal, diselaraskan, dan waktu scene terisi otomatis.
5. Caption tersinkron dan terbaca di ponsel untuk 9:16 dan di layar lebar untuk 16:9.
6. Pemeriksa kualitas menghalangi render saat aturan kaku gagal.
7. Perubahan satu scene hanya membuat scene itu usang.
8. Lima video uji (tiga teknologi 9:16, satu teknologi 16:9, satu non-teknologi) lolos ujung ke ujung tanpa mengedit file manual selain lewat perintah CLI.

## 20. Pertanyaan Terbuka

- Model OpenCode Go yang dipakai untuk setiap skill, dan detail API-nya (base URL, format, batas pemakaian).
- Model Whisper yang cukup akurat untuk Bahasa Indonesia campur istilah Inggris, dan cukup cepat di laptop.
- Batas biaya per video.
- Apakah Studio web nantinya dibuka untuk orang lain. Jika ya, BYOK dan isolasi data dirancang ulang.
