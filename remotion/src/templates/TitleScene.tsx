import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { modeSketsa } from "@creative-hub/core";
import { Heading } from "../components/Heading";
import { GarisBawahSketsa } from "../components/Sketsa";
import { keluargaFont } from "../fonts";
import type { TemplateProps } from "./types";

/** Title: pembuka atau penegasan satu gagasan. Heading muncul dengan spring. */
export const TitleScene: React.FC<TemplateProps> = ({ scene, tema, tata }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { s, konten } = tata;

  const sketsa = modeSketsa(tema);
  const masuk = spring({ frame, fps, config: { damping: 11, mass: 0.7 } });
  const sub = spring({ frame: frame - 8, fps, config: { damping: 14 } });
  const garis = spring({ frame: frame - 4, fps, config: { damping: 18 } });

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
        gap: 36 * s,
      }}
    >
      <Heading
        teks={scene.heading}
        tema={tema}
        ukuran={124 * s}
        s={s}
        varian="besar"
        lebarMaks={konten.lebar}
        kinetik={{ frame, fps }}
        style={{
          transform: `scale(${interpolate(masuk, [0, 1], [0.92, 1])})`,
          opacity: Math.min(1, masuk * 1.4),
        }}
      />
      {!sketsa && (
        <div
          style={{
            width: interpolate(garis, [0, 1], [0, 260 * s]),
            height: 14 * s,
            borderRadius: 7 * s,
            background: tema.warna.aksen,
          }}
        />
      )}
      {sketsa && scene.subjudul && (
        <GarisBawahSketsa lebar={220 * s} tinggi={18 * s} warna={tema.warna.aksen2} tebal={4 * s} seed={`${scene.id}-sub`} progres={garis} />
      )}
      {scene.subjudul && (
        <div
          style={{
            fontFamily: keluargaFont(tema.font.teks),
            fontWeight: 800,
            fontSize: 54 * s,
            color: tema.warna.teksRedup,
            textAlign: "center",
            textWrap: "balance",
            maxWidth: "90%",
            opacity: sub,
            transform: `translateY(${interpolate(sub, [0, 1], [30 * s, 0])}px)`,
          }}
        >
          {scene.subjudul}
        </div>
      )}
    </div>
  );
};
