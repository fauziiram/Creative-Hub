import { z } from "zod";
import { ATURAN } from "../config/aturan";
import { RASIO, type RasioId } from "../config/rasio";
import { EKSPRESI_IDS, IKON_IDS, KARAKTER_IDS, LATAR_IDS, LOGO_IDS, TEMPLATE_IDS, type TemplateId } from "../library";
import { perkiraanTranskrip } from "../lib/waktu";
import { pecahKalimat } from "../naskah";
import {
  AlurSchema,
  ChatSchema,
  CompareSchema,
  DiagramSchema,
  KetukanSchema,
  PoinSchema,
  TerminalSchema,
  type Bible,
  type Scene,
  type Transkrip,
  type VideoProps,
} from "../schema";
import { periksaVideo } from "../schema/validasi";
import type { Skill } from "./skill";

const jumlahKata = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Gaya bahasa bersama semua skill penulisan. */
const GAYA = `Gaya: Bahasa Indonesia lisan yang santai tapi tepat, seperti engineer menjelaskan ke teman. Kalimat pendek dan mudah diucapkan. Istilah teknis tetap dalam bahasa aslinya (event loop, cache, thread). Jangan mengarang fakta, angka benchmark, atau kutipan.`;

// ---------- Ide ----------
export const IdeSchema = z.object({
  teks: z.string().min(1),
  durasi_detik: z.number().positive(),
  format: z.enum(["9:16", "16:9", "1:1", "4:5"]),
  penonton: z.string().default("umum"),
  catatan: z.string().optional(),
});
export type Ide = z.infer<typeof IdeSchema>;

type InfoSeri = { nama: string; glosarium: string[] } | null;

const blokIde = (ide: Ide, seri: InfoSeri) =>
  [
    `Ide: ${ide.teks}`,
    `Format: ${ide.format} · durasi target ${ide.durasi_detik} detik · penonton: ${ide.penonton}`,
    ide.catatan ? `Catatan pemilik:\n${ide.catatan}` : "",
    seri ? `Seri: ${seri.nama}. Istilah seri: ${seri.glosarium.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

/** Jumlah poin isi yang wajar untuk durasi tertentu. */
export const rentangPoin = (durasi: number): [number, number] => (durasi <= 45 ? [2, 3] : durasi <= 90 ? [3, 4] : durasi <= 180 ? [4, 6] : [5, 8]);

// ---------- Skill Alur ----------
export const AlurVideoSchema = z.object({
  judul: z.string().min(3).max(70),
  /** Kalimat pembuka yang membuat penonton bertahan. */
  hook: z.string().min(3),
  /** Poin isi berurutan, masing-masing satu gagasan. */
  poin: z.array(z.object({ judul: z.string().min(2), inti: z.string().min(3) })).min(2),
  penutup: z.string().min(3),
  /** Hal yang perlu diverifikasi pemilik sebelum naskah ditulis. */
  perlu_dicek: z.array(z.string()).default([]),
});
export type AlurVideo = z.infer<typeof AlurVideoSchema>;

export const skillAlur: Skill<{ ide: Ide; seri: InfoSeri }, AlurVideo> = {
  id: "alur",
  versi: 1,
  suhu: 0.6,
  sistem: () =>
    `Kamu penulis video edukasi pendek. Susun alur (outline) video dari ide pemilik: hook, poin isi berurutan, dan penutup. Satu poin = satu gagasan yang bisa dijelaskan dalam satu atau dua scene. Hook berupa pertanyaan atau pernyataan yang memancing rasa ingin tahu, maksimal 12 kata. ${GAYA}`,
  pengguna: ({ ide, seri }) => {
    const [a, b] = rentangPoin(ide.durasi_detik);
    return `${blokIde(ide, seri)}\n\nBuat ${a}–${b} poin isi. Patuhi catatan pemilik.`;
  },
  skema: () => AlurVideoSchema,
  periksa: (h, { ide }) => {
    const [a, b] = rentangPoin(ide.durasi_detik);
    const e: string[] = [];
    if (h.poin.length < a || h.poin.length > b) e.push(`Jumlah poin ${h.poin.length}, harus ${a}–${b} untuk ${ide.durasi_detik} detik`);
    if (jumlahKata(h.hook) > 12) e.push(`Hook ${jumlahKata(h.hook)} kata, maksimal 12`);
    return e;
  },
};

// ---------- Skill Naskah ----------
export const NaskahLlmSchema = z.object({
  bagian: z.array(z.object({ judul: z.string().min(1), teks: z.string().min(1) })).min(3),
  asumsi: z.array(z.string()).default([]),
  dihindari: z.array(z.string()).default([]),
  klaim_perlu_dicek: z.array(z.string()).default([]),
});
export type NaskahLlm = z.infer<typeof NaskahLlmSchema>;

/** Target jumlah kata naskah dari durasi dan kecepatan bicara. */
export const targetKata = (durasi: number, kpd: number) => Math.round(durasi * kpd * 0.92);

export const MAKS_KATA_KALIMAT = 22;

export const skillNaskah: Skill<{ ide: Ide; seri: InfoSeri; alur: AlurVideo; kpd: number }, NaskahLlm> = {
  id: "naskah",
  versi: 1,
  suhu: 0.5,
  sistem: () =>
    `Kamu penulis naskah narasi video edukasi pendek yang akan dibacakan dan direkam. Tulis naskah dari alur yang sudah disetujui: satu bagian untuk hook, satu bagian per poin, dan satu bagian penutup. Teks adalah kalimat yang diucapkan saja: tanpa poin-poin, tanpa markdown, tanpa petunjuk adegan, tanpa emoji. Setiap kalimat diakhiri titik, tanda tanya, atau tanda seru, dan maksimal ${MAKS_KATA_KALIMAT} kata. Tulis angka sebagai angka (3, 2026). Kalimat pertama adalah hook dan maksimal 12 kata. ${GAYA}\n\nCatat juga: asumsi yang kamu ambil, hal yang sengaja dihindari, dan klaim faktual yang sebaiknya dicek pemilik.`,
  pengguna: ({ ide, seri, alur, kpd }) =>
    `${blokIde(ide, seri)}\n\nAlur yang disetujui:\n${JSON.stringify(alur, null, 1)}\n\nPanjang naskah sekitar ${targetKata(ide.durasi_detik, kpd)} kata (kecepatan bicara ${kpd} kata per detik).`,
  skema: () => NaskahLlmSchema,
  periksa: (h, { ide, alur, kpd }) => {
    const e: string[] = [];
    const target = targetKata(ide.durasi_detik, kpd);
    const total = h.bagian.reduce((a, b) => a + jumlahKata(b.teks), 0);
    if (Math.abs(total - target) / target > 0.15) e.push(`Naskah ${total} kata, target ${target} (±15%)`);
    if (h.bagian.length !== alur.poin.length + 2) e.push(`Harus ${alur.poin.length + 2} bagian (hook, ${alur.poin.length} poin, penutup), ada ${h.bagian.length}`);
    h.bagian.forEach((b, i) => {
      if (/^\s*[-*#>]|\*\*|\[|\]/m.test(b.teks)) e.push(`Bagian ${i + 1} berisi markdown atau petunjuk; tulis kalimat ucapan saja`);
      for (const k of pecahKalimat(b.teks)) {
        if (jumlahKata(k) > MAKS_KATA_KALIMAT) e.push(`Kalimat terlalu panjang (${jumlahKata(k)} kata) di bagian ${i + 1}: "${k.slice(0, 60)}…"`);
        if (!/[.?!…]["'”’)]*$/.test(k)) e.push(`Kalimat tanpa tanda baca akhir di bagian ${i + 1}: "${k.slice(0, 60)}"`);
      }
    });
    const pertama = pecahKalimat(h.bagian[0]?.teks ?? "")[0] ?? "";
    if (jumlahKata(pertama) > 12) e.push(`Kalimat hook ${jumlahKata(pertama)} kata, maksimal 12`);
    return e;
  },
};

/** Revisi satu bagian naskah; bagian lain tidak disentuh. */
export const skillRevisiBagian: Skill<{ bagian: NaskahLlm["bagian"]; indeks: number; instruksi: string }, { teks: string }> = {
  id: "naskah-revisi",
  versi: 1,
  suhu: 0.5,
  sistem: () =>
    `Kamu merevisi SATU bagian naskah narasi video sesuai instruksi pemilik. Pertahankan nada dan kesinambungan dengan bagian sebelum dan sesudahnya. Teks hanya kalimat ucapan, maksimal ${MAKS_KATA_KALIMAT} kata per kalimat, tanpa markdown. ${GAYA}`,
  pengguna: ({ bagian, indeks, instruksi }) =>
    `Naskah lengkap:\n${bagian.map((b, i) => `[${i}] ${b.judul}\n${b.teks}`).join("\n\n")}\n\nRevisi bagian [${indeks}] "${bagian[indeks].judul}".\nInstruksi: ${instruksi}`,
  skema: () => z.object({ teks: z.string().min(1) }),
  periksa: (h) => pecahKalimat(h.teks).filter((k) => jumlahKata(k) > MAKS_KATA_KALIMAT).map((k) => `Kalimat terlalu panjang: "${k.slice(0, 60)}…"`),
};

// ---------- Skill Storyboard ----------
/** Template yang butuh aset dari skill Aset. */
export const TEMPLATE_BERASET: TemplateId[] = ["list", "code", "terminal", "diagram", "compare", "chat", "alur"];

const PANDUAN_TEMPLATE: Record<TemplateId, string> = {
  title: "judul besar + subjudul; untuk pembuka bagian atau kesimpulan",
  character: "maskot berbicara dengan ekspresi; untuk hook, reaksi, peringatan, penutup",
  list: "2–5 poin pendek yang muncul saat disebut",
  code: "potongan kode pendek dengan baris disorot",
  terminal: "perintah terminal yang diketik dan output-nya",
  diagram: "kotak dan panah: arsitektur, aliran data, komponen",
  compare: "2–3 pilihan berdampingan dengan kelebihan/kekurangan",
  chat: "percakapan aplikasi pesan (ilustrasi, bukan meniru aplikasi tertentu)",
  alur: "paket data bergerak antar 2–4 node, langkah demi langkah",
};

export type MasukanStoryboard = {
  kalimat: { i: number; teks: string; bagian: string }[];
  bible: Bible;
  rasio: RasioId;
  template_aktif: TemplateId[];
};

export const skemaStoryboard = (m: MasukanStoryboard) =>
  z.object({
    scenes: z
      .array(
        z.object({
          id: z.string().min(1),
          peran: z.enum(["hook", "isi", "transisi", "penutup"]),
          template: z.enum(m.template_aktif as [TemplateId, ...TemplateId[]]),
          heading: z.string().min(1),
          subjudul: z.string().optional(),
          kalimat_mulai: z.number().int().nonnegative(),
          kalimat_selesai: z.number().int().nonnegative(),
          karakter: z.object({ id: z.enum(KARAKTER_IDS), ekspresi: z.enum(EKSPRESI_IDS) }).optional(),
          latar: z.enum(LATAR_IDS).optional(),
          /** Spesifikasi singkat untuk skill Aset (wajib untuk template beraset). */
          brief_aset: z.string().optional(),
        }),
      )
      .min(2),
  });
export type SceneStoryboard = z.infer<ReturnType<typeof skemaStoryboard>>["scenes"][number];

/** Batas durasi scene (ms) sebelum harus dipecah, per orientasi. */
const maksScene = (rasio: RasioId) => (RASIO[rasio].width > RASIO[rasio].height ? 14000 : 10000);

export const skillStoryboard: Skill<MasukanStoryboard, { scenes: SceneStoryboard[] }> = {
  id: "storyboard",
  versi: 1,
  suhu: 0.4,
  sistem: (m) =>
    `Kamu sutradara video animasi 2D edukasi. Pecah naskah bernomor menjadi scene. Aturan:
- Setiap scene mencakup rentang kalimat berurutan (kalimat_mulai..kalimat_selesai, inklusif). Semua kalimat tercakup tepat sekali, tanpa celah atau tumpang tindih, dimulai dari 0.
- Scene pertama berperan "hook", scene terakhir "penutup".
- Heading maksimal ${ATURAN.scene.heading_maks_kata} kata, bukan salinan kalimat narasi.
- Satu scene sekitar 2–${maksScene(m.rasio) / 1000} detik ucapan; kalimat panjang boleh satu scene sendiri.
- Ganti template minimal setiap dua scene supaya tidak monoton; pilih template yang paling menjelaskan isi kalimatnya.
- Template yang butuh aset (${TEMPLATE_BERASET.filter((t) => m.template_aktif.includes(t)).join(", ")}) wajib punya brief_aset: apa yang ditampilkan, cukup jelas untuk dibuat orang lain.
- Template character memakai karakter "${m.bible.karakter_utama ?? "kursor"}" dengan ekspresi yang cocok.

Template yang tersedia:
${m.template_aktif.map((t) => `- ${t}: ${PANDUAN_TEMPLATE[t]}`).join("\n")}`,
  pengguna: (m) =>
    `Rasio ${m.rasio}. Naskah bernomor:\n${m.kalimat.map((k) => `[${k.i}] (${k.bagian}) ${k.teks}`).join("\n")}\n\nBuat id scene s01, s02, dan seterusnya.`,
  skema: skemaStoryboard,
  periksa: (h, m) => {
    const e: string[] = [];
    const sc = h.scenes;
    const terakhir = m.kalimat.length - 1;
    if (sc[0].kalimat_mulai !== 0) e.push("Scene pertama harus mulai di kalimat 0");
    if (sc[sc.length - 1].kalimat_selesai !== terakhir) e.push(`Scene terakhir harus berakhir di kalimat ${terakhir}`);
    if (sc[0].peran !== "hook") e.push("Scene pertama harus berperan hook");
    if (sc[sc.length - 1].peran !== "penutup") e.push("Scene terakhir harus berperan penutup");
    const waktu = perkiraanTranskrip(m.kalimat.map((k) => k.teks), m.bible.kecepatan_bicara_kpd);
    sc.forEach((s, i) => {
      if (s.kalimat_selesai < s.kalimat_mulai || s.kalimat_selesai > terakhir) e.push(`${s.id}: rentang kalimat tidak valid`);
      if (i > 0 && s.kalimat_mulai !== sc[i - 1].kalimat_selesai + 1) e.push(`${s.id}: harus mulai di kalimat ${sc[i - 1].kalimat_selesai + 1} (tanpa celah/tumpang tindih)`);
      if (jumlahKata(s.heading) > ATURAN.scene.heading_maks_kata) e.push(`${s.id}: heading ${jumlahKata(s.heading)} kata, maksimal ${ATURAN.scene.heading_maks_kata}`);
      if (TEMPLATE_BERASET.includes(s.template) && !s.brief_aset) e.push(`${s.id}: template ${s.template} butuh brief_aset`);
      if (s.kalimat_selesai >= s.kalimat_mulai && s.kalimat_selesai <= terakhir) {
        const a = waktu.kata[waktu.kalimat[s.kalimat_mulai].kata_mulai].mulai_ms;
        const b = waktu.kata[waktu.kalimat[s.kalimat_selesai].kata_selesai].selesai_ms;
        if (b - a > maksScene(m.rasio) && s.kalimat_selesai > s.kalimat_mulai) e.push(`${s.id}: sekitar ${((b - a) / 1000).toFixed(1)} detik, pecah jadi beberapa scene (maks ${maksScene(m.rasio) / 1000} detik)`);
      }
    });
    for (let i = 2; i < sc.length; i++) if (sc[i].template === sc[i - 1].template && sc[i].template === sc[i - 2].template) e.push(`${sc[i].id}: tiga scene berturut-turut memakai template ${sc[i].template}`);
    return e;
  },
};

// ---------- Skill Aset ----------
export type MasukanAset = {
  scene: Scene & { brief_aset?: string };
  /** Props video lengkap (scene lain sudah ada) untuk validasi aturan. */
  props: VideoProps;
  /** Seluruh teks naskah, untuk aturan angka di Compare. */
};

/** Skema keluaran Skill Aset per template. */
export const skemaAset = (template: TemplateId) => {
  const ketukan = z.array(KetukanSchema).default([]);
  switch (template) {
    case "list":
      return z.object({ poin: z.array(PoinSchema).min(ATURAN.list.min_poin).max(ATURAN.list.maks_poin) });
    case "code":
      return z.object({ kode: z.object({ bahasa: z.string().min(1), baris: z.array(z.string()).min(1) }), ketukan });
    case "terminal":
      return z.object({ terminal: TerminalSchema.omit({ status_cek: true }), ketukan });
    case "diagram":
      return z.object({ diagram: DiagramSchema.omit({ status_cek: true }), ketukan });
    case "compare":
      return z.object({ compare: CompareSchema.omit({ status_cek: true }), ketukan });
    case "chat":
      return z.object({ chat: ChatSchema });
    case "alur":
      return z.object({ alur: AlurSchema });
    default:
      return z.object({ ketukan });
  }
};
export type HasilAset = Record<string, unknown> & { ketukan?: Scene["ketukan"] };

const PANDUAN_ASET: Partial<Record<TemplateId, string>> = {
  list: "poin: 2–5 poin, masing-masing maksimal 8 kata; pada_kata = nomor kata saat poin itu disebut.",
  code: "kode: bahasa (js, ts, python, json, bash, sql, go, …) dan baris kode yang benar dan bisa dijalankan. ketukan sorot dengan target nomor baris (\"1\", \"2\", …) pada kata yang membahas baris itu.",
  terminal: "terminal: prompt \"$\" dan baris perintah/output yang realistis. Perintah boleh punya pada_kata (mulai diketik saat kata itu). Jangan perintah berbahaya.",
  diagram: "diagram: node (id pendek, label maksimal 3 kata, gambar ikon/logo opsional) dan edge (dari, ke, label opsional). ketukan munculkan (target id node atau \"dari->ke\") dan sorot pada kata yang menyebutnya.",
  compare: "compare: 2–3 sisi (id, judul pendek, nada baik/buruk/netral, batang 0..1 opsional tanpa angka, maksimal 3 poin pendek). Angka hanya boleh jika ada di naskah. ketukan munculkan dengan target id sisi.",
  chat: "chat: judul (nama kontak), pesan kiri/kanan maksimal 80 karakter dengan pada_kata; dibaca_pada_kata opsional untuk pesan kanan.",
  alur: "alur: 2–4 node dengan gambar wajib (ikon atau logo), langkah berurutan (dari, ke opsional, label maksimal 3 kata, ikon opsional, pada_kata).",
};

/** Kata dalam rentang scene, diberi nomor global untuk pada_kata. */
const kataBernomor = (scene: Scene, t: Transkrip) => {
  const a = t.kalimat[scene.kalimat_mulai].kata_mulai;
  const b = t.kalimat[scene.kalimat_selesai].kata_selesai;
  return { a, b, teks: t.kata.slice(a, b + 1).map((k) => `[${k.i}]${k.teks}`).join(" ") };
};

export const skillAset: Skill<MasukanAset, HasilAset> = {
  id: "aset",
  versi: 1,
  suhu: 0.3,
  sistem: ({ scene, props }) => {
    const batas = RASIO[props.rasio].aset;
    return `Kamu membuat data aset untuk satu scene video animasi 2D edukasi (template "${scene.template}"). Isinya harus akurat secara teknis dan sesuai narasi scene. Ketukan dan pada_kata merujuk nomor kata di dalam kurung siku dan harus berada dalam rentang kata scene, berurutan sesuai narasi.

${PANDUAN_ASET[scene.template] ?? ""}

Batas untuk rasio ${props.rasio}: kode maksimal ${batas.kode_baris} baris dan ${batas.kode_karakter} karakter per baris; terminal maksimal ${batas.terminal_baris} baris; diagram maksimal ${batas.diagram_node} node.
Ikon yang tersedia: ${IKON_IDS.join(", ")}. Logo merek (hanya jika topiknya memang produk itu): ${LOGO_IDS.join(", ")}.`;
  },
  pengguna: ({ scene, props }) => {
    const k = kataBernomor(scene, props.transkrip);
    return `Scene ${scene.id} · heading "${scene.heading}"\nBrief: ${scene.brief_aset ?? "-"}\nNarasi scene (kata ${k.a}–${k.b}):\n${k.teks}`;
  },
  skema: ({ scene }) => skemaAset(scene.template) as unknown as z.ZodType<HasilAset>,
  periksa: (h, { scene, props }) => {
    // Pasang hasil ke scene, lalu jalankan semua aturan PRD dan ambil yang menyangkut scene ini.
    const baru = { ...scene, ...h, ketukan: h.ketukan ?? scene.ketukan } as Scene;
    const tambahan: string[] = [];
    if (baru.diagram) {
      // Graf harus terhubung (abaikan arah): node yatim membingungkan penonton.
      const tetangga = new Map(baru.diagram.node.map((n) => [n.id, new Set<string>()]));
      for (const e of baru.diagram.edge) {
        tetangga.get(e.dari)?.add(e.ke);
        tetangga.get(e.ke)?.add(e.dari);
      }
      const awal = baru.diagram.node[0]?.id;
      const dikunjungi = new Set<string>(awal ? [awal] : []);
      const antre = awal ? [awal] : [];
      while (antre.length) for (const t of tetangga.get(antre.shift()!) ?? []) if (!dikunjungi.has(t)) dikunjungi.add(t), antre.push(t);
      const yatim = baru.diagram.node.filter((n) => !dikunjungi.has(n.id)).map((n) => n.id);
      if (yatim.length) tambahan.push(`[8.5-diagram] Node tidak terhubung: ${yatim.join(", ")}`);
    }
    const uji = { ...props, scenes: props.scenes.map((s) => (s.id === scene.id ? baru : s)) };
    return periksaVideo(uji, RASIO[props.rasio].fps)
      .filter((r) => r.jenis === "kaku" && r.artefak === scene.id)
      .map((r) => `[${r.aturan}] ${r.pesan}`)
      .concat(tambahan);
  },
};

// ---------- Skill Metadata (P1) ----------
export type MasukanMetadata = {
  ide: Ide;
  seri: InfoSeri;
  /** Judul kerja dari alur. */
  judul_kerja: string;
  /** Bagian naskah berurutan; satu bagian = satu chapter. */
  bagian: { judul: string; teks: string }[];
};

const M = ATURAN.metadata;

export const skemaMetadata = (m: MasukanMetadata) =>
  z.object({
    judul: z.string().min(10).max(100),
    /** Deskripsi tanpa timestamp chapter (ditambahkan kode). */
    deskripsi: z.string().min(50).max(M.deskripsi_maks),
    /** Judul chapter, satu per bagian naskah, berurutan. */
    chapter: z.array(z.string().min(2)).length(m.bagian.length),
    tag: z.array(z.string().min(2)).min(M.tag_min).max(M.tag_maks),
    tagar: z.array(z.string()).max(M.tagar_maks).default([]),
  });
export type HasilMetadata = z.infer<ReturnType<typeof skemaMetadata>>;

export const skillMetadata: Skill<MasukanMetadata, HasilMetadata> = {
  id: "metadata",
  versi: 1,
  suhu: 0.6,
  sistem: () =>
    `Kamu menyiapkan metadata unggah (YouTube, TikTok, Reels) untuk video edukasi pendek dari naskahnya yang sudah final. Judul jujur dan spesifik, memancing rasa ingin tahu tanpa clickbait, maksimal ${M.judul_maks} karakter. Deskripsi 2–3 paragraf pendek: apa yang dipelajari penonton, lalu ringkasan isi; tanpa timestamp, tanpa tagar, tanpa link, tanpa emoji berlebihan. Judul chapter singkat (maksimal ${M.judul_chapter_maks} karakter), satu per bagian naskah, berurutan. Tag berupa kata kunci pencarian tanpa tanda #, campuran istilah teknis dan bahasa sehari-hari. Tagar 0–${M.tagar_maks}, diawali #, tanpa spasi. Semua isi harus didukung naskah: jangan menambah klaim, angka, atau janji yang tidak ada di naskah. ${GAYA}`,
  pengguna: ({ ide, seri, judul_kerja, bagian }) =>
    `${blokIde(ide, seri)}\nJudul kerja: ${judul_kerja}\n\nNaskah final per bagian:\n${bagian.map((b, i) => `[${i + 1}] ${b.judul}\n${b.teks}`).join("\n\n")}\n\nBuat tepat ${bagian.length} judul chapter.`,
  skema: skemaMetadata,
  periksa: (h) => {
    const e: string[] = [];
    if (h.judul.length > M.judul_maks) e.push(`Judul ${h.judul.length} karakter, maksimal ${M.judul_maks}`);
    h.chapter.forEach((c, i) => c.length > M.judul_chapter_maks && e.push(`Judul chapter ${i + 1} ${c.length} karakter, maksimal ${M.judul_chapter_maks}`));
    if (/\b\d{1,2}:\d{2}\b/.test(h.deskripsi)) e.push("Deskripsi berisi timestamp; chapter ditambahkan otomatis, hapus timestamp");
    if (/(^|\s)#\w/.test(h.deskripsi)) e.push("Deskripsi berisi tagar; taruh tagar di field tagar");
    const tagBersih = h.tag.map((t) => t.trim().toLowerCase());
    if (h.tag.some((t) => t.includes("#"))) e.push("Tag tidak boleh memakai #");
    if (new Set(tagBersih).size !== tagBersih.length) e.push("Ada tag ganda");
    const total = h.tag.join(",").length;
    if (total > M.tag_total_maks) e.push(`Total tag ${total} karakter, maksimal ${M.tag_total_maks}`);
    h.tagar.forEach((t) => !/^#[\p{L}\p{N}_]+$/u.test(t) && e.push(`Tagar "${t}" harus diawali # tanpa spasi`));
    return e;
  },
};

export { TEMPLATE_IDS };
