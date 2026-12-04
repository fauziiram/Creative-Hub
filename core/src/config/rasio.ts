/**
 * Tabel rasio platform (PRD §8.8). Semua nilai berasal dari konfigurasi,
 * bukan dari AI. Safe zone dalam pecahan dari lebar/tinggi frame.
 */
export const RASIO_IDS = ["9:16", "16:9", "1:1", "4:5"] as const;
export type RasioId = (typeof RASIO_IDS)[number];

export type SafeZone = {
  atas: number;
  bawah: number;
  kiri: number;
  kanan: number;
};

export type KonfigurasiRasio = {
  width: number;
  height: number;
  fps: number;
  safe: SafeZone;
  /** Batas karakter per baris caption (PRD §8.7). */
  caption_maks_karakter: number;
  /** Batas durasi platform dalam detik, dicek sebelum render. */
  batas_durasi_detik: number;
  /** Batas aset supaya tetap terbaca di layar (PRD §8.5). */
  aset: {
    kode_baris: number;
    kode_karakter: number;
    terminal_baris: number;
    diagram_node: number;
  };
};

export const RASIO: Record<RasioId, KonfigurasiRasio> = {
  "9:16": {
    width: 1080,
    height: 1920,
    fps: 30,
    // Atas 10%, bawah 20% (PRD §8.7). Kanan lebih lebar karena tombol platform.
    safe: { atas: 0.1, bawah: 0.2, kiri: 0.06, kanan: 0.12 },
    // PRD awalnya ~32. Uji render tahap 1: 32 karakter pada 62 px tidak muat
    // di dalam safe zone, jadi diturunkan ke 24.
    caption_maks_karakter: 24,
    batas_durasi_detik: 180,
    aset: { kode_baris: 8, kode_karakter: 32, terminal_baris: 6, diagram_node: 5 },
  },
  "16:9": {
    width: 1920,
    height: 1080,
    fps: 30,
    safe: { atas: 0.06, bawah: 0.1, kiri: 0.05, kanan: 0.05 },
    caption_maks_karakter: 42,
    batas_durasi_detik: 3600,
    aset: { kode_baris: 14, kode_karakter: 60, terminal_baris: 12, diagram_node: 8 },
  },
  "1:1": {
    width: 1080,
    height: 1080,
    fps: 30,
    safe: { atas: 0.06, bawah: 0.1, kiri: 0.06, kanan: 0.06 },
    caption_maks_karakter: 32,
    batas_durasi_detik: 90,
    aset: { kode_baris: 10, kode_karakter: 40, terminal_baris: 8, diagram_node: 6 },
  },
  "4:5": {
    width: 1080,
    height: 1350,
    fps: 30,
    safe: { atas: 0.06, bawah: 0.12, kiri: 0.06, kanan: 0.06 },
    caption_maks_karakter: 32,
    batas_durasi_detik: 90,
    aset: { kode_baris: 10, kode_karakter: 36, terminal_baris: 8, diagram_node: 6 },
  },
};

export const idKomposisi = (rasio: RasioId) =>
  `Video-${rasio.replace(":", "x")}`;
