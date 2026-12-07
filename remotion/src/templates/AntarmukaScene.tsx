import React from "react";
import { Img, interpolate, spring, staticFile } from "remotion";
import { headingTampil, modeSketsa } from "@creative-hub/core";
import { Heading } from "../components/Heading";
import { KotakSketsa } from "../components/Sketsa";
import { keluargaFont, koreksiFont } from "../fonts";
import { useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/**
 * Antarmuka: mockup jendela browser atau ponsel dengan komponen UI interaktif
 * serta kursor animasi yang bergerak, klik, dan memberi tanda mengikuti narasi.
 */
export const AntarmukaScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const a = scene.antarmuka;
  if (!a) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const lanskap = konten.lebar > konten.tinggi;

  const ruangHeading = headingTampil(scene) ? 160 * s : 24 * s;
  const judulOp = spring({ frame, fps, config: { damping: 13 } });
  const masuk = spring({ frame, fps, config: { damping: 14 } });

  const ponsel = a.wadah === "ponsel";
  const lebarFrame = ponsel ? Math.min(konten.lebar * 0.86, 620 * s) : Math.min(konten.lebar * 0.96, lanskap ? 1240 * s : 900 * s);
  const tinggiFrame = Math.min(konten.tinggi - ruangHeading - 30 * s, ponsel ? (lanskap ? 700 : 1040) * s : (lanskap ? 680 : 880) * s);
  const frameX = (konten.lebar - lebarFrame) / 2;
  const frameY = ruangHeading + Math.max(8 * s, (konten.tinggi - ruangHeading - tinggiFrame) / 2);

  const headerH = (ponsel ? 64 : 62) * s;
  const isiPad = 24 * s;
  const nKomp = a.komponen.length;
  const kolom = !ponsel && lanskap && nKomp > 2 ? 2 : 1;
  const baris = Math.ceil(nKomp / kolom);
  const gap = 16 * s;
  const isiW = lebarFrame - isiPad * 2;
  const isiH = tinggiFrame - headerH - isiPad * 2;
  const kompW = (isiW - (kolom - 1) * gap) / kolom;
  const kompH = Math.min(168 * s, (isiH - (baris - 1) * gap) / baris);

  const posKomponen = new Map<string, { x: number; y: number }>();
  a.komponen.forEach((k, i) => {
    const col = i % kolom;
    const row = Math.floor(i / kolom);
    posKomponen.set(k.id, {
      x: isiPad + col * (kompW + gap) + kompW * 0.5,
      y: headerH + isiPad + row * (kompH + gap) + kompH * 0.5,
    });
  });

  // Hitung posisi & aksi kursor pada frame sekarang
  const aksiUrut = [...a.aksi_kursor].sort((x, y) => x.pada_kata - y.pada_kata);
  let idxAktif = 0;
  for (let i = 0; i < aksiUrut.length; i++) {
    if (frame >= fKata(aksiUrut[i].pada_kata)) idxAktif = i;
  }
  const aktif = aksiUrut[idxAktif];
  const sebelum = idxAktif > 0 ? aksiUrut[idxAktif - 1] : null;
  const fMulai = fKata(aktif.pada_kata);
  const posKe = posKomponen.get(aktif.target) ?? { x: lebarFrame / 2, y: tinggiFrame / 2 };
  const posDari = sebelum ? posKomponen.get(sebelum.target) ?? posKe : { x: posKe.x - 90 * s, y: posKe.y + 80 * s };
  const tPindah = interpolate(frame, [fMulai - 6, fMulai + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const kursorX = interpolate(tPindah, [0, 1], [posDari.x, posKe.x]);
  const kursorY = interpolate(tPindah, [0, 1], [posDari.y, posKe.y]);
  const klikProg = aktif.gerakan === "klik" ? interpolate(frame, [fMulai + 6, fMulai + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const skalaKursor = aktif.gerakan === "klik" && klikProg > 0 && klikProg < 0.7 ? 0.82 : 1;

  const fontJudul = keluargaFont(sketsa ? "caveat" : tema.font.judul);
  const fontTeks = keluargaFont(sketsa ? "caveat" : tema.font.teks);
  const korJudul = sketsa ? 1.18 : koreksiFont(tema.font.judul);
  const korTeks = sketsa ? 1.18 : koreksiFont(tema.font.teks);

  const warnaNada = (nada: "netral" | "baik" | "buruk") =>
    nada === "baik" ? w.sukses : nada === "buruk" ? w.bahaya : w.aksen;

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi }}>
      {headingTampil(scene) && (
        <div style={{ height: ruangHeading, display: "flex", alignItems: "center", justifyContent: "center", opacity: judulOp }}>
          <Heading teks={scene.heading} tema={tema} ukuran={(lanskap ? 60 : 68) * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
        </div>
      )}

      {/* Bingkai Browser / Ponsel */}
      <div
        style={{
          position: "absolute",
          left: frameX,
          top: frameY,
          width: lebarFrame,
          height: tinggiFrame,
          boxSizing: "border-box",
          background: sketsa ? "transparent" : w.panel,
          border: sketsa ? "none" : `${(ponsel ? 6 : 2.5) * s}px solid ${ponsel ? w.teksRedup : w.garis}`,
          borderRadius: (ponsel ? 42 : tema.sudut * 2) * s,
          boxShadow: !sketsa ? (tema.gelap ? `0 ${24 * s}px ${60 * s}px rgba(0,0,0,0.45)` : `0 ${12 * s}px 0 ${w.aksen}`) : "none",
          overflow: "hidden",
          opacity: masuk,
          transform: `translateY(${interpolate(masuk, [0, 1], [32 * s, 0])}px)`,
        }}
      >
        {sketsa && (
          <KotakSketsa lebar={lebarFrame} tinggi={tinggiFrame} warnaGaris={w.teks} warnaIsi={`${w.panel}DE`} tebal={3.5 * s} sudut={(ponsel ? 36 : tema.sudut * 1.8) * s} seed={`${scene.id}-ui`} />
        )}

        {a.gambar_latar && (
          <Img src={staticFile(a.gambar_latar)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.25 }} />
        )}

        {/* Top bar browser / ponsel */}
        <div
          style={{
            position: "relative",
            zIndex: 1,
            height: headerH,
            display: "flex",
            alignItems: "center",
            justifyContent: ponsel ? "center" : "flex-start",
            gap: 10 * s,
            padding: `0 ${20 * s}px`,
            borderBottom: `${2 * s}px solid ${w.garis}`,
          }}
        >
          {!ponsel && (
            <>
              {[0, 1, 2].map((i) => (
                <span key={i} style={{ width: 12 * s, height: 12 * s, borderRadius: "50%", background: w.garis }} />
              ))}
            </>
          )}
          <div
            style={{
              marginLeft: ponsel ? 0 : 12 * s,
              flex: ponsel ? "none" : 1,
              padding: `${6 * s}px ${16 * s}px`,
              borderRadius: 999,
              background: `${w.garis}55`,
              fontFamily: keluargaFont(tema.font.kode),
              fontSize: 20 * s,
              color: w.teksRedup,
              textAlign: ponsel ? "center" : "left",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {a.judul_jendela}
          </div>
        </div>

        {/* Komponen UI di dalam layar */}
        <div
          style={{
            position: "relative",
            zIndex: 1,
            padding: isiPad,
            display: "grid",
            gridTemplateColumns: `repeat(${kolom}, 1fr)`,
            gap,
          }}
        >
          {a.komponen.map((k) => {
            const disorot = aktif.target === k.id && frame >= fMulai;
            const warna = warnaNada(k.nada);
            const tombol = k.jenis === "tombol";
            const input = k.jenis === "input";
            return (
              <div
                key={k.id}
                style={{
                  height: kompH,
                  boxSizing: "border-box",
                  padding: `${14 * s}px ${20 * s}px`,
                  borderRadius: (tombol ? 999 : tema.sudut * 1.4) * s,
                  background: tombol ? warna : input ? `${w.latar[0]}` : `${w.garis}30`,
                  border: `${(disorot ? 4 : 2) * s}px ${input ? "solid" : "solid"} ${disorot ? w.aksen : tombol ? warna : w.garis}`,
                  boxShadow: disorot ? `0 0 ${24 * s}px ${w.aksen}44` : "none",
                  display: "flex",
                  flexDirection: k.jenis === "daftar" ? "row" : "column",
                  alignItems: tombol ? "center" : k.jenis === "daftar" ? "center" : "flex-start",
                  justifyContent: tombol ? "center" : k.jenis === "daftar" ? "space-between" : "center",
                  gap: 6 * s,
                }}
              >
                <span
                  style={{
                    fontFamily: tombol ? fontJudul : fontTeks,
                    fontWeight: 700,
                    fontSize: (tombol ? 34 : 28) * (tombol ? korJudul : korTeks) * s,
                    color: tombol ? (tema.gelap ? w.panel : "#FFFFFF") : w.teksRedup,
                  }}
                >
                  {k.label}
                </span>
                {k.nilai && !tombol && (
                  <span
                    style={{
                      fontFamily: fontJudul,
                      fontWeight: 700,
                      fontSize: (k.jenis === "metrik" ? 42 : 30) * korJudul * s,
                      color: k.nada === "netral" ? w.teks : warna,
                    }}
                  >
                    {k.nilai}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Ripple klik + Tooltip catatan + Kursor animasi */}
        {klikProg > 0 && klikProg < 1 && (
          <div
            style={{
              position: "absolute",
              left: kursorX,
              top: kursorY,
              width: 72 * s,
              height: 72 * s,
              borderRadius: "50%",
              border: `${4 * s}px solid ${w.aksen}`,
              transform: `translate(-50%, -50%) scale(${0.4 + klikProg * 1.1})`,
              opacity: 1 - klikProg,
              pointerEvents: "none",
              zIndex: 4,
            }}
          />
        )}

        {aktif.catatan && frame >= fMulai && (
          <div
            style={{
              position: "absolute",
              left: Math.min(lebarFrame - 220 * s, Math.max(20 * s, kursorX + 22 * s)),
              top: Math.max(headerH + 10 * s, kursorY - 56 * s),
              padding: `${6 * s}px ${14 * s}px`,
              borderRadius: 999,
              background: aktif.gerakan === "peringatan" ? w.bahaya : aktif.gerakan === "centang" ? w.sukses : w.aksen,
              color: tema.gelap ? w.panel : "#FFFFFF",
              fontFamily: fontTeks,
              fontWeight: 700,
              fontSize: 24 * korTeks * s,
              whiteSpace: "nowrap",
              zIndex: 5,
            }}
          >
            {aktif.catatan}
          </div>
        )}

        <svg
          width={44 * s}
          height={44 * s}
          viewBox="0 0 36 36"
          style={{
            position: "absolute",
            left: kursorX,
            top: kursorY,
            transform: `translate(-4px, -4px) scale(${skalaKursor})`,
            overflow: "visible",
            pointerEvents: "none",
            zIndex: 6,
            filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.45))",
          }}
        >
          <path d="M4 3 L4 29 L11 22 L17 32 L21 30 L15 20 L25 20 Z" fill="#FFFFFF" stroke="#111318" strokeWidth={2.5} strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
};

