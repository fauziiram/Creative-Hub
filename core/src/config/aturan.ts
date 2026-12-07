/**
 * Angka-angka aturan (PRD §8). Nilai awal, sengaja dikumpulkan di satu tempat
 * supaya mudah disetel setelah uji coba.
 */
export const ATURAN = {
  scene: {
    /** Kaku: durasi minimal scene (ms). */
    min_ms: 1200,
    /** Saran: rentang durasi ideal (ms). */
    ideal_min_ms: 2000,
    ideal_maks_ms: 6000,
    /** Saran: scene lebih panjang dari ini sebaiknya punya ketukan visual. */
    butuh_ketukan_ms: 8000,
    /** Saran: hook sebaiknya selesai dalam waktu ini. */
    hook_maks_ms: 4000,
    heading_maks_kata: 6,
    /** Fade masuk konten scene dan crossfade latar (ms). */
    transisi_ms: 300,
  },
  list: {
    min_poin: 2,
    maks_poin: 5,
    maks_kata_per_poin: 8,
  },
  caption: {
    maks_baris: 2,
    /** Jeda yang memulai halaman caption baru (ms). */
    jeda_halaman_ms: 300,
    /** Ukuran huruf pada lebar 1080 px. Minimal 48 (PRD §15.7). */
    ukuran_px: 62,
    ukuran_min_px: 48,
  },
  video: {
    /** Ekor setelah kata terakhir supaya video tidak berhenti mendadak (ms). */
    ekor_ms: 700,
  },
  render: {
    /** Video lebih panjang dari ini (detik) dirender per bagian (PRD F28). */
    panjang_detik: 120,
    /** Target durasi maksimal tiap bagian render (detik). */
    bagian_detik: 45,
  },
  suara: {
    /** Kaku: kecocokan rekaman dengan naskah minimal (PRD §8.7-6). */
    batas_cocok: 0.8,
  },
  musik: {
    /** Volume dasar musik latar saat tidak ada narasi (dB). */
    volume_db: -16,
    /** Penurunan saat narasi aktif (dB, PRD §8.7-9: 15–20 dB). */
    ducking_db: 18,
    ducking_min_db: 15,
    ducking_maks_db: 20,
    /** Jeda singkat antar kata yang tetap dianggap narasi aktif (ms). */
    tahan_ms: 400,
    /** Durasi transisi volume (ms). */
    ramp_ms: 180,
    /** Fade out di akhir video (ms). */
    fade_akhir_ms: 500,
  },
  metadata: {
    /** Judul di atas ini terpotong di daftar video YouTube. */
    judul_maks: 70,
    deskripsi_maks: 1500,
    tag_min: 5,
    tag_maks: 15,
    /** Batas total karakter tag YouTube. */
    tag_total_maks: 500,
    tagar_maks: 5,
    /** Syarat chapter YouTube: minimal 3, masing-masing minimal 10 detik, mulai 0:00. */
    chapter_min: 3,
    chapter_min_ms: 10000,
    judul_chapter_maks: 40,
  },
  /** Teks thumbnail harus terbaca di layar ponsel (ukuran kartu kecil). */
  thumbnail: {
    teks_maks_kata: 5,
    teks_maks_karakter: 28,
    /** Minimal kata berhuruf (bukan simbol/operator) supaya teks terbaca orang awam. */
    teks_min_kata_huruf: 2,
    label_maks_karakter: 20,
    jumlah_varian: 3,
  },
  /** Kategori seri yang wajib ditinjau manual sebelum render (PRD §8.3-8, F15). */
  kategori_sensitif: ["medis", "kesehatan", "hukum", "keuangan"],
} as const;
