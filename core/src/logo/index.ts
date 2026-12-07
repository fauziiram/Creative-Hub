/**
 * Registri logo. Isi `berkas` setelah mengunduh logo resmi dari brand kit
 * pemiliknya ke public/logo/, lalu catat sumber dan lisensinya.
 *
 * Aturan (PRD §8.5):
 * - Logo dipakai apa adanya: tidak diubah warna, bentuk, atau proporsinya.
 * - Logo hanya untuk menyebut produk yang dibahas, bukan menyiratkan kerja sama.
 * - Logo tanpa berkas/sumber tidak dipakai: renderer menggambar nama produk sebagai ilustrasi teks.
 */
import type { LogoId } from "../library";

export type EntriLogo = {
  nama: string;
  /** Path relatif ke public/, misalnya "logo/redis.svg". Null = belum diunggah. */
  berkas: string | null;
  /** Halaman brand kit atau pedoman merek tempat logo diambil. */
  sumber: string | null;
  /** Ringkasan aturan pemakaian dari pemilik merek. */
  aturan: string | null;
};

export const LOGO: Record<LogoId, EntriLogo> = {
  redis: { nama: "Redis", berkas: null, sumber: null, aturan: null },
  whatsapp: { nama: "WhatsApp", berkas: null, sumber: null, aturan: null },
  docker: { nama: "Docker", berkas: null, sumber: null, aturan: null },
  kubernetes: { nama: "Kubernetes", berkas: null, sumber: null, aturan: null },
  postgresql: { nama: "PostgreSQL", berkas: null, sumber: null, aturan: null },
  git: { nama: "Git", berkas: null, sumber: null, aturan: null },
};

/** Logo boleh dipakai di video terbit hanya jika berkas dan sumbernya tercatat. */
export const logoSiapTerbit = (id: LogoId) => Boolean(LOGO[id].berkas && LOGO[id].sumber);
