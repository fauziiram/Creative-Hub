import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { headingTampil, modeSketsa, msKeFrame } from "@creative-hub/core";
import { Gambar } from "../components/Gambar";
import { Heading } from "../components/Heading";
import { KotakSketsa, PanahSketsa } from "../components/Sketsa";
import { keluargaFont } from "../fonts";
import { Ikon } from "../ikon";
import { progresTulis } from "../lib/adegan";
import type { TemplateProps } from "./types";

const DURASI_PAKET = 0.9; // detik

/**
 * Alur: node berjajar (ponsel, server, database, ...) dan paket data yang
 * berjalan di antaranya tepat saat narasi menyebutnya. Langkah tanpa tujuan
 * tampil sebagai label aksi di atas node (misalnya "dienkripsi").
 */
export const AlurScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { s, konten } = tata;
  const alur = scene.alur;
  if (!alur) return null;
  const w = tema.warna;
  const sketsa = modeSketsa(tema);

  const lokal = (i: number) => msKeFrame(kata[i].mulai_ms, fps) - waktu.mulai_frame;
  const judul = spring({ frame, fps, config: { damping: 13 } });

  const n = alur.node.length;
  const lanskap = konten.lebar > konten.tinggi;
  const ruangHeading = headingTampil(scene) ? lanskap ? 200 * s : 290 * s : 40 * s;
  const labelH = 56 * s;
  const ruangBawah = 48 * s;
  // Lanskap: node berjajar mendatar. Portrait: node bersusun ke bawah supaya
  // memenuhi layar tinggi dan paket bergerak turun.
  const kotak = lanskap
    ? Math.min(230 * s, (konten.lebar * 0.9) / (n + (n - 1) * 0.55))
    : Math.min(260 * s, (konten.tinggi - ruangHeading - ruangBawah) / (n * 1.25 + (n - 1) * 0.6));
  const jarak = lanskap ? kotak * 0.55 : (konten.tinggi - ruangHeading - ruangBawah - n * (kotak + labelH)) / Math.max(1, n - 1);
  const pusat = (id: string) => {
    const i = alur.node.findIndex((x) => x.id === id);
    if (lanskap) {
      const lebarBaris = n * kotak + (n - 1) * jarak;
      return { x: (konten.lebar - lebarBaris) / 2 + i * (kotak + jarak) + kotak / 2, y: konten.tinggi * 0.55 };
    }
    return { x: konten.lebar / 2, y: ruangHeading + kotak / 2 + i * (kotak + labelH + jarak) };
  };

  // Langkah yang sedang berlangsung (untuk menyorot node dan garis).
  const aktif = alur.langkah
    .map((l) => ({ l, mulai: lokal(l.pada_kata) }))
    .filter(({ mulai }) => frame >= mulai && frame < mulai + DURASI_PAKET * fps + 12);

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: ruangHeading, display: "flex", justifyContent: "center", alignItems: "center", opacity: judul }}>
        <Heading teks={headingTampil(scene) ? scene.heading : ""} tema={tema} ukuran={72 * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
      </div>

      {/* garis penghubung antar node yang bersebelahan */}
      {sketsa ? (
        <svg width={konten.lebar} height={konten.tinggi} style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
          {alur.node.slice(0, -1).map((a, i) => {
            const b = alur.node[i + 1];
            const menyala = aktif.some(({ l }) => l.ke && [l.dari, l.ke].includes(a.id) && [l.dari, l.ke].includes(b.id));
            const pa = pusat(a.id);
            const pb = pusat(b.id);
            const warnaGaris = menyala ? w.aksen : w.teks;
            const p = progresTulis(frame, i * 5 + 3, 12);
            if (lanskap) {
              return (
                <PanahSketsa
                  key={a.id}
                  x1={pa.x + kotak / 2 + 10 * s}
                  y1={pa.y}
                  x2={pb.x - kotak / 2 - 10 * s}
                  y2={pa.y}
                  warna={warnaGaris}
                  tebal={4.5 * s}
                  kepala={16 * s}
                  seed={`${scene.id}-e-${a.id}`}
                  progres={p}
                />
              );
            }
            return (
              <PanahSketsa
                key={a.id}
                x1={pa.x}
                y1={pa.y + kotak / 2 + labelH + 6 * s}
                x2={pa.x}
                y2={pb.y - kotak / 2 - 10 * s}
                warna={warnaGaris}
                tebal={4.5 * s}
                kepala={16 * s}
                seed={`${scene.id}-e-${a.id}`}
                progres={p}
              />
            );
          })}
        </svg>
      ) : (
        alur.node.slice(0, -1).map((a, i) => {
          const b = alur.node[i + 1];
          const menyala = aktif.some(({ l }) => l.ke && [l.dari, l.ke].includes(a.id) && [l.dari, l.ke].includes(b.id));
          const pa = pusat(a.id);
          const pb = pusat(b.id);
          const warnaGaris = menyala ? w.aksen : w.garis;
          if (lanskap) {
            const xa = pa.x + kotak / 2 + 10 * s;
            const xb = pb.x - kotak / 2 - 10 * s;
            return <div key={a.id} style={{ position: "absolute", left: xa, width: xb - xa, top: pa.y - 2 * s, height: 4 * s, borderRadius: 2 * s, background: warnaGaris }} />;
          }
          const ya = pa.y + kotak / 2 + labelH + 6 * s;
          const yb = pb.y - kotak / 2 - 10 * s;
          return <div key={a.id} style={{ position: "absolute", top: ya, height: yb - ya, left: pa.x - 2 * s, width: 4 * s, borderRadius: 2 * s, background: warnaGaris }} />;
        })
      )}

      {/* node */}
      {alur.node.map((node, i) => {
        const frameAwal = i * 5;
        const sp = spring({ frame: frame - frameAwal, fps, config: { damping: 13 } });
        const pTulis = progresTulis(frame, frameAwal, 14);
        const sorot = aktif.some(({ l }) => l.dari === node.id || l.ke === node.id);
        const { x, y } = pusat(node.id);
        return (
          <div key={node.id} style={{ position: "absolute", left: x - kotak / 2, top: y - kotak / 2, width: kotak, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 * s, opacity: sketsa ? Math.min(1, pTulis * 3) : sp, transform: sketsa ? "none" : `scale(${interpolate(sp, [0, 1], [0.6, 1])})` }}>
            <div
              style={{
                position: "relative",
                width: kotak,
                height: kotak,
                boxSizing: "border-box",
                borderRadius: sketsa ? 0 : tema.sudut * 2.4 * s,
                background: sketsa ? "transparent" : w.panel,
                border: sketsa ? "none" : `${(sorot ? 5 : 3) * s}px solid ${sorot ? w.aksen : w.garis}`,
                boxShadow: !sketsa && sorot ? `0 0 ${40 * s}px ${w.aksen}55` : "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {sketsa && (
                <KotakSketsa
                  lebar={kotak}
                  tinggi={kotak}
                  warnaGaris={sorot ? w.aksen : w.teks}
                  warnaIsi={tema.gelap ? `${w.panel}B8` : `${w.panel}E6`}
                  tebal={(sorot ? 4.5 : 3.2) * s}
                  sudut={tema.sudut * 2 * s}
                  seed={`${scene.id}-a-${node.id}`}
                  progres={pTulis}
                  arsir={sorot}
                />
              )}
              <div style={{ position: "relative", zIndex: 1, display: "flex" }}>
                <Gambar gambar={node.gambar} ukuran={kotak * 0.52} tema={tema} warna={sorot ? w.aksen : w.teks} />
              </div>
            </div>
            <span style={{ fontFamily: keluargaFont(sketsa ? tema.font.judul : tema.font.teks), fontWeight: sketsa ? 700 : 800, fontSize: (sketsa ? 36 : 30) * s, color: w.teks, textAlign: "center" }}>{node.label}</span>
          </div>
        );
      })}

      {/* langkah: paket yang berjalan, atau label aksi di atas node */}
      {alur.langkah.map((l, i) => {
        const mulai = lokal(l.pada_kata);
        if (frame < mulai) return null;
        const t = (frame - mulai) / (DURASI_PAKET * fps);
        const lenyap = interpolate(frame - mulai, [DURASI_PAKET * fps + 6, DURASI_PAKET * fps + 16], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        if (lenyap <= 0) return null;
        const pil = (
          <div style={{ display: "flex", alignItems: "center", gap: 10 * s, padding: `${10 * s}px ${18 * s}px`, borderRadius: 999, background: w.aksen, color: w.panel, fontFamily: keluargaFont(tema.font.kode), fontWeight: 500, fontSize: 24 * s, whiteSpace: "nowrap" }}>
            {l.ikon && <Ikon id={l.ikon} ukuran={26 * s} warna={w.panel} tebal={2.2} />}
            {l.label}
          </div>
        );
        if (!l.ke) {
          const { x, y } = pusat(l.dari);
          const naik = spring({ frame: frame - mulai, fps, config: { damping: 12 } });
          const geser = interpolate(naik, [0, 1], [30 * s, 0]);
          return lanskap ? (
            <div key={i} style={{ position: "absolute", left: x, top: y - kotak / 2 - 70 * s, transform: `translate(-50%, ${geser}px)`, opacity: Math.min(naik, lenyap) }}>
              {pil}
            </div>
          ) : (
            <div key={i} style={{ position: "absolute", left: x + kotak / 2 + 24 * s, top: y, transform: `translate(${-geser}px, -50%)`, opacity: Math.min(naik, lenyap) }}>
              {pil}
            </div>
          );
        }
        const pa = pusat(l.dari);
        const pb = pusat(l.ke);
        const p = Math.min(1, Math.max(0, t));
        const halus = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        if (lanskap) {
          const x = pa.x + (pb.x - pa.x) * halus;
          return (
            <div key={i} style={{ position: "absolute", left: x, top: pa.y - kotak / 2 - 66 * s, transform: "translateX(-50%)", opacity: lenyap }}>
              {pil}
              <div style={{ width: 4 * s, height: 30 * s, margin: "0 auto", background: w.aksen }} />
            </div>
          );
        }
        const ya = pa.y + kotak / 2 + labelH;
        const yb = pb.y - kotak / 2;
        const turun = pb.y > pa.y;
        const y = turun ? ya + (yb - ya) * halus : pa.y - kotak / 2 + (pb.y + kotak / 2 + labelH - (pa.y - kotak / 2)) * halus;
        return (
          <div key={i} style={{ position: "absolute", left: pa.x, top: y, transform: "translate(-50%, -50%)", opacity: lenyap }}>
            {pil}
          </div>
        );
      })}
    </div>
  );
};
