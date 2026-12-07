/**
 * Bahasa gerak per gaya: transisi antar scene dan perilaku kamera di dalam
 * scene. Semua fungsi di sini murni (input frame → nilai), tanpa React,
 * supaya deterministik saat render dan bisa diuji.
 */
import type { TemaId } from "./index";

export const TRANSISI_IDS = ["silang", "potong", "dorong", "gulir", "zoom", "iris", "hapus", "glitch", "usap"] as const;
export type TransisiId = (typeof TRANSISI_IDS)[number];

export const SHOT_IDS = ["lebar", "sedang", "dekat"] as const;
export type ShotId = (typeof SHOT_IDS)[number];

/** Override gerak kamera per scene di atas perilaku bawaan tema (Lapisan Animation Effects). */
export const EFEK_KAMERA_IDS = ["bawaan", "dorong-masuk", "tarik-keluar", "tegang", "fokus-kilat"] as const;
export type EfekKameraId = (typeof EFEK_KAMERA_IDS)[number];

export type KurvaKamera = "halus" | "linear" | "pegas";

export type GerakTema = {
  transisi: TransisiId;
  /** Durasi transisi (ms); 0 untuk potong. */
  transisi_ms: number;
  kamera: {
    /** Selisih skala dorong/tarik sepanjang scene (0.05 = 5%). */
    jarak: number;
    /** Amplitudo melayang pelan (px pada sisi pendek 1080). */
    drift: number;
    arah_drift: "mendatar" | "menegak" | "bebas";
    /** Goyang rotasi (derajat), kesan kertas/kamera tangan. */
    goyang: number;
    /** Getar tangan frekuensi tinggi (px pada 1080), untuk ketegangan. */
    getar: number;
    /** Hentakan zoom saat scene mulai (0.06 = mulai 6% lebih besar lalu mengendap). */
    hentak: number;
    /** true = hentak di setiap scene; false = hanya di hook. */
    hentak_tiap_scene: boolean;
    kurva: KurvaKamera;
  };
  /**
   * true = scene diagram berturut-turut yang membahas sistem yang sama
   * dirender sebagai SATU kanvas yang tumbuh; kamera bergeser ke bagian baru
   * alih-alih berpindah slide (lihat kanvas.ts).
   */
  kanvas: boolean;
  /** Zoom maksimal saat kamera mendekat ke elemen yang disorot (1 = tanpa zoom fokus). */
  fokus: number;
};

export const GERAK: Record<TemaId, GerakTema> = {
  // Kamera menyusuri blueprint: dorong/tarik halus, transisi zoom menembus gambar.
  "cetak-biru": { transisi: "zoom", transisi_ms: 450, kamera: { jarak: 0.06, drift: 0, arah_drift: "bebas", goyang: 0, getar: 0, hentak: 0.04, hentak_tiap_scene: false, kurva: "halus" }, kanvas: true, fokus: 1.4 },
  // Layar terminal: potong keras, hentakan pendek setiap perintah baru.
  "terminal-malam": { transisi: "potong", transisi_ms: 0, kamera: { jarak: 0.03, drift: 0, arah_drift: "bebas", goyang: 0, getar: 0, hentak: 0.05, hentak_tiap_scene: true, kurva: "linear" }, kanvas: false, fokus: 1.3 },
  // Riwayat commit bergulir ke atas.
  cabang: { transisi: "gulir", transisi_ms: 420, kamera: { jarak: 0.03, drift: 6, arah_drift: "menegak", goyang: 0, getar: 0, hentak: 0.03, hentak_tiap_scene: false, kurva: "halus" }, kanvas: false, fokus: 1.2 },
  // Insiden: glitch, kamera tangan yang sedikit gemetar.
  "log-debug": { transisi: "glitch", transisi_ms: 260, kamera: { jarak: 0.05, drift: 0, arah_drift: "bebas", goyang: 0, getar: 2.5, hentak: 0.06, hentak_tiap_scene: true, kurva: "linear" }, kanvas: false, fokus: 1.35 },
  // Ceria: iris membuka, kamera memantul dan melayang.
  "langit-pagi": { transisi: "iris", transisi_ms: 450, kamera: { jarak: 0.04, drift: 8, arah_drift: "menegak", goyang: 0, getar: 0, hentak: 0.08, hentak_tiap_scene: false, kurva: "pegas" }, kanvas: false, fokus: 1.2 },
  // Lembut dan menenangkan: silang panjang, napas pelan.
  "merah-muda": { transisi: "silang", transisi_ms: 550, kamera: { jarak: 0.03, drift: 6, arah_drift: "menegak", goyang: 0, getar: 0, hentak: 0, hentak_tiap_scene: false, kurva: "halus" }, kanvas: false, fokus: 1.12 },
  // Papan kapur dihapus, kamera menyusuri papan ke samping.
  "papan-tulis": { transisi: "hapus", transisi_ms: 480, kamera: { jarak: 0.04, drift: 10, arah_drift: "mendatar", goyang: 0, getar: 0, hentak: 0, hentak_tiap_scene: false, kurva: "halus" }, kanvas: true, fokus: 1.3 },
  // Papan kelas: geser ke bagian papan berikutnya.
  "papan-biru": { transisi: "dorong", transisi_ms: 520, kamera: { jarak: 0.04, drift: 8, arah_drift: "mendatar", goyang: 0, getar: 0, hentak: 0, hentak_tiap_scene: false, kurva: "halus" }, kanvas: true, fokus: 1.25 },
  // Buku catatan: halaman diusap, kertas sedikit miring bergoyang.
  "doodle-sketsa": { transisi: "usap", transisi_ms: 420, kamera: { jarak: 0.04, drift: 6, arah_drift: "bebas", goyang: 0.6, getar: 0, hentak: 0.03, hentak_tiap_scene: false, kurva: "halus" }, kanvas: true, fokus: 1.25 },
  // Produk digital: push seperti navigasi aplikasi, gerak bersih tanpa melayang.
  "ui-animasi": { transisi: "dorong", transisi_ms: 380, kamera: { jarak: 0.05, drift: 0, arah_drift: "bebas", goyang: 0, getar: 0, hentak: 0, hentak_tiap_scene: false, kurva: "halus" }, kanvas: false, fokus: 1.3 },
  // Panel komik: potong keras, setiap panel dihentak.
  stickman: { transisi: "potong", transisi_ms: 0, kamera: { jarak: 0.06, drift: 0, arah_drift: "bebas", goyang: 0, getar: 0, hentak: 0.07, hentak_tiap_scene: true, kurva: "pegas" }, kanvas: false, fokus: 1.3 },
  // Editorial / dokumenter: usap halaman majalah, dorong Ken Burns tenang.
  editorial: { transisi: "usap", transisi_ms: 420, kamera: { jarak: 0.05, drift: 0, arah_drift: "bebas", goyang: 0, getar: 0, hentak: 0, hentak_tiap_scene: false, kurva: "halus" }, kanvas: false, fokus: 1.25 },
};

export const gerakDari = (id: TemaId): GerakTema => GERAK[id];

/** Skala kamera tidak boleh lebih dari ini supaya konten tidak keluar safe zone. */
export const SKALA_KAMERA_MAKS = 1.08;

const jepit = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const halus = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const keluarKubik = (t: number) => 1 - Math.pow(1 - t, 3);
/** Pegas teredam yang sedikit melewati target lalu kembali. */
const pegas = (t: number) => (t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(9 * t));
const kurvaDari = (k: KurvaKamera) => (k === "linear" ? (t: number) => t : k === "pegas" ? pegas : halus);

/** Fase acak deterministik dari teks (id scene). */
export const faseDari = (seed: string) => {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
};

export type Kamera = { skala: number; x: number; y: number; rotasi: number };

/**
 * Posisi kamera pada frame lokal sebuah scene.
 * - shot dekat: dorong masuk pelan (1 → 1+jarak), fokus ke detail.
 * - shot lebar: tarik keluar (1+jarak → 1), membuka konteks.
 * - shot sedang / tanpa shot: sedikit lebih dekat dan hanya melayang.
 * Ditambah hentakan awal, drift, goyang, dan getar sesuai gaya.
 */
export const kameraPada = (o: {
  gerak: GerakTema;
  shot?: ShotId;
  efek?: EfekKameraId;
  hook: boolean;
  frame: number;
  durasi: number;
  fps: number;
  /** Faktor skala rasio (sisi pendek / 1080). */
  s: number;
  seed: string;
}): Kamera => {
  const k = o.gerak.kamera;
  const t = jepit(o.frame / Math.max(1, o.durasi));
  const e = kurvaDari(k.kurva)(t);
  let skala = 1 + k.jarak * 0.3;
  if (o.efek === "dorong-masuk") skala = 1 + Math.max(0.06, k.jarak * 1.4) * e;
  else if (o.efek === "tarik-keluar") skala = 1 + Math.max(0.06, k.jarak * 1.4) * (1 - e);
  else if (o.efek === "fokus-kilat") skala = 1 + 0.075 * keluarKubik(jepit(t * 2.4));
  else if (o.shot === "dekat") skala = 1 + k.jarak * e;
  else if (o.shot === "lebar") skala = 1 + k.jarak * (1 - e);

  if (o.efek === "fokus-kilat" || (k.hentak > 0 && (o.hook || k.hentak_tiap_scene))) {
    const th = jepit(o.frame / Math.max(1, o.fps * 0.35));
    const hentak = o.efek === "fokus-kilat" ? Math.max(0.06, k.hentak) : k.hentak;
    skala += hentak * (1 - keluarKubik(th));
  }

  const fase = faseDari(o.seed) * Math.PI * 2;
  const detik = o.frame / o.fps;
  const gelombang = Math.sin(detik * 0.9 + fase);
  const gelombang2 = Math.sin(detik * 0.7 + fase * 1.7);
  let x = 0;
  let y = 0;
  if (k.drift > 0) {
    const d = k.drift * o.s;
    if (k.arah_drift === "mendatar") x = d * gelombang;
    else if (k.arah_drift === "menegak") y = d * gelombang;
    else (x = d * gelombang), (y = d * 0.7 * gelombang2);
  }
  const getarPx = o.efek === "tegang" ? Math.max(k.getar, 2.8) : k.getar;
  if (getarPx > 0) {
    const g = getarPx * o.s;
    x += g * (Math.sin(detik * 23 + fase) * 0.6 + Math.sin(detik * 37 + fase * 3) * 0.4);
    y += g * (Math.sin(detik * 29 + fase * 2) * 0.6 + Math.sin(detik * 41 + fase) * 0.4);
  }
  const rotasi = k.goyang > 0 ? k.goyang * Math.sin(detik * 0.8 + fase * 2.3) : 0;
  return { skala: Math.min(SKALA_KAMERA_MAKS, skala), x, y, rotasi };
};

export type GayaTransisi = {
  opacity?: number;
  transform?: string;
  clipPath?: string;
  filter?: string;
};

/**
 * Gaya lapisan scene selama transisi. `t` 0..1 adalah kemajuan transisi;
 * "masuk" = scene baru (di atas), "keluar" = scene lama (di bawah).
 * `frame` dipakai untuk efek bertangga seperti glitch.
 */
export const gayaTransisi = (jenis: TransisiId, fase: "masuk" | "keluar", t: number, o: { width: number; height: number; s: number; frame: number }): GayaTransisi => {
  const p = jepit(t);
  const e = halus(p);
  const masuk = fase === "masuk";
  switch (jenis) {
    case "potong":
      return {};
    case "silang":
      return { opacity: masuk ? p : 1 - p };
    case "dorong":
      return { transform: `translateX(${masuk ? (1 - e) * o.width : -e * o.width * 0.35}px)`, ...(masuk ? {} : { opacity: 1 - e * 0.6 }) };
    case "gulir":
      return { transform: `translateY(${masuk ? (1 - e) * o.height : -e * o.height * 0.4}px)`, ...(masuk ? {} : { opacity: 1 - e }) };
    case "zoom":
      return masuk
        ? { opacity: e, transform: `scale(${0.82 + 0.18 * e})` }
        : { opacity: 1 - e, transform: `scale(${1 + 0.35 * e})`, filter: `blur(${(e * 6 * o.s).toFixed(2)}px)` };
    case "iris":
      return masuk ? { clipPath: `circle(${(e * 75).toFixed(2)}% at 50% 50%)` } : {};
    case "usap":
      return masuk ? { clipPath: `inset(0 ${((1 - e) * 100).toFixed(2)}% 0 0)` } : { opacity: 1 - p * 0.3 };
    case "hapus":
      // Kapur dihapus: konten lama tersapu kabur ke kiri, konten baru ditulis setelahnya.
      return masuk
        ? { opacity: jepit((p - 0.45) / 0.55) }
        : { opacity: 1 - e, transform: `translateX(${-e * 60 * o.s}px)`, filter: `blur(${(e * 10 * o.s).toFixed(2)}px)` };
    case "glitch": {
      const kedip = Math.floor(o.frame / 2) % 2 === 0;
      const geser = (kedip ? 1 : -1) * 18 * o.s * (1 - Math.abs(p - 0.5) * 2);
      if (masuk) return p < 0.5 ? { opacity: kedip ? 0.35 : 0, transform: `translateX(${geser}px)` } : { opacity: 1, transform: `translateX(${p < 0.8 ? geser * 0.4 : 0}px)` };
      return p < 0.5 ? { opacity: kedip ? 1 : 0.5, transform: `translateX(${-geser}px) skewX(${kedip ? 4 : -4}deg)`, filter: "saturate(2.2) hue-rotate(25deg)" } : { opacity: 0 };
    }
  }
};

/** Transisi aktif: override scene bila ada, lalu bible, atau bawaan gaya jika "gaya". */
export const transisiAktif = (pilihan: TransisiId | "gaya", tema: TemaId, override?: TransisiId): { jenis: TransisiId; ms: number } => {
  const efektif = override ?? pilihan;
  const g = GERAK[tema];
  if (efektif === "gaya") return { jenis: g.transisi, ms: g.transisi_ms };
  if (efektif === "potong") return { jenis: "potong", ms: 0 };
  return { jenis: efektif, ms: g.transisi_ms > 0 ? g.transisi_ms : 350 };
};
