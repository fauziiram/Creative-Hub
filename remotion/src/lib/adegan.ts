import { useCurrentFrame, useVideoConfig } from "remotion";
import { msKeFrame, type Kata, type Scene, type WaktuScene } from "@creative-hub/core";

/**
 * Pembantu waktu untuk template: semua frame di sini lokal terhadap awal scene.
 */
export const useAdegan = (waktu: WaktuScene, kata: Kata[]) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  /** Frame lokal saat kata ke-i mulai diucapkan. */
  const fKata = (i: number) => msKeFrame(kata[i].mulai_ms, fps) - waktu.mulai_frame;
  return { frame, fps, fKata };
};

/** Frame saat target dimunculkan lewat ketukan, atau undefined jika tidak diatur. */
export const frameMunculkan = (scene: Scene, target: string, fKata: (i: number) => number) => {
  const k = scene.ketukan.find((x) => x.aksi === "munculkan" && x.target === target);
  return k ? fKata(k.pada_kata) : undefined;
};

/** Target sorot yang aktif sekarang: ketukan sorot terakhir yang sudah lewat. */
export const sorotAktif = (scene: Scene, frame: number, fKata: (i: number) => number) => {
  let aktif: { target: string; mulai: number } | null = null;
  for (const k of scene.ketukan) {
    if (k.aksi !== "sorot") continue;
    const mulai = fKata(k.pada_kata);
    if (frame >= mulai && (!aktif || mulai >= aktif.mulai)) aktif = { target: k.target, mulai };
  }
  return aktif;
};

/** Mengembalikan coretan ("lingkari" atau "coret") yang sudah aktif pada target, beserta progres 0..1. */
export const coretanTarget = (
  scene: Scene,
  target: string,
  frame: number,
  fKata: (i: number) => number,
  durasiFrame = 14,
): { aksi: "lingkari" | "coret"; progres: number } | null => {
  let terakhir: { aksi: "lingkari" | "coret"; mulai: number } | null = null;
  for (const k of scene.ketukan) {
    if ((k.aksi !== "lingkari" && k.aksi !== "coret") || k.target !== target) continue;
    const mulai = fKata(k.pada_kata);
    if (frame >= mulai && (!terakhir || mulai >= terakhir.mulai)) {
      terakhir = { aksi: k.aksi, mulai };
    }
  }
  if (!terakhir) return null;
  return {
    aksi: terakhir.aksi,
    progres: Math.max(0, Math.min(1, (frame - terakhir.mulai) / Math.max(1, durasiFrame))),
  };
};

/** Kemajuan gambar garis 0..1 yang dimulai di `mulaiFrame` selama `durasiFrame`. */
export const progresTulis = (frame: number, mulaiFrame: number, durasiFrame = 14) =>
  Math.max(0, Math.min(1, (frame - mulaiFrame) / Math.max(1, durasiFrame)));
