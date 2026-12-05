import type { Kata } from "../schema";

export type HalamanCaption = {
  mulai_ms: number;
  selesai_ms: number;
  /** Indeks kata per baris. */
  baris: number[][];
};

/** Bagi kata ke baris secara greedy dengan batas karakter per baris. */
export const bagiBaris = (indeks: number[], kata: Kata[], maksKarakter: number): number[][] => {
  const baris: number[][] = [];
  let sekarang: number[] = [];
  let panjang = 0;
  for (const i of indeks) {
    const p = kata[i].teks.length;
    const tambah = sekarang.length === 0 ? p : panjang + 1 + p;
    if (sekarang.length > 0 && tambah > maksKarakter) {
      baris.push(sekarang);
      sekarang = [i];
      panjang = p;
    } else {
      sekarang.push(i);
      panjang = tambah;
    }
  }
  if (sekarang.length) baris.push(sekarang);
  return baris;
};

/**
 * Kelompokkan kata menjadi halaman caption (PRD §15.7):
 * halaman baru pada jeda panjang, pada batas scene, atau saat tidak muat
 * dalam batas baris. Halaman berganti tepat pada kata pertama halaman berikutnya.
 */
export const buatHalamanCaption = (opsi: {
  kata: Kata[];
  awalScene: Set<number>;
  maksKarakter: number;
  maksBaris: number;
  jedaMs: number;
  akhirMs: number;
}): HalamanCaption[] => {
  const { kata, awalScene, maksKarakter, maksBaris, jedaMs, akhirMs } = opsi;
  const kelompok: number[][] = [];
  /** Alasan pemutusan sebelum setiap kelompok: "muat" = karena tidak muat. */
  const alasan: ("muat" | "lain")[] = [];
  let sekarang: number[] = [];
  let alasanSekarang: "muat" | "lain" = "lain";

  kata.forEach((k, i) => {
    if (sekarang.length > 0) {
      const sebelum = kata[i - 1];
      const jeda = k.mulai_ms - sebelum.selesai_ms;
      const akhirKalimat = /[.!?]$/.test(sebelum.teks);
      const muat = bagiBaris([...sekarang, i], kata, maksKarakter).length <= maksBaris;
      if (awalScene.has(i) || jeda >= jedaMs || akhirKalimat || !muat) {
        kelompok.push(sekarang);
        alasan.push(alasanSekarang);
        sekarang = [];
        alasanSekarang = awalScene.has(i) || jeda >= jedaMs || akhirKalimat ? "lain" : "muat";
      }
    }
    sekarang.push(i);
  });
  if (sekarang.length) {
    kelompok.push(sekarang);
    alasan.push(alasanSekarang);
  }

  // Hindari halaman berisi satu kata setelah pemutusan karena tidak muat:
  // pindahkan kata terakhir halaman sebelumnya ke halaman itu.
  for (let g = 1; g < kelompok.length; g++) {
    if (kelompok[g].length === 1 && alasan[g] === "muat" && kelompok[g - 1].length >= 3) {
      kelompok[g].unshift(kelompok[g - 1].pop() as number);
    }
  }

  return kelompok.map((g, gi) => {
    const berikut = kelompok[gi + 1];
    const terakhir = kata[g[g.length - 1]];
    return {
      mulai_ms: kata[g[0]].mulai_ms,
      // Tetap tampil sampai halaman berikutnya, tapi jangan menggantung terlalu lama.
      selesai_ms: berikut
        ? Math.min(kata[berikut[0]].mulai_ms, terakhir.selesai_ms + 1200)
        : Math.min(akhirMs, terakhir.selesai_ms + 1200),
      baris: bagiBaris(g, kata, maksKarakter),
    };
  });
};

/** Format milidetik ke timestamp SRT (`HH:MM:SS,mmm`). */
export const formatWaktuSrt = (ms: number): string => {
  const bulat = Math.max(0, Math.round(ms));
  const jam = Math.floor(bulat / 3_600_000);
  const menit = Math.floor((bulat % 3_600_000) / 60_000);
  const detik = Math.floor((bulat % 60_000) / 1000);
  const mili = bulat % 1000;
  return `${String(jam).padStart(2, "0")}:${String(menit).padStart(2, "0")}:${String(detik).padStart(2, "0")},${String(mili).padStart(3, "0")}`;
};

/** Mengekspor halaman caption ke format SubRip (.srt) (PRD F21). */
export const buatSrt = (opsi: Parameters<typeof buatHalamanCaption>[0]): { srt: string; jumlah: number } => {
  const halaman = buatHalamanCaption(opsi);
  const blok = halaman.map((h, i) => {
    const selesai = Math.max(h.mulai_ms + 1, h.selesai_ms);
    const teks = h.baris.map((b) => b.map((idx) => opsi.kata[idx].teks).join(" ")).join("\n");
    return `${i + 1}\n${formatWaktuSrt(h.mulai_ms)} --> ${formatWaktuSrt(selesai)}\n${teks}`;
  });
  return { srt: blok.length ? blok.join("\n\n") + "\n" : "", jumlah: blok.length };
};
