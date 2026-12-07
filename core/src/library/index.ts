/**
 * Library aset yang boleh dipakai scene. LLM nanti hanya boleh memilih id
 * dari daftar ini (PRD §8.2 no. 3), jadi daftar ini juga jadi sumber enum zod.
 * File ini sengaja tanpa React supaya bisa dipakai juga oleh core/.
 */

export const LATAR = {
  polos: { nama: "Polos", partikel: 12 },
  grid: { nama: "Grid cetak biru", partikel: 0 },
  titik: { nama: "Matriks titik", partikel: 0 },
  sirkuit: { nama: "Jalur sirkuit", partikel: 0 },
  "sel-darah": { nama: "Sel darah", partikel: 18 },
  gelembung: { nama: "Gelembung", partikel: 24 },
  bintik: { nama: "Bintik", partikel: 30 },
  "papan-tulis": { nama: "Papan tulis & kapur", partikel: 0 },
  sketsa: { nama: "Kertas sketsa & doodle", partikel: 0 },
  "ui-kanvas": { nama: "Kanvas UI motion", partikel: 0 },
} as const;
export const LATAR_IDS = Object.keys(LATAR) as [keyof typeof LATAR];
export type LatarId = keyof typeof LATAR;

/** Template yang sudah tersedia. Template yang belum ada tidak boleh dipakai. */
export const TEMPLATE_IDS = [
  "title",
  "list",
  "code",
  "terminal",
  "diagram",
  "compare",
  "chat",
  "alur",
  "adegan",
  "grafik",
  "dokumen",
  "linimasa",
  "antarmuka",
  "media",
] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/** Template yang membutuhkan generator aset (di luar `title` sederhana). */
export const TEMPLATE_BERASET: readonly TemplateId[] = ["list", "code", "terminal", "diagram", "compare", "chat", "alur", "adegan", "grafik", "dokumen", "linimasa", "antarmuka", "media"];

/** Template visual non-teks yang bercerita lewat gambar, data, alur, atau sumber dokumen. */
export const TEMPLATE_VISUAL: readonly TemplateId[] = ["adegan", "diagram", "alur", "grafik", "dokumen", "compare", "linimasa", "antarmuka", "media"];

/** Jenis visualisasi data pada template `grafik`. */
export const GRAFIK_JENIS = ["bar", "line", "donut", "angka", "ranking", "progress"] as const;
export type GrafikJenis = (typeof GRAFIK_JENIS)[number];

/** Bentuk sumber dokumen pada template `dokumen`. */
export const DOKUMEN_BENTUK = ["artikel", "riset", "koran", "kutipan"] as const;
export type DokumenBentuk = (typeof DOKUMEN_BENTUK)[number];

/** Pola pada template `linimasa`. */
export const LINIMASA_POLA = ["kronologi", "keputusan"] as const;
export type LinimasaPola = (typeof LINIMASA_POLA)[number];

/** Wadah dan jenis komponen pada template `antarmuka`. */
export const ANTARMUKA_WADAH = ["browser", "ponsel"] as const;
export type AntarmukaWadah = (typeof ANTARMUKA_WADAH)[number];
export const ANTARMUKA_KOMPONEN_JENIS = ["kartu", "tombol", "input", "metrik", "daftar"] as const;
export type AntarmukaKomponenJenis = (typeof ANTARMUKA_KOMPONEN_JENIS)[number];
export const KURSOR_GERAKAN = ["arahkan", "klik", "centang", "peringatan"] as const;
export type KursorGerakan = (typeof KURSOR_GERAKAN)[number];

/** Gerak Ken Burns dan bentuk anotasi untuk template `media`. */
export const MEDIA_GERAK = ["diam", "zoom-masuk", "zoom-keluar", "geser-kiri", "geser-kanan"] as const;
export type MediaGerak = (typeof MEDIA_GERAK)[number];
export const MEDIA_ANOTASI_BENTUK = ["lingkari", "panah", "kotak", "teks"] as const;
export type MediaAnotasiBentuk = (typeof MEDIA_ANOTASI_BENTUK)[number];

/** Template yang isinya teks (dibatasi: penonton sudah mendengar narasi dan membaca caption). */
export const TEMPLATE_TEKS: readonly TemplateId[] = ["title", "list", "chat", "code", "terminal"];

/**
 * Aktor ilustrasi untuk template adegan: benda dan tokoh yang digambar
 * (bukan ikon garis), masing-masing punya beberapa keadaan visual.
 */
export const AKTOR = {
  orang: { nama: "Orang", keadaan: ["normal", "senang", "panik", "menunggu", "menunjuk", "mengetik", "berpikir"] },
  kerumunan: { nama: "Kerumunan orang (jumlah 3–12)", keadaan: ["normal", "senang", "panik", "menunggu"] },
  server: { nama: "Server", keadaan: ["normal", "sibuk", "kewalahan", "mati", "sukses"] },
  database: { nama: "Database", keadaan: ["normal", "sibuk", "kewalahan", "mati", "sukses"] },
  ponsel: { nama: "Ponsel pengguna", keadaan: ["normal", "memuat", "galat", "sukses"] },
  laptop: { nama: "Laptop", keadaan: ["normal", "memuat", "galat", "sukses"] },
  awan: { nama: "Cloud / internet", keadaan: ["normal", "sibuk", "kewalahan"] },
  gerbang: { nama: "Gerbang antrean / pintu masuk", keadaan: ["terbuka", "tertutup"] },
  penyeimbang: { nama: "Load balancer (pembagi lalu lintas)", keadaan: ["normal", "sibuk", "kewalahan"] },
  cache: { nama: "Cache (memori cepat)", keadaan: ["normal", "sibuk", "sukses"] },
  tiket: { nama: "Tiket", keadaan: ["normal", "habis", "sukses"] },
  gembok: { nama: "Gembok / kunci akses", keadaan: ["terkunci", "terbuka"] },
  jam: { nama: "Jam / waktu tunggu", keadaan: ["normal", "lama"] },
  robot: { nama: "AI / robot", keadaan: ["normal", "bingung", "sukses"] },
  dokumen: { nama: "Dokumen / data", keadaan: ["normal", "galat", "sukses"] },
  koin: { nama: "Uang / biaya", keadaan: ["normal", "habis"] },
  bug: { nama: "Bug / error", keadaan: ["normal"] },
  bom: { nama: "Ledakan / sistem jebol", keadaan: ["normal"] },
} as const;
export type AktorId = keyof typeof AKTOR;
export const AKTOR_IDS = Object.keys(AKTOR) as [AktorId, ...AktorId[]];
export const KEADAAN_AKTOR = [...new Set(Object.values(AKTOR).flatMap((a) => a.keadaan))] as [string, ...string[]];

/** Posisi di panggung adegan: kolom × baris (kiri/tengah/kanan × atas/tengah/bawah). */
export const SLOT_ADEGAN = ["kiri-atas", "atas", "kanan-atas", "kiri", "tengah", "kanan", "kiri-bawah", "bawah", "kanan-bawah"] as const;
export type SlotAdegan = (typeof SLOT_ADEGAN)[number];

/** Arah aktor masuk dari luar layar atau keluar ke luar layar. */
export const ARAH_ADEGAN = ["kiri", "kanan", "atas", "bawah"] as const;
/** Ikon di gelembung bicara/pikiran. */
export const IKON_GELEMBUNG = ["tanya", "seru", "centang", "silang", "hati", "ide", "zzz", "marah"] as const;
/** Batas teks di adegan: teks pendukung, bukan paragraf. */
export const TEKS_ADEGAN = { judul_kata: 5, teks_kata: 4, bicara_kata: 3, label_kata: 3, maks_teks_pop: 3, maks_label: 4 } as const;

/**
 * Font dibundel lokal (fontsource). `berat` = ketebalan yang tersedia;
 * `koreksi` = pengali ukuran supaya tinggi huruf setara antar font
 * (font tulisan tangan cenderung tampak lebih kecil).
 */
export const FONT = {
  fredoka: { family: "Fredoka", lisensi: "SIL Open Font License 1.1", berat: [600, 700], koreksi: 1 },
  nunito: { family: "Nunito", lisensi: "SIL Open Font License 1.1", berat: [700, 800, 900], koreksi: 1 },
  "space-grotesk": { family: "Space Grotesk", lisensi: "SIL Open Font License 1.1", berat: [500, 700], koreksi: 1 },
  "plus-jakarta-sans": { family: "Plus Jakarta Sans", lisensi: "SIL Open Font License 1.1", berat: [700, 800], koreksi: 1 },
  "jetbrains-mono": { family: "JetBrains Mono", lisensi: "SIL Open Font License 1.1", berat: [400, 500, 700, 800], koreksi: 0.92 },
  caveat: { family: "Caveat", lisensi: "SIL Open Font License 1.1", berat: [600, 700], koreksi: 1.18 },
  "ibm-plex-sans": { family: "IBM Plex Sans", lisensi: "SIL Open Font License 1.1", berat: [500, 600, 700], koreksi: 1 },
  "ibm-plex-mono": { family: "IBM Plex Mono", lisensi: "SIL Open Font License 1.1", berat: [400, 500, 600, 700], koreksi: 0.92 },
  "barlow-condensed": { family: "Barlow Condensed", lisensi: "SIL Open Font License 1.1", berat: [600, 700, 800], koreksi: 1.1 },
  quicksand: { family: "Quicksand", lisensi: "SIL Open Font License 1.1", berat: [600, 700], koreksi: 1 },
  "patrick-hand": { family: "Patrick Hand", lisensi: "SIL Open Font License 1.1", berat: [400], koreksi: 1.08 },
  kalam: { family: "Kalam", lisensi: "SIL Open Font License 1.1", berat: [400, 700], koreksi: 1.05 },
  "shantell-sans": { family: "Shantell Sans", lisensi: "SIL Open Font License 1.1", berat: [500, 700, 800], koreksi: 0.96 },
  bangers: { family: "Bangers", lisensi: "SIL Open Font License 1.1", berat: [400], koreksi: 1.08 },
  "comic-neue": { family: "Comic Neue", lisensi: "SIL Open Font License 1.1", berat: [400, 700], koreksi: 1.04 },
  sora: { family: "Sora", lisensi: "SIL Open Font License 1.1", berat: [500, 600, 700, 800], koreksi: 0.96 },
  "geist-sans": { family: "Geist", lisensi: "SIL Open Font License 1.1", berat: [500, 600, 700, 800], koreksi: 1 },
  "geist-mono": { family: "Geist Mono", lisensi: "SIL Open Font License 1.1", berat: [400, 500, 700], koreksi: 0.92 },
} as const satisfies Record<string, { family: string; lisensi: string; berat: readonly number[]; koreksi: number }>;
export const FONT_IDS = Object.keys(FONT) as [keyof typeof FONT];
export type FontId = keyof typeof FONT;

/** Ikon garis orisinal (lihat ikon/index.tsx). Logo merek sengaja tidak ada. */
export const IKON_IDS = [
  "server",
  "database",
  "cache",
  "antrean",
  "laptop",
  "ponsel",
  "awan",
  "gembok",
  "kunci",
  "pengguna",
  "api",
  "jaringan",
  "terminal",
  "kode",
  "cabang",
  "commit",
  "bug",
  "centang",
  "silang",
  "peringatan",
  "jam",
  "cpu",
  "memori",
  "disk",
  "folder",
  "dokumen",
  "gir",
  "penyeimbang",
  "kontainer",
  "roket",
] as const;
export type IkonId = (typeof IKON_IDS)[number];

/**
 * Logo produk dan teknologi. Berkasnya TIDAK digambar ulang: pemilik mengunduh
 * logo resmi dari brand kit pemiliknya, menaruhnya di public/logo/, lalu
 * mencatat sumber dan lisensinya di logo/index.ts. Selama berkas belum ada,
 * template menampilkan slot bertuliskan nama produk.
 */
export const LOGO_IDS = [
  "redis",
  "whatsapp",
  "docker",
  "kubernetes",
  "postgresql",
  "git",
] as const;
export type LogoId = (typeof LOGO_IDS)[number];
