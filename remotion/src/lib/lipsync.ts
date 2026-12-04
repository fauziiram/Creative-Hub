import { createContext, useContext } from "react";
import { visualizeAudio } from "@remotion/media-utils";
import type { Kata } from "@creative-hub/core";

type AudioData = Parameters<typeof visualizeAudio>[0]["audioData"];

export type DataLipsync = {
  kata: Kata[];
  /** Data audio narasi. Null jika belum ada audio (pakai lip-sync per kata). */
  audioData: AudioData | null;
};

export const LipsyncContext = createContext<DataLipsync>({ kata: [], audioData: null });
export const useDataLipsync = () => useContext(LipsyncContext);

/** Cari kata yang sedang diucapkan pada waktu ms (pencarian biner). */
export const kataAktif = (kata: Kata[], ms: number): number => {
  let lo = 0;
  let hi = kata.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (ms < kata[mid].mulai_ms) hi = mid - 1;
    else if (ms >= kata[mid].selesai_ms) lo = mid + 1;
    else return mid;
  }
  return -1;
};

const jumlahSuku = (teks: string) =>
  Math.max(1, (teks.toLowerCase().match(/[aiueo]+/g) ?? []).length);

/**
 * Cadangan lip-sync tanpa audio: mulut terbuka selama kata diucapkan,
 * dengan satu "ketukan" per perkiraan suku kata. Hasil 0..1.
 */
export const mulutDariKata = (kata: Kata[], ms: number): number => {
  const idx = kataAktif(kata, ms);
  if (idx < 0) return 0;
  const k = kata[idx];
  const p = (ms - k.mulai_ms) / (k.selesai_ms - k.mulai_ms);
  const suku = jumlahSuku(k.teks);
  const gelombang = Math.abs(Math.sin(Math.PI * p * suku));
  const tepi = Math.min(1, p * 6, (1 - p) * 6);
  return (0.25 + 0.75 * gelombang) * tepi;
};

/**
 * Lip-sync dari amplitudo audio (PRD §19.2). Dihaluskan dengan rata-rata
 * tiga frame supaya mulut tidak bergetar. Hasil 0..1.
 * Ambang dan penguatan perlu disetel ulang di tahap 2 dengan rekaman asli.
 */
export const mulutDariAudio = (audioData: AudioData, frame: number, fps: number): number => {
  const amplitudo = (f: number) => {
    if (f < 0) return 0;
    const nilai = visualizeAudio({ audioData, frame: f, fps, numberOfSamples: 16 });
    const rendah = nilai.slice(0, 8);
    return rendah.reduce((a, b) => a + b, 0) / rendah.length;
  };
  const rata = (amplitudo(frame - 1) + amplitudo(frame) + amplitudo(frame + 1)) / 3;
  const AMBANG = 0.02;
  const PENGUATAN = 6;
  return Math.min(1, Math.max(0, (rata - AMBANG) * PENGUATAN));
};
