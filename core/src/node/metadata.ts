/**
 * Metadata unggah (PRD F22): judul, deskripsi, chapter, tag. Judul chapter
 * ditulis LLM, tetapi waktunya dihitung kode dari scene pertama tiap bagian
 * naskah, jadi chapter selalu mengikuti scene dan rekaman.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { ATURAN } from "../config/aturan";
import { RASIO } from "../config/rasio";
import { hitungWaktuScene, totalMs } from "../lib/waktu";
import { skillMetadata, type HasilMetadata } from "../llm/skills";
import type { Naskah } from "../naskah";
import type { Scene, Transkrip } from "../schema";
import { hash, hitungSidik, type Sidik } from "./jejak";
import { bacaSeri, bacaVideo, ideDari, jalankanLlm, type Konteks } from "./produksi";
import { bacaProyek, buatProps } from "./proyek";

const M = ATURAN.metadata;

export type Chapter = { bagian: number; mulai_ms: number; judul: string };

export type MetadataJson = {
  versi: number;
  dibuat: string;
  judul: string;
  deskripsi: string;
  chapter: Chapter[];
  tag: string[];
  tagar: string[];
  /** "perkiraan" = waktu chapter dari kecepatan bicara, belum dari rekaman. */
  waktu: "rekaman" | "perkiraan";
  /** Sidik bahan saat dibuat, untuk deteksi usang. */
  sidik: { naskah: string | null; struktur: string; transkrip: string | null };
};

/** Awal tiap bagian naskah = awal scene pertama yang kalimat pertamanya ada di bagian itu. */
export const waktuBagian = (naskah: Naskah, scenes: Scene[], transkrip: Transkrip, fps: number) => {
  const waktu = hitungWaktuScene(scenes, transkrip, fps);
  const hasil: { bagian: number; mulai_ms: number }[] = [];
  for (const w of waktu) {
    const b = naskah.kalimat[w.scene.kalimat_mulai]?.bagian ?? 0;
    if (!hasil.some((x) => x.bagian === b)) hasil.push({ bagian: b, mulai_ms: w.mulai_ms });
  }
  if (hasil[0]) hasil[0].mulai_ms = 0;
  return { bagian: hasil, total_ms: totalMs(transkrip) };
};

/** Syarat chapter YouTube. Kosong = sah. */
export const cekChapter = (chapter: Pick<Chapter, "mulai_ms">[], total_ms: number) => {
  const e: string[] = [];
  if (chapter.length < M.chapter_min) e.push(`Hanya ${chapter.length} chapter; YouTube butuh minimal ${M.chapter_min}`);
  if (chapter[0] && chapter[0].mulai_ms !== 0) e.push("Chapter pertama harus mulai di 0:00");
  chapter.forEach((c, i) => {
    const akhir = chapter[i + 1]?.mulai_ms ?? total_ms;
    if (akhir - c.mulai_ms < M.chapter_min_ms) e.push(`Chapter ${i + 1} hanya ${((akhir - c.mulai_ms) / 1000).toFixed(1).replace(".", ",")} detik (minimal ${M.chapter_min_ms / 1000})`);
  });
  return e;
};

export const formatWaktu = (ms: number) => {
  const d = Math.floor(ms / 1000);
  return `${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}`;
};

const sidikStruktur = (s: Sidik) => hash(Object.entries(s.scene).map(([id, x]) => [id, x.kalimat]));

const berkasJson = (folder: string) => path.join(folder, "05-render", "metadata.json");

export const bacaMetadata = (folder: string): MetadataJson | null => {
  const f = berkasJson(folder);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as MetadataJson) : null;
};

/** Bahan metadata dari folder: naskah terkunci, scene, transkrip (atau perkiraan). */
const bahan = (folder: string) => {
  const p = bacaProyek(folder);
  if (!p.naskah.terkunci) throw new Error("Naskah belum terkunci");
  if (!p.scenes) throw new Error("Belum ada storyboard; chapter mengikuti scene");
  const props = buatProps(p);
  const { bagian, total_ms } = waktuBagian(p.naskah, props.scenes, props.transkrip, RASIO[props.rasio].fps);
  return { p, props, bagian, total_ms, sidik: hitungSidik(folder, bacaVideo(folder).ide) };
};

/** Teks siap tempel: deskripsi + chapter (kalau sah) + tagar. */
export const deskripsiLengkap = (m: MetadataJson, total_ms: number) => {
  const sah = !cekChapter(m.chapter, total_ms).length;
  return [m.deskripsi.trim(), sah ? m.chapter.map((c) => `${formatWaktu(c.mulai_ms)} ${c.judul}`).join("\n") : "", m.tagar.join(" ")].filter(Boolean).join("\n\n");
};

export const metadataMd = (m: MetadataJson, total_ms: number) => {
  const alasan = cekChapter(m.chapter, total_ms);
  return [
    "# Metadata unggah",
    "",
    `Waktu chapter: ${m.waktu === "rekaman" ? "dari rekaman" : "PERKIRAAN (belum ada rekaman)"} · dibuat ${m.dibuat}`,
    "",
    "## Judul",
    "",
    m.judul,
    "",
    "## Deskripsi",
    "",
    deskripsiLengkap(m, total_ms),
    "",
    "## Tag",
    "",
    m.tag.join(", "),
    "",
    "## Chapter",
    "",
    ...m.chapter.map((c) => `- ${formatWaktu(c.mulai_ms)} ${c.judul}`),
    "",
    alasan.length ? `Chapter tidak dimasukkan ke deskripsi: ${alasan.join("; ")}.` : "Chapter memenuhi syarat YouTube dan sudah ada di deskripsi.",
    "",
  ].join("\n");
};

const tulis = (folder: string, m: MetadataJson, total_ms: number) => {
  mkdirSync(path.join(folder, "05-render"), { recursive: true });
  writeFileSync(berkasJson(folder), JSON.stringify(m, null, 2) + "\n");
  writeFileSync(path.join(folder, "05-render", "metadata.md"), metadataMd(m, total_ms));
};

/** LLM menulis judul, deskripsi, judul chapter, dan tag dari naskah terkunci. */
export const tahapMetadata = async (folder: string, k: Konteks) => {
  const { p, props, bagian, total_ms, sidik } = bahan(folder);
  const v = bacaVideo(folder);
  const seri = bacaSeri(v);
  const alur = existsSync(path.join(folder, "02-naskah", "alur.json")) ? (JSON.parse(readFileSync(path.join(folder, "02-naskah", "alur.json"), "utf8")) as { judul?: string }) : {};
  const { hasil, catatan } = await jalankanLlm(
    skillMetadata,
    {
      ide: ideDari(folder, v),
      seri: seri && { nama: seri.nama, glosarium: seri.glosarium },
      judul_kerja: alur.judul ?? v.judul,
      bagian: bagian.map((b) => ({
        judul: p.naskah.bagian[b.bagian].judul,
        teks: p.naskah.kalimat
          .filter((x) => x.bagian === b.bagian)
          .map((x) => x.teks)
          .join(" "),
      })),
    },
    k,
  );
  const lama = bacaMetadata(folder);
  const m: MetadataJson = {
    versi: (lama?.versi ?? 0) + 1,
    dibuat: new Date().toISOString(),
    judul: hasil.judul,
    deskripsi: hasil.deskripsi,
    chapter: bagian.map((b, i) => ({ ...b, judul: hasil.chapter[i] })),
    tag: hasil.tag,
    tagar: hasil.tagar,
    waktu: props.transkrip.perkiraan || !p.transkrip ? "perkiraan" : "rekaman",
    sidik: { naskah: sidik.naskah, struktur: sidikStruktur(sidik), transkrip: sidik.transkrip },
  };
  tulis(folder, m, total_ms);
  return { metadata: m, catatan };
};

/** Suntingan pemilik. Panjang judul dan tag diperiksa; waktu chapter tidak bisa diubah tangan. */
export const ubahMetadata = (folder: string, ubah: Partial<Pick<HasilMetadata, "judul" | "deskripsi" | "chapter" | "tag" | "tagar">>) => {
  const m = bacaMetadata(folder);
  if (!m) throw new Error("Belum ada metadata. Buat dulu.");
  const e: string[] = [];
  if (ubah.judul !== undefined && (ubah.judul.trim().length < 3 || ubah.judul.length > 100)) e.push("Judul harus 3–100 karakter");
  if (ubah.deskripsi !== undefined && ubah.deskripsi.length > 5000) e.push("Deskripsi maksimal 5000 karakter");
  if (ubah.chapter !== undefined && ubah.chapter.length !== m.chapter.length) e.push(`Harus ${m.chapter.length} judul chapter`);
  if (ubah.tag !== undefined && ubah.tag.join(",").length > M.tag_total_maks) e.push(`Total tag maksimal ${M.tag_total_maks} karakter`);
  if (ubah.tagar?.some((t) => !/^#[\p{L}\p{N}_]+$/u.test(t))) e.push("Tagar harus diawali # tanpa spasi");
  if (e.length) throw new Error(e.join("; "));
  const baru: MetadataJson = {
    ...m,
    judul: ubah.judul?.trim() ?? m.judul,
    deskripsi: ubah.deskripsi ?? m.deskripsi,
    chapter: ubah.chapter ? m.chapter.map((c, i) => ({ ...c, judul: ubah.chapter![i].trim() || c.judul })) : m.chapter,
    tag: ubah.tag?.map((t) => t.trim()).filter(Boolean) ?? m.tag,
    tagar: ubah.tagar ?? m.tagar,
  };
  let total = 0;
  try {
    total = bahan(folder).total_ms;
  } catch {
    total = baru.chapter.at(-1)?.mulai_ms ?? 0;
  }
  tulis(folder, baru, total);
  return baru;
};

/**
 * Setelah rekaman berubah, waktu chapter dihitung ulang tanpa LLM, selama
 * naskah dan pembagian scene sama. Mengembalikan true jika berkas diperbarui.
 */
export const segarkanWaktuMetadata = (folder: string) => {
  const m = bacaMetadata(folder);
  if (!m) return false;
  const { p, props, bagian, total_ms, sidik } = bahan(folder);
  if (sidik.naskah !== m.sidik.naskah || sidikStruktur(sidik) !== m.sidik.struktur) return false;
  if (bagian.length !== m.chapter.length) return false;
  const baru: MetadataJson = {
    ...m,
    chapter: m.chapter.map((c, i) => ({ ...c, mulai_ms: bagian[i].mulai_ms })),
    waktu: props.transkrip.perkiraan || !p.transkrip ? "perkiraan" : "rekaman",
    sidik: { ...m.sidik, transkrip: sidik.transkrip },
  };
  tulis(folder, baru, total_ms);
  return true;
};

/** Keadaan metadata untuk Studio dan hub status. */
export const keadaanMetadata = (folder: string) => {
  const m = bacaMetadata(folder);
  if (!m) return null;
  try {
    const { total_ms, sidik } = bahan(folder);
    const usang: string[] = [];
    if (sidik.naskah !== m.sidik.naskah) usang.push("Naskah berubah setelah metadata dibuat");
    else if (sidikStruktur(sidik) !== m.sidik.struktur) usang.push("Pembagian scene berubah; waktu chapter perlu dihitung ulang");
    else if (sidik.transkrip !== m.sidik.transkrip) usang.push("Rekaman berubah; waktu chapter perlu disegarkan");
    return { metadata: m, total_ms, chapter_alasan: cekChapter(m.chapter, total_ms), deskripsi_lengkap: deskripsiLengkap(m, total_ms), usang };
  } catch (e) {
    return { metadata: m, total_ms: 0, chapter_alasan: [], deskripsi_lengkap: m.deskripsi, usang: [e instanceof Error ? e.message : String(e)] };
  }
};
