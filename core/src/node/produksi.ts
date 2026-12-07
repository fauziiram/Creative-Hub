import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { RASIO_IDS, type RasioId } from "../config/rasio";
import { perkiraanTranskrip } from "../lib/waktu";
import { bacaNaskah, teksKalimat } from "../naskah";
import { penyediaOpenAiKompatibel, type Penyedia } from "../llm/penyedia";
import { jalankanSkill, type Cache, type CatatanPanggilan, type OpsiJalankan, type Skill } from "../llm/skill";
import {
  AlurVideoSchema,
  JENIS_HOOK_IDS,
  NaskahLlmSchema,
  TEMPLATE_BERASET,
  skillAlur,
  skillAset,
  skillNaskah,
  skillRevisiBagian,
  skillStoryboard,
  type AlurVideo,
  type Ide,
  type JenisHookId,
  type MasukanAset,
  type NaskahLlm,
} from "../llm/skills";
import { GayaVideoSchema, SceneSchema, VideoPropsSchema, gabungBible, type GayaVideo, type MusikLatar, type Scene } from "../schema";
import { LATAR_IDS, TEMPLATE_IDS, type LatarId } from "../library";
import { bacaPengaturan, KONTEN, ROOT } from "./proyek";
import { periksaSintaks, tokenKode } from "./kode";
import { hitungSidik, sidikIde, type Jejak } from "./jejak";
import { EFEK_KAMERA_IDS, GERAK, SHOT_IDS, TEMA_IDS, TRANSISI_IDS, type EfekKameraId, type ShotId, type TemaId, type TransisiId } from "../tema";
import type { Diagram } from "../schema";

// ---------- Lingkungan ----------
/** Membaca .env di root repo ke process.env (tanpa menimpa yang sudah ada). */
export const muatEnv = () => {
  const berkas = path.join(ROOT, ".env");
  if (!existsSync(berkas)) return;
  for (const baris of readFileSync(berkas, "utf8").split(/\r?\n/)) {
    const m = baris.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
};

export const penyediaDariEnv = (): Penyedia => {
  muatEnv();
  const baseUrl = process.env.OPENCODE_BASE_URL;
  const apiKey = process.env.OPENCODE_API_KEY;
  if (!baseUrl || !apiKey) throw new Error("Isi OPENCODE_BASE_URL dan OPENCODE_API_KEY di .env (salin dari env.contoh).");
  return penyediaOpenAiKompatibel({
    nama: "opencode-go",
    baseUrl,
    apiKey,
    jsonMode: process.env.OPENCODE_JSON_MODE !== "false",
    sessionId: process.env.OPENCODE_SESSION_ID || undefined,
  });
};

/** Model per skill: MODEL_ALUR, MODEL_NASKAH, … lalu MODEL_BAWAAN. */
export const modelUntuk = (skill: string) => {
  muatEnv();
  const kunci = `MODEL_${skill.split("-")[0].toUpperCase()}`;
  const model = process.env[kunci] || process.env.MODEL_BAWAAN;
  if (!model) throw new Error(`Isi ${kunci} atau MODEL_BAWAAN di .env`);
  return model;
};

const cacheBerkas = (folder: string): Cache => ({
  baca: (k) => {
    const f = path.join(folder, `${k.slice(0, 24)}.json`);
    return existsSync(f) ? readFileSync(f, "utf8") : null;
  },
  tulis: (k, isi) => {
    mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(folder, `${k.slice(0, 24)}.json`), isi);
  },
});

export type Konteks = { penyedia: Penyedia; model?: (skill: string) => string; tanpaCache?: boolean; catat?: (c: CatatanPanggilan) => void };

/** Konteks bawaan: penyedia dari .env, cache dan log di data/. */
export const konteksBawaan = (o: { tanpaCache?: boolean } = {}): Konteks => ({ penyedia: penyediaDariEnv(), tanpaCache: o.tanpaCache });

const jalankan = <M, K>(skill: Skill<M, K>, masukan: M, k: Konteks) => {
  const harga = process.env.HARGA_MASUK && process.env.HARGA_KELUAR ? { masuk: Number(process.env.HARGA_MASUK), keluar: Number(process.env.HARGA_KELUAR) } : undefined;
  const opsi: OpsiJalankan = {
    penyedia: k.penyedia,
    model: (k.model ?? modelUntuk)(skill.id),
    cache: k.tanpaCache ? undefined : cacheBerkas(path.join(ROOT, "data", "llm-cache")),
    harga,
    catat: (c) => {
      mkdirSync(path.join(ROOT, "data"), { recursive: true });
      appendFileSync(path.join(ROOT, "data", "llm-log.jsonl"), JSON.stringify(c) + "\n");
      k.catat?.(c);
    },
  };
  return jalankanSkill(skill, masukan, opsi);
};

/** Menjalankan skill dengan cache, log biaya, dan penyedia dari konteks. */
export const jalankanLlm = jalankan;

// ---------- Berkas video ----------
const bacaJson = <T = Record<string, unknown>>(f: string): T => JSON.parse(readFileSync(f, "utf8"));
const tulisJson = (f: string, isi: unknown) => {
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(isi, null, 2) + "\n");
};

/** Memindahkan versi lama ke riwayat/ sebelum ditimpa. */
const simpanRiwayat = (berkas: string, versi: number | string) => {
  if (!existsSync(berkas)) return;
  const dir = path.join(path.dirname(berkas), "riwayat");
  mkdirSync(dir, { recursive: true });
  const { name, ext } = path.parse(berkas);
  renameSync(berkas, path.join(dir, `${name}-v${versi}${ext}`));
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .split("-")
    .slice(0, 6)
    .join("-");

const hariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export type Gerbang = { status: string; pada?: string | null; versi?: number; [k: string]: unknown };

export type VideoJson = {
  id: string;
  judul: string;
  ide: Ide & { sensitif?: boolean } & Record<string, unknown>;
  gaya?: GayaVideo;
  musik?: MusikLatar;
  /** Render tanpa caption (narasi tetap ada). */
  tanpa_caption?: boolean;
  tahap_aktif: string;
  gerbang: Record<string, Gerbang>;
  jejak?: Jejak;
};

export const bacaVideo = (folder: string) => bacaJson<VideoJson>(path.join(folder, "video.json"));
export const tulisVideo = (folder: string, v: VideoJson) => tulisJson(path.join(folder, "video.json"), v);

/** Mencatat sebagian jejak (lihat jejak.ts). */
const catatJejak = (v: VideoJson, j: Partial<Jejak>) => {
  v.jejak = { ...v.jejak, ...j };
};

/** Catatan pemilik di 01-ide.md bagian "## Catatan". */
const catatanIde = (folder: string) => {
  const f = path.join(folder, "01-ide.md");
  if (!existsSync(f)) return undefined;
  const m = readFileSync(f, "utf8").match(/##\s*Catatan\s*\n([\s\S]*?)(\n##\s|$)/);
  return m?.[1].trim() || undefined;
};

export const ideDari = (folder: string, v: VideoJson): Ide => ({
  teks: v.ide.teks,
  durasi_detik: v.ide.durasi_detik,
  format: v.ide.format,
  penonton: v.ide.penonton ?? "umum",
  jenis_hook: v.ide.jenis_hook,
  tujuan_konten: v.ide.tujuan_konten,
  gaya_komunikasi: v.ide.gaya_komunikasi,
  catatan: catatanIde(folder),
});

// ---------- Tahap ----------
/** Membuat folder video baru dari ide. */
export const buatVideo = (o: {
  ide: string;
  format?: RasioId;
  durasi?: number;
  penonton?: string;
  judul?: string;
  sensitif?: boolean;
  jenis_hook?: JenisHookId;
  tujuan_konten?: string;
  gaya_komunikasi?: string;
  gaya?: GayaVideo;
  /** Id ide di bank ide (konten/bank-ide) yang menjadi asal video ini. */
  bank?: string;
}) => {
  const bawaan = bacaPengaturan();
  // Video mewarisi format bawaan dari pengaturan (PRD §19-1).
  const format = o.format ?? bawaan.format;
  if (!(RASIO_IDS as readonly string[]).includes(format)) throw new Error(`Format "${format}" tidak dikenal`);
  const jenisHook = o.jenis_hook ?? "auto";
  if (!(JENIS_HOOK_IDS as readonly string[]).includes(jenisHook)) throw new Error(`Jenis hook "${jenisHook}" tidak dikenal`);
  // Setiap video punya temanya sendiri: tema yang dipilih, atau tema bawaan saat video dibuat.
  const gaya = GayaVideoSchema.parse({ ...o.gaya, tema: o.gaya?.tema ?? bawaan.tema });
  const judul = o.judul ?? o.ide.split(/[.?!]/)[0].slice(0, 60);
  // Ide yang sama boleh dipakai lagi (mis. versi lain dari ide bank): id diberi akhiran -2, -3, ...
  const dasar = `${hariIni()}-${slug(judul)}`;
  let id = dasar;
  for (let n = 2; existsSync(path.join(KONTEN, "video", id)); n++) id = `${dasar}-${n}`;
  const folder = path.join(KONTEN, "video", id);
  for (const sub of ["02-naskah/riwayat", "03-storyboard/aset", "04-suara", "05-render", "aset/ai", "aset/unduhan", "aset/manual", "catatan"]) mkdirSync(path.join(folder, sub), { recursive: true });
  const video: VideoJson = {
    id,
    judul,
    ide: {
      teks: o.ide,
      durasi_detik: o.durasi ?? 60,
      format,
      penonton: o.penonton ?? "umum",
      jenis_hook: jenisHook,
      ...(o.tujuan_konten ? { tujuan_konten: o.tujuan_konten } : {}),
      ...(o.gaya_komunikasi ? { gaya_komunikasi: o.gaya_komunikasi } : {}),
      sensitif: o.sensitif ?? false,
      ...(o.bank ? { bank: o.bank } : {}),
    },
    gaya,
    tahap_aktif: "ide",
    gerbang: { alur: { status: "belum" }, naskah: { status: "belum" }, storyboard: { status: "belum" }, render: { status: "belum" } },
  };
  tulisVideo(folder, video);
  const ekstra = [
    jenisHook !== "auto" ? `- Jenis hook: ${jenisHook}` : "",
    o.tujuan_konten ? `- Tujuan: ${o.tujuan_konten}` : "",
    o.gaya_komunikasi ? `- Gaya: ${o.gaya_komunikasi}` : "",
  ].filter(Boolean);
  writeFileSync(
    path.join(folder, "01-ide.md"),
    `# Ide\n\n${o.ide}\n\n- Format: ${format}\n- Durasi: ${video.ide.durasi_detik} detik\n- Penonton: ${video.ide.penonton}${ekstra.length ? `\n${ekstra.join("\n")}` : ""}\n\n## Catatan\n\n`,
  );
  tulisJson(path.join(folder, "aset", "aset.json"), { aset: [] });
  return folder;
};

/** Ide → 02-naskah/alur.json. */
export const tahapAlur = async (folder: string, k: Konteks) => {
  const v = bacaVideo(folder);
  const { hasil, catatan } = await jalankan(skillAlur, { ide: ideDari(folder, v), glosarium: bacaPengaturan().glosarium }, k);
  const berkas = path.join(folder, "02-naskah", "alur.json");
  const versi = existsSync(berkas) ? (bacaJson<{ versi?: number }>(berkas).versi ?? 1) : 0;
  simpanRiwayat(berkas, versi);
  tulisJson(berkas, { versi: versi + 1, ...hasil });
  v.judul = hasil.judul;
  v.tahap_aktif = "alur";
  catatJejak(v, { alur: { ide: sidikIde(folder, v.ide) } });
  v.gerbang.alur = { status: "menunggu review", versi: versi + 1 };
  tulisVideo(folder, v);
  return { alur: hasil, catatan };
};

const naskahMd = (n: NaskahLlm, versi: number, terkunci: boolean) =>
  `---\nversi: ${versi}\nterkunci: ${terkunci}\n---\n` + n.bagian.map((b) => `\n## ${b.judul}\n${b.teks.trim()}\n`).join("");

/** Membaca bagian naskah.md kembali ke bentuk {judul, teks}. */
const bagianDariMd = (md: string) => {
  const n = bacaNaskah(md);
  return n.bagian.map((b) => ({ judul: b.judul, teks: n.kalimat.slice(b.kalimat_mulai, b.kalimat_selesai + 1).map((k) => k.teks).join(" ") }));
};

/** alur.json → 02-naskah/naskah.md (belum terkunci) + catatan-naskah.md. */
export const tahapNaskah = async (folder: string, k: Konteks) => {
  const v = bacaVideo(folder);
  const fAlur = path.join(folder, "02-naskah", "alur.json");
  if (!existsSync(fAlur)) throw new Error("Belum ada alur. Jalankan hub alur dulu.");
  const alur: AlurVideo = AlurVideoSchema.parse(bacaJson(fAlur));
  if (v.jejak?.alur && v.jejak.alur.ide !== sidikIde(folder, v.ide)) throw new Error("Ide berubah setelah alur dibuat. Jalankan hub alur lagi dulu.");
  const bawaan = bacaPengaturan();
  const kpd = bawaan.kecepatan_bicara_kpd;
  const fNaskah = path.join(folder, "02-naskah", "naskah.md");
  if (existsSync(fNaskah) && bacaNaskah(readFileSync(fNaskah, "utf8")).terkunci) throw new Error("Naskah sudah terkunci. Buka kunci dulu (hub buka-kunci) kalau memang mau menulis ulang.");
  const { hasil, catatan } = await jalankan(skillNaskah, { ide: ideDari(folder, v), glosarium: bawaan.glosarium, alur, kpd }, k);
  const versi = existsSync(fNaskah) ? bacaNaskah(readFileSync(fNaskah, "utf8")).versi : 0;
  simpanRiwayat(fNaskah, versi);
  writeFileSync(fNaskah, naskahMd(hasil, versi + 1, false));
  const daftar = (judul: string, xs: string[]) => `## ${judul}\n\n${xs.length ? xs.map((x) => `- ${x}`).join("\n") : "Tidak ada."}\n`;
  writeFileSync(
    path.join(folder, "02-naskah", "catatan-naskah.md"),
    `# Catatan naskah v${versi + 1}\n\n${daftar("Klaim yang perlu dicek", hasil.klaim_perlu_dicek)}\n${daftar("Asumsi", hasil.asumsi)}\n${daftar("Sengaja dihindari", hasil.dihindari)}`,
  );
  v.tahap_aktif = "naskah";
  // Menulis naskah dari alur berarti alur diterima.
  if (v.gerbang.alur?.status !== "disetujui") v.gerbang.alur = { ...v.gerbang.alur, status: "disetujui", pada: new Date().toISOString() };
  catatJejak(v, { naskah: { alur: hitungSidik(folder, v.ide).alur } });
  v.gerbang.naskah = { status: "menunggu review", versi: versi + 1 };
  tulisVideo(folder, v);
  return { naskah: hasil, catatan, versi: versi + 1 };
};

/** Menulis ulang satu bagian naskah (0-based) sesuai instruksi. */
export const revisiNaskah = async (folder: string, indeks: number, instruksi: string, k: Konteks) => {
  const fNaskah = path.join(folder, "02-naskah", "naskah.md");
  const md = readFileSync(fNaskah, "utf8");
  const n = bacaNaskah(md);
  if (n.terkunci) throw new Error("Naskah terkunci. Buka kunci dulu.");
  const bagian = bagianDariMd(md);
  if (indeks < 0 || indeks >= bagian.length) throw new Error(`Bagian ${indeks} tidak ada (0–${bagian.length - 1})`);
  const { hasil, catatan } = await jalankan(skillRevisiBagian, { bagian, indeks, instruksi }, k);
  simpanRiwayat(fNaskah, n.versi);
  bagian[indeks] = { ...bagian[indeks], teks: hasil.teks };
  writeFileSync(fNaskah, naskahMd(NaskahLlmSchema.parse({ bagian }), n.versi + 1, false));
  return { teks: hasil.teks, catatan };
};

/** Mengunci atau membuka kunci naskah. Membuka kunci menandai storyboard dan suara usang. */
export const aturKunci = (folder: string, kunci: boolean) => {
  const fNaskah = path.join(folder, "02-naskah", "naskah.md");
  const md = readFileSync(fNaskah, "utf8");
  const baru = md.replace(/^terkunci:\s*\w+/m, `terkunci: ${kunci}`);
  writeFileSync(fNaskah, baru);
  const v = bacaVideo(folder);
  v.gerbang.naskah = { ...v.gerbang.naskah, status: kunci ? "disetujui" : "menunggu review", terkunci: kunci };
  if (!kunci) {
  } else {
    v.tahap_aktif = "storyboard";
    v.gerbang.naskah.pada = new Date().toISOString();
    v.gerbang.naskah.versi = bacaNaskah(baru).versi;
    // Naskah tulisan tangan tanpa hub naskah: catat jejaknya sekarang.
    if (!v.jejak?.naskah) catatJejak(v, { naskah: { alur: hitungSidik(folder, v.ide).alur } });
  }
  tulisVideo(folder, v);
  return bacaNaskah(baru);
};

/** Naskah terkunci → 03-storyboard/storyboard.json (scene dengan brief aset). */
export const tahapStoryboard = async (folder: string, k: Konteks) => {
  const v = bacaVideo(folder);
  const naskah = bacaNaskah(readFileSync(path.join(folder, "02-naskah", "naskah.md"), "utf8"));
  if (!naskah.terkunci) throw new Error("Naskah belum terkunci. Jalankan hub kunci dulu.");
  const bible = gabungBible(bacaPengaturan().bible, v.ide.format, v.gaya);
  const { hasil, catatan } = await jalankan(
    skillStoryboard,
    {
      kalimat: naskah.kalimat.map((x) => ({ i: x.i, teks: x.teks, bagian: naskah.bagian[x.bagian].judul })),
      bible,
      rasio: v.ide.format,
      template_aktif: [...TEMPLATE_IDS],
      catatan: catatanIde(folder),
    },
    k,
  );
  const berkas = path.join(folder, "03-storyboard", "storyboard.json");
  const versi = existsSync(berkas) ? (bacaJson<{ versi?: number }>(berkas).versi ?? 1) : 0;
  simpanRiwayat(berkas, versi);
  // Heading tidak digambar kecuali sutradara memintanya: narasi dan caption sudah membawa kata-katanya.
  tulisJson(berkas, { versi: versi + 1, scenes: hasil.scenes.map((s) => ({ ...s, heading_tampil: s.heading_tampil ?? false, ketukan: [] })) });
  v.tahap_aktif = "storyboard";
  v.gerbang.storyboard = { status: "butuh aset", versi: versi + 1 };
  const sidik = hitungSidik(folder, v.ide);
  catatJejak(v, { storyboard: { disetujui: false, scene: Object.fromEntries(Object.entries(sidik.scene).map(([id, x]) => [id, { kalimat: x.kalimat }])) } });
  tulisVideo(folder, v);
  return { scenes: hasil.scenes, catatan };
};

type SceneSb = Scene & { brief_aset?: string; ide_visual?: string; aset?: string };

/** Scene beraset yang datanya belum ada. */
export const butuhAset = (s: SceneSb) => {
  if (!TEMPLATE_BERASET.includes(s.template) || s.aset) return false;
  const kunci = { list: "poin", code: "kode" } as Record<string, string>;
  return !(s as Record<string, unknown>)[kunci[s.template] ?? s.template];
};

/**
 * Membuat aset untuk setiap scene beraset yang belum punya data (atau satu
 * scene tertentu). Kode diperiksa parser dan diberi token warna.
 */
export const tahapAset = async (folder: string, k: Konteks, o: { scene?: string; onScene?: (id: string, status: string) => void } = {}) => {
  const v = bacaVideo(folder);
  const fSb = path.join(folder, "03-storyboard", "storyboard.json");
  if (!existsSync(fSb)) throw new Error("Belum ada storyboard. Jalankan hub storyboard dulu.");
  const sb = bacaJson<{ versi: number; scenes: SceneSb[] }>(fSb);
  const naskah = bacaNaskah(readFileSync(path.join(folder, "02-naskah", "naskah.md"), "utf8"));
  const bible = gabungBible(bacaPengaturan().bible, v.ide.format, v.gaya);
  const transkrip = perkiraanTranskrip(teksKalimat(naskah), bible.kecepatan_bicara_kpd);

  // Scene lain yang belum beraset diganti sementara jadi title supaya validasi bisa berjalan.
  const sementara = (s: SceneSb): Scene => SceneSchema.parse(butuhAset(s) || s.aset ? { ...s, template: "title" } : s);
  const hasilSemua: { id: string; status: string }[] = [];
  // Diagram scene (data inline atau berkas aset terpisah).
  const diagramDari = (x: SceneSb): Diagram | undefined => {
    if (x.diagram) return x.diagram;
    const f = x.aset ? path.join(folder, "03-storyboard", "aset", `${x.aset}.json`) : "";
    return f && existsSync(f) ? bacaJson<Diagram>(f) : undefined;
  };
  /** Gaya kanvas: gabungan diagram scene-scene diagram tepat sebelum scene ke-i. */
  const kanvasSebelum = (i: number): MasukanAset["kanvas"] => {
    if (!GERAK[bible.tema].kanvas || sb.scenes[i].template !== "diagram") return undefined;
    const node = new Map<string, string>();
    const edge = new Map<string, { dari: string; ke: string }>();
    for (let j = i - 1; j >= 0 && sb.scenes[j].template === "diagram"; j--) {
      const d = diagramDari(sb.scenes[j]);
      if (!d) break;
      for (const n of d.node) if (!node.has(n.id)) node.set(n.id, n.label);
      for (const e of d.edge) edge.set(`${e.dari}->${e.ke}`, { dari: e.dari, ke: e.ke });
    }
    return node.size ? { node: [...node].map(([id, label]) => ({ id, label })), edge: [...edge.values()] } : undefined;
  };
  for (const [iScene, s] of sb.scenes.entries()) {
    if (o.scene ? s.id !== o.scene : !butuhAset(s)) continue;
    if (o.scene && s.aset) delete s.aset;
    o.onScene?.(s.id, "mulai");
    const referensi = catatanIde(folder);
    const props = VideoPropsSchema.parse({
      judul: v.judul,
      rasio: v.ide.format,
      bible,
      transkrip,
      ...(referensi ? { referensi } : {}),
      scenes: sb.scenes.map((x) => (x.id === s.id ? SceneSchema.parse({ ...x, template: "title" }) : sementara(x))),
    });
    const scene = { ...SceneSchema.parse({ ...s, template: "title" }), template: s.template, brief_aset: s.brief_aset, ide_visual: s.ide_visual, shot: s.shot } as MasukanAset["scene"];
    const kanvas = kanvasSebelum(iScene);
    const { hasil } = await jalankan(skillAset, { scene, props, ...(referensi ? { catatan: referensi } : {}), ...(kanvas ? { kanvas } : {}) }, k);
    const { ketukan, ...isi } = hasil;
    let status = "lolos-otomatis";
    if (s.template === "code") {
      const kode = isi.kode as { bahasa: string; baris: string[] };
      const cek = await periksaSintaks(kode.baris, kode.bahasa);
      status = cek.status;
      let token;
      try {
        token = await tokenKode(kode.baris, kode.bahasa);
      } catch {
        token = undefined;
      }
      isi.kode = { ...kode, token, status_cek: status, ...(cek.galat ? { catatan_cek: cek.galat } : {}) };
    } else if (s.template === "terminal") {
      status = "perlu-cek";
      isi.terminal = { ...(isi.terminal as object), status_cek: status };
    } else if (s.template === "diagram" || s.template === "compare" || s.template === "grafik" || s.template === "dokumen" || s.template === "linimasa" || s.template === "antarmuka" || s.template === "media") {
      isi[s.template] = { ...(isi[s.template] as object), status_cek: status };
    }
    if (s.template === "list") {
      s.poin = isi.poin as Scene["poin"];
    } else {
      const nama = `${s.id}-${s.template}`;
      const jenis = s.template === "code" ? "kode" : s.template;
      tulisJson(path.join(folder, "03-storyboard", "aset", `${nama}.json`), { id: nama, jenis, ...(isi[jenis] as object) });
      s.aset = nama;
    }
    if (ketukan?.length) s.ketukan = ketukan;
    hasilSemua.push({ id: s.id, status });
    o.onScene?.(s.id, status);
  }
  tulisJson(fSb, sb);
  // Aset yang dibuat ulang mengikuti kalimat naskah yang sekarang.
  if (v.jejak?.storyboard && hasilSemua.length) {
    const sidik = hitungSidik(folder, v.ide);
    for (const { id } of hasilSemua) if (sidik.scene[id]) v.jejak.storyboard.scene[id] = { ...v.jejak.storyboard.scene[id], kalimat: sidik.scene[id].kalimat };
  }
  const sisa = sb.scenes.filter(butuhAset).length;
  // Storyboard yang sudah disetujui tetap disetujui; scene yang asetnya dibuat ulang terdeteksi usang lewat jejak.
  if (v.gerbang.storyboard?.status !== "disetujui") v.gerbang.storyboard = { ...v.gerbang.storyboard, status: sisa ? "butuh aset" : "menunggu review" };
  tulisVideo(folder, v);
  return { hasil: hasilSemua, sisa };
};

/**
 * Mengubah gaya visual video (tema, latar) di tahap mana pun
 * (termasuk setelah naskah/storyboard dibuat) tanpa membuat naskah/alur usang.
 */
/** Menyalakan atau mematikan caption untuk render video ini. */
export const aturCaption = (folder: string, tampil: boolean) => {
  const v = bacaVideo(folder);
  if (tampil) delete v.tanpa_caption;
  else v.tanpa_caption = true;
  tulisVideo(folder, v);
};

export const aturGaya = (
  folder: string,
  o: { tema?: TemaId | null; latar?: LatarId | null; reset?: boolean },
) => {
  const v = bacaVideo(folder);
  if (o.reset) {
    delete v.gaya;
  } else {
    const gaya: Record<string, unknown> = { ...(v.gaya ?? {}) };
    if (o.tema !== undefined) {
      if (!o.tema) delete gaya.tema;
      else {
        if (!(TEMA_IDS as readonly string[]).includes(o.tema)) throw new Error(`Tema "${o.tema}" tidak dikenal`);
        gaya.tema = o.tema;
      }
    }
    if (o.latar !== undefined) {
      if (!o.latar) delete gaya.latar;
      else {
        if (!(LATAR_IDS as readonly string[]).includes(o.latar)) throw new Error(`Latar "${o.latar}" tidak dikenal`);
        gaya.latar = o.latar;
      }
    }
    if (Object.keys(gaya).length) v.gaya = GayaVideoSchema.parse(gaya);
    else delete v.gaya;
  }
  tulisVideo(folder, v);
  return v.gaya ?? null;
};

/** Mengubah shot, efek kamera, atau transisi untuk satu scene di storyboard.json. */
export const aturScene = (
  folder: string,
  sceneId: string,
  ubah: { shot?: ShotId | null; efek?: EfekKameraId | null; transisi?: TransisiId | null },
) => {
  const fSb = path.join(folder, "03-storyboard", "storyboard.json");
  if (!existsSync(fSb)) throw new Error("Belum ada storyboard.");
  const sb = bacaJson<{ versi: number; scenes: SceneSb[] }>(fSb);
  const idx = sb.scenes.findIndex((s) => s.id === sceneId);
  if (idx === -1) throw new Error(`Scene "${sceneId}" tidak ditemukan`);
  const s: Record<string, unknown> = { ...sb.scenes[idx] };
  if (ubah.shot !== undefined) {
    if (!ubah.shot) delete s.shot;
    else {
      if (!(SHOT_IDS as readonly string[]).includes(ubah.shot)) throw new Error(`Shot "${ubah.shot}" tidak dikenal`);
      s.shot = ubah.shot;
    }
  }
  if (ubah.efek !== undefined) {
    if (!ubah.efek || ubah.efek === "bawaan") delete s.efek;
    else {
      if (!(EFEK_KAMERA_IDS as readonly string[]).includes(ubah.efek)) throw new Error(`Efek "${ubah.efek}" tidak dikenal`);
      s.efek = ubah.efek;
    }
  }
  if (ubah.transisi !== undefined) {
    if (!ubah.transisi) delete s.transisi;
    else {
      if (!(TRANSISI_IDS as readonly string[]).includes(ubah.transisi)) throw new Error(`Transisi "${ubah.transisi}" tidak dikenal`);
      s.transisi = ubah.transisi;
    }
  }
  sb.scenes[idx] = s as SceneSb;
  tulisJson(fSb, sb);
  return sb.scenes[idx];
};

/** Memasang berkas gambar unggahan ke scene `media` (berkas) atau `antarmuka` (gambar_latar). */
export const aturGambarScene = (folder: string, sceneId: string, berkas: string) => {
  const fSb = path.join(folder, "03-storyboard", "storyboard.json");
  if (!existsSync(fSb)) throw new Error("Belum ada storyboard.");
  const sb = bacaJson<{ versi: number; scenes: SceneSb[] }>(fSb);
  const idx = sb.scenes.findIndex((s) => s.id === sceneId);
  if (idx === -1) throw new Error(`Scene "${sceneId}" tidak ditemukan`);
  const s = sb.scenes[idx];
  if (s.template !== "media" && s.template !== "antarmuka") {
    throw new Error(`Scene "${s.id}" bertemplate "${s.template}", hanya media dan antarmuka yang memakai gambar unggahan`);
  }
  const kunciGambar = s.template === "media" ? "berkas" : "gambar_latar";
  const fAset = s.aset ? path.join(folder, "03-storyboard", "aset", `${s.aset}.json`) : null;
  if (fAset && existsSync(fAset)) {
    const dataAset = bacaJson<Record<string, unknown>>(fAset);
    dataAset[kunciGambar] = berkas;
    tulisJson(fAset, dataAset);
  } else {
    const lama = (s[s.template] as Record<string, unknown> | undefined) ?? (s.template === "media" ? { deskripsi: s.heading, gerak: "zoom-masuk", anotasi: [], status_cek: "lolos-otomatis" } : undefined);
    if (!lama) throw new Error(`Aset ${s.template} pada scene "${s.id}" belum dibuat; buat aset dulu sebelum memasang gambar latar`);
    sb.scenes[idx] = { ...s, [s.template]: { ...lama, [kunciGambar]: berkas } } as SceneSb;
    tulisJson(fSb, sb);
  }
  return sb.scenes[idx];
};
