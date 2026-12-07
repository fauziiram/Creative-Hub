import React from "react";
import { interpolate, spring } from "remotion";
import { headingTampil, modeSketsa } from "@creative-hub/core";
import { Heading } from "../components/Heading";
import { CoretanSketsa, GarisBawahSketsa, KotakSketsa } from "../components/Sketsa";
import { keluargaFont, koreksiFont } from "../fonts";
import { coretanTarget, progresTulis, sorotAktif, useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/** List: tiap poin muncul saat kata pertamanya diucapkan (PRD §19.1). */
export const ListScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const { s, konten } = tata;
  const sketsa = modeSketsa(tema);
  const w = tema.warna;
  const judul = spring({ frame, fps, config: { damping: 13 } });
  const poin = scene.poin ?? [];
  const sorot = sorotAktif(scene, frame, fKata);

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
        <Heading teks={headingTampil(scene) ? scene.heading : ""} tema={tema} ukuran={76 * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: (sketsa ? 34 : 28) * s, width: "92%" }}>
        {poin.map((p, i) => {
          const muncul = fKata(p.pada_kata);
          const sp = spring({ frame: frame - muncul, fps, config: { damping: 12 } });
          const pGaris = progresTulis(frame, muncul + 3, 14);
          const idItem = String(i + 1);
          const disorot = sorot?.target === idItem;
          const coretan = coretanTarget(scene, idItem, frame, fKata);

          if (sketsa) {
            const warnaMark = coretan?.aksi === "coret" ? w.bahaya : disorot || coretan?.aksi === "lingkari" ? w.aksen : w.aksen2;
            const ukuranNo = 76 * s;
            return (
              <div
                key={i}
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  gap: 28 * s,
                  padding: `${8 * s}px ${14 * s}px`,
                  opacity: interpolate(pGaris, [0, 0.25], [0, 1], { extrapolateRight: "clamp" }),
                }}
              >
                <div
                  style={{
                    position: "relative",
                    flex: "none",
                    width: ukuranNo,
                    height: ukuranNo,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: keluargaFont(tema.font.judul),
                    fontWeight: 700,
                    fontSize: 54 * s * koreksiFont(tema.font.judul),
                    color: warnaMark,
                  }}
                >
                  <KotakSketsa lebar={ukuranNo} tinggi={ukuranNo} warnaGaris={warnaMark} tebal={3.5 * s} sudut={34 * s} seed={`${scene.id}-l-${i}`} progres={pGaris} arsir={disorot} />
                  <span style={{ position: "relative", zIndex: 1 }}>{i + 1}</span>
                </div>
                <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", gap: 6 * s }}>
                  <div
                    style={{
                      fontFamily: keluargaFont(tema.font.judul),
                      fontWeight: 700,
                      fontSize: 64 * s * koreksiFont(tema.font.judul),
                      lineHeight: 1.06,
                      color: coretan?.aksi === "coret" ? w.teksRedup : w.teks,
                    }}
                  >
                    {p.teks}
                  </div>
                  <GarisBawahSketsa
                    lebar={Math.min(konten.lebar * 0.78, Math.max(200 * s, p.teks.length * 29 * s))}
                    tinggi={14 * s}
                    warna={disorot ? w.aksen : w.garis}
                    tebal={(disorot ? 4.5 : 3) * s}
                    seed={`${scene.id}-lu-${i}`}
                    progres={pGaris}
                  />
                </div>
                {coretan && (
                  <CoretanSketsa
                    jenis={coretan.aksi}
                    lebar={konten.lebar * 0.92}
                    tinggi={104 * s}
                    warna={coretan.aksi === "coret" ? w.bahaya : w.aksen}
                    tebal={4.5 * s}
                    seed={`${scene.id}-lc-${i}`}
                    progres={coretan.progres}
                  />
                )}
              </div>
            );
          }

          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 28 * s,
                background: w.panel,
                borderRadius: tema.sudut * 2 * s,
                border: `${tema.gelap ? 2 : 5}px solid ${disorot ? w.aksen : tema.gelap ? w.garis : w.teks}`,
                boxShadow: tema.gelap ? "none" : `0 ${8 * s}px 0 ${w.aksen}`,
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
                  background: w.aksen,
                  color: tema.gelap ? w.panel : "#FFFFFF",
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
                  color: w.teks,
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
