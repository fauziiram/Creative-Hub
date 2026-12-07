/**
 * Versi turunan (PRD F29, §8.9-2): video yang storyboard-nya dibuat untuk satu
 * format dirender ke rasio lain. Template menyusun ulang tata letak dari ukuran
 * frame; yang tidak muat bisa diberi data scene khusus rasio itu (heading lebih
 * pendek, aset yang disusun ulang AI). Setiap scene wajib direview pemilik
 * sebelum render final rasio turunan.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { RASIO, type RasioId } from "../config/rasio";
import { skillAset, type MasukanAset } from "../llm/skills";
import { SceneSchema, type Scene } from "../schema";
import { periksaVideo } from "../schema/validasi";
import { hash, hitungSidik } from "./jejak";
import { periksaSintaks, tokenKode } from "./kode";
import { bacaVideo, jalankanLlm, type Konteks } from "./produksi";
import { bacaProyek, berkasTurunan, buatProps } from "./proyek";

/** Bagian scene yang boleh diganti untuk rasio turunan. */
export const KUNCI_TIMPA = ["heading", "poin", "kode", "terminal", "diagram", "compare", "chat", "alur", "adegan", "grafik", "dokumen", "linimasa", "antarmuka", "media", "ketukan", "efek", "transisi"] as const;

export type SceneTurunanJson = {
  timpa?: Record<string, unknown>;
  /** Persetujuan pemilik; berlaku selama sidik scene sama. */
  disetujui?: { pada: string; sidik: string };
};

export type TurunanJson = {
  rasio: RasioId;
  scene: Record<string, SceneTurunanJson>;
  render?: { status: "menunggu review" | "disetujui"; versi: number; berkas: string; pada: string };
};

export type MasalahTurunan = { jenis: "kaku" | "saran"; aturan: string; pesan: string };

export type SceneTurunan = {
  id: string;
  template: string;
  heading: string;
  status: "disetujui" | "usang" | "perlu review";
  masalah: MasalahTurunan[];
  /** Kunci yang diganti untuk rasio ini. */
  ditimpa: string[];
};

const kosong = (rasio: RasioId): TurunanJson => ({ rasio, scene: {} });

export const bacaTurunan = (folder: string, rasio: RasioId): TurunanJson => {
  const f = berkasTurunan(folder, rasio);
  return existsSync(f) ? { ...kosong(rasio), ...(JSON.parse(readFileSync(f, "utf8")) as TurunanJson) } : kosong(rasio);
};

const tulisTurunan = (folder: string, t: TurunanJson) => {
  const f = berkasTurunan(folder, t.rasio);
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(t, null, 2) + "\n");
};

const pastikanTurunan = (folder: string, rasio: RasioId) => {
  const format = bacaVideo(folder).ide.format;
  if (rasio === format) throw new Error(`${rasio} adalah format utama video ini, bukan turunan`);
  if (!RASIO[rasio]) throw new Error(`Rasio ${rasio} tidak dikenal`);
};

/** Sidik yang disetujui: isi scene utama + data khususnya di rasio ini. */
const sidikScene = (sidikUtama: string | undefined, timpa: unknown) => hash({ utama: sidikUtama ?? null, timpa: timpa ?? null });

const panjang = (s: string) => [...s].length;

/** Pemeriksaan tambahan untuk frame sempit: teks yang muat di 16:9 bisa terbungkus berlebihan di 9:16. */
const periksaSempit = (s: Scene, rasio: RasioId): MasalahTurunan[] => {
  const r = RASIO[rasio];
  if (r.width >= r.height) return [];
  const m: MasalahTurunan[] = [];
  const saran = (aturan: string, pesan: string) => m.push({ jenis: "saran", aturan, pesan });
  if (panjang(s.heading) > 24) saran("F29-heading", `Heading ${panjang(s.heading)} karakter; di ${rasio} bisa jadi 3 baris. Pertimbangkan versi pendek`);
  s.poin?.forEach((p, i) => panjang(p.teks) > 30 && saran("F29-list", `Poin ${i + 1} ${panjang(p.teks)} karakter; terbungkus di ${rasio}`));
  if (s.compare) {
    if (s.compare.sisi.some((x) => x.poin.length > 3)) saran("F29-compare", "Lebih dari 3 poin per sisi; dua kolom sempit di frame portrait");
    if (s.compare.sisi.some((x) => x.poin.some((p) => panjang(p) > 22))) saran("F29-compare", "Poin compare lebih dari 22 karakter; terbungkus di kolom sempit");
  }
  if (s.diagram && s.diagram.node.length > 4) saran("F29-diagram", `${s.diagram.node.length} node; periksa susunannya di ${rasio}`);
  if (s.grafik && s.grafik.data.length > 4) saran("F29-grafik", `${s.grafik.data.length} item grafik; periksa keterbacaannya di ${rasio}`);
  if (s.dokumen && panjang(s.dokumen.paragraf) > 190) saran("F29-dokumen", `Teks dokumen ${panjang(s.dokumen.paragraf)} karakter; pertimbangkan ringkasan lebih pendek di ${rasio}`);
  if (s.adegan && s.adegan.aktor.length > 4) saran("F29-adegan", `${s.adegan.aktor.length} aktor; periksa kepadatan panggung di ${rasio}`);
  if (s.linimasa && s.linimasa.titik.length > 4) saran("F29-linimasa", `${s.linimasa.titik.length} titik; periksa susunan linimasa di ${rasio}`);
  if (s.antarmuka && s.antarmuka.komponen.length > 4) saran("F29-antarmuka", `${s.antarmuka.komponen.length} komponen UI; periksa tata letak di ${rasio}`);
  if (s.media && s.media.anotasi.length > 3) saran("F29-media", `${s.media.anotasi.length} anotasi media; periksa keterbacaannya di ${rasio}`);
  return m;
};

/** Keadaan review semua scene untuk satu rasio turunan. */
export const keadaanTurunan = (folder: string, rasio: RasioId) => {
  pastikanTurunan(folder, rasio);
  const t = bacaTurunan(folder, rasio);
  const v = bacaVideo(folder);
  const sidik = hitungSidik(folder, v.ide);
  const props = buatProps(bacaProyek(folder), { rasio });
  const hasil = periksaVideo(props, RASIO[rasio].fps);
  const scenes: SceneTurunan[] = props.scenes.map((s) => {
    const st = t.scene[s.id] ?? {};
    const sekarang = sidikScene(sidik.scene[s.id]?.isi, st.timpa);
    const masalah: MasalahTurunan[] = [
      ...hasil.filter((h) => h.artefak === s.id && h.aturan !== "8.5-cek").map((h) => ({ jenis: h.jenis, aturan: h.aturan, pesan: h.pesan })),
      ...periksaSempit(s, rasio),
    ];
    return {
      id: s.id,
      template: s.template,
      heading: s.heading,
      status: st.disetujui ? (st.disetujui.sidik === sekarang ? "disetujui" : "usang") : "perlu review",
      masalah,
      ditimpa: Object.keys(st.timpa ?? {}),
    };
  });
  const kaku = scenes.reduce((a, s) => a + s.masalah.filter((m) => m.jenis === "kaku").length, 0);
  const disetujui = scenes.filter((s) => s.status === "disetujui").length;
  return { rasio, format: v.ide.format, scenes, disetujui, kaku, siap: kaku === 0 && disetujui === scenes.length, render: t.render ?? null, props };
};

export type KeadaanTurunan = ReturnType<typeof keadaanTurunan>;

/** Pemilik menyetujui tampilan scene di rasio turunan. Scene dengan aturan kaku gagal ditolak. */
export const setujuiSceneTurunan = (folder: string, rasio: RasioId, ids: string[]) => {
  const k = keadaanTurunan(folder, rasio);
  const t = bacaTurunan(folder, rasio);
  const sidik = hitungSidik(folder, bacaVideo(folder).ide);
  for (const id of ids) {
    const s = k.scenes.find((x) => x.id === id);
    if (!s) throw new Error(`Scene "${id}" tidak ada di storyboard`);
    const kaku = s.masalah.filter((m) => m.jenis === "kaku");
    if (kaku.length) throw new Error(`${id} belum muat di ${rasio}: ${kaku.map((m) => m.pesan).join("; ")}`);
    const st = (t.scene[id] ??= {});
    st.disetujui = { pada: new Date().toISOString(), sidik: sidikScene(sidik.scene[id]?.isi, st.timpa) };
  }
  tulisTurunan(folder, t);
  return keadaanTurunan(folder, rasio);
};

/** Mengganti (atau dengan `null`, menghapus) data scene khusus rasio turunan. */
export const ubahTimpaTurunan = (folder: string, rasio: RasioId, id: string, timpa: Record<string, unknown> | null) => {
  pastikanTurunan(folder, rasio);
  const p = bacaProyek(folder);
  const utama = p.scenes?.find((s) => s.id === id);
  if (!utama) throw new Error(`Scene "${id}" tidak ada di storyboard`);
  const t = bacaTurunan(folder, rasio);
  const st = (t.scene[id] ??= {});
  if (!timpa || !Object.keys(timpa).length) delete st.timpa;
  else {
    const asing = Object.keys(timpa).filter((x) => !(KUNCI_TIMPA as readonly string[]).includes(x));
    if (asing.length) throw new Error(`Tidak bisa diganti per rasio: ${asing.join(", ")}`);
    const r = SceneSchema.safeParse({ ...utama, ...timpa });
    if (!r.success) throw new Error(`Data scene ${id} tidak valid: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
    st.timpa = timpa;
  }
  tulisTurunan(folder, t);
  return keadaanTurunan(folder, rasio);
};

/**
 * AI menyusun ulang aset satu scene untuk batas rasio turunan (misalnya kode
 * 14 baris di 16:9 menjadi 8 baris di 9:16). Hasilnya disimpan sebagai data
 * scene khusus rasio itu; scene utama tidak berubah.
 */
export const asetTurunan = async (folder: string, rasio: RasioId, id: string, k: Konteks) => {
  pastikanTurunan(folder, rasio);
  const p = bacaProyek(folder);
  const sb = JSON.parse(readFileSync(path.join(folder, "03-storyboard", "storyboard.json"), "utf8")) as { scenes: { id: string; brief_aset?: string; ide_visual?: string; shot?: string }[] };
  const props = buatProps(p, { rasio });
  const s = props.scenes.find((x) => x.id === id);
  if (!s) throw new Error(`Scene "${id}" tidak ada di storyboard`);
  const ganti = SceneSchema.parse({ ...s, template: "title" });
  const uji = { ...props, scenes: props.scenes.map((x) => (x.id === id ? ganti : x)) };
  const sbScene = sb.scenes.find((x) => x.id === id);
  const scene = { ...ganti, template: s.template, brief_aset: sbScene?.brief_aset, ide_visual: sbScene?.ide_visual, shot: sbScene?.shot } as MasukanAset["scene"];
  const { hasil, catatan } = await jalankanLlm(skillAset, { scene, props: uji }, k);
  const { ketukan, ...isi } = hasil;
  const jenis = s.template === "code" ? "kode" : s.template === "list" ? "poin" : s.template;
  const data = isi[jenis];
  if (!data) throw new Error(`Template ${s.template} tidak punya aset untuk disusun ulang`);
  let timpa: Record<string, unknown> = { [jenis]: data };
  if (jenis === "kode") {
    const kode = data as { bahasa: string; baris: string[] };
    const cek = await periksaSintaks(kode.baris, kode.bahasa);
    let token;
    try {
      token = await tokenKode(kode.baris, kode.bahasa);
    } catch {
      token = undefined;
    }
    timpa = { kode: { ...kode, token, status_cek: cek.status, ...(cek.galat ? { catatan_cek: cek.galat } : {}) } };
  }
  if (ketukan?.length) timpa.ketukan = ketukan;
  const t = bacaTurunan(folder, rasio);
  const heading = t.scene[id]?.timpa?.heading;
  ubahTimpaTurunan(folder, rasio, id, heading ? { heading, ...timpa } : timpa);
  return { catatan };
};

/** Nama dan versi berkas render final rasio turunan. */
export const versiRenderTurunan = (folder: string, rasio: RasioId) => (bacaTurunan(folder, rasio).render?.versi ?? 0) + 1;

export const catatRenderTurunan = (folder: string, rasio: RasioId, o: { berkas: string; versi: number }) => {
  const t = bacaTurunan(folder, rasio);
  t.render = { status: "menunggu review", versi: o.versi, berkas: path.relative(folder, o.berkas).replace(/\\/g, "/"), pada: new Date().toISOString() };
  tulisTurunan(folder, t);
};

export const setujuiRenderTurunan = (folder: string, rasio: RasioId) => {
  pastikanTurunan(folder, rasio);
  const t = bacaTurunan(folder, rasio);
  if (!t.render || !existsSync(path.join(folder, t.render.berkas))) throw new Error(`Belum ada render final ${rasio}`);
  t.render = { ...t.render, status: "disetujui" };
  tulisTurunan(folder, t);
};
