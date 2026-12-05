import React from "react";
import { modeSketsa, type Tema } from "@creative-hub/core";
import { keluargaFont } from "../fonts";
import { BingkaiSketsa } from "./Sketsa";

type Props = {
  tema: Tema;
  s: number;
  label: string;
  lebar: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
};

/**
 * Jendela panel generik untuk kode dan terminal: bilah judul dengan tiga titik
 * netral (bukan meniru sistem operasi tertentu) dan label bahasa atau "terminal".
 */
export const Panel: React.FC<Props> = ({ tema, s, label, lebar, children, style }) => {
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  return (
    <div
      style={{
        position: "relative",
        width: lebar,
        boxSizing: "border-box",
        background: tema.kode.latar,
        border: sketsa ? "none" : `${2 * s}px solid ${w.garis}`,
        borderRadius: tema.sudut * 1.6 * s,
        overflow: sketsa ? "visible" : "hidden",
        boxShadow: sketsa ? "none" : tema.gelap ? `0 ${24 * s}px ${60 * s}px rgba(0,0,0,0.45)` : `0 ${12 * s}px 0 ${w.aksen}`,
        ...style,
      }}
    >
      {sketsa && <BingkaiSketsa warnaGaris={w.aksen2} tebal={3 * s} seed={`panel-${label}`} />}
      <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 12 * s, padding: `${16 * s}px ${22 * s}px`, borderBottom: `${2 * s}px solid ${w.garis}` }}>
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ width: 14 * s, height: 14 * s, borderRadius: "50%", background: w.garis }} />
        ))}
        <span style={{ marginLeft: 10 * s, fontFamily: keluargaFont(sketsa ? tema.font.judul : tema.font.kode), fontSize: (sketsa ? 30 : 22) * s, color: w.teksRedup }}>{label}</span>
      </div>
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
};
