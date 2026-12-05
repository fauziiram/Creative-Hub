import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { RASIO_IDS, type RasioId } from "../config/rasio";
import { perkiraanTranskrip } from "../lib/waktu";
import { bacaNaskah, teksKalimat, type Naskah } from "../naskah";
import { BibleSchema, GayaVideoSchema, MusikLatarSchema, SceneSchema, TranskripSchema, VideoPropsSchema, gabungBible, type Transkrip, type VideoProps } from "../schema";
import { TEMA } from "../tema";

/** Root repo Creative Hub (folder yang berisi core/, remotion/, konten/). */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const KONTEN = process.env.CH_KONTEN ?? path.join(ROOT, "konten");

const SeriSchema = z.object({
  id: z.string(),
  nama: z.string(),
  bible: BibleSchema,
  glosarium: z.array(z.string()).default([]),
});

const VideoJsonSchema = z.object({
  id: z.string(),
  judul: z.string(),
  seri: z.string().optional(),
  ide: z.object({ format: z.enum(RASIO_IDS) }).loose(),
  gaya: GayaVideoSchema.optional(),
  musik: MusikLatarSchema.optional(),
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
  seri: z.infer<typeof SeriSchema> | null;
  naskah: Naskah;
  /** null jika belum ada storyboard. */
  scenes: VideoProps["scenes"] | null;
  /** null jika belum ada rekaman yang diselaraskan. */
  transkrip: Transkrip | null;
};

/** Memuat semua bahan satu video dari foldernya. */
export const bacaProyek = (folder: string): Proyek => {
  const video = VideoJsonSchema.parse(bacaJson(path.join(folder, "video.json")));
  const berkasSeri = video.seri ? path.join(KONTEN, "seri", video.seri, "seri.json") : null;
  const seri = berkasSeri && existsSync(berkasSeri) ? SeriSchema.parse(bacaJson(berkasSeri)) : null;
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
  return { folder, video, seri, naskah, scenes, transkrip };
};

/**
 * Menyusun props renderer. Tanpa rekaman, waktu kata diperkirakan dari
 * kecepatan bicara seri, jadi storyboard tetap bisa dipratinjau.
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
  const bible = gabungBible(p.seri?.bible, p.video.ide.format, gaya);
  const transkrip = p.transkrip ?? perkiraanTranskrip(teksKalimat(p.naskah), bible.kecepatan_bicara_kpd);
  if (transkrip.kalimat.length !== p.naskah.kalimat.length) {
    throw new Error(`Transkrip punya ${transkrip.kalimat.length} kalimat, naskah ${p.naskah.kalimat.length}. Naskah berubah setelah rekaman? Jalankan ulang "hub suara".`);
  }
  const rasio = o.rasio ?? p.video.ide.format;
  const timpa = rasio !== p.video.ide.format ? timpaTurunan(p.folder, rasio) : {};
  const targetKarakter = bible.tanpa_maskot ? undefined : (gaya?.karakter_utama ?? (gaya?.tema ? TEMA[gaya.tema].maskot.id : undefined));
  const targetLatar = gaya?.latar;
  const scenes = p.scenes.map((s) => {
    const dasar = timpa[s.id] ? { ...s, ...timpa[s.id] } : s;
    const tanpaMaskot = bible.tanpa_maskot
      ? {
          ...(dasar.template === "character" ? { template: "title" as const } : {}),
          karakter: undefined,
          ketukan: dasar.ketukan.filter((k) => k.aksi !== "ekspresi"),
        }
      : {};
    const hasil = {
      ...dasar,
      ...(targetKarakter && dasar.karakter ? { karakter: { ...dasar.karakter, id: targetKarakter } } : {}),
      ...(targetLatar && !dasar.latar ? { latar: targetLatar } : {}),
      ...tanpaMaskot,
    };
    return SceneSchema.parse(hasil);
  });
  return VideoPropsSchema.parse({
    judul: p.video.judul,
    rasio,
    debug_safezone: o.debug_safezone ?? false,
    bible,
    transkrip,
    scenes,
    ...(p.video.musik ? { musik: p.video.musik } : {}),
  });
};
