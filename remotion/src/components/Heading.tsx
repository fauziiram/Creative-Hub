import React from "react";
import { keluargaFont } from "../fonts";
import type { Tema } from "@creative-hub/core";

type Props = {
  teks: string;
  tema: Tema;
  ukuran: number;
  s: number;
  /** "kecil": label di atas scene. "besar": judul utama scene Title. */
  varian: "kecil" | "besar";
  /** Lebar maksimal dalam px (rotasi stiker tidak boleh keluar safe zone). */
  lebarMaks: number;
  style?: React.CSSProperties;
};

/**
 * Heading mengikuti gaya tema: "stiker" (kartu putih miring, ramah) atau
 * "teknis" (tegas, garis aksen, cocok untuk kode).
 */
export const Heading: React.FC<Props> = ({ teks, tema, ukuran, s, varian, lebarMaks, style }) => {
  const { warna } = tema;
  const stiker = tema.gayaHeading === "stiker";
  const dasar: React.CSSProperties = {
    fontFamily: keluargaFont(tema.font.judul),
    fontWeight: 700,
    fontSize: ukuran,
    lineHeight: 1.08,
    textTransform: stiker ? "uppercase" : "none",
    letterSpacing: stiker ? 1 * s : -0.02 * ukuran,
    textAlign: "center",
    color: warna.teks,
    textWrap: "balance",
    maxWidth: lebarMaks,
    boxSizing: "border-box",
  };

  if (varian === "besar") {
    return (
      <div
        style={{
          ...dasar,
          ...(stiker
            ? { WebkitTextStroke: `${14 * s}px #FFFFFF`, paintOrder: "stroke fill", textShadow: `0 ${10 * s}px 0 ${warna.aksen}` }
            : { color: warna.teks }),
          ...style,
        }}
      >
        {teks}
      </div>
    );
  }

  if (stiker) {
    return (
      <div
        style={{
          ...dasar,
          background: "#FFFFFF",
          padding: `${18 * s}px ${36 * s}px`,
          borderRadius: tema.sudut * 2 * s,
          border: `${6 * s}px solid ${warna.teks}`,
          boxShadow: `0 ${10 * s}px 0 ${warna.aksen}`,
          transform: "rotate(-2deg)",
          ...style,
        }}
      >
        {teks}
      </div>
    );
  }

  return (
    <div
      style={{
        ...dasar,
        display: "flex",
        alignItems: "stretch",
        gap: 20 * s,
        textAlign: "left",
        background: warna.panel,
        border: `${2 * s}px solid ${warna.garis}`,
        borderRadius: tema.sudut * s,
        padding: `${16 * s}px ${28 * s}px ${16 * s}px ${20 * s}px`,
        ...style,
      }}
    >
      <span style={{ flex: "none", width: 8 * s, borderRadius: 4 * s, background: warna.aksen }} />
      <span>{teks}</span>
    </div>
  );
};
