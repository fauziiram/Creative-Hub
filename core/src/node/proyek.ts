import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { RASIO_IDS, type RasioId } from "../config/rasio";
import { perkiraanTranskrip } from "../lib/waktu";
import { bacaNaskah, teksKalimat, type Naskah } from "../naskah";
import { BibleSchema, GayaVideoSchema, MusikLatarSchema, SceneSchema, TranskripSchema, VideoPropsSchema, gabungBible, type Bible, type Transkrip, type VideoProps } from "../schema";
import { TEMA_IDS } from "../tema";

/** Root repo Creative Hub (folder yang berisi core/, remotion/, konten/). */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const KONTEN = process.env.CH_KONTEN ?? path.join(ROOT, "konten");

/**
 * Pengaturan bawaan semua video (konten/pengaturan.json). Bekerja di belakang:
 * video baru memakai tema dan format ini, tahap naskah/suara memakai glosarium,
 * kecepatan bicara, dan lafalnya. Tema tetap bisa diganti per video.
 */
export const PengaturanSchema = z.object({
  bahasa: z.string().default("id"),
  tema: z.enum(TEMA_IDS).default("cetak-biru"),
  format: z.enum(RASIO_IDS).default("9:16"),
  kecepatan_bicara_kpd: z.number().positive().default(2.5),
  transisi: BibleSchema.shape.transisi,
  /** Istilah teknis: membantu penulisan naskah dan Whisper mengeja dengan benar. */
  glosarium: z.array(z.string()).default([]),
  /** Cara baca istilah untuk suara AI (PRD F30), mis. {"SQL": "es-kyu-el"}; naskah tidak berubah. */
  lafal: z.record(z.string(), z.string()).default({}),
  /** Bahasa kode yang cukup dicek parser (PRD §8.5): kode yang lolos parser tidak perlu dicek pemilik. */
  bahasa_aman: z.array(z.string()).default([]),
});
export type Pengaturan = z.infer<typeof PengaturanSchema> & { bible: Bible };

export const berkasPengaturan = () => path.join(KONTEN, "pengaturan.json");

export const bacaPengaturan = (): Pengaturan => {
  const f = berkasPengaturan();
  const p = PengaturanSchema.parse(existsSync(f) ? bacaJson(f) : {});
  return {
    ...p,
    bahasa_aman: p.bahasa_aman.map((b) => b.toLowerCase()),
    bible: BibleSchema.parse({ bahasa: p.bahasa, tema: p.tema, kecepatan_bicara_kpd: p.kecepatan_bicara_kpd, rasio_bawaan: [p.format], transisi: p.transisi }),
  };
};

/** Mengubah sebagian pengaturan bawaan; mengembalikan hasilnya. */
export const ubahPengaturan = (ubah: Partial<z.input<typeof PengaturanSchema>>) => {
  const f = berkasPengaturan();
  const lama = existsSync(f) ? bacaJson(f) : {};
  // Nilai undefined berarti "tidak diubah", bukan "kembalikan ke bawaan".
  const isi = Object.fromEntries(Object.entries(ubah).filter(([, v]) => v !== undefined));
  const baru = PengaturanSchema.parse({ ...(lama as object), ...isi });
  writeFileSync(f, JSON.stringify(baru, null, 2) + "\n");
  return bacaPengaturan();
};

const VideoJsonSchema = z.object({
  id: z.string(),
  judul: z.string(),
  ide: z.object({ format: z.enum(RASIO_IDS) }).loose(),
  gaya: GayaVideoSchema.optional(),
  musik: MusikLatarSchema.optional(),
  tanpa_caption: z.boolean().optional(),
});

/** Scene di storyboard.json: seperti SceneSchema, boleh merujuk aset terpisah lewat `aset`. */
const SceneStoryboardSchema = SceneSchema.extend({ aset: z.string().optional() }).loose();
const StoryboardSchema = z.object({ versi: z.number().optional(), scenes: z.array(SceneStoryboardSchema).min(1) });

const bacaJson = (berkas: string) => JSON.parse(readFileSync(berkas, "utf8"));

/** Mencari folder video dari id lengkap atau potongan uniknya (misalnya "redis"). */
export const cariFolderVideo = (kunci: string) => {
  if (existsSync(path.join(kunci, "video.json"))) return path.resolve(kunci);
  const dir = path.join(KONTEN, "video");
  const cocok = readdirSync(dir).filter((d) => d === kunci || d.includes(kunci));
  if (cocok.length === 1) return path.join(dir, cocok[0]);
  if (!cocok.length) throw new Error(`Video "${kunci}" tidak ditemukan di ${dir}`);
  throw new Error(`"${kunci}" cocok dengan beberapa video: ${cocok.join(", ")}`);
};

export type Proyek = {
  folder: string;
  video: z.infer<typeof VideoJsonSchema>;
  pengaturan: Pengaturan;
  naskah: Naskah;
  /** null jika belum ada storyboard. */
  scenes: VideoProps["scenes"] | null;
  /** null jika belum ada rekaman yang diselaraskan. */
  transkrip: Transkrip | null;
};

/** Catatan pemilik di 01-ide.md bagian "## Catatan", kalau ada. */
const bacaCatatan = (folder: string) => {
  const f = path.join(folder, "01-ide.md");
  if (!existsSync(f)) return undefined;
  const m = readFileSync(f, "utf8").match(/##\s*Catatan\s*\n([\s\S]*?)(\n##\s|$)/);
  return m?.[1].trim() || undefined;
};

/** Memuat semua bahan satu video dari foldernya. */
export const bacaProyek = (folder: string): Proyek => {
  const video = VideoJsonSchema.parse(bacaJson(path.join(folder, "video.json")));
  const naskah = bacaNaskah(readFileSync(path.join(folder, "02-naskah", "naskah.md"), "utf8"));

  let scenes: Proyek["scenes"] = null;
  const berkasSb = path.join(folder, "03-storyboard", "storyboard.json");
  if (existsSync(berkasSb)) {
    const sb = StoryboardSchema.parse(bacaJson(berkasSb));
    scenes = sb.scenes.map(({ aset, ...s }) => {
      if (!aset) return SceneSchema.parse(s);
      // Aset terpisah: { jenis: "terminal", ...isi } → scene.terminal = isi.
      const { id: _id, jenis, ...isi } = bacaJson(path.join(folder, "03-storyboard", "aset", `${aset}.json`)) as { id?: string; jenis: string };
      return SceneSchema.parse({ ...s, [jenis]: isi });
    });
  }

  const berkasTr = path.join(folder, "04-suara", "transkrip.json");
  const transkrip = existsSync(berkasTr) ? TranskripSchema.parse(bacaJson(berkasTr)) : null;
  return { folder, video, pengaturan: bacaPengaturan(), naskah, scenes, transkrip };
};

/**
 * Menyusun props renderer. Tanpa rekaman, waktu kata diperkirakan dari
 * kecepatan bicara bawaan, jadi storyboard tetap bisa dipratinjau.
 */
/** Berkas review versi turunan untuk satu rasio, misalnya 03-storyboard/turunan-9x16.json. */
export const berkasTurunan = (folder: string, rasio: RasioId) => path.join(folder, "03-storyboard", `turunan-${rasio.replace(":", "x")}.json`);

/** Data scene khusus rasio turunan (heading pendek, aset yang disusun ulang). */
export const timpaTurunan = (folder: string, rasio: RasioId): Record<string, Record<string, unknown>> => {
  const f = berkasTurunan(folder, rasio);
  if (!existsSync(f)) return {};
  const t = bacaJson(f) as { scene?: Record<string, { timpa?: Record<string, unknown> }> };
  return Object.fromEntries(Object.entries(t.scene ?? {}).flatMap(([id, x]) => (x.timpa && Object.keys(x.timpa).length ? [[id, x.timpa]] : [])));
};

/**
 * Menyusun props renderer. Rasio selain format video memakai data scene
 * turunan (jika ada) di atas scene utama.
 */
export const buatProps = (p: Proyek, o: { rasio?: RasioId; debug_safezone?: boolean } = {}): VideoProps => {
  if (!p.scenes) throw new Error("Belum ada 03-storyboard/storyboard.json");
  const gaya = p.video.gaya;
  const bible = gabungBible(p.pengaturan.bible, p.video.ide.format, gaya);
  const transkrip = p.transkrip ?? perkiraanTranskrip(teksKalimat(p.naskah), bible.kecepatan_bicara_kpd);
  if (transkrip.kalimat.length !== p.naskah.kalimat.length) {
    throw new Error(`Transkrip punya ${transkrip.kalimat.length} kalimat, naskah ${p.naskah.kalimat.length}. Naskah berubah setelah rekaman? Jalankan ulang "hub suara".`);
  }
  const rasio = o.rasio ?? p.video.ide.format;
  const timpa = rasio !== p.video.ide.format ? timpaTurunan(p.folder, rasio) : {};
  const targetLatar = gaya?.latar;
  const scenes = p.scenes.map((s) => {
    const dasar = timpa[s.id] ? { ...s, ...timpa[s.id] } : s;
    const hasil = {
      ...dasar,
      ...(targetLatar && !dasar.latar ? { latar: targetLatar } : {}),
    };
    return SceneSchema.parse(hasil);
  });
  const referensi = bacaCatatan(p.folder);
  return VideoPropsSchema.parse({
    judul: p.video.judul,
    rasio,
    debug_safezone: o.debug_safezone ?? false,
    bible,
    transkrip,
    scenes,
    ...(p.video.musik ? { musik: p.video.musik } : {}),
    ...(p.video.tanpa_caption ? { tanpa_caption: true } : {}),
    ...(referensi ? { referensi } : {}),
  });
};
