import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Gambar } from "../components/Gambar";
import { Heading } from "../components/Heading";
import { keluargaFont } from "../fonts";
import { Ikon } from "../ikon";
import { headingTampil, msKeFrame } from "@creative-hub/core";
import type { TemplateProps } from "./types";

/**
 * Chat: ponsel generik dengan percakapan yang muncul mengikuti narasi.
 * Sengaja tidak meniru tampilan aplikasi tertentu; warnanya dari tema.
 * Pesan dari kiri didahului indikator mengetik.
 */
export const ChatScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { s, konten } = tata;
  const chat = scene.chat;
  if (!chat) return null;
  const w = tema.warna;

  const lokal = (i: number) => msKeFrame(kata[i].mulai_ms, fps) - waktu.mulai_frame;
  const judul = spring({ frame, fps, config: { damping: 13 } });
  const masuk = spring({ frame, fps, config: { damping: 14 }, durationInFrames: Math.round(fps * 0.6) });

  const lanskap = konten.lebar > konten.tinggi;
  const ruangHeading = headingTampil(scene) ? lanskap ? 0 : 250 * s : lanskap ? 0 : 40 * s;
  // Rasio ponsel dibuat sedikit lebih lebar dari aslinya supaya teks pesan terbaca.
  const tinggiPonsel = Math.min(konten.tinggi - ruangHeading - 20 * s, (lanskap ? konten.lebar * 0.4 : konten.lebar * 0.84) * 1.6);
  const lebarPonsel = tinggiPonsel / 1.6;
  const teksPesan = 40 * s * Math.min(1, lebarPonsel / (700 * s));

  const mengetik = chat.pesan.some((p) => p.dari === "kiri" && frame >= lokal(p.pada_kata) - 22 && frame < lokal(p.pada_kata));

  const ponsel = (
    <div
      style={{
        width: lebarPonsel,
        height: tinggiPonsel,
        borderRadius: 56 * s,
        background: w.panel,
        border: `${10 * s}px solid ${w.garis}`,
        boxSizing: "border-box",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        transform: `translateY(${interpolate(masuk, [0, 1], [80 * s, 0])}px)`,
        opacity: masuk,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 * s, padding: `${34 * s}px ${26 * s}px ${20 * s}px`, borderBottom: `${2 * s}px solid ${w.garis}` }}>
        <div style={{ width: 64 * s, height: 64 * s, borderRadius: "50%", background: w.aksen2, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
          <Ikon id="pengguna" ukuran={38 * s} warna={w.panel} tebal={2} />
        </div>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 * s }}>
          <span style={{ fontFamily: keluargaFont(tema.font.teks), fontWeight: 800, fontSize: 30 * s, color: w.teks }}>{chat.judul}</span>
          <span style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 20 * s, color: mengetik ? w.aksen2 : w.teksRedup }}>{mengetik ? "sedang mengetik…" : (chat.subjudul ?? "online")}</span>
        </div>
        {chat.gambar && <Gambar gambar={chat.gambar} ukuran={60 * s} tema={tema} />}
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 14 * s, padding: `${20 * s}px ${22 * s}px ${30 * s}px`, overflow: "hidden" }}>
        {chat.pesan.map((p, i) => {
          const mulai = lokal(p.pada_kata);
          if (frame < mulai) return null;
          const sp = spring({ frame: frame - mulai, fps, config: { damping: 12, mass: 0.6 } });
          const kanan = p.dari === "kanan";
          const dibaca = p.dibaca_pada_kata !== undefined && frame >= lokal(p.dibaca_pada_kata);
          return (
            <div key={i} style={{ alignSelf: kanan ? "flex-end" : "flex-start", maxWidth: "82%", display: "flex", flexDirection: "column", alignItems: kanan ? "flex-end" : "flex-start", gap: 6 * s, transform: `scale(${interpolate(sp, [0, 1], [0.7, 1])})`, transformOrigin: kanan ? "100% 100%" : "0% 100%", opacity: sp }}>
              <div
                style={{
                  padding: `${16 * s}px ${22 * s}px`,
                  borderRadius: 28 * s,
                  borderBottomRightRadius: kanan ? 8 * s : 28 * s,
                  borderBottomLeftRadius: kanan ? 28 * s : 8 * s,
                  background: kanan ? w.aksen : w.garis,
                  color: kanan ? w.panel : w.teks,
                  fontFamily: keluargaFont(tema.font.teks),
                  fontWeight: 700,
                  fontSize: teksPesan,
                  lineHeight: 1.3,
                }}
              >
                {p.teks}
              </div>
              {kanan && (
                <span style={{ display: "flex", alignItems: "center", gap: 4 * s, fontFamily: keluargaFont(tema.font.kode), fontSize: 18 * s, color: dibaca ? w.aksen2 : w.teksRedup }}>
                  <Ikon id="centang" ukuran={20 * s} warna={dibaca ? w.aksen2 : w.teksRedup} tebal={2.5} />
                  {dibaca ? "dibaca" : "terkirim"}
                </span>
              )}
            </div>
          );
        })}
        {mengetik && (
          <div style={{ alignSelf: "flex-start", display: "flex", gap: 8 * s, padding: `${20 * s}px ${22 * s}px`, borderRadius: 28 * s, background: w.garis }}>
            {[0, 1, 2].map((d) => (
              <span key={d} style={{ width: 12 * s, height: 12 * s, borderRadius: "50%", background: w.teks, opacity: 0.35 + 0.65 * Math.max(0, Math.sin((frame / fps) * 9 - d * 0.9)) }} />
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi, display: "flex", flexDirection: lanskap ? "row" : "column", alignItems: "center", justifyContent: lanskap ? "center" : "flex-start", gap: lanskap ? 80 * s : 0 }}>
      <div style={{ height: lanskap ? "auto" : ruangHeading, display: "flex", alignItems: "center", opacity: judul, maxWidth: lanskap ? konten.lebar * 0.42 : "100%" }}>
        <Heading teks={headingTampil(scene) ? scene.heading : ""} tema={tema} ukuran={(lanskap ? 64 : 72) * s} s={s} varian="kecil" lebarMaks={lanskap ? konten.lebar * 0.42 : konten.lebar * 0.94} />
      </div>
      {ponsel}
    </div>
  );
};
