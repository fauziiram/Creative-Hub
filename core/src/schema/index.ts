/**
 * Kontrak data video (PRD §12). Dipakai bersama renderer, pipeline, CLI,
 * dan Studio web.
 *
 * Prinsip: naskah adalah sumber teks, rekaman adalah sumber waktu.
 * Scene berjangkar pada kalimat naskah; waktu scene diturunkan dari waktu
 * kata. Sebelum ada rekaman, waktu kata adalah perkiraan.
 */
import { z } from "zod";
import { RASIO_IDS, type RasioId } from "../config/rasio";
import { SHOT_IDS, TEMA, TEMA_IDS, TRANSISI_IDS } from "../tema";
import {
  EKSPRESI_IDS,
  IKON_IDS,
  KARAKTER_IDS,
  type KarakterId,
  LATAR_IDS,
  LOGO_IDS,
  TEMPLATE_IDS,
} from "../library";

// ---------- Bible seri ----------
// Semua keputusan visual (warna, font, latar, gaya heading, warna maskot)
// datang dari paket tema. Bible hanya memilih tema dan hal yang khusus seri.
export const BibleSchema = z.object({
  bahasa: z.string().default("id"),
  tema: z.enum(TEMA_IDS),
  /** Kosong = maskot bawaan tema. */
  karakter_utama: z.enum(KARAKTER_IDS).optional(),
  /** true = tanpa maskot sama sekali (tidak memakai bawaan tema). */
  tanpa_maskot: z.boolean().optional(),
  kecepatan_bicara_kpd: z.number().positive(),
  rasio_bawaan: z.array(z.enum(RASIO_IDS)).min(1),
  /**
   * "gaya" = transisi bawaan tema (lihat tema/gerak.ts). Nilai lama "fade"
   * berasal dari masa ketika fade satu-satunya pilihan, jadi dibaca sebagai "gaya".
   */
  transisi: z.preprocess((v) => (v === "fade" ? "gaya" : v), z.enum(["gaya", ...TRANSISI_IDS]).default("gaya")),
});
export type Bible = z.infer<typeof BibleSchema>;

/** Mengembalikan id maskot aktif atau null jika mode tanpa maskot. */
export const karakterUtama = (bible: Bible): KarakterId | null =>
  bible.tanpa_maskot ? null : (bible.karakter_utama ?? TEMA[bible.tema].maskot.id);

// ---------- Transkrip ----------
export const KataSchema = z.object({
  i: z.number().int().nonnegative(),
  teks: z.string().min(1),
  mulai_ms: z.number().nonnegative(),
  selesai_ms: z.number().nonnegative(),
  /** Waktu kata ini diinterpolasi (tidak cocok dengan rekaman). */
  interpolasi: z.boolean().default(false),
  /** Kemiripan kata naskah dengan yang terdengar di rekaman (0..1). Tidak ada pada transkrip perkiraan. */
  cocok: z.number().min(0).max(1).optional(),
});
export type Kata = z.infer<typeof KataSchema>;

/** Kalimat naskah terkunci, dengan rentang kata. Batas scene selalu di sini. */
export const KalimatSchema = z.object({
  i: z.number().int().nonnegative(),
  kata_mulai: z.number().int().nonnegative(),
  kata_selesai: z.number().int().nonnegative(),
});
export type Kalimat = z.infer<typeof KalimatSchema>;

export const TranskripSchema = z.object({
  audio: z.object({
    /** Path relatif ke folder public, atau null jika belum ada rekaman. */
    berkas: z.string().nullable().default(null),
    durasi_ms: z.number().positive(),
  }),
  /** true = waktu kata masih perkiraan dari kecepatan bicara. */
  perkiraan: z.boolean().default(false),
  kata: z.array(KataSchema).min(1),
  kalimat: z.array(KalimatSchema).min(1),
});
export type Transkrip = z.infer<typeof TranskripSchema>;

// ---------- Bagian scene ----------
/** Ketukan visual di tengah scene, dipicu oleh kata yang diucapkan. */
export const KetukanSchema = z.discriminatedUnion("aksi", [
  z.object({ aksi: z.literal("ekspresi"), pada_kata: z.number().int().nonnegative(), nilai: z.enum(EKSPRESI_IDS) }),
  /** Memunculkan bagian aset (node diagram, sisi compare) yang id-nya disebut. */
  z.object({ aksi: z.literal("munculkan"), pada_kata: z.number().int().nonnegative(), target: z.string().min(1) }),
  /** Menyorot bagian aset (baris kode bernomor "3", node diagram "redis"). */
  z.object({ aksi: z.literal("sorot"), pada_kata: z.number().int().nonnegative(), target: z.string().min(1) }),
  /** Melingkari target di papan/sketsa dengan spidol atau kapur. */
  z.object({ aksi: z.literal("lingkari"), pada_kata: z.number().int().nonnegative(), target: z.string().min(1) }),
  /** Mencoret target di papan/sketsa (solusi gagal, bottleneck, kesalahan). */
  z.object({ aksi: z.literal("coret"), pada_kata: z.number().int().nonnegative(), target: z.string().min(1) }),
]);
export type Ketukan = z.infer<typeof KetukanSchema>;

export const PoinSchema = z.object({
  teks: z.string().min(1),
  /** Poin muncul saat kata ini diucapkan. */
  pada_kata: z.number().int().nonnegative(),
});
export type Poin = z.infer<typeof PoinSchema>;

/** Gambar sebuah node atau header: ikon library atau logo dari brand kit. */
export const GambarSchema = z.union([
  z.object({ ikon: z.enum(IKON_IDS) }),
  z.object({ logo: z.enum(LOGO_IDS) }),
]);
export type Gambar = z.infer<typeof GambarSchema>;

export const STATUS_CEK = ["lolos-parser", "lolos-otomatis", "perlu-cek", "dicek"] as const;
export const StatusCekSchema = z.enum(STATUS_CEK);

/** Warna token kode, dipetakan ke warna kode tema. */
export const JENIS_TOKEN = ["teks", "kunci", "string", "angka", "komentar", "fungsi"] as const;
export const TokenSchema = z.tuple([z.string(), z.enum(JENIS_TOKEN)]);

/** Code: potongan kode dengan baris yang disorot mengikuti narasi. */
export const KodeSchema = z.object({
  bahasa: z.string().min(1),
  baris: z.array(z.string()).min(1),
  /** Token berwarna per baris, dibuat skrip penyiapan aset (Shiki). Kosong = satu warna. */
  token: z.array(z.array(TokenSchema)).optional(),
  status_cek: StatusCekSchema.default("perlu-cek"),
});
export type Kode = z.infer<typeof KodeSchema>;

/** Terminal: perintah yang diketik dan output-nya. */
export const TerminalSchema = z.object({
  prompt: z.string().default("$"),
  baris: z
    .array(
      z.object({
        tipe: z.enum(["perintah", "output"]),
        teks: z.string(),
        /** Untuk perintah: mulai diketik saat kata ini. Kosong = setelah baris sebelumnya selesai. */
        pada_kata: z.number().int().nonnegative().optional(),
      }),
    )
    .min(1),
  /** Output ditulis AI, jadi terminal selalu perlu dicek pemilik. */
  status_cek: StatusCekSchema.default("perlu-cek"),
});
export type Terminal = z.infer<typeof TerminalSchema>;

/** Diagram: kotak dan panah, muncul sesuai urutan narasi. */
export const DiagramSchema = z.object({
  /** otomatis = mendatar di 16:9, menurun di 9:16. */
  tata: z.enum(["otomatis", "bertingkat"]).default("otomatis"),
  node: z
    .array(z.object({ id: z.string().min(1), label: z.string().min(1), gambar: GambarSchema.optional(), catatan: z.string().optional() }))
    .min(2),
  edge: z.array(z.object({ dari: z.string().min(1), ke: z.string().min(1), label: z.string().optional() })),
  status_cek: StatusCekSchema.default("lolos-otomatis"),
});
export type Diagram = z.infer<typeof DiagramSchema>;

/** Compare: 2–3 sisi berdampingan, masing-masing dengan poin. */
export const CompareSchema = z.object({
  sisi: z
    .array(
      z.object({
        id: z.string().min(1),
        judul: z.string().min(1),
        gambar: GambarSchema.optional(),
        nada: z.enum(["baik", "buruk", "netral"]).default("netral"),
        /** Panjang batang relatif 0..1, tanpa angka. */
        batang: z.number().min(0).max(1).optional(),
        poin: z.array(z.string().min(1)).max(3).default([]),
      }),
    )
    .min(2)
    .max(3),
  status_cek: StatusCekSchema.default("lolos-otomatis"),
});
export type Compare = z.infer<typeof CompareSchema>;

/** Chat: percakapan yang muncul mengikuti narasi. */
export const ChatSchema = z.object({
  judul: z.string().min(1),
  subjudul: z.string().optional(),
  gambar: GambarSchema.optional(),
  pesan: z
    .array(
      z.object({
        dari: z.enum(["kiri", "kanan"]),
        teks: z.string().min(1),
        pada_kata: z.number().int().nonnegative(),
        /** Untuk pesan kanan: kata saat statusnya berubah jadi "dibaca". */
        dibaca_pada_kata: z.number().int().nonnegative().optional(),
      }),
    )
    .min(1)
    .max(6),
});
export type Chat = z.infer<typeof ChatSchema>;

/** Alur: node dan paket data yang bergerak di antaranya. */
export const AlurSchema = z.object({
  node: z
    .array(z.object({ id: z.string().min(1), label: z.string().min(1), gambar: GambarSchema }))
    .min(2)
    .max(4),
  langkah: z
    .array(
      z.object({
        /** Node asal. Tanpa `ke` = aksi di node itu sendiri (misalnya enkripsi). */
        dari: z.string().min(1),
        ke: z.string().min(1).optional(),
        label: z.string().min(1),
        ikon: z.enum(IKON_IDS).optional(),
        pada_kata: z.number().int().nonnegative(),
      }),
    )
    .min(1)
    .max(8),
});
export type Alur = z.infer<typeof AlurSchema>;

// ---------- Scene ----------
export const SceneSchema = z.object({
  id: z.string().min(1),
  peran: z.enum(["hook", "isi", "transisi", "penutup"]),
  template: z.enum(TEMPLATE_IDS),
  heading: z.string().min(1),
  subjudul: z.string().optional(),
  /** Rentang kalimat naskah (inklusif). Batas scene selalu di batas kalimat. */
  kalimat_mulai: z.number().int().nonnegative(),
  kalimat_selesai: z.number().int().nonnegative(),
  karakter: z.object({ id: z.enum(KARAKTER_IDS), ekspresi: z.enum(EKSPRESI_IDS) }).optional(),
  /** Ukuran shot dari storyboard; menentukan gerak kamera. Kosong = sedang. */
  shot: z.enum(SHOT_IDS).optional(),
  /** Kosong = latar bawaan tema. */
  latar: z.enum(LATAR_IDS).optional(),
  poin: z.array(PoinSchema).optional(),
  kode: KodeSchema.optional(),
  terminal: TerminalSchema.optional(),
  diagram: DiagramSchema.optional(),
  compare: CompareSchema.optional(),
  chat: ChatSchema.optional(),
  alur: AlurSchema.optional(),
  ketukan: z.array(KetukanSchema).default([]),
});
export type Scene = z.infer<typeof SceneSchema>;

/** Rentang kata (inklusif) sebuah scene, diturunkan dari kalimatnya. */
export const rentangKata = (scene: Scene, transkrip: Transkrip) => ({
  mulai: transkrip.kalimat[scene.kalimat_mulai].kata_mulai,
  selesai: transkrip.kalimat[scene.kalimat_selesai].kata_selesai,
});

export const MusikLatarSchema = z.object({
  /** Path relatif ke folder video, misalnya "aset/manual/lofi.mp3". */
  berkas: z.string().min(1),
  /** Volume dasar saat narasi hening (dB, -40..0). */
  volume_db: z.number().min(-40).max(0).default(-16),
  /** Penurunan tambahan saat narasi aktif (dB, PRD §8.7-9: 15–20 dB). */
  ducking_db: z.number().min(0).max(30).default(18),
});
export type MusikLatar = z.infer<typeof MusikLatarSchema>;

/** Timpa gaya visual per video di atas bible seri (tema, maskot, tanpa_maskot, latar). */
export const GayaVideoSchema = z.object({
  tema: z.enum(TEMA_IDS).optional(),
  karakter_utama: z.enum(KARAKTER_IDS).optional(),
  tanpa_maskot: z.boolean().optional(),
  latar: z.enum(LATAR_IDS).optional(),
});
export type GayaVideo = z.infer<typeof GayaVideoSchema>;

/** Menggabungkan bible bawaan seri dengan override gaya per video. */
export const gabungBible = (dasar: Bible | undefined, format: RasioId, gaya?: GayaVideo): Bible => {
  const b = dasar ?? BibleSchema.parse({ bahasa: "id", tema: "cetak-biru", kecepatan_bicara_kpd: 2.5, rasio_bawaan: [format] });
  if (!gaya) return b;
  return {
    ...b,
    ...(gaya.tema ? { tema: gaya.tema } : {}),
    ...(gaya.karakter_utama ? { karakter_utama: gaya.karakter_utama, tanpa_maskot: false } : {}),
    ...(gaya.tanpa_maskot !== undefined ? { tanpa_maskot: gaya.tanpa_maskot } : {}),
  };
};

// ---------- Props komposisi video ----------
export const VideoPropsSchema = z.object({
  judul: z.string(),
  rasio: z.enum(RASIO_IDS),
  /** Tampilkan area di luar safe zone (untuk meninjau layout di Studio). */
  debug_safezone: z.boolean().default(false),
  /** Sembunyikan caption (untuk thumbnail). Tanpa berkas suara caption selalu tersembunyi (lihat adaCaption). */
  tanpa_caption: z.boolean().optional(),
  bible: BibleSchema,
  transkrip: TranskripSchema,
  scenes: z.array(SceneSchema).min(1),
  musik: MusikLatarSchema.optional(),
});
export type VideoProps = z.infer<typeof VideoPropsSchema>;
export type VideoPropsMasukan = z.input<typeof VideoPropsSchema>;

// ---------- Thumbnail desain (sampul) ----------
/** Visual utama thumbnail: maskot berekspresi, ikon besar, atau satu scene video yang dibekukan. */
export const VisualThumbnailSchema = z.discriminatedUnion("jenis", [
  z.object({
    jenis: z.literal("maskot"),
    ekspresi: z.enum(EKSPRESI_IDS),
    /** Benda yang ditanggapi maskot, digambar besar di sebelahnya. */
    ikon: z.enum(IKON_IDS).optional(),
  }),
  z.object({
    jenis: z.literal("ikon"),
    ikon: z.array(z.enum(IKON_IDS)).min(1).max(3),
    /** tunggal = satu ikon besar; alur = A → B → C; lawan = A vs B. */
    relasi: z.enum(["tunggal", "alur", "lawan"]).default("tunggal"),
  }),
  z.object({ jenis: z.literal("scene"), scene: z.string().min(1) }),
]);
export type VisualThumbnail = z.infer<typeof VisualThumbnailSchema>;

export const DesainThumbnailSchema = z.object({
  /** Teks besar di thumbnail, 2–5 kata; melengkapi judul video, bukan mengulangnya. */
  teks: z.string().min(2),
  /** Satu kata/frasa di dalam teks yang diberi warna aksen. */
  sorot: z.string().optional(),
  /** Pita kecil di atas teks (topik/seri), opsional. */
  label: z.string().optional(),
  visual: VisualThumbnailSchema,
  /** Posisi teks; visual di sisi lain (di 9:16 teks di atas). */
  tata: z.enum(["teks-kiri", "teks-kanan"]).default("teks-kiri"),
  /** Alasan singkat dari AI, untuk pemilik. */
  ide: z.string().optional(),
});
export type DesainThumbnail = z.infer<typeof DesainThumbnailSchema>;

/** Props komposisi Sampul: data video (untuk tema, maskot, dan scene) plus desainnya. */
export const SampulPropsSchema = z.object({ video: VideoPropsSchema, desain: DesainThumbnailSchema });
export type SampulProps = z.infer<typeof SampulPropsSchema>;

/**
 * Caption mengikuti suara: hanya tampil jika video punya berkas narasi
 * (rekaman atau suara AI). Video yang melewati tahap suara tidak bercaption,
 * jadi ceritanya harus tersampaikan lewat ilustrasi scene.
 */
export const adaCaption = (p: Pick<VideoProps, "tanpa_caption" | "transkrip">) => !p.tanpa_caption && Boolean(p.transkrip.audio.berkas);
