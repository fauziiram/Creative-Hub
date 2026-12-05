import type { KarakterId } from "@creative-hub/core";
import { ginjal } from "./ginjal";
import { kursor } from "./kursor";
import { stickman } from "./stickman";
import type { DefinisiKarakter } from "./types";

/**
 * Daftar karakter. Menambah karakter baru:
 * 1. buat folder characters/<id>/ dengan komponen dan definisinya,
 * 2. tambahkan metadatanya di library/index.ts (KARAKTER),
 * 3. tambahkan satu baris di sini.
 * TypeScript menolak jika id di library tidak punya komponen.
 */
export const REGISTRI_KARAKTER: Record<KarakterId, DefinisiKarakter> = {
  kursor,
  ginjal,
  stickman,
};
