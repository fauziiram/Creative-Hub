import React from "react";
import type { IKON_GELEMBUNG } from "@creative-hub/core";
import { campur, type Palet } from "../aktor";
import { keluargaFont } from "../fonts";
import type { TemplateProps } from "./types";

type Tema = TemplateProps["tema"];

/** Warna teks yang kontras di atas latar hex (hitam pekat atau putih). */
const kontras = (latar: string) => {
  const x = latar.replace("#", "");
  const n = parseInt(x.length === 3 ? x.replace(/./g, (c) => c + c) : x.slice(0, 6), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#14171C" : "#FFFFFF";
};

/**
 * Teks pop: kata kunci/angka yang diucapkan, seperti stiker yang ditempel.
 * x/y = titik tengah bawah stiker di layar.
 */
export const TeksPop: React.FC<{
  teks: string;
  nada: "netral" | "baik" | "buruk";
  x: number;
  y: number;
  masuk: number;
  keluar: number;
  ukuran: number;
  miring: number;
  tema: Tema;
  p: Palet;
  s: number;
}> = ({ teks, nada, x, y, masuk, keluar, ukuran, miring, tema, p, s }) => {
  const latar = nada === "baik" ? p.sukses : nada === "buruk" ? p.bahaya : p.aksen;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%, -100%) rotate(${miring * (1 - keluar)}deg) scale(${Math.max(0, masuk) * (1 - keluar * 0.4)})`,
        transformOrigin: "50% 100%",
        opacity: Math.min(1, masuk * 2) * (1 - keluar),
        whiteSpace: "nowrap",
        fontFamily: keluargaFont(tema.font.judul),
        fontWeight: 800,
        fontSize: ukuran,
        lineHeight: 1.05,
        letterSpacing: "-0.01em",
        padding: `${ukuran * 0.22}px ${ukuran * 0.42}px`,
        borderRadius: ukuran * 0.3,
        background: latar,
        color: kontras(latar),
        border: `${4 * s}px solid ${p.garis}`,
        boxShadow: `${6 * s}px ${7 * s}px 0 ${campur(p.garis, "#000000", 0.2)}`,
        zIndex: 3,
      }}
    >
      {teks}
    </div>
  );
};

/** Glyph ikon gelembung, digambar di kotak 40×40. */
const IkonGelembung: React.FC<{ ikon: (typeof IKON_GELEMBUNG)[number]; p: Palet; ukuran: number }> = ({ ikon, p, ukuran }) => {
  const g = { stroke: p.garis, strokeWidth: 4.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <svg viewBox="0 0 40 40" width={ukuran} height={ukuran} style={{ flex: "none", overflow: "visible" }}>
      {ikon === "tanya" && <path d="M13 13 a7.5 7.5 0 1 1 10 7 c-2 1 -3 2 -3 5 M20 32 v0.5" {...g} stroke={p.aksen2} strokeWidth={5.5} />}
      {ikon === "seru" && <path d="M20 7 V24 M20 32 v0.5" {...g} stroke={p.bahaya} strokeWidth={6} />}
      {ikon === "centang" && <path d="M8 21 l8 8 l16 -18" {...g} stroke={p.sukses} strokeWidth={6} />}
      {ikon === "silang" && <path d="M10 10 L30 30 M30 10 L10 30" {...g} stroke={p.bahaya} strokeWidth={6} />}
      {ikon === "hati" && <path d="M20 33 C6 24 4 16 8 11 C12 6 18 8 20 13 C22 8 28 6 32 11 C36 16 34 24 20 33 Z" fill={p.bahaya} stroke={p.garis} strokeWidth={3} strokeLinejoin="round" />}
      {ikon === "ide" && (
        <g>
          <path d="M20 6 a10 10 0 0 1 6 18 v4 h-12 v-4 a10 10 0 0 1 6 -18 Z" fill={p.aksen} stroke={p.garis} strokeWidth={3} strokeLinejoin="round" />
          <path d="M15 33 h10" {...g} strokeWidth={3.5} />
        </g>
      )}
      {ikon === "zzz" && <path d="M6 12 h9 l-9 10 h9 M20 6 h7 l-7 8 h7 M29 20 h6 l-6 7 h6" {...g} stroke={p.aksen2} strokeWidth={3.5} />}
      {ikon === "marah" && <path d="M8 14 l6 6 M14 8 l6 6 M32 14 l-6 6 M26 8 l-6 6 M8 26 l6 -6 M32 26 l-6 -6" {...g} stroke={p.bahaya} strokeWidth={4.5} />}
    </svg>
  );
};

/**
 * Gelembung bicara di atas aktor: ikon dan/atau teks pendek, dengan ekor
 * menunjuk kepala aktor. x/y = pusat gelembung; ekor = titik kepala.
 */
export const Gelembung: React.FC<{
  teks?: string;
  ikon?: (typeof IKON_GELEMBUNG)[number];
  x: number;
  y: number;
  ekor: { x: number; y: number };
  masuk: number;
  keluar: number;
  ukuran: number;
  tema: Tema;
  p: Palet;
  s: number;
}> = ({ teks, ikon, x, y, ekor, masuk, keluar, ukuran, tema, p, s }) => {
  const skala = Math.max(0, masuk) * (1 - keluar * 0.5);
  // Ekor: segitiga dari tepi bawah gelembung ke arah kepala (dipendekkan).
  const dx = ekor.x - x;
  const dy = Math.max(ukuran * 0.9, ekor.y - y);
  const panjang = Math.hypot(dx, dy) || 1;
  const ujung = { x: x + (dx / panjang) * Math.min(panjang * 0.55, ukuran * 2.2), y: y + (dy / panjang) * Math.min(panjang * 0.55, ukuran * 2.2) };
  const lebarEkor = ukuran * 0.32;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: Math.min(1, masuk * 2) * (1 - keluar), zIndex: 3 }}>
      <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
        <g transform={`translate(${x} ${y}) scale(${skala}) translate(${-x} ${-y})`}>
          <path d={`M${x - lebarEkor} ${y} L${ujung.x} ${ujung.y} L${x + lebarEkor} ${y} Z`} fill={p.isi} stroke={p.garis} strokeWidth={4 * s} strokeLinejoin="round" />
        </g>
      </svg>
      <div
        style={{
          position: "absolute",
          left: x,
          top: y,
          transform: `translate(-50%, -50%) scale(${skala})`,
          display: "flex",
          alignItems: "center",
          gap: ukuran * 0.25,
          whiteSpace: "nowrap",
          padding: `${ukuran * 0.28}px ${ukuran * (teks ? 0.5 : 0.32)}px`,
          borderRadius: ukuran,
          background: p.isi,
          border: `${4 * s}px solid ${p.garis}`,
          color: campur(p.garis, "#000000", 0.1),
          fontFamily: keluargaFont(tema.font.teks),
          fontWeight: 800,
          fontSize: ukuran,
          lineHeight: 1.05,
        }}
      >
        {ikon && <IkonGelembung ikon={ikon} p={p} ukuran={ukuran * 1.15} />}
        {teks && <span>{teks}</span>}
      </div>
    </div>
  );
};
