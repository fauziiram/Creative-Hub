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
import { EFEK_KAMERA_IDS, SHOT_IDS, TEMA_IDS, TRANSISI_IDS } from "../tema";
import {
  AKTOR_IDS,
  KEADAAN_AKTOR,
  SLOT_ADEGAN,
  ARAH_ADEGAN,
  ANTARMUKA_KOMPONEN_JENIS,
  ANTARMUKA_WADAH,
  DOKUMEN_BENTUK,
  GRAFIK_JENIS,
  IKON_GELEMBUNG,
  IKON_IDS,
  KURSOR_GERAKAN,
  LATAR_IDS,
  LINIMASA_POLA,
  LOGO_IDS,
  MEDIA_ANOTASI_BENTUK,
  MEDIA_GERAK,
  TEMPLATE_IDS,
} from "../library";

// ---------- Bible ----------
// Semua keputusan visual (warna, font, latar, gaya heading) datang dari paket
// tema. Bible memilih tema video plus bahasa, kecepatan bicara, dan format.
export const BibleSchema = z.object({
  bahasa: z.string().default("id"),
  tema: z.enum(TEMA_IDS),
  kecepatan_bicara_kpd: z.number().positive(),
  rasio_bawaan: z.array(z.enum(RASIO_IDS)).min(1),
  /**
   * "gaya" = transisi bawaan tema (lihat tema/gerak.ts). Nilai lama "fade"
   * berasal dari masa ketika fade satu-satunya pilihan, jadi dibaca sebagai "gaya".
   */
  transisi: z.preprocess((v) => (v === "fade" ? "gaya" : v), z.enum(["gaya", ...TRANSISI_IDS]).default("gaya")),
});
export type Bible = z.infer<typeof BibleSchema>;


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

/**
 * Adegan: ilustrasi animasi dengan teks minimal. Aktor (benda/tokoh
 * bergambar) berdiri di slot panggung dan beraksi tepat saat kata diucapkan:
 * masuk, pindah, mengalirkan paket, berubah keadaan, bergetar, bicara, keluar.
 * Teks pendukung (judul kata kunci, label, teks pop, gelembung) membantu
 * penonton menangkap maksud adegan dalam satu detik.
 */
export const AktorAdeganSchema = z.object({
  id: z.string().min(1),
  jenis: z.enum(AKTOR_IDS),
  slot: z.enum(SLOT_ADEGAN),
  keadaan: z.enum(KEADAAN_AKTOR).optional(),
  /** Kerumunan/tumpukan: banyak salinan (3–12). */
  jumlah: z.number().int().min(1).max(12).optional(),
  /** 0,6–1,6; 1 = ukuran biasa. */
  skala: z.number().min(0.6).max(1.6).optional(),
  /** Label pendek di bawah aktor (≤ 3 kata): nama atau peran aktor. */
  label: z.string().min(1).max(24).optional(),
  /** Muncul saat kata ini; kosong = sejak awal scene. */
  pada_kata: z.number().int().nonnegative().optional(),
  /** Masuk meluncur dari luar layar (saat pada_kata); kosong = muncul di tempat. */
  masuk_dari: z.enum(ARAH_ADEGAN).optional(),
});
export type AktorAdegan = z.infer<typeof AktorAdeganSchema>;

export const AksiAdeganSchema = z.discriminatedUnion("aksi", [
  /** Aktor berpindah ke slot lain. */
  z.object({ aksi: z.literal("pindah"), pada_kata: z.number().int().nonnegative(), aktor: z.string().min(1), ke: z.enum(SLOT_ADEGAN) }),
  /** Aliran paket/titik dari aktor ke aktor lain (request, data, orang). */
  z.object({
    aksi: z.literal("alir"),
    pada_kata: z.number().int().nonnegative(),
    dari: z.string().min(1),
    ke: z.string().min(1),
    /** sedikit = beberapa paket satu-satu; banyak = deras. */
    deras: z.enum(["sedikit", "banyak"]).default("sedikit"),
    /** Kata saat aliran berhenti; kosong = sampai akhir scene. */
    sampai_kata: z.number().int().nonnegative().optional(),
  }),
  /** Mengubah keadaan dan/atau jumlah aktor. */
  z.object({ aksi: z.literal("ubah"), pada_kata: z.number().int().nonnegative(), aktor: z.string().min(1), keadaan: z.enum(KEADAAN_AKTOR).optional(), jumlah: z.number().int().min(1).max(12).optional() }),
  /** Aktor bergetar (kewalahan, kaget). */
  z.object({ aksi: z.literal("getar"), pada_kata: z.number().int().nonnegative(), aktor: z.string().min(1) }),
  /** Aktor disorot dan kamera mendekat. */
  z.object({ aksi: z.literal("sorot"), pada_kata: z.number().int().nonnegative(), aktor: z.string().min(1) }),
  /** Aktor menghilang; dengan ke = meluncur keluar layar ke arah itu. */
  z.object({ aksi: z.literal("keluar"), pada_kata: z.number().int().nonnegative(), aktor: z.string().min(1), ke: z.enum(ARAH_ADEGAN).optional() }),
  /** Aktor melompat kecil (senang, kaget, menang). */
  z.object({ aksi: z.literal("lompat"), pada_kata: z.number().int().nonnegative(), aktor: z.string().min(1) }),
  /** Teks pop (≤ 4 kata): kata kunci/angka yang diucapkan, muncul dekat aktor atau di tengah panggung. */
  z.object({
    aksi: z.literal("teks"),
    pada_kata: z.number().int().nonnegative(),
    teks: z.string().min(1).max(28),
    /** Aktor yang ditempeli; kosong = di atas panggung. */
    dekat: z.string().min(1).optional(),
    nada: z.enum(["netral", "baik", "buruk"]).default("netral"),
    /** Kata saat teks hilang; kosong = sampai teks pop berikutnya di tempat yang sama, atau akhir scene. */
    sampai_kata: z.number().int().nonnegative().optional(),
  }),
  /** Gelembung bicara/pikiran di atas aktor: ikon dan/atau teks ≤ 3 kata. */
  z.object({
    aksi: z.literal("bicara"),
    pada_kata: z.number().int().nonnegative(),
    aktor: z.string().min(1),
    teks: z.string().min(1).max(20).optional(),
    ikon: z.enum(IKON_GELEMBUNG).optional(),
    sampai_kata: z.number().int().nonnegative().optional(),
  }),
]);
export type AksiAdegan = z.infer<typeof AksiAdeganSchema>;

export const AdeganSchema = z.object({
  /** Judul kata kunci di atas panggung (≤ 5 kata): inti adegan yang bisa dibaca sekilas. */
  judul: z.string().min(1).max(40).optional(),
  aktor: z.array(AktorAdeganSchema).min(1).max(7),
  aksi: z.array(AksiAdeganSchema).max(14).default([]),
});
export type Adegan = z.infer<typeof AdeganSchema>;

/** Grafik & Statistik: bar, line, donut, counter angka, ranking, atau progress. */
export const GrafikSchema = z.object({
  jenis: z.enum(GRAFIK_JENIS),
  satuan: z.string().max(12).optional(),
  sumber: z.string().min(1).max(60).optional(),
  data: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        nilai: z.number().min(0),
        /** Tampilan khusus angka (mis. "90%", "3.2x"); kosong = format dari nilai + satuan. */
        tampil: z.string().max(24).optional(),
        nada: z.enum(["netral", "baik", "buruk"]).default("netral"),
        pada_kata: z.number().int().nonnegative().optional(),
      }),
    )
    .min(1)
    .max(8),
  status_cek: StatusCekSchema.default("lolos-otomatis"),
});
export type Grafik = z.infer<typeof GrafikSchema>;

/** Dokumen & Kutipan Bersumber: artikel web, kertas riset/PDF, koran, atau kutipan tokoh. */
export const DokumenSchema = z.object({
  bentuk: z.enum(DOKUMEN_BENTUK),
  judul_dokumen: z.string().min(1).max(90),
  sumber: z.string().min(1).max(60),
  tanggal: z.string().max(30).optional(),
  paragraf: z.string().min(1),
  sorotan: z
    .array(
      z.object({
        teks: z.string().min(1),
        gaya: z.enum(["stabilo", "lingkari", "garis-bawah", "coret"]).default("stabilo"),
        pada_kata: z.number().int().nonnegative(),
      }),
    )
    .min(1)
    .max(4),
  status_cek: StatusCekSchema.default("lolos-otomatis"),
});
export type Dokumen = z.infer<typeof DokumenSchema>;

/** Linimasa: urutan kronologis atau percabangan keputusan. */
export const LinimasaSchema = z.object({
  pola: z.enum(LINIMASA_POLA).default("kronologi"),
  /** Titik awal atau pertanyaan cabang (untuk pola keputusan). */
  akar: z.string().max(48).optional(),
  titik: z
    .array(
      z.object({
        id: z.string().min(1),
        penanda: z.string().min(1).max(20),
        judul: z.string().min(1).max(40),
        detail: z.string().max(64).optional(),
        gambar: GambarSchema.optional(),
        nada: z.enum(["netral", "baik", "buruk"]).default("netral"),
        pada_kata: z.number().int().nonnegative(),
      }),
    )
    .min(2)
    .max(6),
  status_cek: StatusCekSchema.default("lolos-otomatis"),
});
export type Linimasa = z.infer<typeof LinimasaSchema>;

/** Antarmuka: mockup browser/ponsel dengan komponen UI & animasi kursor. */
export const AntarmukaSchema = z.object({
  wadah: z.enum(ANTARMUKA_WADAH).default("browser"),
  judul_jendela: z.string().min(1).max(48),
  /** Path gambar opsional dari folder video (mis. aset/manual/cuplikan.png). */
  gambar_latar: z.string().min(1).optional(),
  komponen: z
    .array(
      z.object({
        id: z.string().min(1),
        jenis: z.enum(ANTARMUKA_KOMPONEN_JENIS),
        label: z.string().min(1).max(36),
        nilai: z.string().max(32).optional(),
        nada: z.enum(["netral", "baik", "buruk"]).default("netral"),
      }),
    )
    .min(1)
    .max(5),
  aksi_kursor: z
    .array(
      z.object({
        target: z.string().min(1),
        gerakan: z.enum(KURSOR_GERAKAN).default("arahkan"),
        catatan: z.string().max(24).optional(),
        pada_kata: z.number().int().nonnegative(),
      }),
    )
    .min(1)
    .max(5),
  status_cek: StatusCekSchema.default("lolos-otomatis"),
});
export type Antarmuka = z.infer<typeof AntarmukaSchema>;

/** Media: gambar B-Roll, ilustrasi AI, atau screenshot unggahan dengan Ken Burns + anotasi. */
export const MediaSchema = z.object({
  /** Path relatif ke folder video (mis. "aset/manual/cuplikan.png"); kosong = kartu deskripsi visual. */
  berkas: z.string().min(1).optional(),
  deskripsi: z.string().min(1).max(160),
  sumber: z.string().max(60).optional(),
  gerak: z.enum(MEDIA_GERAK).default("zoom-masuk"),
  anotasi: z
    .array(
      z.object({
        id: z.string().min(1),
        bentuk: z.enum(MEDIA_ANOTASI_BENTUK),
        /** Posisi pusat anotasi dalam persen bidang media (5..95). */
        x: z.number().min(5).max(95),
        y: z.number().min(5).max(95),
        /** Lebar perkiraan kotak/lingkaran dalam persen (opsional). */
        lebar: z.number().min(8).max(60).optional(),
        label: z.string().max(32).optional(),
        pada_kata: z.number().int().nonnegative(),
      }),
    )
    .max(5)
    .default([]),
  status_cek: StatusCekSchema.default("lolos-otomatis"),
});
export type Media = z.infer<typeof MediaSchema>;

// ---------- Scene ----------
export const SceneSchema = z.object({
  id: z.string().min(1),
  peran: z.enum(["hook", "isi", "transisi", "penutup"]),
  template: z.enum(TEMPLATE_IDS),
  /** Judul internal scene (Studio, chapter). Tampil di layar hanya bila heading_tampil. */
  heading: z.string().min(1),
  /**
   * false = heading tidak digambar di layar (narasi dan caption sudah membawa
   * kata-katanya). Kosong = tampil, untuk video lama.
   */
  heading_tampil: z.boolean().optional(),
  subjudul: z.string().optional(),
  /** Rentang kalimat naskah (inklusif). Batas scene selalu di batas kalimat. */
  kalimat_mulai: z.number().int().nonnegative(),
  kalimat_selesai: z.number().int().nonnegative(),
  /** Ukuran shot dari storyboard; menentukan gerak kamera. Kosong = sedang. */
  shot: z.enum(SHOT_IDS).optional(),
  /** Override efek gerak kamera per scene. Kosong = bawaan tema. */
  efek: z.enum(EFEK_KAMERA_IDS).optional(),
  /** Override transisi masuk ke scene ini. Kosong = bawaan tema/bible. */
  transisi: z.enum(TRANSISI_IDS).optional(),
  /** Kosong = latar bawaan tema. */
  latar: z.enum(LATAR_IDS).optional(),
  poin: z.array(PoinSchema).optional(),
  kode: KodeSchema.optional(),
  terminal: TerminalSchema.optional(),
  diagram: DiagramSchema.optional(),
  compare: CompareSchema.optional(),
  chat: ChatSchema.optional(),
  alur: AlurSchema.optional(),
  adegan: AdeganSchema.optional(),
  grafik: GrafikSchema.optional(),
  dokumen: DokumenSchema.optional(),
  linimasa: LinimasaSchema.optional(),
  antarmuka: AntarmukaSchema.optional(),
  media: MediaSchema.optional(),
  ketukan: z.array(KetukanSchema).default([]),
});
export type Scene = z.infer<typeof SceneSchema>;

/** Heading digambar di layar? Adegan bawaannya tanpa heading; template lain mengikuti heading_tampil. */
export const headingTampil = (s: Pick<Scene, "template" | "heading_tampil">) => s.heading_tampil ?? s.template !== "adegan";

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

/** Gaya visual per video di atas pengaturan bawaan (tema, latar). */
export const GayaVideoSchema = z.object({
  tema: z.enum(TEMA_IDS).optional(),
  latar: z.enum(LATAR_IDS).optional(),
});
export type GayaVideo = z.infer<typeof GayaVideoSchema>;

/** Menggabungkan bible dari pengaturan bawaan dengan gaya per video. */
export const gabungBible = (dasar: Bible | undefined, format: RasioId, gaya?: GayaVideo): Bible => {
  const b = dasar ?? BibleSchema.parse({ bahasa: "id", tema: "cetak-biru", kecepatan_bicara_kpd: 2.5, rasio_bawaan: [format] });
  if (!gaya) return b;
  return {
    ...b,
    ...(gaya.tema ? { tema: gaya.tema } : {}),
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
  /** Catatan/referensi dari 01-ide.md untuk validasi angka dan sumber pada aset. */
  referensi: z.string().optional(),
});
export type VideoProps = z.infer<typeof VideoPropsSchema>;
export type VideoPropsMasukan = z.input<typeof VideoPropsSchema>;

// ---------- Thumbnail desain (sampul) ----------
/** Visual utama thumbnail: ikon besar, satu scene video yang dibekukan, atau angka. */
export const VisualThumbnailSchema = z.discriminatedUnion("jenis", [
  z.object({
    jenis: z.literal("ikon"),
    ikon: z.array(z.enum(IKON_IDS)).min(1).max(3),
    /** tunggal = satu ikon besar; alur = A → B → C; lawan = A vs B. */
    relasi: z.enum(["tunggal", "alur", "lawan"]).default("tunggal"),
  }),
  z.object({
    jenis: z.literal("scene"),
    scene: z.string().min(1),
    /** Id node diagram (1–3) yang disorot: kartu scene di-zoom ke node itu supaya terbaca di ukuran kecil. */
    fokus: z.array(z.string().min(1)).max(3).optional(),
  }),
  z.object({
    jenis: z.literal("angka"),
    /** Angka hasil/akhir yang ditonjolkan, mis. "50ms", "10x", "Rp0". */
    sesudah: z.string().min(1).max(10),
    /** Angka awal pembanding (dicoret), mis. "3 detik". */
    sebelum: z.string().min(1).max(10).optional(),
    /** Keterangan kecil di bawah angka, mis. "waktu muat". */
    label: z.string().max(24).optional(),
  }),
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
  /** Penilaian AI (1–5): terbaca di kartu kecil, rasa penasaran, melengkapi judul. */
  nilai: z
    .object({
      terbaca: z.number().int().min(1).max(5),
      penasaran: z.number().int().min(1).max(5),
      pelengkap: z.number().int().min(1).max(5),
      catatan: z.string().optional(),
    })
    .optional(),
});
export type DesainThumbnail = z.infer<typeof DesainThumbnailSchema>;

/** Jumlah nilai AI (3–15); null kalau varian belum dinilai (desain lama). */
export const totalNilaiThumbnail = (d: Pick<DesainThumbnail, "nilai">) => (d.nilai ? d.nilai.terbaca + d.nilai.penasaran + d.nilai.pelengkap : null);

/** Props komposisi Sampul: data video (untuk tema dan scene) plus desainnya. */
export const SampulPropsSchema = z.object({ video: VideoPropsSchema, desain: DesainThumbnailSchema });
export type SampulProps = z.infer<typeof SampulPropsSchema>;

/**
 * Caption mengikuti suara: hanya tampil jika video punya berkas narasi
 * (rekaman atau suara AI). Video yang melewati tahap suara tidak bercaption,
 * jadi ceritanya harus tersampaikan lewat ilustrasi scene.
 */
export const adaCaption = (p: Pick<VideoProps, "tanpa_caption" | "transkrip">) => !p.tanpa_caption && Boolean(p.transkrip.audio.berkas);
