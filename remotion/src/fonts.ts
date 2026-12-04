import { loadFont } from "@remotion/fonts";
import fredoka600 from "@fontsource/fredoka/files/fredoka-latin-600-normal.woff2";
import fredoka700 from "@fontsource/fredoka/files/fredoka-latin-700-normal.woff2";
import nunito700 from "@fontsource/nunito/files/nunito-latin-700-normal.woff2";
import nunito800 from "@fontsource/nunito/files/nunito-latin-800-normal.woff2";
import nunito900 from "@fontsource/nunito/files/nunito-latin-900-normal.woff2";
import grotesk500 from "@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2";
import grotesk700 from "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2";
import jakarta700 from "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2";
import jakarta800 from "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-800-normal.woff2";
import mono400 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2";
import mono500 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2";
import { FONT, type FontId } from "@creative-hub/core";

// Font dibundel lokal (bukan dari Google Fonts) supaya render tidak butuh
// internet dan hasilnya selalu sama. loadFont memanggil delayRender sendiri.
const daftar: { id: FontId; url: string; weight: string }[] = [
  { id: "fredoka", url: fredoka600, weight: "600" },
  { id: "fredoka", url: fredoka700, weight: "700" },
  { id: "nunito", url: nunito700, weight: "700" },
  { id: "nunito", url: nunito800, weight: "800" },
  { id: "nunito", url: nunito900, weight: "900" },
  { id: "space-grotesk", url: grotesk500, weight: "500" },
  { id: "space-grotesk", url: grotesk700, weight: "700" },
  { id: "plus-jakarta-sans", url: jakarta700, weight: "700" },
  { id: "plus-jakarta-sans", url: jakarta800, weight: "800" },
  { id: "jetbrains-mono", url: mono400, weight: "400" },
  { id: "jetbrains-mono", url: mono500, weight: "500" },
];

for (const f of daftar) {
  loadFont({ family: FONT[f.id].family, url: f.url, weight: f.weight, display: "block" });
}

export const keluargaFont = (id: FontId) =>
  `"${FONT[id].family}", "Arial Rounded MT Bold", Arial, sans-serif`;
