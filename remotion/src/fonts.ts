import { loadFont } from "@remotion/fonts";
import { measureText } from "@remotion/layout-utils";
import fredoka600 from "@fontsource/fredoka/files/fredoka-latin-600-normal.woff2";
import fredoka700 from "@fontsource/fredoka/files/fredoka-latin-700-normal.woff2";
import nunito700 from "@fontsource/nunito/files/nunito-latin-700-normal.woff2";
import nunito800 from "@fontsource/nunito/files/nunito-latin-800-normal.woff2";
import nunito900 from "@fontsource/nunito/files/nunito-latin-900-normal.woff2";
import spaceGrotesk500 from "@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2";
import spaceGrotesk700 from "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2";
import plusJakartaSans700 from "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2";
import plusJakartaSans800 from "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-800-normal.woff2";
import jetbrainsMono400 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2";
import jetbrainsMono500 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2";
import jetbrainsMono700 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2";
import jetbrainsMono800 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-800-normal.woff2";
import caveat600 from "@fontsource/caveat/files/caveat-latin-600-normal.woff2";
import caveat700 from "@fontsource/caveat/files/caveat-latin-700-normal.woff2";
import ibmPlexSans500 from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2";
import ibmPlexSans600 from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2";
import ibmPlexSans700 from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff2";
import ibmPlexMono400 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2";
import ibmPlexMono500 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2";
import ibmPlexMono600 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2";
import ibmPlexMono700 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-700-normal.woff2";
import barlowCondensed600 from "@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2";
import barlowCondensed700 from "@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2";
import barlowCondensed800 from "@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2";
import quicksand600 from "@fontsource/quicksand/files/quicksand-latin-600-normal.woff2";
import quicksand700 from "@fontsource/quicksand/files/quicksand-latin-700-normal.woff2";
import patrickHand400 from "@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2";
import kalam400 from "@fontsource/kalam/files/kalam-latin-400-normal.woff2";
import kalam700 from "@fontsource/kalam/files/kalam-latin-700-normal.woff2";
import shantellSans500 from "@fontsource/shantell-sans/files/shantell-sans-latin-500-normal.woff2";
import shantellSans700 from "@fontsource/shantell-sans/files/shantell-sans-latin-700-normal.woff2";
import shantellSans800 from "@fontsource/shantell-sans/files/shantell-sans-latin-800-normal.woff2";
import bangers400 from "@fontsource/bangers/files/bangers-latin-400-normal.woff2";
import comicNeue400 from "@fontsource/comic-neue/files/comic-neue-latin-400-normal.woff2";
import comicNeue700 from "@fontsource/comic-neue/files/comic-neue-latin-700-normal.woff2";
import sora500 from "@fontsource/sora/files/sora-latin-500-normal.woff2";
import sora600 from "@fontsource/sora/files/sora-latin-600-normal.woff2";
import sora700 from "@fontsource/sora/files/sora-latin-700-normal.woff2";
import sora800 from "@fontsource/sora/files/sora-latin-800-normal.woff2";
import geistSans500 from "@fontsource/geist-sans/files/geist-sans-latin-500-normal.woff2";
import geistSans600 from "@fontsource/geist-sans/files/geist-sans-latin-600-normal.woff2";
import geistSans700 from "@fontsource/geist-sans/files/geist-sans-latin-700-normal.woff2";
import geistSans800 from "@fontsource/geist-sans/files/geist-sans-latin-800-normal.woff2";
import geistMono400 from "@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff2";
import geistMono500 from "@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff2";
import geistMono700 from "@fontsource/geist-mono/files/geist-mono-latin-700-normal.woff2";
import { FONT, type FontId } from "@creative-hub/core";

// Font dibundel lokal (bukan dari Google Fonts) supaya render tidak butuh
// internet dan hasilnya selalu sama. loadFont memanggil delayRender sendiri.
// Daftar ini harus sama dengan FONT[id].berat di core (diperiksa di bawah).
const daftar: [FontId, number, string][] = [
  ["fredoka", 600, fredoka600],
  ["fredoka", 700, fredoka700],
  ["nunito", 700, nunito700],
  ["nunito", 800, nunito800],
  ["nunito", 900, nunito900],
  ["space-grotesk", 500, spaceGrotesk500],
  ["space-grotesk", 700, spaceGrotesk700],
  ["plus-jakarta-sans", 700, plusJakartaSans700],
  ["plus-jakarta-sans", 800, plusJakartaSans800],
  ["jetbrains-mono", 400, jetbrainsMono400],
  ["jetbrains-mono", 500, jetbrainsMono500],
  ["jetbrains-mono", 700, jetbrainsMono700],
  ["jetbrains-mono", 800, jetbrainsMono800],
  ["caveat", 600, caveat600],
  ["caveat", 700, caveat700],
  ["ibm-plex-sans", 500, ibmPlexSans500],
  ["ibm-plex-sans", 600, ibmPlexSans600],
  ["ibm-plex-sans", 700, ibmPlexSans700],
  ["ibm-plex-mono", 400, ibmPlexMono400],
  ["ibm-plex-mono", 500, ibmPlexMono500],
  ["ibm-plex-mono", 600, ibmPlexMono600],
  ["ibm-plex-mono", 700, ibmPlexMono700],
  ["barlow-condensed", 600, barlowCondensed600],
  ["barlow-condensed", 700, barlowCondensed700],
  ["barlow-condensed", 800, barlowCondensed800],
  ["quicksand", 600, quicksand600],
  ["quicksand", 700, quicksand700],
  ["patrick-hand", 400, patrickHand400],
  ["kalam", 400, kalam400],
  ["kalam", 700, kalam700],
  ["shantell-sans", 500, shantellSans500],
  ["shantell-sans", 700, shantellSans700],
  ["shantell-sans", 800, shantellSans800],
  ["bangers", 400, bangers400],
  ["comic-neue", 400, comicNeue400],
  ["comic-neue", 700, comicNeue700],
  ["sora", 500, sora500],
  ["sora", 600, sora600],
  ["sora", 700, sora700],
  ["sora", 800, sora800],
  ["geist-sans", 500, geistSans500],
  ["geist-sans", 600, geistSans600],
  ["geist-sans", 700, geistSans700],
  ["geist-sans", 800, geistSans800],
  ["geist-mono", 400, geistMono400],
  ["geist-mono", 500, geistMono500],
  ["geist-mono", 700, geistMono700],
];

for (const [id, berat, url] of daftar) {
  loadFont({ family: FONT[id].family, url, weight: String(berat), display: "block" });
}

if (process.env.NODE_ENV !== "production") {
  for (const id of Object.keys(FONT) as FontId[]) {
    for (const b of FONT[id].berat) {
      if (!daftar.some(([i, w]) => i === id && w === b)) console.warn(`Font ${id} ${b} terdaftar di core tapi tidak dimuat`);
    }
  }
}

export const keluargaFont = (id: FontId) => `"${FONT[id].family}", "Arial Rounded MT Bold", Arial, sans-serif`;

/** Pengali ukuran supaya font berbeda tampak setara (lihat FONT.koreksi di core). */
export const koreksiFont = (id: FontId) => FONT[id].koreksi;

/**
 * Mengecilkan ukuran huruf supaya teks muat di lebar tertentu. Font tema
 * berbeda-beda lebarnya, jadi ukuran tetap tidak cukup.
 * `perKata` = boleh membungkus baris, cukup kata terpanjang yang harus muat.
 */
export const ukuranMuat = (o: { teks: string; font: FontId; berat: number; ukuran: number; lebarMaks: number; perKata?: boolean }) => {
  const bagian = o.perKata ? o.teks.split(/\s+/) : [o.teks];
  const terlebar = Math.max(...bagian.map((b) => measureText({ text: b, fontFamily: keluargaFont(o.font), fontWeight: o.berat, fontSize: o.ukuran }).width));
  return terlebar > o.lebarMaks ? (o.ukuran * o.lebarMaks) / terlebar : o.ukuran;
};

/**
 * Ukuran font supaya teks (dibungkus per kata) muat dalam `maksBaris` baris
 * selebar `lebarMaks`. Mengecil bertahap, paling kecil `min` × ukuran awal.
 */
export const ukuranMuatBaris = (o: { teks: string; font: FontId; berat: number; ukuran: number; lebarMaks: number; maksBaris: number; huruf_besar?: boolean; min?: number }) => {
  const kata = (o.huruf_besar ? o.teks.toUpperCase() : o.teks).split(/\s+/).filter(Boolean);
  const jumlahBaris = (ukuran: number) => {
    const lebar = (t: string) => measureText({ text: t, fontFamily: keluargaFont(o.font), fontWeight: o.berat, fontSize: ukuran }).width;
    let baris = 1;
    let kini = "";
    for (const k of kata) {
      const coba = kini ? `${kini} ${k}` : k;
      if (kini && lebar(coba) > o.lebarMaks) {
        baris++;
        kini = k;
      } else kini = coba;
    }
    return baris;
  };
  const batas = o.ukuran * (o.min ?? 0.6);
  let u = o.ukuran;
  while (u > batas && jumlahBaris(u) > o.maksBaris) u *= 0.92;
  return Math.max(u, batas);
};
