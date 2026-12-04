import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Heading } from "../components/Heading";
import { keluargaFont } from "../fonts";
import { msKeFrame } from "@creative-hub/core";
import type { TemplateProps } from "./types";

/** List: tiap poin muncul saat kata pertamanya diucapkan (PRD §19.1). */
export const ListScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { s, konten } = tata;
  const judul = spring({ frame, fps, config: { damping: 13 } });
  const poin = scene.poin ?? [];

  return (
    <div
      style={{
        position: "absolute",
        left: konten.x,
        top: konten.y,
        width: konten.lebar,
        height: konten.tinggi,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 56 * s,
      }}
    >
      <div style={{ opacity: judul, transform: `scale(${interpolate(judul, [0, 1], [0.8, 1])})` }}>
        <Heading teks={scene.heading} tema={tema} ukuran={76 * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 * s, width: "92%" }}>
        {poin.map((p, i) => {
          const muncul = msKeFrame(kata[p.pada_kata].mulai_ms, fps) - waktu.mulai_frame;
          const sp = spring({ frame: frame - muncul, fps, config: { damping: 12 } });
          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 28 * s,
                background: tema.warna.panel,
                borderRadius: tema.sudut * 2 * s,
                border: `${tema.gelap ? 2 : 5}px solid ${tema.gelap ? tema.warna.garis : tema.warna.teks}`,
                boxShadow: tema.gelap ? "none" : `0 ${8 * s}px 0 ${tema.warna.aksen}`,
                padding: `${24 * s}px ${30 * s}px`,
                opacity: sp,
                transform: `translateX(${interpolate(sp, [0, 1], [-120 * s, 0])}px)`,
              }}
            >
              <div
                style={{
                  flex: "none",
                  width: 76 * s,
                  height: 76 * s,
                  borderRadius: "50%",
                  background: tema.warna.aksen,
                  color: tema.gelap ? tema.warna.panel : "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: keluargaFont(tema.font.judul),
                  fontWeight: 700,
                  fontSize: 46 * s,
                }}
              >
                {i + 1}
              </div>
              <div
                style={{
                  fontFamily: keluargaFont(tema.font.teks),
                  fontWeight: 800,
                  fontSize: 56 * s,
                  lineHeight: 1.15,
                  color: tema.warna.teks,
                }}
              >
                {p.teks}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
