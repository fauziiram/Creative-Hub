import React from "react";
import { interpolate, spring } from "remotion";
import { keluargaFont, koreksiFont, ukuranMuatBaris } from "../fonts";
import type { Tema } from "@creative-hub/core";
import { GarisBawahSketsa } from "./Sketsa";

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
  /** Baris maksimal; font mengecil supaya muat (bawaan 2 untuk "kecil"). */
  maksBaris?: number;
  /** Jika diisi pada varian "besar", kata muncul bertahap (kinetic typography). */
  kinetik?: { frame: number; fps: number };
};

/**
 * Heading mengikuti gaya tema: "stiker" (kartu putih miring, ramah) atau
 * "teknis" (tegas, garis aksen, cocok untuk kode).
 */
export const Heading: React.FC<Props> = ({ teks, tema, ukuran, s, varian, lebarMaks, style, maksBaris, kinetik }) => {
  // Heading disembunyikan (heading_tampil: false): tidak ada yang digambar.
  if (!teks.trim()) return null;
  const { warna } = tema;
  const stiker = tema.gayaHeading === "stiker";
  const sketsa = tema.gayaHeading === "sketsa";
  // Heading kecil dibatasi 2 baris supaya tidak menabrak isi scene di bawahnya.
  const baris = maksBaris ?? (varian === "kecil" ? 2 : 4);
  const ukuranEfektif = ukuranMuatBaris({
    teks,
    font: tema.font.judul,
    berat: 700,
    ukuran: ukuran * koreksiFont(tema.font.judul),
    // Ruang padding kartu/garis aksen di dalam lebar maksimal.
    lebarMaks: lebarMaks - (sketsa ? 36 : 48) * s,
    maksBaris: baris,
    huruf_besar: stiker,
  });
  const dasar: React.CSSProperties = {
    fontFamily: keluargaFont(tema.font.judul),
    fontWeight: 700,
    fontSize: ukuranEfektif,
    lineHeight: 1.06,
    textTransform: stiker ? "uppercase" : "none",
    letterSpacing: stiker ? 1 * s : sketsa ? 0 : -0.02 * ukuranEfektif,
    textAlign: "center",
    color: warna.teks,
    textWrap: "balance",
    maxWidth: lebarMaks,
    boxSizing: "border-box",
  };

  if (varian === "besar") {
    const kata = teks.trim().split(/\s+/);
    const isi = kinetik
      ? kata.map((k, i) => {
          const p = spring({ frame: kinetik.frame - i * 3, fps: kinetik.fps, config: { damping: 13, stiffness: 170 } });
          const kunci = !stiker && kata.length >= 2 && (/\d/.test(k) || i === kata.length - 1);
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                marginRight: i < kata.length - 1 ? "0.26em" : 0,
                opacity: p,
                transform: `translateY(${interpolate(p, [0, 1], [18 * s, 0])}px)`,
                color: kunci ? warna.aksen : undefined,
              }}
            >
              {k}
            </span>
          );
        })
      : teks;

    if (sketsa) {
      return (
        <div style={{ ...dasar, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 * s, ...style }}>
          <span>{isi}</span>
          <GarisBawahSketsa lebar={Math.min(lebarMaks * 0.72, 480 * s)} tinggi={24 * s} warna={warna.aksen} tebal={7 * s} seed={`hb-${teks}`} />
        </div>
      );
    }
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
        {isi}
      </div>
    );
  }

  if (sketsa) {
    return (
      <div
        style={{
          ...dasar,
          display: "inline-flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6 * s,
          padding: `${6 * s}px ${18 * s}px`,
          transform: "rotate(-1deg)",
          ...style,
        }}
      >
        <span>{teks}</span>
        <GarisBawahSketsa lebar={Math.min(lebarMaks * 0.85, Math.max(180 * s, teks.length * ukuranEfektif * 0.44))} tinggi={18 * s} warna={warna.aksen} tebal={5.5 * s} seed={`hk-${teks}`} />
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
