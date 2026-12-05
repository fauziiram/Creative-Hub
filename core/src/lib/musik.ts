/**
 * Perhitungan volume musik latar dan ducking (PRD F27, §8.7-9).
 * Fungsi murni (dipakai Remotion saat pratinjau dan render).
 */
import { ATURAN } from "../config/aturan";
import type { Kata } from "../schema";

export type JendelaNarasi = { mulai_ms: number; selesai_ms: number };

export const dbKeGain = (db: number) => Math.pow(10, db / 20);

/** Menggabungkan waktu kata menjadi rentang narasi aktif agar volume musik tidak naik-turun di sela kata pendek. */
export const jendelaNarasi = (kata: Pick<Kata, "mulai_ms" | "selesai_ms">[], tahanMs: number = ATURAN.musik.tahan_ms): JendelaNarasi[] => {
  const hasil: JendelaNarasi[] = [];
  for (const k of kata) {
    const mulai = Math.max(0, k.mulai_ms - 120);
    const selesai = k.selesai_ms + 220;
    const terakhir = hasil[hasil.length - 1];
    if (terakhir && mulai - terakhir.selesai_ms <= tahanMs) {
      terakhir.selesai_ms = Math.max(terakhir.selesai_ms, selesai);
    } else {
      hasil.push({ mulai_ms: mulai, selesai_ms: selesai });
    }
  }
  return hasil;
};

/** Gain linear musik latar (0..1) pada waktu `ms` dengan ducking halus saat narasi aktif. */
export const volumeMusikPadaMs = (
  ms: number,
  o: {
    jendela: JendelaNarasi[];
    durasi_ms: number;
    volume_db: number;
    ducking_db: number;
    ramp_ms?: number;
    fade_akhir_ms?: number;
  },
): number => {
  const ramp = o.ramp_ms ?? ATURAN.musik.ramp_ms;
  const fade = o.fade_akhir_ms ?? ATURAN.musik.fade_akhir_ms;
  const gainDasar = dbKeGain(o.volume_db);
  const gainDuck = dbKeGain(o.volume_db - o.ducking_db);

  // Hitung faktor ducking 0 (tidak di-duck) .. 1 (di-duck penuh) dari jendela terdekat.
  let faktor = 0;
  for (const j of o.jendela) {
    if (ms >= j.mulai_ms && ms <= j.selesai_ms) {
      faktor = 1;
      break;
    }
    if (ms >= j.mulai_ms - ramp && ms < j.mulai_ms) {
      faktor = Math.max(faktor, (ms - (j.mulai_ms - ramp)) / Math.max(ramp, 1));
    } else if (ms > j.selesai_ms && ms <= j.selesai_ms + ramp) {
      faktor = Math.max(faktor, 1 - (ms - j.selesai_ms) / Math.max(ramp, 1));
    }
  }

  let gain = gainDasar + (gainDuck - gainDasar) * Math.max(0, Math.min(1, faktor));
  if (fade > 0 && o.durasi_ms > 0 && ms > o.durasi_ms - fade) {
    const sisa = Math.max(0, o.durasi_ms - ms) / fade;
    gain *= Math.max(0, Math.min(1, sisa));
  }
  return Math.max(0, Math.min(1, gain));
};

