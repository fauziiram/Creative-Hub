/**
 * Library aset yang boleh dipakai scene. LLM nanti hanya boleh memilih id
 * dari daftar ini (PRD §8.2 no. 3), jadi daftar ini juga jadi sumber enum zod.
 * File ini sengaja tanpa React supaya bisa dipakai juga oleh core/.
 */

export const EKSPRESI_IDS = [
  "netral",
  "senang",
  "sedih",
  "kaget",
  "bicara",
] as const;
export type EkspresiId = (typeof EKSPRESI_IDS)[number];

/** Metadata karakter. Komponennya terdaftar di characters/registry.ts. */
export const KARAKTER = {
  kursor: {
    nama: "Kursor",
    ekspresi: EKSPRESI_IDS,
    lisensi: "Orisinal, dibuat untuk Creative Hub",
  },
  ginjal: {
    nama: "Ginjal",
    ekspresi: EKSPRESI_IDS,
    lisensi: "Orisinal, dibuat untuk Creative Hub",
  },
  stickman: {
    nama: "Stickman",
    ekspresi: EKSPRESI_IDS,
    lisensi: "Orisinal, dibuat untuk Creative Hub",
  },
} as const;
export const KARAKTER_IDS = Object.keys(KARAKTER) as [keyof typeof KARAKTER];
export type KarakterId = keyof typeof KARAKTER;

export const LATAR = {
  polos: { nama: "Polos", partikel: 12 },
  grid: { nama: "Grid cetak biru", partikel: 0 },
  titik: { nama: "Matriks titik", partikel: 0 },
  sirkuit: { nama: "Jalur sirkuit", partikel: 0 },
  "sel-darah": { nama: "Sel darah", partikel: 18 },
  gelembung: { nama: "Gelembung", partikel: 24 },
  bintik: { nama: "Bintik", partikel: 30 },
  "papan-tulis": { nama: "Papan tulis & kapur", partikel: 0 },
  sketsa: { nama: "Kertas sketsa & doodle", partikel: 0 },
  "ui-kanvas": { nama: "Kanvas UI motion", partikel: 0 },
} as const;
export const LATAR_IDS = Object.keys(LATAR) as [keyof typeof LATAR];
export type LatarId = keyof typeof LATAR;

/** Template yang sudah tersedia. Template yang belum ada tidak boleh dipakai. */
export const TEMPLATE_IDS = [
  "title",
  "character",
  "list",
  "code",
  "terminal",
  "diagram",
  "compare",
  "chat",
  "alur",
] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/**
 * Font dibundel lokal (fontsource). `berat` = ketebalan yang tersedia;
 * `koreksi` = pengali ukuran supaya tinggi huruf setara antar font
 * (font tulisan tangan cenderung tampak lebih kecil).
 */
export const FONT = {
  fredoka: { family: "Fredoka", lisensi: "SIL Open Font License 1.1", berat: [600, 700], koreksi: 1 },
  nunito: { family: "Nunito", lisensi: "SIL Open Font License 1.1", berat: [700, 800, 900], koreksi: 1 },
  "space-grotesk": { family: "Space Grotesk", lisensi: "SIL Open Font License 1.1", berat: [500, 700], koreksi: 1 },
  "plus-jakarta-sans": { family: "Plus Jakarta Sans", lisensi: "SIL Open Font License 1.1", berat: [700, 800], koreksi: 1 },
  "jetbrains-mono": { family: "JetBrains Mono", lisensi: "SIL Open Font License 1.1", berat: [400, 500, 700, 800], koreksi: 0.92 },
  caveat: { family: "Caveat", lisensi: "SIL Open Font License 1.1", berat: [600, 700], koreksi: 1.18 },
  "ibm-plex-sans": { family: "IBM Plex Sans", lisensi: "SIL Open Font License 1.1", berat: [500, 600, 700], koreksi: 1 },
  "ibm-plex-mono": { family: "IBM Plex Mono", lisensi: "SIL Open Font License 1.1", berat: [400, 500, 600, 700], koreksi: 0.92 },
  "barlow-condensed": { family: "Barlow Condensed", lisensi: "SIL Open Font License 1.1", berat: [600, 700, 800], koreksi: 1.1 },
  quicksand: { family: "Quicksand", lisensi: "SIL Open Font License 1.1", berat: [600, 700], koreksi: 1 },
  "patrick-hand": { family: "Patrick Hand", lisensi: "SIL Open Font License 1.1", berat: [400], koreksi: 1.08 },
  kalam: { family: "Kalam", lisensi: "SIL Open Font License 1.1", berat: [400, 700], koreksi: 1.05 },
  "shantell-sans": { family: "Shantell Sans", lisensi: "SIL Open Font License 1.1", berat: [500, 700, 800], koreksi: 0.96 },
  bangers: { family: "Bangers", lisensi: "SIL Open Font License 1.1", berat: [400], koreksi: 1.08 },
  "comic-neue": { family: "Comic Neue", lisensi: "SIL Open Font License 1.1", berat: [400, 700], koreksi: 1.04 },
  sora: { family: "Sora", lisensi: "SIL Open Font License 1.1", berat: [500, 600, 700, 800], koreksi: 0.96 },
  "geist-sans": { family: "Geist", lisensi: "SIL Open Font License 1.1", berat: [500, 600, 700, 800], koreksi: 1 },
  "geist-mono": { family: "Geist Mono", lisensi: "SIL Open Font License 1.1", berat: [400, 500, 700], koreksi: 0.92 },
} as const satisfies Record<string, { family: string; lisensi: string; berat: readonly number[]; koreksi: number }>;
export const FONT_IDS = Object.keys(FONT) as [keyof typeof FONT];
export type FontId = keyof typeof FONT;

/** Ikon garis orisinal (lihat ikon/index.tsx). Logo merek sengaja tidak ada. */
export const IKON_IDS = [
  "server",
  "database",
  "cache",
  "antrean",
  "laptop",
  "ponsel",
  "awan",
  "gembok",
  "kunci",
  "pengguna",
  "api",
  "jaringan",
  "terminal",
  "kode",
  "cabang",
  "commit",
  "bug",
  "centang",
  "silang",
  "peringatan",
  "jam",
  "cpu",
  "memori",
  "disk",
  "folder",
  "dokumen",
  "gir",
  "penyeimbang",
  "kontainer",
  "roket",
] as const;
export type IkonId = (typeof IKON_IDS)[number];

/**
 * Logo produk dan teknologi. Berkasnya TIDAK digambar ulang: pemilik mengunduh
 * logo resmi dari brand kit pemiliknya, menaruhnya di public/logo/, lalu
 * mencatat sumber dan lisensinya di logo/index.ts. Selama berkas belum ada,
 * template menampilkan slot bertuliskan nama produk.
 */
export const LOGO_IDS = [
  "redis",
  "whatsapp",
  "docker",
  "kubernetes",
  "postgresql",
  "git",
] as const;
export type LogoId = (typeof LOGO_IDS)[number];
