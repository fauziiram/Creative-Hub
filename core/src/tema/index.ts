/**
 * Paket tema: satu sumber untuk semua keputusan visual sebuah seri.
 * Bible seri memilih satu tema; template, caption, latar, kode, dan maskot
 * membaca warnanya dari sini, jadi semua video di seri itu konsisten.
 *
 * File ini tanpa React supaya bisa dipakai juga oleh core/ dan Studio web.
 */
import type { FontId, KarakterId, LatarId } from "../library";

export const TEMA_IDS = [
  "cetak-biru",
  "terminal-malam",
  "cabang",
  "log-debug",
  "langit-pagi",
  "merah-muda",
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
  /** Ketebalan font teks untuk caption (font berbeda punya bobot tebal berbeda). */
  beratCaption: number;
  latar: LatarId;
  /** "stiker": kartu putih miring (ramah). "teknis": teks tegas dengan garis aksen. */
  gayaHeading: "stiker" | "teknis";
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
    font: { judul: "space-grotesk", teks: "plus-jakarta-sans", kode: "jetbrains-mono" },
    beratCaption: 800,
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
    font: { judul: "space-grotesk", teks: "plus-jakarta-sans", kode: "jetbrains-mono" },
    beratCaption: 800,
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
    font: { judul: "space-grotesk", teks: "plus-jakarta-sans", kode: "jetbrains-mono" },
    beratCaption: 800,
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
    font: { judul: "space-grotesk", teks: "plus-jakarta-sans", kode: "jetbrains-mono" },
    beratCaption: 800,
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
    font: { judul: "fredoka", teks: "nunito", kode: "jetbrains-mono" },
    beratCaption: 900,
    latar: "sel-darah",
    gayaHeading: "stiker",
    sudut: 14,
    maskot: { id: "ginjal", badan: "#E0525F", badanGelap: "#B8323F", layar: "#14171C" },
  },
};

export const temaDari = (id: TemaId): Tema => TEMA[id];
