import type { Kata, Transkrip } from "../schema";
import { kemiripan, potongan } from "./normalisasi";

/** Satu kata hasil Whisper (sudah digabung dari token). */
export type KataWhisper = { teks: string; mulai_ms: number; selesai_ms: number };

export type LaporanSelaras = {
  /** Porsi kata naskah yang terdengar di rekaman (kemiripan ≥ 0,75). */
  skor: number;
  jumlah_kata: number;
  /** Terdengar mirip tapi tidak sama: periksa ejaan atau salah ucap. */
  mirip: { i: number; naskah: string; terdengar: string; cocok: number }[];
  /** Tidak terdengar sama sekali; waktunya diinterpolasi. */
  interpolasi: { i: number; naskah: string }[];
  /** Terdengar di rekaman tapi tidak ada di naskah (improvisasi, ulang). */
  tambahan: { teks: string; mulai_ms: number }[];
  kalimat: { i: number; skor: number; mulai_ms: number; selesai_ms: number }[];
};

/** Batas kemiripan potongan agar waktunya dipakai. */
const BATAS_WAKTU = 0.5;
/** Batas kemiripan kata agar dihitung "terdengar" di skor. */
const BATAS_SKOR = 0.75;

type Pot = { teks: string; kata: number };
type Pasangan = { n: number[]; w: number[]; sim: number };

/**
 * Penyelarasan global (gaya Needleman–Wunsch) antara potongan naskah dan
 * potongan Whisper. Selain cocok, hapus, dan sisip, ada langkah gabung 2:1 dan
 * 1:2 untuk istilah yang dipecah atau disambung ("event loop" ↔ "eventloop").
 */
const sejajarkan = (N: Pot[], W: Pot[]): Pasangan[] => {
  const n = N.length;
  const m = W.length;
  const lebar = m + 1;
  const biaya = new Float64Array((n + 1) * lebar);
  const langkah = new Uint8Array((n + 1) * lebar);
  const simDi = new Float64Array((n + 1) * lebar);
  const GAP = 1;
  const id = (i: number, j: number) => i * lebar + j;
  for (let i = 1; i <= n; i++) {
    biaya[id(i, 0)] = i * GAP;
    langkah[id(i, 0)] = 1;
  }
  for (let j = 1; j <= m; j++) {
    biaya[id(0, j)] = j * GAP;
    langkah[id(0, j)] = 2;
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sim = kemiripan(N[i - 1].teks, W[j - 1].teks);
      let terbaik = biaya[id(i - 1, j - 1)] + 2 * (1 - sim);
      let l = 0;
      let s = sim;
      const atas = biaya[id(i - 1, j)] + GAP;
      if (atas < terbaik) [terbaik, l, s] = [atas, 1, 0];
      const kiri = biaya[id(i, j - 1)] + GAP;
      if (kiri < terbaik) [terbaik, l, s] = [kiri, 2, 0];
      if (i >= 2) {
        const sg = kemiripan(N[i - 2].teks + N[i - 1].teks, W[j - 1].teks);
        const c = biaya[id(i - 2, j - 1)] + 2 * (1 - sg) + 0.5;
        if (sg >= 0.85 && c < terbaik) [terbaik, l, s] = [c, 3, sg];
      }
      if (j >= 2) {
        const sg = kemiripan(N[i - 1].teks, W[j - 2].teks + W[j - 1].teks);
        const c = biaya[id(i - 1, j - 2)] + 2 * (1 - sg) + 0.5;
        if (sg >= 0.85 && c < terbaik) [terbaik, l, s] = [c, 4, sg];
      }
      biaya[id(i, j)] = terbaik;
      langkah[id(i, j)] = l;
      simDi[id(i, j)] = s;
    }
  }

  const hasil: Pasangan[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const l = langkah[id(i, j)];
    const s = simDi[id(i, j)];
    if (l === 0) {
      hasil.push({ n: [i - 1], w: [j - 1], sim: s });
      i--;
      j--;
    } else if (l === 1) {
      hasil.push({ n: [i - 1], w: [], sim: 0 });
      i--;
    } else if (l === 2) {
      hasil.push({ n: [], w: [j - 1], sim: 0 });
      j--;
    } else if (l === 3) {
      hasil.push({ n: [i - 2, i - 1], w: [j - 1], sim: s });
      i -= 2;
      j--;
    } else {
      hasil.push({ n: [i - 1], w: [j - 2, j - 1], sim: s });
      i--;
      j -= 2;
    }
  }
  return hasil.reverse();
};

const panjangHuruf = (t: string) => Math.max(1, t.replace(/[^\p{L}\p{N}]/gu, "").length);

/**
 * Menyelaraskan naskah terkunci dengan kata hasil Whisper. Teks kata selalu
 * dari naskah; waktunya dari rekaman. Kata yang tidak terdengar diberi waktu
 * interpolasi di antara tetangganya dan ditandai.
 */
export const selaraskan = (o: {
  kalimat: string[];
  whisper: KataWhisper[];
  audio: { berkas: string | null; durasi_ms: number };
  /** Kecepatan bicara cadangan untuk kata di awal/akhir yang tidak terdengar. */
  kpd?: number;
}): { transkrip: Transkrip; laporan: LaporanSelaras } => {
  // Kata naskah dengan nomor kalimatnya.
  const kataNaskah: { teks: string; kalimat: number }[] = [];
  const kalimat: Transkrip["kalimat"] = [];
  o.kalimat.forEach((k, ki) => {
    const mulai = kataNaskah.length;
    for (const t of k.trim().split(/\s+/).filter(Boolean)) kataNaskah.push({ teks: t, kalimat: ki });
    kalimat.push({ i: ki, kata_mulai: mulai, kata_selesai: kataNaskah.length - 1 });
  });

  const N: Pot[] = kataNaskah.flatMap((k, i) => potongan(k.teks).map((teks) => ({ teks, kata: i })));
  const W: Pot[] = o.whisper.flatMap((k, i) => potongan(k.teks).map((teks) => ({ teks, kata: i })));
  const pasangan = sejajarkan(N, W);

  // Kumpulkan per kata naskah: kata Whisper yang dipakai dan kemiripan tertimbang.
  const dipakai = kataNaskah.map(() => new Set<number>());
  const bobotSim = kataNaskah.map(() => ({ jumlah: 0, bobot: 0 }));
  const terpakaiWhisper = new Set<number>();
  for (const p of pasangan) {
    for (const ni of p.n) {
      const kn = N[ni].kata;
      const b = N[ni].teks.length;
      bobotSim[kn].jumlah += p.sim * b;
      bobotSim[kn].bobot += b;
      if (p.sim >= BATAS_WAKTU) for (const wi of p.w) dipakai[kn].add(W[wi].kata);
    }
    if (p.sim >= BATAS_WAKTU) for (const wi of p.w) terpakaiWhisper.add(W[wi].kata);
  }

  // Satu kata Whisper bisa dipakai beberapa kata naskah: bagi waktunya menurut panjang huruf.
  const pemakai = new Map<number, number[]>();
  dipakai.forEach((s, kn) => s.forEach((wi) => pemakai.set(wi, [...(pemakai.get(wi) ?? []), kn])));
  const potong = (wi: number, kn: number) => {
    const w = o.whisper[wi];
    const daftar = pemakai.get(wi)!;
    if (daftar.length === 1) return { mulai: w.mulai_ms, selesai: w.selesai_ms };
    const total = daftar.reduce((a, k) => a + panjangHuruf(kataNaskah[k].teks), 0);
    let awal = 0;
    for (const k of daftar) {
      const porsi = panjangHuruf(kataNaskah[k].teks) / total;
      if (k === kn) return { mulai: w.mulai_ms + (w.selesai_ms - w.mulai_ms) * awal, selesai: w.mulai_ms + (w.selesai_ms - w.mulai_ms) * (awal + porsi) };
      awal += porsi;
    }
    return { mulai: w.mulai_ms, selesai: w.selesai_ms };
  };

  const waktu: ({ mulai: number; selesai: number } | null)[] = dipakai.map((s, kn) => {
    if (!s.size) return null;
    const bagian = [...s].map((wi) => potong(wi, kn));
    return { mulai: Math.min(...bagian.map((b) => b.mulai)), selesai: Math.max(...bagian.map((b) => b.selesai)) };
  });

  // Jaga urutan: waktu kata tidak boleh mundur.
  let batas = 0;
  waktu.forEach((w, i) => {
    if (!w) return;
    if (w.mulai < batas) {
      // Kemungkinan salah pasang yang melompat mundur: buang, biar diinterpolasi.
      if (w.selesai <= batas) {
        waktu[i] = null;
        return;
      }
      w.mulai = batas;
    }
    batas = w.selesai;
  });

  // Interpolasi kata tanpa waktu di antara tetangga yang punya waktu.
  const msPerHuruf = 1000 / (o.kpd ?? 2.5) / 5.5;
  let i = 0;
  while (i < waktu.length) {
    if (waktu[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < waktu.length && !waktu[j]) j++;
    const huruf = kataNaskah.slice(i, j).map((k) => panjangHuruf(k.teks));
    const totalHuruf = huruf.reduce((a, b) => a + b, 0);
    const kiri = i > 0 ? waktu[i - 1]!.selesai : null;
    const kanan = j < waktu.length ? waktu[j]!.mulai : null;
    let mulai: number;
    let rentang: number;
    if (kiri !== null && kanan !== null) {
      mulai = kiri;
      rentang = Math.max(kanan - kiri, 0);
    } else if (kiri !== null) {
      rentang = Math.min(totalHuruf * msPerHuruf, Math.max(o.audio.durasi_ms - kiri, 0));
      mulai = kiri;
    } else {
      rentang = Math.min(totalHuruf * msPerHuruf, kanan ?? o.audio.durasi_ms);
      mulai = Math.max((kanan ?? rentang) - rentang, 0);
    }
    let t = mulai;
    for (let k = i; k < j; k++) {
      const d = (rentang * huruf[k - i]) / Math.max(totalHuruf, 1);
      waktu[k] = { mulai: t, selesai: t + d };
      t += d;
    }
    i = j;
  }

  const kata: Kata[] = kataNaskah.map((k, idx) => {
    const w = waktu[idx]!;
    const b = bobotSim[idx];
    const cocok = b.bobot ? b.jumlah / b.bobot : 0;
    return {
      i: idx,
      teks: k.teks,
      mulai_ms: Math.round(w.mulai),
      selesai_ms: Math.round(Math.max(w.selesai, w.mulai + 1)),
      interpolasi: dipakai[idx].size === 0,
      cocok: Math.round(cocok * 100) / 100,
    };
  });

  const terdengar = (k: Kata) => !k.interpolasi && (k.cocok ?? 0) >= BATAS_SKOR;
  const laporan: LaporanSelaras = {
    skor: kata.filter(terdengar).length / Math.max(kata.length, 1),
    jumlah_kata: kata.length,
    mirip: kata
      .filter((k) => !k.interpolasi && (k.cocok ?? 0) < 1)
      .map((k) => ({ i: k.i, naskah: k.teks, terdengar: [...dipakai[k.i]].map((wi) => o.whisper[wi].teks).join(" "), cocok: k.cocok ?? 0 })),
    interpolasi: kata.filter((k) => k.interpolasi).map((k) => ({ i: k.i, naskah: k.teks })),
    tambahan: o.whisper.filter((_, wi) => !terpakaiWhisper.has(wi) && potongan(o.whisper[wi].teks).length > 0).map((w) => ({ teks: w.teks, mulai_ms: w.mulai_ms })),
    kalimat: kalimat.map((kl) => {
      const isi = kata.slice(kl.kata_mulai, kl.kata_selesai + 1);
      return { i: kl.i, skor: isi.filter(terdengar).length / isi.length, mulai_ms: isi[0].mulai_ms, selesai_ms: isi[isi.length - 1].selesai_ms };
    }),
  };

  return {
    transkrip: { audio: o.audio, perkiraan: false, kata, kalimat },
    laporan,
  };
};

/** Format laporan penyelarasan untuk CLI. */
export const formatLaporanSelaras = (l: LaporanSelaras, batas = 0.8) => {
  const baris = [`Kecocokan naskah dan rekaman: ${(l.skor * 100).toFixed(1)}% dari ${l.jumlah_kata} kata${l.skor < batas ? ` (di bawah ${batas * 100}%, ditolak)` : ""}`];
  if (l.mirip.length) baris.push(`Terdengar mirip (${l.mirip.length}): ` + l.mirip.slice(0, 20).map((m) => `${m.naskah} ← "${m.terdengar}"`).join(", "));
  if (l.interpolasi.length) baris.push(`Tidak terdengar, waktu diinterpolasi (${l.interpolasi.length}): ` + l.interpolasi.slice(0, 20).map((m) => m.naskah).join(", "));
  if (l.tambahan.length) baris.push(`Di rekaman tapi tidak di naskah (${l.tambahan.length}): ` + l.tambahan.slice(0, 20).map((m) => m.teks).join(", "));
  const lemah = l.kalimat.filter((k) => k.skor < batas);
  if (lemah.length) baris.push(`Kalimat yang lemah: ${lemah.map((k) => `#${k.i} (${Math.round(k.skor * 100)}%)`).join(", ")}`);
  return baris.join("\n");
};

/** Menyusun draf naskah Markdown dari kata berwaktu hasil Whisper (PRD F26). */
export const drafNaskahDariKata = (
  kata: KataWhisper[],
  o: { jedaKalimatMs?: number; jedaBagianMs?: number; maksKataKalimat?: number; versi?: number } = {},
): { kalimat: string[]; md: string } => {
  const bersih = kata.filter((k) => k.teks.trim().length > 0);
  if (!bersih.length) throw new Error("Transkrip Whisper kosong; tidak ada kata yang dikenali.");
  const jedaKalimat = o.jedaKalimatMs ?? 550;
  const jedaBagian = o.jedaBagianMs ?? 1200;
  const maksKata = o.maksKataKalimat ?? 15;

  const kalimat: string[] = [];
  const batasBagian: number[] = [0];
  let sekarang: string[] = [];
  let kalimatDiBagian = 0;

  const tutupKalimat = () => {
    if (!sekarang.length) return;
    let teks = sekarang.join(" ").trim();
    teks = teks[0].toUpperCase() + teks.slice(1);
    if (!/[.!?]$/.test(teks)) teks += ".";
    kalimat.push(teks);
    sekarang = [];
    kalimatDiBagian++;
  };

  for (let i = 0; i < bersih.length; i++) {
    const k = bersih[i];
    const t = k.teks.trim();
    if (i > 0 && sekarang.length === 0) {
      const jeda = k.mulai_ms - bersih[i - 1].selesai_ms;
      if (jeda >= jedaBagian || kalimatDiBagian >= 4) {
        batasBagian.push(kalimat.length);
        kalimatDiBagian = 0;
      }
    }
    sekarang.push(t);
    const akhirTanda = /[.!?]$/.test(t);
    const berikut = bersih[i + 1];
    const jedaBerikut = berikut ? berikut.mulai_ms - k.selesai_ms : 0;
    if (akhirTanda || jedaBerikut >= jedaKalimat || sekarang.length >= maksKata || !berikut) {
      tutupKalimat();
    }
  }

  const bagian: { judul: string; teks: string }[] = [];
  for (let bi = 0; bi < batasBagian.length; bi++) {
    const dari = batasBagian[bi];
    const sampai = bi + 1 < batasBagian.length ? batasBagian[bi + 1] : kalimat.length;
    const isi = kalimat.slice(dari, sampai);
    if (!isi.length) continue;
    const judul = bi === 0 ? "Pembuka" : bi === batasBagian.length - 1 && batasBagian.length > 2 ? "Penutup" : `Bagian ${bi + 1}`;
    bagian.push({ judul, teks: isi.join(" ") });
  }

  const versi = o.versi ?? 1;
  const md = `---\nversi: ${versi}\nterkunci: false\n---\n` + bagian.map((b) => `\n## ${b.judul}\n${b.teks}\n`).join("");
  return { kalimat, md };
};
