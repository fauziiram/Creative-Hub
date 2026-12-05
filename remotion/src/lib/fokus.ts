import type React from "react";
import { BINGKAI_DIAM, bingkaiFokus, lintasKamera, type Bingkai, type Ketukan, type Kotak, type TitikKamera } from "@creative-hub/core";

/** Lama kamera berpindah ke titik baru (detik). */
export const DETIK_PINDAH_KAMERA = 0.6;

/**
 * Titik kamera dari ketukan sebuah scene: sorot/lingkari/coret mendekat ke
 * elemennya, munculkan kembali ke bingkai dasar supaya elemen baru terlihat.
 * Kamera mulai bergerak sedikit sebelum kata diucapkan.
 */
export const titikKetukan = (o: {
  ketukan: Ketukan[];
  fKata: (i: number) => number;
  area: Kotak;
  rect: (target: string) => Kotak | null;
  fokus: number;
  dasar?: Bingkai;
  /** Frame awal titik dasar. */
  mulai?: number;
  /** Bingkai fokus kustom (kanvas memakai skala minimum dari bingkai dasar). */
  bingkai?: (rect: Kotak) => Bingkai;
}): TitikKamera[] => {
  const dasar = o.dasar ?? BINGKAI_DIAM;
  const titik: TitikKamera[] = [{ frame: o.mulai ?? 0, bingkai: dasar }];
  const urut = [...o.ketukan].sort((a, b) => a.pada_kata - b.pada_kata);
  let sedangFokus = false;
  for (const k of urut) {
    const f = o.fKata(k.pada_kata);
    if (k.aksi === "munculkan") {
      if (sedangFokus) titik.push({ frame: f - 4, bingkai: dasar });
      sedangFokus = false;
    } else if (k.aksi === "sorot" || k.aksi === "lingkari" || k.aksi === "coret") {
      const r = o.rect(k.target);
      if (!r) continue;
      titik.push({ frame: f - 3, bingkai: o.bingkai ? o.bingkai(r) : bingkaiFokus(r, o.area, o.fokus) });
      sedangFokus = true;
    }
  }
  return titik;
};

/** Kamera fokus pada frame ini. */
export const kameraKetukan = (frame: number, fps: number, ...args: Parameters<typeof titikKetukan>) =>
  lintasKamera(titikKetukan(...args), frame, fps * DETIK_PINDAH_KAMERA);

/**
 * Lapisan yang ikut kamera dipudarkan di area heading, supaya elemen yang
 * terdorong zoom tidak menabrak heading (heading sendiri tidak ikut kamera).
 */
export const maskerHeading = (ruangHeading: number): React.CSSProperties => {
  const g = `linear-gradient(to bottom, transparent ${ruangHeading * 0.8}px, black ${ruangHeading * 1.05}px)`;
  return { maskImage: g, WebkitMaskImage: g };
};

/** Gaya CSS sebuah bingkai, dengan transform-origin di pusat area (koordinat lokal elemen). */
export const gayaBingkai = (b: Bingkai, area: Kotak): React.CSSProperties => ({
  transformOrigin: `${area.x + area.lebar / 2}px ${area.y + area.tinggi / 2}px`,
  transform: `translate(${b.x}px, ${b.y}px) scale(${b.skala})`,
});
