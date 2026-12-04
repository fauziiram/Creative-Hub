import React from "react";
import { AbsoluteFill } from "remotion";
import type { TataLetak } from "../lib/tata-letak";

/** Penanda area di luar safe zone dan batas area caption. Hanya untuk tinjauan. */
export const SafeZoneOverlay: React.FC<{ tata: TataLetak }> = ({ tata }) => {
  const { safePx, konten, width, height, caption, s } = tata;
  const merah = "rgba(255,0,0,0.25)";
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width, height: safePx.atas, background: merah }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, width, height: safePx.bawah, background: merah }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: safePx.kiri, height, background: merah }} />
      <div style={{ position: "absolute", right: 0, top: 0, width: safePx.kanan, height, background: merah }} />
      <div
        style={{
          position: "absolute",
          left: konten.x,
          top: konten.y,
          width: konten.lebar,
          height: konten.tinggi,
          border: `${3 * s}px dashed rgba(0,0,255,0.6)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: safePx.kiri,
          right: safePx.kanan,
          bottom: safePx.bawah,
          height: caption.tinggiArea + 16 * s,
          border: `${3 * s}px dashed rgba(0,160,0,0.7)`,
        }}
      />
    </AbsoluteFill>
  );
};
