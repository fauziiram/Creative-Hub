/**
 * Paket tema: satu sumber untuk semua keputusan visual sebuah seri.
 * Bible seri memilih satu tema; template, caption, latar, kode, dan maskot
 * membaca warnanya dari sini, jadi semua video di seri itu konsisten.
 *
 * File ini tanpa React supaya bisa dipakai juga oleh core/ dan Studio web.
 */
import type { FontId, KarakterId, LatarId } from "../library";

/**
 * Gaya caption:
 * - garis: huruf bergaris tepi tebal (klasik short-form).
 * - kotak: tiap baris di atas kotak gelap transparan, bergaris aksen tipis.
 * - pil: kartu putih membulat dengan bayangan lembut (UI produk).
 * - terminal: huruf mono di panel, prompt dan kursor blok.
 * - chip: huruf kapital kondensasi, kata aktif di chip warna peringatan.
 * - kapur: tulisan tangan tanpa kotak, kata aktif digaris bawahi.
 * - sorot: kata aktif diberi stabilo di belakangnya.
 * - stiker: garis tepi putih tebal dan bayangan warna aksen.
 * - komik: kotak teks komik putih bergaris hitam.
 */
export const GAYA_CAPTION = ["garis", "kotak", "pil", "terminal", "chip", "kapur", "sorot", "stiker", "komik"] as const;
export type GayaCaption = (typeof GAYA_CAPTION)[number];

/**
 * Gaya ikon: garis (tipis), tebal (garis tegas berujung siku), duotone
 * (isian lembut + garis), tangan (garis bergelombang seperti digambar).
 */
export const GAYA_IKON = ["garis", "tebal", "duotone", "tangan"] as const;
export type GayaIkon = (typeof GAYA_IKON)[number];

export const TEMA_IDS = [
  "cetak-biru",
  "terminal-malam",
  "cabang",
  "log-debug",
  "langit-pagi",
  "merah-muda",
  "papan-tulis",
  "papan-biru",
  "doodle-sketsa",
  "ui-animasi",
  "stickman",
] as const;
export type TemaId = (typeof TEMA_IDS)[number];

export type Tema = {
  id: TemaId;
  nama: string;
  untuk: string;
  gelap: boolean;
  warna: {
    /** 2–3 warna gradien latar. */
    latar: string[];
    /** Panel kode, kartu, kotak diagram. */
    panel: string;
    /** Garis tipis, grid, tepi panel. */
    garis: string;
    teks: string;
    teksRedup: string;
    aksen: string;
    aksen2: string;
    sukses: string;
    bahaya: string;
    caption: string;
    captionAktif: string;
    /** Garis tepi caption supaya terbaca di latar apa pun. */
    captionGaris: string;
  };
  /** Warna sintaks kode dan terminal. */
  kode: {
    latar: string;
    teks: string;
    kunci: string;
    string: string;
    angka: string;
    komentar: string;
    fungsi: string;
    prompt: string;
  };
  font: { judul: FontId; teks: FontId; kode: FontId };
  /** Cara caption tampil; lihat GAYA_CAPTION. */
  caption: {
    gaya: GayaCaption;
    /** Huruf kapital semua (gaya komik/alarm). */
    huruf_besar?: boolean;
    /** Kata yang belum diucapkan disembunyikan (kesan diketik). */
    muncul_bertahap?: boolean;
  };
  /** Cara ikon digambar; lihat GAYA_IKON. */
  ikon: GayaIkon;
  /** Ketebalan font teks untuk caption (font berbeda punya bobot tebal berbeda). */
  beratCaption: number;
  latar: LatarId;
  /** "stiker": kartu putih miring. "teknis": tegas dengan garis aksen. "sketsa": gaya papan/tulisan tangan. */
  gayaHeading: "stiker" | "teknis" | "sketsa";
  /** Radius sudut pada sisi pendek 1080 px. */
  sudut: number;
  maskot: {
    id: KarakterId;
    /** Warna untuk karakter yang mendukung pewarnaan (Kursor). */
    badan: string;
    badanGelap: string;
    layar: string;
  };
};

const KODE_GELAP_DASAR = {
  komentar: "#5F7593",
};

export const TEMA: Record<TemaId, Tema> = {
  "cetak-biru": {
    id: "cetak-biru",
    nama: "Cetak Biru",
    untuk: "Arsitektur dan system design (16:9)",
    gelap: true,
    warna: {
      latar: ["#0F1B2D", "#132640"],
      panel: "#0A1220",
      garis: "#22324A",
      teks: "#F2F6FA",
      teksRedup: "#8FA3BC",
      aksen: "#FFC247",
      aksen2: "#8EC3FF",
      sukses: "#7EE0B5",
      bahaya: "#FF8A80",
      caption: "#FFFFFF",
      captionAktif: "#FFC247",
      captionGaris: "#07101C",
    },
    kode: {
      latar: "#0A1220",
      teks: "#CFE0F5",
      kunci: "#8EC3FF",
      string: "#7EE0B5",
      angka: "#FFC247",
      fungsi: "#F0A6FF",
      prompt: "#7EE0B5",
      ...KODE_GELAP_DASAR,
    },
    font: { judul: "ibm-plex-mono", teks: "ibm-plex-sans", kode: "ibm-plex-mono" },
    beratCaption: 700,
    caption: { gaya: "kotak" },
    ikon: "garis",
    latar: "grid",
    gayaHeading: "teknis",
    sudut: 10,
    maskot: { id: "kursor", badan: "#FFC247", badanGelap: "#C98A12", layar: "#121820" },
  },
  "terminal-malam": {
    id: "terminal-malam",
    nama: "Terminal Malam",
    untuk: "Tips kode singkat (9:16)",
    gelap: true,
    warna: {
      latar: ["#0E1116", "#151B23"],
      panel: "#090C10",
      garis: "#232B35",
      teks: "#EDEFF2",
      teksRedup: "#8B95A3",
      aksen: "#FF7A45",
      aksen2: "#7EE0B5",
      sukses: "#7EE0B5",
      bahaya: "#FF6B6B",
      caption: "#FFFFFF",
      captionAktif: "#7EE0B5",
      captionGaris: "#05070A",
    },
    kode: {
      latar: "#090C10",
      teks: "#D6DCE4",
      kunci: "#FF7A45",
      string: "#7EE0B5",
      angka: "#FFC247",
      komentar: "#5C6773",
      fungsi: "#8EC3FF",
      prompt: "#7EE0B5",
    },
    font: { judul: "jetbrains-mono", teks: "jetbrains-mono", kode: "jetbrains-mono" },
    beratCaption: 700,
    caption: { gaya: "terminal", muncul_bertahap: true },
    ikon: "tebal",
    latar: "titik",
    gayaHeading: "teknis",
    sudut: 10,
    maskot: { id: "kursor", badan: "#FF7A45", badanGelap: "#C4521F", layar: "#0B0E12" },
  },
  cabang: {
    id: "cabang",
    nama: "Cabang",
    untuk: "Git dan alur kerja tim (9:16)",
    gelap: true,
    warna: {
      latar: ["#1C1426", "#271B36"],
      panel: "#130D1B",
      garis: "#3A2C4C",
      teks: "#F6F0FA",
      teksRedup: "#A895BA",
      aksen: "#7EE0B5",
      aksen2: "#F0A6FF",
      sukses: "#7EE0B5",
      bahaya: "#FF8A80",
      caption: "#FFFFFF",
      captionAktif: "#F0A6FF",
      captionGaris: "#0E0914",
    },
    kode: {
      latar: "#130D1B",
      teks: "#E6DCF0",
      kunci: "#F0A6FF",
      string: "#7EE0B5",
      angka: "#FFC247",
      komentar: "#6E5C80",
      fungsi: "#8EC3FF",
      prompt: "#7EE0B5",
    },
    font: { judul: "sora", teks: "sora", kode: "geist-mono" },
    beratCaption: 700,
    caption: { gaya: "kotak" },
    ikon: "garis",
    latar: "sirkuit",
    gayaHeading: "teknis",
    sudut: 10,
    maskot: { id: "kursor", badan: "#7EE0B5", badanGelap: "#3FA67A", layar: "#120C19" },
  },
  "log-debug": {
    id: "log-debug",
    nama: "Log Debug",
    untuk: "Cerita bug dan insiden (9:16 + 16:9)",
    gelap: true,
    warna: {
      latar: ["#1A1410", "#241B14"],
      panel: "#110C09",
      garis: "#3A2D22",
      teks: "#FBF3EA",
      teksRedup: "#B3A08C",
      aksen: "#FFB37A",
      aksen2: "#FF8A80",
      sukses: "#C9E58E",
      bahaya: "#FF8A80",
      caption: "#FFFFFF",
      captionAktif: "#FFB37A",
      captionGaris: "#0C0806",
    },
    kode: {
      latar: "#110C09",
      teks: "#EADCCB",
      kunci: "#FF8A80",
      string: "#C9E58E",
      angka: "#FFB37A",
      komentar: "#7D6A58",
      fungsi: "#8EC3FF",
      prompt: "#C9E58E",
    },
    font: { judul: "barlow-condensed", teks: "barlow-condensed", kode: "ibm-plex-mono" },
    beratCaption: 700,
    caption: { gaya: "chip", huruf_besar: true },
    ikon: "tebal",
    latar: "titik",
    gayaHeading: "teknis",
    sudut: 10,
    maskot: { id: "kursor", badan: "#8EC3FF", badanGelap: "#4F86C6", layar: "#100B08" },
  },
  "langit-pagi": {
    id: "langit-pagi",
    nama: "Langit Pagi",
    untuk: "Sains dan topik umum (9:16)",
    gelap: false,
    warna: {
      latar: ["#E3F0FF", "#B9DAFF", "#8EC3FF"],
      panel: "#FFFFFF",
      garis: "#B8D3F2",
      teks: "#12305C",
      teksRedup: "#3E5D86",
      aksen: "#2F6FD6",
      aksen2: "#FFD84D",
      sukses: "#1E8A5B",
      bahaya: "#C8372D",
      caption: "#FFFFFF",
      captionAktif: "#FFD84D",
      captionGaris: "#12305C",
    },
    kode: {
      latar: "#12305C",
      teks: "#E3F0FF",
      kunci: "#FFD84D",
      string: "#9FE7C4",
      angka: "#FFB37A",
      komentar: "#7FA2CC",
      fungsi: "#B9DAFF",
      prompt: "#9FE7C4",
    },
    font: { judul: "fredoka", teks: "nunito", kode: "jetbrains-mono" },
    beratCaption: 900,
    caption: { gaya: "stiker" },
    ikon: "duotone",
    latar: "gelembung",
    gayaHeading: "stiker",
    sudut: 14,
    maskot: { id: "kursor", badan: "#FFD84D", badanGelap: "#D4A91C", layar: "#12305C" },
  },
  "merah-muda": {
    id: "merah-muda",
    nama: "Merah Muda",
    untuk: "Kesehatan ringan (9:16)",
    gelap: false,
    warna: {
      latar: ["#FFE3DC", "#FFC2B8", "#F79A97"],
      panel: "#FFFFFF",
      garis: "#F2B8AE",
      teks: "#4A1621",
      teksRedup: "#7A3A45",
      aksen: "#D9475A",
      aksen2: "#FFD84D",
      sukses: "#1E7A46",
      bahaya: "#B3261E",
      caption: "#FFFFFF",
      captionAktif: "#FFD84D",
      captionGaris: "#2B0F14",
    },
    kode: {
      latar: "#4A1621",
      teks: "#FFE3DC",
      kunci: "#FFD84D",
      string: "#B8F0CF",
      angka: "#FFB37A",
      komentar: "#C98C95",
      fungsi: "#FFC2B8",
      prompt: "#B8F0CF",
    },
    font: { judul: "quicksand", teks: "quicksand", kode: "jetbrains-mono" },
    beratCaption: 700,
    caption: { gaya: "sorot" },
    ikon: "duotone",
    latar: "sel-darah",
    gayaHeading: "stiker",
    sudut: 14,
    maskot: { id: "ginjal", badan: "#E0525F", badanGelap: "#B8323F", layar: "#14171C" },
  },
  "papan-tulis": {
    id: "papan-tulis",
    nama: "Papan Tulis",
    untuk: "Penjelasan papan tulis & kapur (9:16 + 16:9)",
    gelap: true,
    warna: {
      latar: ["#13241D", "#1B3329"],
      panel: "#0E1B16",
      garis: "#335747",
      teks: "#F7F5EE",
      teksRedup: "#A9BFB3",
      aksen: "#FFD66B",
      aksen2: "#7CE7FF",
      sukses: "#8BE8B5",
      bahaya: "#FF8A80",
      caption: "#FFFFFF",
      captionAktif: "#FFD66B",
      captionGaris: "#0A1410",
    },
    kode: {
      latar: "#0E1B16",
      teks: "#EDF2EE",
      kunci: "#FFD66B",
      string: "#8BE8B5",
      angka: "#FFB37A",
      komentar: "#769888",
      fungsi: "#7CE7FF",
      prompt: "#8BE8B5",
    },
    font: { judul: "caveat", teks: "patrick-hand", kode: "jetbrains-mono" },
    beratCaption: 400,
    caption: { gaya: "kapur" },
    ikon: "tangan",
    latar: "papan-tulis",
    gayaHeading: "sketsa",
    sudut: 12,
    maskot: { id: "stickman", badan: "#F7F5EE", badanGelap: "#FFD66B", layar: "#13241D" },
  },
  "papan-biru": {
    id: "papan-biru",
    nama: "Blue Board",
    untuk: "Papan biru kelas & diagram konsep (9:16 + 16:9)",
    gelap: true,
    warna: {
      latar: ["#0E3361", "#164882"],
      panel: "#09254A",
      garis: "#3469AB",
      teks: "#F7FBFF",
      teksRedup: "#A6C5EB",
      aksen: "#FFE066",
      aksen2: "#7CE7FF",
      sukses: "#7EE0B5",
      bahaya: "#FF8A80",
      caption: "#FFFFFF",
      captionAktif: "#FFE066",
      captionGaris: "#061933",
    },
    kode: {
      latar: "#09254A",
      teks: "#E5F0FF",
      kunci: "#FFE066",
      string: "#7EE0B5",
      angka: "#FFB37A",
      komentar: "#779FD1",
      fungsi: "#7CE7FF",
      prompt: "#7EE0B5",
    },
    font: { judul: "kalam", teks: "kalam", kode: "jetbrains-mono" },
    beratCaption: 700,
    caption: { gaya: "kapur" },
    ikon: "tangan",
    latar: "papan-tulis",
    gayaHeading: "sketsa",
    sudut: 12,
    maskot: { id: "stickman", badan: "#FFFFFF", badanGelap: "#7CE7FF", layar: "#0E3361" },
  },
  "doodle-sketsa": {
    id: "doodle-sketsa",
    nama: "Doodle & Sketch",
    untuk: "Sketsa kertas, coretan ide & catatan visual",
    gelap: false,
    warna: {
      latar: ["#FCF7EC", "#F4ECDA"],
      panel: "#FFFFFF",
      garis: "#C9BDA6",
      teks: "#1E2430",
      teksRedup: "#5E6470",
      aksen: "#FF6B4A",
      aksen2: "#1D9A8B",
      sukses: "#1E8A5B",
      bahaya: "#C8372D",
      caption: "#FFFFFF",
      captionAktif: "#FFD84D",
      captionGaris: "#1E2430",
    },
    kode: {
      latar: "#1E2430",
      teks: "#F7F3EA",
      kunci: "#FF9F87",
      string: "#8CE6C9",
      angka: "#FFD84D",
      komentar: "#8B93A3",
      fungsi: "#8EC3FF",
      prompt: "#8CE6C9",
    },
    font: { judul: "shantell-sans", teks: "shantell-sans", kode: "jetbrains-mono" },
    beratCaption: 700,
    caption: { gaya: "sorot" },
    ikon: "tangan",
    latar: "sketsa",
    gayaHeading: "sketsa",
    sudut: 14,
    maskot: { id: "stickman", badan: "#1E2430", badanGelap: "#FF6B4A", layar: "#FCF7EC" },
  },
  "ui-animasi": {
    id: "ui-animasi",
    nama: "UI Animation",
    untuk: "Animasi antarmuka, produk digital & motion modern",
    gelap: false,
    warna: {
      latar: ["#F4F7FC", "#E7EFFB"],
      panel: "#FFFFFF",
      garis: "#CBD5E1",
      teks: "#0F172A",
      teksRedup: "#475569",
      aksen: "#4F46E5",
      aksen2: "#06B6D4",
      sukses: "#10B981",
      bahaya: "#EF4444",
      caption: "#FFFFFF",
      captionAktif: "#38BDF8",
      captionGaris: "#0F172A",
    },
    kode: {
      latar: "#0F172A",
      teks: "#E2E8F0",
      kunci: "#818CF8",
      string: "#34D399",
      angka: "#FBBF24",
      komentar: "#64748B",
      fungsi: "#38BDF8",
      prompt: "#34D399",
    },
    font: { judul: "geist-sans", teks: "geist-sans", kode: "geist-mono" },
    beratCaption: 700,
    caption: { gaya: "pil" },
    ikon: "duotone",
    latar: "ui-kanvas",
    gayaHeading: "teknis",
    sudut: 16,
    maskot: { id: "kursor", badan: "#4F46E5", badanGelap: "#312E81", layar: "#0F172A" },
  },
  stickman: {
    id: "stickman",
    nama: "Stickman",
    untuk: "Storytelling karakter stickman di papan putih",
    gelap: false,
    warna: {
      latar: ["#FFFFFF", "#F1F3F7"],
      panel: "#FFFFFF",
      garis: "#CBD2DD",
      teks: "#111318",
      teksRedup: "#525866",
      aksen: "#E63946",
      aksen2: "#2563EB",
      sukses: "#15803D",
      bahaya: "#DC2626",
      caption: "#FFFFFF",
      captionAktif: "#FFE066",
      captionGaris: "#111318",
    },
    kode: {
      latar: "#111318",
      teks: "#F8FAFC",
      kunci: "#FF7B85",
      string: "#7EE0B5",
      angka: "#FFE066",
      komentar: "#8B95A5",
      fungsi: "#8EC3FF",
      prompt: "#7EE0B5",
    },
    font: { judul: "bangers", teks: "comic-neue", kode: "jetbrains-mono" },
    beratCaption: 700,
    caption: { gaya: "komik", huruf_besar: true },
    ikon: "tangan",
    latar: "sketsa",
    gayaHeading: "sketsa",
    sudut: 12,
    maskot: { id: "stickman", badan: "#111318", badanGelap: "#E63946", layar: "#FFFFFF" },
  },
};

export const temaDari = (id: TemaId): Tema => TEMA[id];

/** True jika tema merender bentuk papan tulis, blue board, atau sketsa coretan tangan. */
export const modeSketsa = (tema: Tema): boolean => tema.gayaHeading === "sketsa";

export * from "./arahan";
export * from "./gerak";
export * from "./kanvas";
