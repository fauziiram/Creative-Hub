/**
 * Thumbnail desain (sampul): AI menulis beberapa varian (teks hook, kata
 * sorotan, visual), lalu varian pilihan dirender lewat komposisi "Sampul"
 * di Remotion dengan font, warna, latar, dan gaya ikon tema video.
 *
 * Berkas:
 * - 05-render/thumbnail-desain.json : varian dari AI (boleh disunting pemilik)
 * - 05-render/thumbnail-<rasio>.jpg  : thumbnail final (sama dengan thumbnail cuplikan scene)
 * - 05-render/sampul/varian-<n>.jpg  : pratinjau varian (CLI)
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { RASIO, type RasioId } from "../config/rasio";
import { skillThumbnail } from "../llm/skills";
import { DesainThumbnailSchema, type DesainThumbnail, type SampulProps } from "../schema";
import { bacaMetadata } from "./metadata";
import { jalankanRemotion, type Pelapor, type ThumbnailJson } from "./pipeline";
import { bacaVideo, ideDari, jalankanLlm, type Konteks } from "./produksi";
import { bacaProyek, buatProps, ROOT } from "./proyek";

export type DesainThumbnailJson = { dibuat: string; varian: DesainThumbnail[] };

const berkasDesain = (folder: string) => path.join(folder, "05-render", "thumbnail-desain.json");

export const bacaDesainThumbnail = (folder: string): DesainThumbnailJson | null => {
  const f = berkasDesain(folder);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as DesainThumbnailJson) : null;
};

/** AI membuat varian desain thumbnail dari naskah terkunci dan storyboard. */
export const tahapDesainThumbnail = async (folder: string, k: Konteks) => {
  const p = bacaProyek(folder);
  if (!p.naskah.terkunci) throw new Error("Naskah belum terkunci");
  if (!p.scenes) throw new Error("Belum ada storyboard; thumbnail memakai tema dan scene video");
  const v = bacaVideo(folder);
  const props = buatProps(p);
  // ide_visual hanya ada di storyboard.json (tidak ikut skema scene render).
  const sb = JSON.parse(readFileSync(path.join(folder, "03-storyboard", "storyboard.json"), "utf8")) as { scenes: { id: string; ide_visual?: string }[] };
  const ideVisual = new Map(sb.scenes.map((s) => [s.id, s.ide_visual]));
  const { hasil, catatan } = await jalankanLlm(
    skillThumbnail,
    {
      ide: ideDari(folder, v),
      glosarium: p.pengaturan.glosarium,
      judul: bacaMetadata(folder)?.judul ?? v.judul,
      bible: props.bible,
      naskah: p.naskah.kalimat.map((x) => x.teks),
      scenes: props.scenes.map((s) => ({
        id: s.id,
        template: s.template,
        heading: s.heading,
        ide_visual: ideVisual.get(s.id),
        node: s.diagram?.node.map((n) => ({ id: n.id, label: n.label })),
      })),
    },
    k,
  );
  const d: DesainThumbnailJson = { dibuat: new Date().toISOString(), varian: hasil.varian };
  mkdirSync(path.join(folder, "05-render"), { recursive: true });
  writeFileSync(berkasDesain(folder), JSON.stringify(d, null, 2) + "\n");
  return { desain: d, catatan };
};

/** Props komposisi Sampul untuk sebuah desain: data video tanpa audio dan tanpa caption. */
export const propsSampul = (folder: string, desain: DesainThumbnail, rasio?: RasioId): SampulProps => {
  const video = buatProps(bacaProyek(folder), { rasio });
  return {
    video: { ...video, tanpa_caption: true, debug_safezone: false, musik: undefined, transkrip: { ...video.transkrip, audio: { ...video.transkrip.audio, berkas: null } } },
    desain: DesainThumbnailSchema.parse(desain),
  };
};

const renderSampul = async (folder: string, o: Pelapor & { daftar: { desain: DesainThumbnail; keluar: string }[]; rasio?: RasioId }) => {
  const bundel = path.join(ROOT, "data", "bundel");
  o.progres?.(0.05, "Membuat bundel");
  await jalankanRemotion(["bundle", `--out-dir=${bundel}`, `--public-dir=${folder}`], { log: o.log });
  for (const [i, x] of o.daftar.entries()) {
    const props = propsSampul(folder, x.desain, o.rasio);
    const r = RASIO[props.video.rasio];
    const skala = r.width > r.height ? 1280 / r.width : 1;
    const berkasProps = path.join(folder, "05-render", `props-sampul-${i}.json`);
    writeFileSync(berkasProps, JSON.stringify(props));
    o.progres?.(0.3 + (0.65 * i) / o.daftar.length, `Sampul ${i + 1}/${o.daftar.length}`);
    mkdirSync(path.dirname(x.keluar), { recursive: true });
    try {
      await jalankanRemotion(
        ["still", bundel, "Sampul", x.keluar, `--props=${berkasProps}`, "--image-format=jpeg", "--jpeg-quality=92", `--scale=${skala}`, "--log=error"],
        { log: o.log },
      );
    } finally {
      rmSync(berkasProps, { force: true });
    }
  }
};

/** Pratinjau semua varian ke 05-render/sampul/varian-<n>.jpg (untuk CLI). */
export const renderVarianThumbnail = async (folder: string, o: Pelapor & { rasio?: RasioId } = {}) => {
  const d = bacaDesainThumbnail(folder);
  if (!d) throw new Error("Belum ada desain thumbnail. Buat dulu dengan AI.");
  const daftar = d.varian.map((desain, i) => ({ desain, keluar: path.join(folder, "05-render", "sampul", `varian-${i + 1}.jpg`) }));
  await renderSampul(folder, { ...o, daftar });
  o.progres?.(1, "Selesai");
  return daftar.map((x) => x.keluar);
};

/**
 * Merender satu varian sebagai thumbnail final. `desain` (opsional) adalah
 * suntingan pemilik; disimpan kembali ke varian itu.
 */
export const pakaiDesainThumbnail = async (folder: string, o: Pelapor & { varian: number; desain?: DesainThumbnail; rasio?: RasioId }) => {
  const d = bacaDesainThumbnail(folder);
  if (!d) throw new Error("Belum ada desain thumbnail. Buat dulu dengan AI.");
  if (!d.varian[o.varian]) throw new Error(`Varian ${o.varian + 1} tidak ada`);
  if (o.desain) {
    d.varian[o.varian] = DesainThumbnailSchema.parse(o.desain);
    writeFileSync(berkasDesain(folder), JSON.stringify(d, null, 2) + "\n");
  }
  const rasio = o.rasio ?? buatProps(bacaProyek(folder)).rasio;
  const nama = `thumbnail-${rasio.replace(":", "x")}.jpg`;
  await renderSampul(folder, { ...o, rasio, daftar: [{ desain: d.varian[o.varian], keluar: path.join(folder, "05-render", nama) }] });
  const t: ThumbnailJson = { jenis: "desain", varian: o.varian, rasio, berkas: `05-render/${nama}`, dibuat: new Date().toISOString() };
  writeFileSync(path.join(folder, "05-render", "thumbnail.json"), JSON.stringify(t, null, 2) + "\n");
  o.progres?.(1, "Selesai");
  return t;
};
