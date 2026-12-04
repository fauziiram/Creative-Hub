# PRD — Platform Generator Video Animasi (Remotion)

Dec 3, 2026 · @Fauzi

Platform pribadi yang mengubah topik menjadi banyak video animasi 2D untuk TikTok, Instagram, dan YouTube. Semua kebutuhan video (durasi, alur cerita, karakter, scene, audio, caption, rasio) disiapkan lewat checklist artefak yang digenerate skill AI, baru kemudian dirender dengan Remotion.

## 1. Ringkasan

- **Masalah:** membuat video edukasi animasi yang rapi dan konsisten memakan waktu, dan hasil dari AI video mentah sulit dikontrol.
- **Solusi:** pipeline berbasis template. AI menghasilkan data terstruktur (JSON), Remotion merendernya memakai aset dan template yang sudah dirancang.
- **Pengguna:** satu orang (pemilik), dipakai di laptop sendiri, hasil dibagikan ke media sosial.
- **Target kualitas:** gaya video maskot 2D dengan judul animasi, latar bergerak, dan caption yang menyorot kata per kata.
- **Model AI:** BYOK, memakai API key milik sendiri.

## 2. Tujuan dan Non-Tujuan

**Tujuan**

1. Satu project menghasilkan banyak video dengan karakter, gaya, dan suara yang konsisten.
2. Video baru bisa dibuat hanya dengan mengisi topik dan durasi.
3. Semua kebutuhan video dapat digenerate AI, diedit manual, atau diunggah.
4. Video tidak bisa dirender sebelum checklist kesiapan terpenuhi.
5. Satu video yang sama bisa dirender ke beberapa rasio platform.

**Non-tujuan (versi awal)**

- Tidak membuat video fotorealistik atau video mentah dari model generatif.
- Tidak ada multi-pengguna, penagihan, atau penerbitan otomatis ke platform.
- Tidak ada editor timeline bebas seperti editor video umum.

## 3. Kasus Penggunaan Utama

| Kasus | Contoh | Hasil |
| --- | --- | --- |
| Video edukasi pendek | Ginjal rusak diam-diam, 45 detik | Video 9:16 dengan maskot dan caption |
| Seri konten | 10 video bertema kesehatan | Semua video mewarisi bible project |
| Konten panjang | Penjelasan 5 menit untuk YouTube | Video 16:9, dirender per bagian lalu digabung |
| Perubahan cepat | Ganti narasi satu scene | Hanya scene itu yang diulang |

## 4. Ruang Lingkup

| Area | MVP | Berikutnya |
| --- | --- | --- |
| Project dan video | Satu project, banyak video, bible project | Template project siap pakai |
| Skill | Alur cerita, Scene, Narasi, Rasio | Skill lengkap (Brief, Pacing, Karakter, Caption) |
| Karakter | 1 karakter, 4–5 ekspresi (SVG) | Banyak karakter, Rive atau Lottie |
| Template scene | Judul, Karakter, Daftar poin | Statistik, Perbandingan, Kutipan, transisi |
| Audio | Gemini TTS, upload manual, Whisper | Penyedia TTS lain, musik dan SFX otomatis |
| Rasio | 9:16 | 16:9, 1:1, 4:5 |
| Render | Lokal, satu video per job | Antrean, render paralel, video panjang bertahap |
| Antarmuka | Checklist dan pratinjau Remotion Player | Editor scene visual, preset |

## 5. Alur Pengguna

1. Buat atau pilih **project** (karakter, tema, suara, rasio bawaan tersimpan di bible).
2. Buat **video baru**: isi topik, kategori, dan durasi.
3. Jalankan **Generate semua** atau jalankan skill satu per satu.
4. Tinjau **checklist**: tiap artefak berstatus kosong, draft, siap, atau terkunci.
5. Edit, ganti, atau unggah artefak yang kurang sesuai. Artefak di hilirnya otomatis ditandai usang.
6. Setelah semua artefak wajib siap, lihat **pratinjau**.
7. Pilih rasio lalu **render**, kemudian unduh MP4.

&#91;embedded content: alur pengguna · 5 langkah, 1 keputusan\]

Video baru dirender hanya setelah semua artefak siap; selama masih ada yang gagal, pemilik mengedit atau generate ulang, lalu memeriksa lagi.

## 6. Kebutuhan Fungsional

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| F1 | Membuat dan mengelola project beserta bible (karakter, tema, suara, gaya caption, rasio bawaan) | P0 |
| F2 | Membuat banyak video dalam satu project | P0 |
| F3 | Setiap kebutuhan video disimpan sebagai artefak dengan status kosong, draft, siap, terkunci | P0 |
| F4 | Tombol Generate Video hanya aktif jika semua artefak wajib berstatus siap | P0 |
| F5 | Setiap artefak dapat digenerate AI, diedit manual, atau diunggah | P0 |
| F6 | Ketergantungan antar artefak: perubahan di hulu menandai hilir sebagai usang | P0 |
| F7 | Pemeriksa kualitas otomatis sebelum artefak naik ke siap | P0 |
| F8 | Generate TTS per scene, dengan jalur upload audio sendiri | P0 |
| F9 | Timestamp per kata lewat Whisper untuk caption | P0 |
| F10 | Pratinjau video dengan Remotion Player sebelum render | P0 |
| F11 | Render ke MP4 dan unduh | P0 |
| F12 | Pilihan rasio dan resolusi per platform | P1 |
| F13 | Mode Generate semua yang menjalankan skill berurutan | P1 |
| F14 | Perkiraan biaya sebelum menjalankan skill | P1 |
| F15 | Cache hasil berdasarkan hash masukan | P1 |
| F16 | Riwayat versi tiap artefak dan kemampuan kembali ke versi lama | P1 |
| F17 | Video panjang dirender bertahap per bagian lalu digabung | P1 |
| F18 | Pengaturan API key (BYOK) dan pilihan penyedia TTS | P0 |
| F19 | Ekspor caption (SRT) | P2 |
| F20 | Library karakter, latar, dan musik yang bisa ditambah | P2 |

## 7. Daftar Skill

Satu skill menghasilkan satu jenis artefak. Setiap skill didefinisikan dalam satu file berisi: nama, masukan, prompt sistem, skema keluaran (zod), dan aturan validasi.

| Skill | Masukan | Keluaran | Pemeriksaan wajib |
| --- | --- | --- | --- |
| Brief | topik, tujuan, audiens, kategori | ringkasan, gaya, nada, kata kunci | semua kolom terisi, audiens jelas |
| Alur cerita | brief, durasi | hook, poin utama, penutup | ada hook, jumlah poin sesuai durasi |
| Pacing | alur cerita, platform | jumlah scene, detik per scene | total sesuai target, tiap scene 2–5 detik |
| Karakter | brief, library karakter | karakter dan ekspresi per scene | karakter dan ekspresi ada di library |
| Scene | alur cerita, karakter, pacing | daftar scene JSON | lolos zod, template dan aset valid |
| Narasi | scene, pilihan suara | naskah per scene, audio, timestamp kata | audio tidak kosong, timestamp lengkap |
| Caption | timestamp kata, gaya project | gaya dan posisi caption | muat di safe zone, tidak lebih dari 2 baris |
| Rasio | platform tujuan | komposisi, resolusi, safe zone | rasio dan resolusi terdaftar |
| Pemeriksa kualitas | semua artefak | laporan lolos atau gagal per aturan | semua aturan di bagian 8 |

**Urutan eksekusi:** Brief, Alur cerita, Pacing, Karakter, Scene, Narasi, Caption. Skill Rasio berdiri sendiri dan dipakai saat render.

**Skill yang dibuat lebih dulu (MVP):** Alur cerita, Scene, Narasi, Rasio. Artefak lain memakai nilai bawaan dari bible project.

## 8. Aturan yang Harus Ada

Semua angka di bawah adalah nilai awal. Simpan sebagai konfigurasi, bukan hardcode, karena akan disesuaikan setelah uji coba.

### 8.1 Aturan checklist dan status

1. Status artefak hanya boleh: kosong, draft, siap, terkunci.
2. Artefak naik ke **siap** hanya jika lolos semua pemeriksaan skill-nya.
3. Video hanya bisa dirender jika semua artefak wajib berstatus siap atau terkunci.
4. Artefak **terkunci** tidak ikut diubah oleh Generate semua atau generate ulang.
5. Jika artefak di hulu berubah, semua artefak di hilirnya menjadi **usang** dan harus diperbarui sebelum render.
6. Setiap perubahan artefak menyimpan versi baru, dan versi lama bisa dipulihkan.
7. Hash masukan dihitung per artefak. Jika hash tidak berubah, hasil lama dipakai tanpa memanggil AI.

&#91;embedded content: status artefak · 5 status\]

Hanya artefak yang lolos pemeriksaan naik ke siap, dan perubahan di hulu menurunkan hilirnya menjadi usang sampai dibuat ulang.

### 8.2 Aturan skill dan LLM

1. LLM hanya menghasilkan **JSON sesuai skema**, bukan kode atau teks bebas.
2. Keluaran wajib lolos validasi zod. Jika gagal, kirim pesan error ke LLM dan coba ulang maksimal 3 kali.
3. Nilai template, ekspresi, karakter, dan latar dibatasi **enum** dari library yang ada. LLM tidak boleh mengarang aset.
4. Setiap skill hanya membaca masukan yang didefinisikan, tidak mengubah artefak lain.
5. Prompt sistem skill disimpan di file dan diberi versi, supaya hasil bisa ditelusuri.
6. Jika setelah percobaan ulang tetap gagal, artefak ditandai draft dengan pesan kesalahan, dan proses berhenti di sana.

### 8.3 Aturan alur cerita dan scene

1. Scene pertama harus berisi **hook** yang menarik perhatian dalam 3 detik pertama.
2. Satu scene memuat satu gagasan.
3. Durasi scene 2–5 detik. Durasi akhir mengikuti panjang audio hasil TTS.
4. Narasi per scene paling banyak 15 kata (satu kalimat pendek, sesuai kecepatan bicara sekitar 3 kata per detik).
5. Video ditutup dengan ajakan atau ringkasan, bukan berhenti mendadak.
6. Bahasa mengikuti pilihan project (bawaan: Bahasa Indonesia, gaya santai dan edukatif).
7. Konten medis atau sensitif wajib berupa informasi umum dan tidak boleh memberi klaim yang pasti atau saran pengobatan.

### 8.4 Aturan audio

1. Audio dibuat **per scene** dan disimpan terpisah agar bisa diulang sebagian.
2. Setiap audio melewati Whisper untuk mendapatkan timestamp per kata, baik hasil TTS maupun hasil upload.
3. Teks yang tampil mengikuti naskah, sedangkan waktu mengikuti hasil Whisper.
4. Musik latar diturunkan sekitar 15–20 dB saat narasi berjalan.
5. Target loudness akhir sekitar -14 LUFS.
6. Musik dan SFX hanya dari sumber bebas royalti, dengan sumber dan lisensi dicatat di project.

### 8.5 Aturan visual dan aset

1. Karakter dibuat dari aset tetap (SVG, Rive, atau Lottie), bukan gambar AI per scene, demi konsistensi.
2. Setiap karakter punya ekspresi minimal: netral, senang, sedih, kaget, bicara.
3. Gaya visual (warna, font, bentuk) mengikuti bible project dan tidak berubah antar video dalam satu project.
4. Hanya 1–2 font per project, dan keduanya mendukung huruf Indonesia.
5. Kontras teks terhadap latar harus cukup agar terbaca di layar ponsel.
6. Semua aset (font, ikon, musik) harus punya lisensi yang jelas sebelum dipublikasikan.

### 8.6 Aturan caption

1. Caption menyorot **kata yang sedang diucapkan** dengan warna kontras.
2. Maksimal 2 baris dan sekitar 32 karakter per baris pada 9:16.
3. Caption berada di dalam **safe zone**. Nilai awal untuk 9:16: sisakan sekitar 10% tinggi di atas dan 20% di bawah.
4. Tidak ada teks penting di area yang tertutup tombol dan keterangan platform.

### 8.7 Aturan rasio dan render

| Platform | Rasio | Resolusi | FPS |
| --- | --- | --- | --- |
| TikTok, Reels, Shorts | 9:16 | 1080×1920 | 30 |
| YouTube | 16:9 | 1920×1080 | 30 |
| Feed Instagram | 1:1 atau 4:5 | 1080×1080 atau 1080×1350 | 30 |

1. Scene dan komponen yang sama dipakai untuk semua rasio, dengan layout fleksibel (bukan posisi absolut).
2. Batas durasi tiap platform disimpan di konfigurasi karena sering berubah, dan dicek terhadap total durasi sebelum render.
3. Bundle Remotion dibuat sekali lalu dipakai untuk semua render.
4. Video panjang dirender per bagian (5–10 scene), lalu digabung. Hanya bagian yang berubah yang dirender ulang.
5. Hasil render diberi nama berisi project, video, rasio, dan versi.

### 8.8 Aturan biaya, keamanan, dan BYOK

1. API key disimpan **terenkripsi** dan tidak pernah ditulis di kode, log, atau berkas hasil.
2. Tampilkan perkiraan biaya sebelum menjalankan skill atau Generate semua.
3. Setiap panggilan AI dan TTS dicatat (skill, model, jumlah token atau karakter, biaya perkiraan) di tabel job.
4. Ada batas biaya per video yang bisa diatur. Proses berhenti dan meminta konfirmasi jika terlampaui.
5. Hasil yang tidak berubah di-cache agar tidak membayar dua kali.

## 9. Kebutuhan Non-Fungsional

| Aspek | Target awal |
| --- | --- |
| Waktu proses | Video 45 detik 9:16 selesai (generate sampai render) dalam beberapa menit di laptop |
| Keandalan | Kegagalan satu skill tidak menghapus artefak lain |
| Pemulihan | Job yang gagal bisa diulang dari artefak terakhir yang siap |
| Penyimpanan | Semua data lokal, mudah dicadangkan |
| Keamanan | API key terenkripsi, tidak ada data dikirim selain ke penyedia AI yang dipilih |
| Kemudahan | Seluruh alur bisa dijalankan dari browser tanpa terminal |

## 10. Arsitektur dan Teknologi

| Lapisan | Pilihan awal |
| --- | --- |
| Render video | Remotion (React, TypeScript) dan FFmpeg |
| Karakter dan animasi | SVG, Rive atau Lottie, `spring()` dan `interpolate()` |
| Backend | Node.js |
| Antrean job | Antrean sederhana berbasis SQLite, atau BullMQ jika memakai Redis |
| Database | SQLite atau PostgreSQL |
| Frontend | React dengan Remotion Player untuk pratinjau |
| LLM | Gemini API atau penyedia lain lewat antarmuka yang sama (BYOK) |
| TTS | Gemini TTS dengan antarmuka yang bisa diganti, ditambah upload manual |
| Timestamp kata | Whisper (whisper.cpp lokal) |
| Validasi | zod |

**Prinsip desain:** LLM menghasilkan data, template menghasilkan tampilan. Setiap penyedia (LLM, TTS) berada di belakang antarmuka yang sama supaya mudah diganti.

## 11. Data Model

| Tabel | Isi utama |
| --- | --- |
| project | id, nama, bible (JSON) |
| video | id, project\_id, judul, kategori, status keseluruhan |
| artifact | id, video\_id, tipe, status, isi (JSON), input\_hash, versi, diperbarui |
| job | id, artifact\_id, jenis (skill, TTS, Whisper, render), status, biaya perkiraan, log |
| asset | id, project\_id, jenis (karakter, latar, musik, font), berkas, lisensi |

## 12. Metrik Keberhasilan

| Metrik | Target awal |
| --- | --- |
| Waktu dari topik ke video jadi | di bawah 15 menit untuk video 45 detik |
| Artefak yang lolos pemeriksaan pada percobaan pertama | di atas 80% |
| Video yang perlu diedit manual sebelum dipublikasikan | di bawah 30% |
| Biaya AI per video 45 detik | tetap di bawah batas yang ditetapkan pemilik |
| Video yang bisa dirender ulang ke rasio lain tanpa generate ulang | 100% |

## 13. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| LLM menghasilkan JSON tidak valid atau aset palsu | Render gagal | Validasi zod, enum aset, percobaan ulang |
| Pelafalan TTS salah untuk istilah teknis | Video tidak layak tayang | Uji suara per penyedia, jalur upload audio |
| Timestamp Whisper salah ejaan | Caption tidak cocok | Tampilkan teks naskah, pakai Whisper hanya untuk waktu |
| Biaya API membengkak | Biaya tak terkendali | Estimasi biaya, batas per video, cache |
| Karakter tidak konsisten | Video terlihat tidak profesional | Aset tetap, bukan gambar AI per scene |
| Lisensi font atau musik bermasalah | Video diturunkan platform | Catat lisensi aset, hanya sumber bebas royalti |
| Lisensi Remotion untuk penggunaan perusahaan | Pelanggaran lisensi | Cek syarat terbaru sebelum dipakai di luar penggunaan pribadi |
| Konten medis menyesatkan | Informasi keliru | Aturan konten sensitif, tinjau sebelum publikasi |

## 14. Roadmap

| Tahap | Fokus | Hasil |
| --- | --- | --- |
| 1 | Proyek Remotion, 1 karakter, 3 template, caption | Video 9:16 dari data manual |
| 2 | Skema artefak, status checklist, TTS, Whisper | Video 9:16 dengan audio dan caption otomatis |
| 3 | Skill Alur cerita, Scene, Narasi, Rasio, pemeriksa kualitas | Topik menjadi video tanpa data manual |
| 4 | Aplikasi web, antrean job, pratinjau | Alur lengkap dari browser |
| 5 | Rasio 16:9 dan 1:1, video panjang bertahap | Multi-platform dan video panjang |
| 6 | Skill lengkap, karakter dan tema tambahan, riwayat versi | Platform siap dipakai untuk banyak seri |

## 15. Spesifikasi Detail Skill

Bagian ini menjelaskan perilaku tiap skill secara rinci. Semua angka adalah nilai awal yang disimpan sebagai konfigurasi.

### 15.1 Ketentuan umum semua skill

1. **Masukan:** bible project, artefak hulu yang dibutuhkan, dan pengaturan pengguna (bahasa, durasi, platform).
2. **Keluaran:** objek JSON dengan tiga bagian: `data` (isi artefak), `asumsi` (hal yang diisi skill sendiri karena masukan kosong), dan `peringatan` (hal yang perlu ditinjau pemilik).
3. **Pengaturan model:** suhu rendah (sekitar 0,2 sampai 0,4) untuk skill yang menghasilkan struktur, sedikit lebih tinggi hanya untuk penulisan hook dan narasi.
4. **Bahasa:** mengikuti bible project. Istilah teknis ditulis seperti lazimnya dan tidak diterjemahkan paksa.
5. **Tanpa mengarang:** skill tidak boleh membuat id aset, template, atau karakter yang tidak ada di library.
6. **Jejak:** setiap hasil menyimpan versi prompt, nama model, hash masukan, dan waktu, agar bisa ditelusuri.
7. **Idempoten:** masukan dan versi prompt yang sama memakai hasil tersimpan, kecuali pengguna meminta generate ulang.
8. **Gagal dengan jelas:** jika tidak bisa memenuhi skema setelah percobaan ulang, skill mengembalikan pesan kesalahan yang menyebut kolom yang bermasalah, bukan hasil setengah jadi.

### 15.2 Skill Brief

- **Tujuan:** mengubah topik mentah menjadi ringkasan yang terarah.
- **Masukan:** topik, kategori, audiens (opsional), tujuan (opsional).
- **Keluaran:** judul kerja, tujuan video, audiens, nada, 3 sampai 5 kata kunci, hal yang wajib disebut, dan hal yang tidak boleh disebut.
- **Aturan:** jika audiens atau tujuan kosong, skill mengisi usulan dan menandainya sebagai asumsi. Topik sensitif (misalnya medis) menambah catatan kehati-hatian pada hal yang tidak boleh disebut, seperti klaim kesembuhan atau dosis.
- **Validasi:** semua kolom terisi, judul kerja tidak lebih dari 60 karakter.
- **Jika gagal:** artefak tetap draft dengan pesan kolom yang kosong.

### 15.3 Skill Alur cerita

- **Tujuan:** menyusun kerangka cerita yang menahan perhatian dari awal sampai akhir.
- **Masukan:** brief, durasi target, kategori.
- **Keluaran:** hook (satu atau dua kalimat), poin utama berurutan (satu gagasan dan satu kalimat inti per poin), dan penutup (ringkasan atau ajakan).
- **Aturan:** hook harus menjawab mengapa penonton perlu peduli dalam 3 detik pertama. Poin berurutan secara logis dan tidak mengulang. Tidak ada klaim tanpa dasar. Konten sensitif mengikuti aturan 8.3 poin 7.
- **Jumlah poin menurut durasi:** sampai 30 detik, 3 poin. Antara 31 dan 60 detik, 4 sampai 5 poin. Di atas 60 detik, sekitar satu poin tiap 10 sampai 15 detik.
- **Validasi:** ada hook dan penutup, jumlah poin sesuai durasi.
- **Jika gagal:** coba ulang dengan pesan jumlah poin yang diharapkan, lalu draft.

### 15.4 Skill Pacing

- **Tujuan:** membagi cerita menjadi scene dengan target waktu.
- **Masukan:** alur cerita, platform, durasi target.
- **Keluaran:** daftar scene dengan peran (hook, isi, transisi, penutup), target detik per scene, dan jumlah scene total.
- **Aturan:** tiap scene 2 sampai 5 detik. Total berada dalam kisaran 10% dari target dan tidak melebihi batas platform. Scene hook adalah yang terpendek yang masih efektif. Hindari tiga scene berturut-turut dengan template yang sama agar ritme tidak monoton.
- **Catatan:** pacing hanya perkiraan. Durasi akhir selalu mengikuti panjang audio hasil TTS.
- **Validasi:** total durasi, rentang per scene, dan peran hook di scene pertama.
- **Jika gagal:** koreksi otomatis dengan menggabung atau memecah scene, lalu tandai sebagai peringatan.

### 15.5 Skill Karakter

- **Tujuan:** memilih karakter dan ekspresinya untuk tiap scene.
- **Masukan:** brief, library aset project, alur cerita.
- **Keluaran:** karakter utama, karakter pendukung (opsional), dan peta ekspresi per scene.
- **Aturan:** hanya memakai id dari library. Ekspresi sesuai emosi narasi (misalnya kaget untuk fakta yang mengejutkan). Ekspresi berubah paling banyak sekali dalam satu scene. Pada MVP hanya ada satu karakter utama.
- **Validasi:** id karakter ada, setiap ekspresi tersedia pada karakter tersebut.
- **Jika gagal:** ganti ke ekspresi netral dan beri peringatan.

### 15.6 Skill Scene

- **Tujuan:** menghasilkan daftar scene lengkap yang siap dirender.
- **Masukan:** alur cerita, pacing, karakter, bible.
- **Keluaran:** daftar scene berisi id, peran, template, heading, narasi, karakter dan ekspresi, latar, dan elemen tambahan.
- **Aturan:** template dipilih menurut peran dan isi (hook memakai template Character atau Title, daftar memakai List, angka memakai Stat). Heading tidak lebih dari 6 kata. Narasi tidak lebih dari 15 kata. Latar dan elemen dari enum library. Tema warna mengikuti bible. Template yang belum tersedia tidak boleh dipakai.
- **Validasi:** lolos zod, semua id ada, panjang teks sesuai batas.
- **Jika gagal:** coba ulang maksimal 3 kali dengan pesan kesalahan, lalu draft.

### 15.7 Skill Narasi dan audio

- **Tujuan:** menghasilkan suara untuk tiap scene beserta waktu tiap kata.
- **Masukan:** scene, pilihan suara dan penyedia, bahasa.
- **Langkah:** (1) siapkan teks ucap dari narasi (angka, singkatan, dan istilah teknis dinormalisasi agar terlafal benar), (2) buat audio per scene lewat TTS atau terima unggahan, (3) jalankan Whisper untuk mendapat kata berwaktu, (4) simpan audio, kata berwaktu, dan durasi dalam milidetik.
- **Aturan:** teks yang tampil di layar tetap naskah asli, sedangkan teks ucap boleh dinormalisasi. Jeda antar scene sekitar 0,2 sampai 0,3 detik. Durasi scene sama dengan durasi audio ditambah jeda.
- **Validasi:** berkas audio ada, durasi lebih dari nol, jumlah kata hasil Whisper berbeda tidak lebih dari 20% dari naskah, tidak ada kata tanpa waktu.
- **Jika gagal:** ulangi TTS satu kali, lalu draft dengan saran untuk mengunggah audio sendiri.

### 15.8 Skill Caption

- **Tujuan:** menyusun caption yang mudah dibaca dan menyorot kata yang sedang diucapkan.
- **Masukan:** kata berwaktu, gaya caption dari bible, rasio.
- **Keluaran:** pengelompokan kata menjadi halaman dan baris, gaya (font, ukuran, warna dasar, warna aktif), dan posisi.
- **Aturan:** kelompokkan per frasa sehingga kata benda tidak terputus dari keterangannya jika memungkinkan. Halaman baru dimulai pada jeda 0,3 detik atau lebih. Maksimal 2 baris per halaman dan sekitar 32 karakter per baris pada 9:16. Ukuran huruf minimal sekitar 48 px pada lebar 1080. Kontras dijaga dengan garis tepi atau bayangan.
- **Validasi:** seluruh teks berada di dalam safe zone, tidak ada baris yang melebihi batas karakter.
- **Jika gagal:** kecilkan huruf bertahap sampai batas minimal, lalu pecah halaman.

### 15.9 Skill Rasio

- **Tujuan:** menentukan komposisi render untuk platform tujuan.
- **Masukan:** satu atau lebih platform tujuan.
- **Keluaran:** id komposisi, resolusi, fps, safe zone, dan batas durasi platform.
- **Aturan:** semua nilai berasal dari tabel konfigurasi, bukan dari AI. Jika total durasi melebihi batas platform, render ditolak kecuali pemilik memilih mengabaikannya. Satu video boleh memiliki beberapa rasio sekaligus.
- **Validasi:** rasio dan resolusi terdaftar di konfigurasi.
- **Catatan:** skill ini tidak memanggil LLM, cukup logika biasa.

### 15.10 Skill Pemeriksa kualitas

- **Tujuan:** menilai seluruh artefak sebelum video boleh dirender.
- **Masukan:** semua artefak video dan bible.
- **Keluaran:** laporan berisi tiap aturan, jenisnya, statusnya, artefak terkait, dan pesan.
- **Jenis aturan:** **kaku** (dijalankan dengan kode dan menghalangi render) dan **saran** (dinilai AI dan tidak menghalangi).
- **Aturan kaku:** semua aturan terukur di bagian 8, seperti panjang teks, total durasi, keberadaan aset, kelengkapan timestamp, dan safe zone.
- **Aturan saran:** kekuatan hook, kejelasan alur, kecocokan ekspresi dengan narasi, dan kemungkinan klaim yang berlebihan pada topik sensitif.
- **Tampilan:** ringkasan berbentuk jumlah lolos, gagal, dan peringatan, dengan tautan ke artefak yang bermasalah.

## 16. Kontrak Data

Contoh bentuk data utama. Semua dikodekan sebagai skema zod, dan contoh di bawah hanya ilustrasi.

### 16.1 Bible project

```json
{
  "bahasa": "id",
  "gaya": {
    "tema": "medis",
    "font_judul": "<nama-font>",
    "font_caption": "<nama-font>",
    "warna_aktif_caption": "#FFD84D"
  },
  "karakter_utama": "ginjal",
  "suara": { "penyedia": "gemini-tts", "nama": "<nama-suara>", "kecepatan": 1.0 },
  "rasio_bawaan": ["9:16"],
  "musik": { "id": "<id-musik>", "turun_saat_narasi_db": 18 }
}
```

### 16.2 Artefak Scene

```json
{
  "id": "s1",
  "peran": "hook",
  "template": "character",
  "heading": "RUSAK DIAM-DIAM",
  "narasi": "Penyakit ginjal sering berjalan tanpa rasa sakit.",
  "karakter": { "id": "ginjal", "ekspresi": "netral" },
  "latar": "sel-darah",
  "audio": { "berkas": "audio/v1/s1.mp3", "durasi_ms": 3400 },
  "kata": [
    { "teks": "Penyakit", "mulai_ms": 0, "selesai_ms": 520 }
  ]
}
```

### 16.3 Laporan pemeriksa kualitas

```json
{
  "video_id": "v1",
  "ringkasan": { "lolos": 11, "gagal": 1, "peringatan": 2 },
  "hasil": [
    {
      "aturan": "8.3-4",
      "jenis": "kaku",
      "artefak": "s3",
      "status": "gagal",
      "pesan": "Narasi 19 kata, batas 15 kata"
    }
  ]
}
```

### 16.4 Job

```json
{
  "id": "j42",
  "artefak": "a7",
  "jenis": "tts",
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
| U1 | membuat project dengan bible | Bible tersimpan dan setiap video baru di project itu mewarisinya |
| U2 | membuat video baru hanya dengan topik dan durasi | Semua artefak wajib muncul berstatus kosong pada checklist |
| U3 | menjalankan Generate semua | Skill berjalan berurutan, progres terlihat, dan proses berhenti di artefak yang gagal dengan pesan jelas |
| U4 | mengedit satu artefak | Artefak di hilirnya berstatus usang dan tidak ada panggilan AI yang berjalan tanpa perintah |
| U5 | mengunggah audio sendiri | Audio dipakai, Whisper tetap berjalan, dan caption tersinkron dengan audio itu |
| U6 | mengunci artefak yang sudah bagus | Artefak terkunci tidak berubah oleh generate ulang atau Generate semua |
| U7 | melihat checklist kesiapan | Tiap artefak menampilkan status, dan yang gagal menampilkan alasannya |
| U8 | melihat perkiraan biaya sebelum generate | Perkiraan tampil sebelum job berjalan, dan konfirmasi diminta jika melebihi batas |
| U9 | melihat pratinjau sebelum render | Pratinjau memutar video lengkap dengan audio dan caption dari artefak saat ini |
| U10 | merender ke beberapa rasio | Setiap rasio menghasilkan satu berkas dengan nama sesuai konvensi |
| U11 | kembali ke versi artefak sebelumnya | Versi dipulihkan dan artefak di hilirnya berstatus usang |
| U12 | membuat video panjang secara bertahap | Hanya bagian yang berubah yang dirender ulang |
| U13 | menyimpan API key | Key tersimpan terenkripsi dan tidak pernah tampil utuh di layar atau log |

## 18. Spesifikasi Antarmuka

| Layar | Isi | Aksi utama |
| --- | --- | --- |
| Daftar project | Kartu project, jumlah video, aktivitas terakhir | Buat project, buka project |
| Detail project | Bible (karakter, gaya, suara, rasio, musik), library aset | Ubah bible, tambah aset |
| Daftar video | Video dalam project dengan status keseluruhan | Buat video baru, duplikat, hapus |
| Halaman video | Checklist artefak di kiri, pratinjau di kanan, ringkasan laporan kualitas, perkiraan biaya | Generate semua, render |
| Editor artefak | Isi artefak (form atau JSON terstruktur), riwayat versi, hasil pemeriksaan | Simpan, generate ulang, kunci, unggah, pulihkan versi |
| Antrean job | Daftar job, status, log, biaya | Batalkan, ulangi |
| Pengaturan | API key, penyedia TTS, batas biaya, konfigurasi platform | Simpan, uji koneksi |

**Keadaan yang harus ditangani di setiap layar:**

- **Kosong:** pesan singkat dan satu tombol untuk memulai.
- **Memuat:** indikator progres, dan untuk job tampilkan langkah yang sedang berjalan.
- **Gagal:** pesan dalam bahasa sederhana, penyebab, dan tombol ulangi.
- **Usang:** penanda yang jelas pada artefak dan alasan (artefak hulu mana yang berubah).
- **Terkunci:** ikon kunci dan tombol buka kunci.

**Aturan antarmuka:**

1. Tombol Generate Video nonaktif sampai checklist terpenuhi, dan menampilkan alasan jika diarahkan kursor.
2. Perubahan yang belum disimpan memberi peringatan sebelum pengguna meninggalkan layar.
3. Aksi yang menghapus atau menimpa meminta konfirmasi dan menyebut dampaknya (misalnya jumlah artefak yang menjadi usang).
4. Pratinjau selalu memakai data artefak terbaru tanpa perlu render.

## 19. Spesifikasi Template Scene, Karakter, dan Caption

### 19.1 Template scene

| Template | Dipakai untuk | Isi | Animasi masuk | Batas |
| --- | --- | --- | --- | --- |
| Title | Pembuka atau penegasan satu gagasan | heading, subjudul opsional | heading muncul dengan spring | heading sampai 6 kata |
| Character | Karakter berbicara atau bereaksi | heading kecil, karakter, ekspresi | karakter masuk dengan spring sekitar 0,5 detik, lalu idle | heading sampai 6 kata |
| List | Daftar poin | judul, 2 sampai 5 poin | tiap poin muncul saat kata pertamanya diucapkan | sampai 8 kata per poin |
| Stat | Angka atau statistik penting | angka besar, label | angka naik dari nol sekitar 0,8 detik | angka harus ada di naskah |
| Compare | Perbandingan dua sisi | dua judul, poin tiap sisi | dua sisi muncul bergantian | sampai 3 poin per sisi |
| Quote | Kutipan | kutipan, sumber | muncul dengan fade | kutipan sampai 20 kata |
| Transisi | Antar scene | jenis: fade, slide, zoom | sekitar 0,3 detik | dipilih dari bible |

### 19.2 Karakter

- Setiap ekspresi adalah satu SVG dengan **viewBox yang sama**, sehingga bisa ditukar tanpa karakter melompat.
- Lapisan diberi nama tetap: badan, mata, pupil, mulut, pipi, dan detail.
- Ekspresi wajib: netral, senang, sedih, kaget, bicara.
- **Lip-sync sederhana:** mulut terbuka selama sebuah kata berlangsung dan menutup di antara kata, memakai timestamp kata.
- **Idle:** mengambang naik-turun dengan amplitudo kecil dan periode sekitar 3 detik, serta berkedip tiap 3 sampai 5 detik.
- Semua gerakan dihitung dari nomor frame, tanpa angka acak bebas, supaya hasil render selalu sama.

### 19.3 Latar

- Gradien dua sampai tiga warna dari tema bible, ditambah partikel yang bergerak pelan (sekitar 12 sampai 30 buah).
- Posisi partikel memakai fungsi acak berbasis seed tetap (`random('seed')` dari Remotion) agar deterministik.
- Latar boleh berganti antar scene dengan transisi fade.

### 19.4 Caption

- Warna dasar putih dan warna kata aktif kuning, mengikuti gaya contoh. Keduanya bisa diubah di bible.
- Garis tepi atau bayangan tipis untuk kontras di atas latar apa pun.
- Kata aktif bisa diberi sedikit penskalaan (sekitar 5%) agar lebih terasa.
- Posisi default di bawah-tengah di dalam safe zone, tetapi menyesuaikan rasio.
- Halaman caption berganti tepat pada kata pertama halaman berikutnya.

### 19.5 Audio saat render

- Narasi per scene digabung dengan jeda antar scene sesuai 15.7.
- Musik latar diturunkan 15 sampai 20 dB saat ada narasi, dengan transisi halus sekitar 0,3 detik.
- Hasil akhir dinormalisasi mendekati -14 LUFS.

## 20. Pipeline Job dan Penanganan Error

### 20.1 Jenis job

| Job | Masukan | Keluaran | Percobaan ulang | Batas waktu awal |
| --- | --- | --- | --- | --- |
| Skill LLM | Artefak hulu dan bible | Artefak berstatus draft atau siap | 3 (khusus kegagalan validasi) | 60 detik |
| TTS | Teks ucap satu scene | Berkas audio | 2 | 60 detik |
| Whisper | Audio satu scene | Kata berwaktu | 1 | 120 detik |
| Pemeriksa kualitas | Semua artefak video | Laporan | 0 | 30 detik |
| Render | Scene JSON, audio, aset | MP4 per bagian | 1 | 20 menit |
| Gabung | MP4 per bagian | MP4 akhir | 1 | 5 menit |

### 20.2 Aturan eksekusi

1. Skill LLM berjalan berurutan sesuai ketergantungan di bagian 7.
2. TTS dan Whisper untuk scene berbeda boleh berjalan paralel, maksimal 3 job bersamaan.
3. Render berjalan satu job pada satu waktu karena berat di CPU.
4. Job bersifat **idempoten**: menjalankan ulang dengan masukan yang sama tidak menghasilkan duplikat.
5. Job yang sedang berjalan saat aplikasi mati dikembalikan ke antrean ketika aplikasi menyala lagi.
6. Setiap job menyimpan log langkah, durasi, dan biaya perkiraan.
7. Progres render dilaporkan dalam persen, dan job dapat dibatalkan.

### 20.3 Penanganan error

| Kondisi | Penyebab umum | Penanganan |
| --- | --- | --- |
| JSON tidak lolos skema | LLM menyimpang dari format | Percobaan ulang dengan pesan kesalahan, lalu artefak draft |
| Aset tidak ditemukan | LLM memakai id yang tidak ada | Tolak, minta ulang dengan daftar id yang valid |
| TTS gagal atau kuota habis | Gangguan penyedia atau batas pemakaian | Ulangi sekali, lalu tampilkan saran memakai penyedia lain atau unggah audio |
| Hasil Whisper tidak cocok dengan naskah | Istilah teknis salah dengar | Pakai naskah untuk teks, Whisper hanya untuk waktu, tandai peringatan jika selisih besar |
| Render gagal | Aset hilang, memori habis, kode template bermasalah | Simpan log, tampilkan penyebab, ulangi sekali |
| Durasi melebihi batas platform | Narasi terlalu panjang | Tolak render dan sarankan memangkas scene, atau pemilik memilih mengabaikan |
| API key salah atau kedaluwarsa | Key diganti atau dicabut | Hentikan job, minta pemilik memperbarui key |
| Batas biaya tercapai | Terlalu banyak percobaan ulang atau video panjang | Hentikan job dan minta konfirmasi untuk melanjutkan |
| Disk hampir penuh | Banyak hasil render | Peringatan sebelum render dan saran membersihkan hasil lama |

## 21. API Internal

Rancangan awal endpoint antara frontend dan backend.

| Metode dan jalur | Fungsi |
| --- | --- |
| `POST /projects` | Membuat project beserta bible |
| `GET /projects/:id` | Mengambil detail project |
| `PUT /projects/:id/bible` | Mengubah bible |
| `POST /projects/:id/videos` | Membuat video baru (topik, kategori, durasi) |
| `GET /videos/:id` | Mengambil video, artefak, dan status checklist |
| `POST /videos/:id/generate` | Menjalankan Generate semua atau skill tertentu |
| `PUT /artifacts/:id` | Menyimpan hasil edit manual |
| `POST /artifacts/:id/regenerate` | Menjalankan ulang skill untuk satu artefak |
| `POST /artifacts/:id/lock` | Mengunci atau membuka kunci artefak |
| `POST /artifacts/:id/upload` | Mengunggah berkas (misalnya audio) |
| `POST /artifacts/:id/restore` | Memulihkan versi lama |
| `GET /videos/:id/estimate` | Perkiraan biaya |
| `POST /videos/:id/render` | Memulai render (rasio dipilih) |
| `GET /jobs/:id` | Status dan log job |
| `POST /jobs/:id/cancel` | Membatalkan job |
| `GET /videos/:id/events` | Aliran progres (server-sent events) |

## 22. Estimasi Biaya dan Batas

| Komponen | Cara dihitung | Catatan |
| --- | --- | --- |
| Panggilan LLM per skill | Perkiraan token masukan dan keluaran dikalikan harga model | Tabel harga disimpan di konfigurasi |
| TTS | Jumlah karakter teks ucap dikalikan harga penyedia | Dihitung per scene |
| Whisper | Berjalan lokal | Tanpa biaya API, hanya waktu CPU |
| Render | Berjalan lokal | Tanpa biaya API, hanya waktu CPU dan listrik |
| Percobaan ulang | Dihitung sebagai panggilan tambahan | Termasuk dalam total |

**Aturan:**

1. Perkiraan biaya video adalah jumlah biaya semua skill dan TTS yang akan berjalan, termasuk perkiraan untuk percobaan ulang.
2. Perkiraan ditampilkan sebelum Generate semua dan setiap kali pengguna menjalankan skill yang berbiaya.
3. Harga model berubah, jadi tabel harga diperbarui manual dan diberi tanggal terakhir diperbarui.
4. Peringatan muncul saat biaya video mencapai 80% batas, dan proses berhenti pada 100% sampai pemilik mengonfirmasi.
5. Biaya aktual per job dicatat, sehingga perkiraan bisa dibandingkan dengan kenyataan dan disetel ulang.

## 23. Strategi Pengujian

| Jenis uji | Yang diuji | Cara |
| --- | --- | --- |
| Unit | Skema zod, validator aturan kaku, perhitungan durasi dan safe zone | Uji otomatis dengan data benar dan salah |
| Integrasi skill | Tiap skill menghasilkan artefak valid | LLM tiruan dengan jawaban tetap, termasuk jawaban yang salah format |
| Ketergantungan | Perubahan hulu menandai hilir usang | Skenario ubah artefak lalu cek status |
| Visual | Template dan caption tampil benar | Render beberapa frame sampel dan bandingkan dengan gambar acuan |
| Audio | Kualitas dan kesesuaian TTS | Dengarkan naskah uji berisi istilah teknis dan angka |
| Uji ujung ke ujung | Topik sampai MP4 | 5 topik contoh dari kategori berbeda |
| Regresi | Perubahan template tidak merusak video lama | Render ulang video contoh dan cek hasilnya |
| Ponsel | Keterbacaan caption dan safe zone | Tonton hasil di layar ponsel sungguhan |

**Data uji:** siapkan 5 topik contoh (termasuk satu topik sensitif, satu dengan banyak angka, dan satu panjang) beserta hasil yang disetujui sebagai acuan.

## 24. Keamanan, Privasi, dan Operasional

1. **API key:** disimpan terenkripsi, tidak pernah dicatat di log atau dikirim ke frontend secara utuh.
2. **Log:** isi prompt dan naskah boleh dicatat, tetapi key dan data sensitif dibuang sebelum disimpan.
3. **Data keluar:** hanya teks yang diperlukan dikirim ke penyedia AI yang dipilih pemilik.
4. **Penyimpanan:** satu folder data per project berisi database, audio, aset, dan hasil render, sehingga mudah dicadangkan.
5. **Pencadangan:** salin folder data secara berkala. Pulihkan dengan menyalin kembali dan menjalankan pemeriksaan integritas.
6. **Retensi:** hasil render lama bisa dihapus tanpa menghapus artefak, karena video dapat dirender ulang dari artefak.
7. **Lisensi aset:** tiap aset mencatat sumber dan lisensi, dan aset tanpa lisensi tidak bisa dipakai pada video yang akan dipublikasikan.
8. **Konten sensitif:** topik medis dan sejenisnya menampilkan peringatan untuk meninjau isi sebelum dipublikasikan.
9. **Pembaruan dependensi:** versi Remotion dan paket terkait dikunci, diperbarui terencana, lalu diuji dengan video contoh.

## 25. Glosarium dan Definisi Selesai

### 25.1 Glosarium

| Istilah | Arti |
| --- | --- |
| Project | Wadah satu seri video dengan bible yang sama |
| Bible | Pengaturan bersama project: karakter, gaya, suara, rasio, musik |
| Artefak | Satu kebutuhan video yang disimpan dengan status dan versi |
| Skill | Definisi tugas AI yang menghasilkan satu jenis artefak |
| Checklist | Daftar status semua artefak wajib sebuah video |
| Usang | Status artefak yang hulunya berubah dan perlu diperbarui |
| Safe zone | Area layar yang aman dari tombol dan keterangan platform |
| BYOK | Memakai API key milik pengguna sendiri |
| Hook | Bagian pembuka yang menahan perhatian dalam beberapa detik pertama |
| Timestamp kata | Waktu mulai dan selesai tiap kata dalam audio |

### 25.2 Definisi selesai (MVP)

MVP dianggap selesai jika semua hal berikut terpenuhi:

1. Satu project dengan bible dapat dibuat, dan video baru mewarisinya.
2. Checklist menampilkan semua artefak wajib dengan status yang benar.
3. Skill Alur cerita, Scene, Narasi, dan Rasio menghasilkan artefak yang lolos validasi.
4. Audio dapat digenerate atau diunggah, dan caption menyorot kata dengan waktu yang benar.
5. Pemeriksa kualitas menghalangi render saat aturan kaku gagal.
6. Perubahan artefak menandai hilirnya sebagai usang.
7. Satu video 9:16 sepanjang sekitar 45 detik dapat dibuat dari topik sampai MP4 tanpa mengedit file manual.
8. Perkiraan biaya tampil sebelum generate, dan batas biaya berfungsi.
9. Lima topik uji lolos uji ujung ke ujung.

## 26. Pertanyaan Terbuka

- Penyedia TTS mana yang paling baik untuk Bahasa Indonesia, dan berapa biaya per menit setelah uji coba?
- Apakah karakter dibuat sendiri, atau memakai aset siap pakai yang berlisensi?
- Seberapa jauh pengguna perlu mengedit scene secara visual pada versi awal?
- Batas biaya per video yang nyaman untuk pemilik berapa?
- Apakah platform akan dibuka untuk pengguna lain di masa depan? Jika ya, BYOK dan isolasi data perlu dirancang ulang.
