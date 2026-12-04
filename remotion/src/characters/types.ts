import type React from "react";
import type { EkspresiId, KarakterId } from "@creative-hub/core";

/**
 * Kontrak karakter plug-in. Setiap karakter = satu folder berisi komponen SVG
 * murni (semua gerak dari props) dan satu definisi. Semua ekspresi digambar
 * di viewBox yang sama supaya bisa ditukar tanpa karakter melompat.
 */
export type KomponenKarakterProps = {
  ekspresi: EkspresiId;
  /** Bukaan mulut 0..1 (lip-sync). */
  mulut: number;
  /** Mata tertutup 0..1 (kedip). */
  kedip: number;
  /** Arah pandang -1..1. */
  lihat: { x: number; y: number };
  /** Warna dari tema. Karakter boleh mengabaikannya (warna tetap). */
  warna: { badan: string; badanGelap: string; layar: string };
  /** Id unik per instance untuk id SVG internal (gradien, clip). */
  uid: string;
};

export type DefinisiKarakter = {
  id: KarakterId;
  viewbox: { lebar: number; tinggi: number };
  Komponen: React.FC<KomponenKarakterProps>;
};
