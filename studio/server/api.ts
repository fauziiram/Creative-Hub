/**
 * API JSON Studio web. Semua perubahan ditulis ke folder video lewat fungsi
 * core yang sama dengan CLI, lalu indeks disegarkan.
 */
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import {
  AlurVideoSchema,
  JENIS_HOOK,
  JENIS_HOOK_IDS,
  type JenisHookId,
} from "@creative-hub/core/llm";
import {
  bacaNaskah,
  EFEK_KAMERA_IDS,
  hitungWaktuScene,
  LATAR,
  LATAR_IDS,
  perkiraanTranskrip,
  RASIO,
  RASIO_IDS,
  SHOT_IDS,
  TEMA,
  TEMA_IDS,
  TEMPLATE_IDS,
  TRANSISI_IDS,
  teksKalimat,
  type EfekKameraId,
  type GayaVideo,
  type LatarId,
  type RasioId,
  type ShotId,
  type TemaId,
  type TransisiId,
} from "@creative-hub/core";
import {
  aturGaya,
  aturGambarScene,
  aturKunci,
  aturMusik,
  aturCaption,
  aturScene,
  bacaKeadaan,
  bacaBankIde,
  bacaDesainThumbnail,
  bacaThumbnail,
  keadaanBankIde,
  tandaiIdeBank,
  tautkanIdeBank,
  bacaTurunan,
  daftarkanAset,
  eksporSrt,
  keadaanMetadata,
  keadaanTurunan,
  lengkapiAset,
  setujuiRenderTurunan,
  setujuiSceneTurunan,
  terimaTranskripTanpaNaskah,
  ubahTimpaTurunan,
  ubahMetadata,
  bacaPengaturan,
  bacaProyek,
  ubahPengaturan,
  buatProps,
  buatVideo,
  EKSTENSI_AUDIO,
  GerbangDitolak,
  KONTEN,
  langkahBerikut,
  periksaKualitas,
  setujui,
  TAHAP_GERBANG,
  tandaiDicek,
  tulisRingkasan,
  type TahapGerbang,
  infoTtsEnv,
  SUARA_TTS,
} from "@creative-hub/core/node";
import type { Antrean, JenisJob } from "./antrean";
import type { Indeks } from "./indeks";

export class GalatApi extends Error {
  constructor(
    public status: number,
    pesan: string,
    public data?: unknown,
  ) {
    super(pesan);
  }
}

const bacaJson = <T = Record<string, unknown>>(f: string): T | null => (existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as T) : null);
const tulisJson = (f: string, isi: unknown) => {
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(isi, null, 2) + "\n");
};

/** Id video hanya huruf kecil, angka, tanda hubung: tidak bisa keluar dari konten/. */
const amanId = (id: string) => {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new GalatApi(400, `Id "${id}" tidak valid`);
  return id;
};
export const folderVideo = (id: string) => {
  const f = path.join(KONTEN, "video", amanId(id));
  if (!existsSync(path.join(f, "video.json"))) throw new GalatApi(404, `Video ${id} tidak ditemukan`);
  return f;
};

export const bacaBody = async <T>(req: IncomingMessage): Promise<T> => {
  const potong: Buffer[] = [];
  for await (const p of req) potong.push(p as Buffer);
  const s = Buffer.concat(potong).toString("utf8");
  if (!s) return {} as T;
  try {
    return JSON.parse(s) as T;
  } catch {
    throw new GalatApi(400, "Body bukan JSON");
  }
};

// ---------- Bacaan ----------
/** Bagian "## Judul" berisi daftar "- butir" dari catatan-naskah.md. */
const bacaCatatanNaskah = (folder: string) => {
  const f = path.join(folder, "02-naskah", "catatan-naskah.md");
  if (!existsSync(f)) return null;
  const md = readFileSync(f, "utf8");
  const daftar = (judul: string) => {
    const m = md.match(new RegExp(`##\\s*${judul}\\s*\\n([\\s\\S]*?)(\\n##\\s|$)`));
    return m ? [...m[1].matchAll(/^-\s+(.+)$/gm)].map((x) => x[1].trim()) : [];
  };
  return { klaim: daftar("Klaim yang perlu dicek"), asumsi: daftar("Asumsi"), dihindari: daftar("Sengaja dihindari") };
};

const catatanIde = (folder: string) => {
  const f = path.join(folder, "01-ide.md");
  if (!existsSync(f)) return "";
  return readFileSync(f, "utf8").match(/##\s*Catatan\s*\n([\s\S]*?)(\n##\s|$)/)?.[1].trim() ?? "";
};

const daftarBerkas = (dir: string, cocok: RegExp) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => cocok.test(f))
        .map((f) => {
          const st = statSync(path.join(dir, f));
          return { nama: f, ukuran: st.size, diubah: st.mtime.toISOString() };
        })
        .sort((a, b) => b.diubah.localeCompare(a.diubah))
    : [];

const infoTema = (id: string) => {
  const t = TEMA[id as keyof typeof TEMA];
  return t ? { id, nama: t.nama, untuk: t.untuk, gelap: t.gelap, warna: t.warna, kode: t.kode } : null;
};

/** Semua yang dibutuhkan layar video, dalam satu jawaban. */
export const dataVideo = (id: string, indeks: Indeks) => {
  const folder = folderVideo(id);
  const k = bacaKeadaan(folder);
  const kpd = k.pengaturan.kecepatan_bicara_kpd;

  let naskah = null;
  const fNaskah = path.join(folder, "02-naskah", "naskah.md");
  if (existsSync(fNaskah)) {
    const md = readFileSync(fNaskah, "utf8");
    const n = bacaNaskah(md);
    naskah = {
      md,
      versi: n.versi,
      terkunci: n.terkunci,
      jumlah_kata: n.kalimat.reduce((a, x) => a + x.teks.split(/\s+/).length, 0),
      bagian: n.bagian.map((b) => {
        const kal = n.kalimat.slice(b.kalimat_mulai, b.kalimat_selesai + 1);
        return { judul: b.judul, kalimat_mulai: b.kalimat_mulai, kalimat_selesai: b.kalimat_selesai, teks: kal.map((x) => x.teks).join(" "), kata: kal.reduce((a, x) => a + x.teks.split(/\s+/).length, 0) };
      }),
      kalimat: n.kalimat.map((x) => x.teks),
    };
  }

  // Props pratinjau: waktu dari rekaman kalau ada, kalau tidak dari perkiraan.
  let props = null;
  let propsGalat: string | null = null;
  let waktuScene: { id: string; template: string; heading: string; rencana_ms: number; rekaman_ms: number | null; mulai_ms: number }[] = [];
  if (k.scenes && naskah) {
    try {
      const p = bacaProyek(folder);
      props = buatProps(p);
      const fps = RASIO[props.rasio].fps;
      const rencana = hitungWaktuScene(props.scenes, perkiraanTranskrip(teksKalimat(p.naskah), kpd), fps);
      const rekaman = p.transkrip ? hitungWaktuScene(props.scenes, props.transkrip, fps) : null;
      waktuScene = rencana.map((w, i) => ({
        id: w.scene.id,
        template: w.scene.template,
        heading: w.scene.heading,
        rencana_ms: w.selesai_ms - w.mulai_ms,
        rekaman_ms: rekaman ? rekaman[i].selesai_ms - rekaman[i].mulai_ms : null,
        mulai_ms: (rekaman ?? rencana)[i].mulai_ms,
      }));
    } catch (e) {
      propsGalat = e instanceof Error ? e.message : String(e);
    }
  }

  const sb = bacaJson<{ versi?: number; scenes: { id: string; brief_aset?: string; aset?: string }[] }>(path.join(folder, "03-storyboard", "storyboard.json"));
  const qc = (tujuan: "storyboard" | "render") => {
    try {
      return k.ada.storyboard ? periksaKualitas(folder, tujuan) : null;
    } catch {
      return null;
    }
  };

  return {
    video: k.video,
    gaya: (k.video as { gaya?: GayaVideo }).gaya ?? null,
    /** Tema efektif: gaya.tema video, atau tema bawaan di pengaturan. */
    tema: infoTema((k.video as { gaya?: GayaVideo }).gaya?.tema ?? k.pengaturan.tema)!,
    pengaturan: dataPengaturan(),
    keadaan: { usang: k.usang, perluCek: k.perluCek, butuhAset: k.butuhAset, ada: k.ada, terkunci: k.terkunci, sensitif: k.sensitif, galat: k.galat, aset: k.aset },
    langkah: langkahBerikut(k),
    ide: { ...k.video.ide, catatan: catatanIde(folder) },
    alur: bacaJson(path.join(folder, "02-naskah", "alur.json")),
    naskah,
    catatanNaskah: bacaCatatanNaskah(folder),
    kpd,
    storyboard: sb ? { versi: sb.versi ?? 1, scenes: sb.scenes.map((s) => ({ id: s.id, brief_aset: s.brief_aset ?? null, aset: s.aset ?? null })) } : null,
    scenes: k.scenes,
    props,
    propsGalat,
    waktuScene,
    suara: {
      rekaman: daftarBerkas(path.join(folder, "04-suara"), EKSTENSI_AUDIO).filter((f) => !f.nama.startsWith("narasi")),
      narasi: existsSync(path.join(folder, "04-suara", "narasi.wav")),
      laporan: bacaJson(path.join(folder, "04-suara", "laporan.json")),
      tts: (({ siap, model, suara }) => ({ siap, model, suara, pilihan: SUARA_TTS }))(infoTtsEnv()),
    },
    musik: {
      aktif: (k.video as { musik?: { berkas: string; volume_db: number; ducking_db: number } }).musik ?? null,
      kandidat: k.aset.filter((a) => a.jenis === "audio"),
    },
    transkripMentah: {
      ada: existsSync(path.join(folder, "04-suara", "transkrip-mentah.json")),
    },
    qc: { storyboard: qc("storyboard"), render: qc("render") },
    render: daftarBerkas(path.join(folder, "05-render"), /\.mp4$/i).filter((f) => !f.nama.includes("-mentah")),
    srt: daftarBerkas(path.join(folder, "05-render"), /\.srt$/i),
    metadata: keadaanMetadata(folder),
    turunan: ringkasTurunan(folder, k.video.ide.format),
    thumbnail: bacaThumbnail(folder),
    thumbnailDesain: bacaDesainThumbnail(folder),
    jobs: indeks.job.daftar(id, 15),
  };
};

/** Pengaturan bawaan semua video (konten/pengaturan.json), tanpa bible turunannya. */
const dataPengaturan = () => {
  const { bible: _bible, ...p } = bacaPengaturan();
  return p;
};

// ---------- Rute ----------
type Konteks = { indeks: Indeks; antrean: Antrean };
type Penangan = (m: RegExpMatchArray, req: IncomingMessage, k: Konteks) => Promise<unknown> | unknown;

/** "9x16" di URL → "9:16". */
const rasioUrl = (x: string): RasioId => {
  const r = x.replace("x", ":");
  if (!(RASIO_IDS as readonly string[]).includes(r)) throw new GalatApi(400, `Rasio ${x} tidak dikenal`);
  return r as RasioId;
};

/** Status singkat versi turunan: rasio lawan format utama, ditambah yang sudah pernah direview. */
const ringkasTurunan = (folder: string, format: string) =>
  RASIO_IDS.filter((r) => r !== format && (r === (format === "16:9" ? "9:16" : "16:9") || existsSync(path.join(folder, "03-storyboard", `turunan-${r.replace(":", "x")}.json`)))).map((rasio) => {
    try {
      const k = keadaanTurunan(folder, rasio);
      return { rasio, total: k.scenes.length, disetujui: k.disetujui, belum_muat: k.scenes.filter((s) => s.masalah.some((m) => m.jenis === "kaku")).length, siap: k.siap, render: k.render, galat: null };
    } catch (e) {
      return { rasio, total: 0, disetujui: 0, belum_muat: 0, siap: false, render: bacaTurunan(folder, rasio).render ?? null, galat: e instanceof Error ? e.message : String(e) };
    }
  });

const jawabTurunan = (folder: string, rasio: RasioId) => {
  try {
    return keadaanTurunan(folder, rasio);
  } catch (e) {
    throw new GalatApi(400, e instanceof Error ? e.message : String(e));
  }
};

const segarkan = (k: Konteks, id: string) => {
  try {
    tulisRingkasan(folderVideo(id));
  } catch {
    // README ditulis lagi pada perubahan berikutnya.
  }
  k.indeks.segarkanVideo(id);
};

export const RUTE: [string, RegExp, Penangan][] = [
  ["GET", /^\/api\/beranda$/, (_m, _r, k) => ({ video: k.indeks.daftarVideo(), pengaturan: dataPengaturan(), antrean: k.indeks.job.aktif() })],
  [
    "GET",
    /^\/api\/pustaka$/,
    () => ({
      tema: TEMA_IDS.map(infoTema),
      rasio: RASIO_IDS.filter((r) => r === "9:16" || r === "16:9"),
      template: TEMPLATE_IDS,
      latar: LATAR_IDS.map((id) => ({ id, nama: LATAR[id].nama })),
      hook: JENIS_HOOK,
      shot: SHOT_IDS,
      efek: EFEK_KAMERA_IDS,
      transisi: TRANSISI_IDS,
    }),
  ],
  ["GET", /^\/api\/antrean$/, (_m, _r, k) => ({ aktif: k.indeks.job.aktif(), terakhir: k.indeks.job.daftar(undefined, 20) })],

  // Pengaturan bawaan (pengganti seri): tema, format, kecepatan bicara, glosarium.
  ["GET", /^\/api\/pengaturan$/, () => dataPengaturan()],
  [
    "PUT",
    /^\/api\/pengaturan$/,
    async (_m, req, k) => {
      const b = await bacaBody<{ tema?: TemaId; format?: RasioId; kecepatan_bicara_kpd?: number; glosarium?: string[]; bahasa_aman?: string[] }>(req);
      const bersih = (xs?: string[]) => (xs ? [...new Set(xs.map((x) => x.trim()).filter(Boolean))] : undefined);
      try {
        ubahPengaturan({ ...b, glosarium: bersih(b.glosarium), bahasa_aman: bersih(b.bahasa_aman)?.map((x) => x.toLowerCase()) });
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
      k.indeks.bangunUlang();
      return dataPengaturan();
    },
  ],

  // Bank ide
  [
    "GET",
    /^\/api\/bank-ide$/,
    () => {
      try {
        const bank = bacaBankIde();
        return bank ? { bank, keadaan: keadaanBankIde(bank) } : { bank: null, keadaan: null };
      } catch (e) {
        throw new GalatApi(500, e instanceof Error ? e.message : String(e));
      }
    },
  ],
  [
    "PUT",
    /^\/api\/bank-ide\/([a-z0-9-]+)$/,
    async (m, req) => {
      const b = await bacaBody<{ selesai: boolean }>(req);
      try {
        tandaiIdeBank(m[1], Boolean(b.selesai));
      } catch (e) {
        throw new GalatApi(404, e instanceof Error ? e.message : String(e));
      }
      return { ok: true };
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/bank$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ bank: string | null }>(req);
      try {
        tautkanIdeBank(folder, b.bank || null);
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
      segarkan(k, m[1]);
      return { ok: true };
    },
  ],

  // Video
  [
    "POST",
    /^\/api\/video$/,
    async (_m, req, k) => {
      const b = await bacaBody<{
        ide: string;
        format?: RasioId;
        durasi?: number;
        penonton?: string;
        judul?: string;
        sensitif?: boolean;
        catatan?: string;
        jenis_hook?: JenisHookId;
        tujuan_konten?: string;
        gaya_komunikasi?: string;
        gaya?: GayaVideo;
        bank?: string;
      }>(req);
      if (!b.ide?.trim()) throw new GalatApi(400, "Ide wajib diisi");
      if (b.bank && !bacaBankIde()?.ide.some((x) => x.id === b.bank)) throw new GalatApi(400, `Ide bank "${b.bank}" tidak ada`);
      const folder = buatVideo({ ...b, ide: b.ide.trim(), bank: b.bank || undefined });
      if (b.catatan?.trim()) writeFileSync(path.join(folder, "01-ide.md"), readFileSync(path.join(folder, "01-ide.md"), "utf8") + b.catatan.trim() + "\n");
      const id = path.basename(folder);
      segarkan(k, id);
      return { id };
    },
  ],
  ["GET", /^\/api\/video\/([^/]+)$/, (m, _r, k) => dataVideo(m[1], k.indeks)],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/ide$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ teks: string; durasi_detik: number; format: RasioId; penonton: string; sensitif: boolean; catatan: string; jenis_hook?: JenisHookId; tujuan_konten?: string; gaya_komunikasi?: string }>(req);
      if (!b.teks?.trim()) throw new GalatApi(400, "Ide wajib diisi");
      if (!(RASIO_IDS as readonly string[]).includes(b.format)) throw new GalatApi(400, "Format tidak dikenal");
      const jenisHook = b.jenis_hook && (JENIS_HOOK_IDS as readonly string[]).includes(b.jenis_hook) ? b.jenis_hook : "auto";
      const v = bacaJson<Record<string, unknown> & { ide: Record<string, unknown> }>(path.join(folder, "video.json"))!;
      v.ide = {
        ...v.ide,
        teks: b.teks.trim(),
        durasi_detik: Number(b.durasi_detik) || 60,
        format: b.format,
        penonton: b.penonton || "umum",
        jenis_hook: jenisHook,
        ...(b.tujuan_konten?.trim() ? { tujuan_konten: b.tujuan_konten.trim() } : { tujuan_konten: undefined }),
        ...(b.gaya_komunikasi?.trim() ? { gaya_komunikasi: b.gaya_komunikasi.trim() } : { gaya_komunikasi: undefined }),
        sensitif: Boolean(b.sensitif),
      };
      tulisJson(path.join(folder, "video.json"), v);
      const ekstra = [
        jenisHook !== "auto" ? `- Jenis hook: ${jenisHook}` : "",
        b.tujuan_konten?.trim() ? `- Tujuan: ${b.tujuan_konten.trim()}` : "",
        b.gaya_komunikasi?.trim() ? `- Gaya: ${b.gaya_komunikasi.trim()}` : "",
      ].filter(Boolean);
      writeFileSync(
        path.join(folder, "01-ide.md"),
        `# Ide\n\n${b.teks.trim()}\n\n- Format: ${b.format}\n- Durasi: ${v.ide.durasi_detik} detik\n- Penonton: ${v.ide.penonton}${ekstra.length ? `\n${ekstra.join("\n")}` : ""}\n\n## Catatan\n\n${(b.catatan ?? "").trim()}${b.catatan?.trim() ? "\n" : ""}`,
      );
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/gaya$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ tema?: TemaId | null; latar?: LatarId | null; reset?: boolean }>(req);
      try {
        aturGaya(folder, b);
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/scene\/([^/]+)$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ shot?: ShotId | null; efek?: EfekKameraId | null; transisi?: TransisiId | null }>(req);
      try {
        aturScene(folder, m[2], b);
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/alur$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ alur: unknown }>(req);
      const r = AlurVideoSchema.safeParse(b.alur);
      if (!r.success) throw new GalatApi(400, `Alur tidak valid: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
      const f = path.join(folder, "02-naskah", "alur.json");
      tulisJson(f, { versi: bacaJson<{ versi?: number }>(f)?.versi ?? 1, ...r.data });
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/metadata$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<Parameters<typeof ubahMetadata>[1]>(req);
      try {
        ubahMetadata(folder, b);
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/naskah$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ md: string }>(req);
      const f = path.join(folder, "02-naskah", "naskah.md");
      if (existsSync(f) && bacaNaskah(readFileSync(f, "utf8")).terkunci) throw new GalatApi(409, "Naskah terkunci. Buka kunci dulu.");
      const n = bacaNaskah(b.md ?? "");
      if (n.terkunci) throw new GalatApi(400, "Kunci naskah lewat tombol Setujui, bukan lewat frontmatter");
      writeFileSync(f, b.md);
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/setujui$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ tahap: TahapGerbang; terimaUsang?: boolean }>(req);
      if (!TAHAP_GERBANG.includes(b.tahap)) throw new GalatApi(400, `Tahap "${b.tahap}" tidak dikenal`);
      try {
        setujui(folder, b.tahap, { terimaUsang: b.terimaUsang });
      } catch (e) {
        if (e instanceof GerbangDitolak) throw new GalatApi(409, e.message, { hasil: e.hasil });
        throw e;
      }
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/buka-kunci$/,
    (m, _r, k) => {
      aturKunci(folderVideo(m[1]), false);
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "GET",
    /^\/api\/video\/([^/]+)\/turunan\/([0-9x]+)$/,
    async (m) => jawabTurunan(folderVideo(m[1]), rasioUrl(m[2])),
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/turunan\/([0-9x]+)\/setujui$/,
    async (m, req, k) => {
      const b = await bacaBody<{ ids?: string[]; render?: boolean }>(req);
      const folder = folderVideo(m[1]);
      try {
        if (b.render) setujuiRenderTurunan(folder, rasioUrl(m[2]));
        else setujuiSceneTurunan(folder, rasioUrl(m[2]), b.ids ?? []);
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
      segarkan(k, m[1]);
      return jawabTurunan(folder, rasioUrl(m[2]));
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/turunan\/([0-9x]+)\/scene\/([a-z0-9_-]+)$/i,
    async (m, req, k) => {
      const b = await bacaBody<{ timpa: Record<string, unknown> | null }>(req);
      const folder = folderVideo(m[1]);
      try {
        ubahTimpaTurunan(folder, rasioUrl(m[2]), m[3], b.timpa);
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
      segarkan(k, m[1]);
      return jawabTurunan(folder, rasioUrl(m[2]));
    },
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/cek-aset$/,
    async (m, req, k) => {
      const b = await bacaBody<{ ids: string[] }>(req);
      tandaiDicek(folderVideo(m[1]), b.ids ?? []);
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/job$/,
    async (m, req, k) => {
      folderVideo(m[1]);
      const b = await bacaBody<{ jenis: JenisJob; masukan?: Record<string, unknown> }>(req);
      const id = k.antrean.tambah(m[1], b.jenis, b.masukan ?? {});
      return { id };
    },
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/rekaman$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const nama = new URL(req.url ?? "", "http://x").searchParams.get("nama") ?? "rekaman.wav";
      const ext = path.extname(nama).toLowerCase();
      if (!EKSTENSI_AUDIO.test(nama)) throw new GalatApi(400, "Format rekaman harus WAV, MP3, M4A, FLAC, OGG, OPUS, atau WEBM");
      const dasar = path.basename(nama, ext).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/^narasi/, "rekaman") || "rekaman";
      const tujuan = path.join(folder, "04-suara", `${dasar}${ext}`);
      mkdirSync(path.dirname(tujuan), { recursive: true });
      await pipeline(req, createWriteStream(tujuan));
      segarkan(k, m[1]);
      return { berkas: path.basename(tujuan) };
    },
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/srt$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ rasio?: RasioId }>(req);
      try {
        const r = eksporSrt(folder, { rasio: b.rasio });
        segarkan(k, m[1]);
        return { nama: r.nama, jumlah: r.jumlah, rasio: r.rasio, perkiraan: r.perkiraan };
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
    },
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/musik-unggah$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const nama = new URL(req.url ?? "", "http://x").searchParams.get("nama") ?? "musik.mp3";
      const ext = path.extname(nama).toLowerCase();
      if (!EKSTENSI_AUDIO.test(nama)) throw new GalatApi(400, "Format musik harus WAV, MP3, M4A, AAC, FLAC, OGG, OPUS, atau WEBM");
      const dasar = path.basename(nama, ext).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "musik";
      const tujuan = path.join(folder, "aset", "manual", `${dasar}${ext}`);
      mkdirSync(path.dirname(tujuan), { recursive: true });
      await pipeline(req, createWriteStream(tujuan));
      daftarkanAset(path.join(folder, "aset"));
      segarkan(k, m[1]);
      return { berkas: `aset/manual/${dasar}${ext}` };
    },
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/gambar-unggah$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const q = new URL(req.url ?? "", "http://x").searchParams;
      const nama = q.get("nama") ?? "gambar.png";
      const scene = q.get("scene");
      const ext = path.extname(nama).toLowerCase();
      if (!/\.(png|jpe?g|webp|gif|svg)$/i.test(nama)) throw new GalatApi(400, "Format gambar harus PNG, JPG, WEBP, GIF, atau SVG");
      const dasar = path.basename(nama, ext).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "gambar";
      const berkas = `aset/manual/${dasar}${ext}`;
      const tujuan = path.join(folder, berkas);
      mkdirSync(path.dirname(tujuan), { recursive: true });
      await pipeline(req, createWriteStream(tujuan));
      daftarkanAset(path.join(folder, "aset"));
      const lisensi = q.get("lisensi")?.trim();
      const sumber = q.get("sumber")?.trim();
      if (lisensi) lengkapiAset(path.join(folder, "aset"), `manual/${dasar}${ext}`, { lisensi, ...(sumber ? { sumber } : {}) });
      if (scene) {
        try {
          aturGambarScene(folder, scene, berkas);
        } catch (e) {
          throw new GalatApi(400, e instanceof Error ? e.message : String(e));
        }
      }
      segarkan(k, m[1]);
      return { berkas };
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/aset-lisensi$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ kunci: string; lisensi?: string; sumber?: string }>(req);
      if (!b.kunci) throw new GalatApi(400, "Kunci aset wajib diisi");
      try {
        const aset = lengkapiAset(path.join(folder, "aset"), b.kunci, { lisensi: b.lisensi, sumber: b.sumber });
        segarkan(k, m[1]);
        return { aset };
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/musik$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ berkas: string; volume_db?: number; ducking_db?: number; lisensi?: string; sumber?: string } | null>(req);
      try {
        aturMusik(folder, b);
      } catch (e) {
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "PUT",
    /^\/api\/video\/([^/]+)\/caption$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ tampil: boolean }>(req);
      aturCaption(folder, b.tampil !== false);
      segarkan(k, m[1]);
      return dataVideo(m[1], k.indeks);
    },
  ],
  [
    "POST",
    /^\/api\/video\/([^/]+)\/terima-transkrip$/,
    async (m, req, k) => {
      const folder = folderVideo(m[1]);
      const b = await bacaBody<{ md?: string; paksa?: boolean }>(req);
      try {
        const res = terimaTranskripTanpaNaskah(folder, { md: b.md, paksa: b.paksa });
        segarkan(k, m[1]);
        if (!res.tersimpan) throw new GalatApi(409, `Kecocokan ${(res.laporan.skor * 100).toFixed(0)}% di bawah ${res.laporan.batas * 100}%. Rapikan koreksi atau klik Pakai saja.`, { skor: res.laporan.skor });
        return dataVideo(m[1], k.indeks);
      } catch (e) {
        if (e instanceof GalatApi) throw e;
        throw new GalatApi(400, e instanceof Error ? e.message : String(e));
      }
    },
  ],
  ["GET", /^\/api\/job\/(\d+)$/, (m, _r, k) => k.indeks.job.ambil(Number(m[1])) ?? null],
  [
    "POST",
    /^\/api\/job\/(\d+)\/ulang$/,
    (m, _r, k) => {
      const j = k.indeks.job.ambil(Number(m[1]));
      if (!j) throw new GalatApi(404, "Job tidak ditemukan");
      return { id: k.antrean.tambah(j.video, j.jenis as JenisJob, JSON.parse(j.masukan)) };
    },
  ],
];
