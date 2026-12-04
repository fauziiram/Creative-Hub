/**
 * Normalisasi teks untuk menyelaraskan naskah dengan hasil Whisper.
 * Kedua sisi melewati fungsi yang sama, jadi "3" dan "tiga" sama-sama menjadi
 * "tiga", dan "redis-cli" menjadi dua potongan "redis" "cli".
 */

const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];

/** Angka bulat ke kata Bahasa Indonesia ("2026" → "dua ribu dua puluh enam"). */
export const terbilang = (n: number): string => {
  if (!Number.isFinite(n) || n < 0) return String(n);
  if (n === 0) return "nol";
  const t = (x: number): string => {
    if (x < 12) return SATUAN[x];
    if (x < 20) return `${SATUAN[x - 10]} belas`;
    if (x < 100) return `${SATUAN[Math.floor(x / 10)]} puluh ${t(x % 10)}`;
    if (x < 200) return `seratus ${t(x - 100)}`;
    if (x < 1000) return `${SATUAN[Math.floor(x / 100)]} ratus ${t(x % 100)}`;
    if (x < 2000) return `seribu ${t(x - 1000)}`;
    if (x < 1e6) return `${t(Math.floor(x / 1000))} ribu ${t(x % 1000)}`;
    if (x < 1e9) return `${t(Math.floor(x / 1e6))} juta ${t(x % 1e6)}`;
    if (x < 1e12) return `${t(Math.floor(x / 1e9))} miliar ${t(x % 1e9)}`;
    return `${t(Math.floor(x / 1e12))} triliun ${t(x % 1e12)}`;
  };
  return t(Math.floor(n)).replace(/\s+/g, " ").trim();
};

/** Simbol yang diucapkan sebagai kata. */
const SIMBOL: [RegExp, string][] = [
  [/%/g, " persen "],
  [/&/g, " dan "],
  [/\+/g, " plus "],
  [/@/g, " at "],
  [/=/g, " sama dengan "],
];

/**
 * Satu kata (atau token Whisper) menjadi potongan ternormalisasi:
 * huruf kecil, tanpa diakritik dan tanda baca, angka dieja.
 * Kata yang hanya berisi tanda baca menghasilkan daftar kosong.
 */
export const potongan = (kata: string): string[] => {
  let s = kata.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  for (const [re, ganti] of SIMBOL) s = s.replace(re, ganti);
  s = s.replace(/\d+/g, (d) => ` ${terbilang(Number(d))} `);
  return s.split(/[^\p{L}]+/u).filter(Boolean);
};

/** Kunci bunyi kasar untuk salah dengar yang umum (thread/tred, cache/kes). */
export const kunciBunyi = (s: string) =>
  s
    .replace(/ph/g, "f")
    .replace(/th/g, "t")
    .replace(/sh|sy/g, "s")
    .replace(/ck|q|c/g, "k")
    .replace(/x/g, "ks")
    .replace(/v/g, "f")
    .replace(/y/g, "i")
    .replace(/w/g, "u")
    .replace(/(.)\1+/g, "$1")
    .replace(/(?<=.)e$/, "");

const levenshtein = (a: string, b: string) => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const kini = [i];
    for (let j = 1; j <= b.length; j++) {
      kini[j] = Math.min(prev[j] + 1, kini[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = kini;
  }
  return prev[b.length];
};

/** Kemiripan 0..1 dua potongan, memakai ejaan dan kunci bunyi. */
export const kemiripan = (a: string, b: string) => {
  if (a === b) return 1;
  const rasio = (x: string, y: string) => 1 - levenshtein(x, y) / Math.max(x.length, y.length, 1);
  return Math.max(rasio(a, b), rasio(kunciBunyi(a), kunciBunyi(b)) * 0.95);
};
