import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import { ATURAN } from "@creative-hub/core";
import { keluargaFont, koreksiFont } from "../fonts";
import { buatHalamanCaption } from "@creative-hub/core";
import type { TataLetak } from "../lib/tata-letak";
import { frameKeMs, msKeFrame } from "@creative-hub/core";
import type { Kata } from "@creative-hub/core";
import type { Tema } from "@creative-hub/core";

type Props = {
  kata: Kata[];
  awalScene: Set<number>;
  akhirMs: number;
  tema: Tema;
  tata: TataLetak;
};

/** Caption kata per kata dengan sorotan pada kata yang sedang diucapkan (PRD §19.4). */
export const Caption: React.FC<Props> = ({ kata, awalScene, akhirMs, tema, tata }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = frameKeMs(frame, fps);

  const halaman = useMemo(
    () =>
      buatHalamanCaption({
        kata,
        awalScene,
        maksKarakter: tata.caption.maksKarakter,
        maksBaris: ATURAN.caption.maks_baris,
        jedaMs: ATURAN.caption.jeda_halaman_ms,
        akhirMs,
      }),
    [kata, awalScene, tata.caption.maksKarakter, akhirMs],
  );

  const aktif = halaman.find((h) => ms >= h.mulai_ms && ms < h.selesai_ms);
  if (!aktif) return null;

  // Kata aktif: kata terakhir yang sudah mulai diucapkan di halaman ini.
  const semua = aktif.baris.flat();
  const kataAktif = [...semua].reverse().find((i) => kata[i].mulai_ms <= ms) ?? -1;

  const masuk = frame - msKeFrame(aktif.mulai_ms, fps);
  const skalaMasuk = interpolate(masuk, [0, 4], [0.9, 1], { extrapolateRight: "clamp" });
  const { s, caption, safePx, width } = tata;
  const w = tema.warna;
  const gaya = tema.caption.gaya;
  const hurufBesar = tema.caption.huruf_besar ?? false;
  const bertahap = tema.caption.muncul_bertahap ?? false;
  const fontId = gaya === "terminal" ? tema.font.kode : tema.font.teks;
  const keluarga = keluargaFont(fontId);
  const berat = gaya === "terminal" ? 700 : tema.beratCaption;
  const tampil = (i: number) => (hurufBesar ? kata[i].teks.toUpperCase() : kata[i].teks);

  // Ruang dalam wadah (kotak/pil/panel) mengurangi lebar yang tersedia untuk teks.
  const padX = { garis: 0, stiker: 0, kapur: 0, sorot: 0, chip: 12, kotak: 40, pil: 64, terminal: 90, komik: 52 }[gaya] * s;
  const lebarTersedia = width - safePx.kiri - safePx.kanan - 24 * s - padX;
  const lebarBaris = (b: number[], ukuran: number) =>
    measureText({
      text: b.map(tampil).join(" "),
      fontFamily: keluarga,
      fontWeight: berat,
      fontSize: ukuran,
    }).width + ukuran * 0.1 * b.length;
  const dasarUkuran = caption.ukuran * koreksiFont(fontId) * (gaya === "terminal" ? 0.82 : 1);
  const terlebar = Math.max(...aktif.baris.map((b) => lebarBaris(b, dasarUkuran)));
  // Jika baris terpanjang tidak muat, kecilkan huruf sampai batas minimal (PRD §15.7).
  const ukuran = Math.max(ATURAN.caption.ukuran_min_px * s, Math.min(dasarUkuran, (dasarUkuran * lebarTersedia) / terlebar));

  const wadah: React.CSSProperties =
    gaya === "pil"
      ? { background: "#FFFFFF", borderRadius: 30 * s, padding: `${12 * s}px ${32 * s}px`, boxShadow: `0 ${14 * s}px ${40 * s}px rgba(15,23,42,0.22)` }
      : gaya === "terminal"
        ? { background: alfa(tema.kode.latar, 0.94), border: `${2 * s}px solid ${w.garis}`, borderRadius: 10 * s, padding: `${10 * s}px ${26 * s}px`, alignItems: "flex-start" }
        : gaya === "komik"
          ? { background: "#FFFFFF", border: `${4 * s}px solid #111318`, borderRadius: 6 * s, padding: `${8 * s}px ${24 * s}px`, boxShadow: `${7 * s}px ${7 * s}px 0 #111318`, transform: "rotate(-1.2deg)" }
          : {};

  const gayaBaris: React.CSSProperties =
    gaya === "kotak"
      ? { background: alfa(w.captionGaris, 0.8), borderLeft: `${6 * s}px solid ${w.aksen}`, borderRadius: tema.sudut * 0.6 * s, padding: `0 ${18 * s}px`, margin: `${4 * s}px 0` }
      : {};

  const gayaKata = (i: number, sorot: boolean, terucap: boolean): React.CSSProperties => {
    switch (gaya) {
      case "stiker":
        return {
          color: sorot ? w.aksen : w.teks,
          WebkitTextStroke: `${14 * s}px #FFFFFF`,
          paintOrder: "stroke fill",
          textShadow: `0 ${8 * s}px 0 ${w.aksen}`,
          transform: sorot ? "scale(1.1) rotate(-2deg)" : "none",
        };
      case "kotak":
        return { color: sorot ? w.captionAktif : w.caption };
      case "pil":
        return { color: sorot ? w.aksen : terucap ? w.teks : w.teksRedup };
      case "terminal":
        return { color: sorot ? tema.kode.prompt : tema.kode.teks, opacity: bertahap && !terucap ? 0 : 1 };
      case "chip":
        return {
          color: sorot ? w.captionGaris : w.caption,
          background: sorot ? w.bahaya : "transparent",
          borderRadius: 6 * s,
          padding: `0 ${0.16 * ukuran}px`,
          WebkitTextStroke: sorot ? "0" : `${7 * s}px ${w.captionGaris}`,
          paintOrder: "stroke fill",
          letterSpacing: 0.02 * ukuran,
        };
      case "kapur":
        return {
          color: sorot ? w.captionAktif : w.caption,
          textShadow: `0 0 ${3 * s}px ${alfa(w.caption, 0.35)}, 0 ${3 * s}px ${2 * s}px rgba(0,0,0,0.45)`,
          borderBottom: sorot ? `${5 * s}px solid ${w.captionAktif}` : `${5 * s}px solid transparent`,
          lineHeight: 1.05,
          transform: sorot ? "rotate(-1.5deg)" : "none",
        };
      case "sorot":
        return {
          color: w.teks,
          WebkitTextStroke: sorot ? "0" : `${9 * s}px #FFFFFF`,
          paintOrder: "stroke fill",
          background: sorot ? `linear-gradient(transparent 38%, ${alfa(w.captionAktif, 0.92)} 38%, ${alfa(w.captionAktif, 0.92)} 92%, transparent 92%)` : "transparent",
          padding: `0 ${0.1 * ukuran}px`,
        };
      case "komik":
        return { color: sorot ? w.aksen : "#111318", transform: sorot ? "scale(1.08)" : "none" };
      default:
        return {
          color: sorot ? w.captionAktif : w.caption,
          transform: `scale(${sorot ? 1.06 : 1})`,
          WebkitTextStroke: `${11 * s}px ${w.captionGaris}`,
          paintOrder: "stroke fill",
          textShadow: `0 ${6 * s}px 0 rgba(0,0,0,0.35)`,
        };
    }
  };

  const kedip = Math.floor(frame / Math.round(fps / 2)) % 2 === 0;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: safePx.kiri,
          right: safePx.kanan,
          bottom: safePx.bawah + 16 * s,
          height: caption.tinggiArea,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          alignItems: "center",
          transform: `scale(${skalaMasuk})`,
          fontFamily: keluarga,
          fontWeight: berat,
          fontSize: ukuran,
          lineHeight: `${caption.tinggiBaris}px`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", ...wadah }}>
          {aktif.baris.map((b, bi) => (
            <div key={bi} style={{ whiteSpace: "nowrap", ...gayaBaris }}>
              {gaya === "terminal" && bi === 0 && <span style={{ color: tema.kode.prompt, marginRight: ukuran * 0.4 }}>{">"}</span>}
              {b.map((i, wi) => {
                const sorot = i === kataAktif;
                const terucap = kata[i].mulai_ms <= ms;
                return (
                  <React.Fragment key={i}>
                    <span style={{ display: "inline-block", marginRight: wi < b.length - 1 ? ukuran * 0.28 : 0, ...gayaKata(i, sorot, terucap) }}>{tampil(i)}</span>
                    {gaya === "terminal" && sorot && (
                      <span
                        style={{
                          display: "inline-block",
                          width: ukuran * 0.55,
                          height: ukuran * 0.95,
                          marginLeft: ukuran * 0.12,
                          verticalAlign: "middle",
                          background: tema.kode.prompt,
                          opacity: kedip ? 1 : 0,
                        }}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Warna hex dengan alfa. */
const alfa = (hex: string, a: number) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
