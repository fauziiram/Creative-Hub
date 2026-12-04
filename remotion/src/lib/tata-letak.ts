import { useVideoConfig } from "remotion";
import { ATURAN } from "@creative-hub/core";
import { RASIO, type RasioId } from "@creative-hub/core";

/**
 * Ukuran turunan dari rasio aktif. Semua template memakai ini, bukan angka
 * absolut, supaya scene yang sama bisa dirender ke rasio lain (PRD §8.8 no. 1).
 */
export const useTataLetak = (rasio: RasioId) => {
  const { width, height } = useVideoConfig();
  const safe = RASIO[rasio].safe;
  /** Faktor skala relatif terhadap sisi pendek 1080 px. */
  const s = Math.min(width, height) / 1080;

  const ukuranCaption = Math.max(ATURAN.caption.ukuran_min_px, ATURAN.caption.ukuran_px) * s;
  const tinggiBarisCaption = ukuranCaption * 1.25;
  const tinggiAreaCaption = tinggiBarisCaption * ATURAN.caption.maks_baris + 40 * s;

  const safePx = {
    atas: safe.atas * height,
    bawah: safe.bawah * height,
    kiri: safe.kiri * width,
    kanan: safe.kanan * width,
  };

  // Area konten: di dalam safe zone dan di atas area caption.
  const konten = {
    x: safePx.kiri,
    y: safePx.atas,
    lebar: width - safePx.kiri - safePx.kanan,
    tinggi: height - safePx.atas - safePx.bawah - tinggiAreaCaption,
  };

  return {
    width,
    height,
    s,
    safePx,
    konten,
    caption: {
      ukuran: ukuranCaption,
      tinggiBaris: tinggiBarisCaption,
      tinggiArea: tinggiAreaCaption,
      maksKarakter: RASIO[rasio].caption_maks_karakter,
    },
  };
};

export type TataLetak = ReturnType<typeof useTataLetak>;
