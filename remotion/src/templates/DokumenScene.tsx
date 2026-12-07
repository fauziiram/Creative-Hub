import React from "react";
import { interpolate, spring } from "remotion";
import { headingTampil, modeSketsa, type Dokumen } from "@creative-hub/core";
import { Heading } from "../components/Heading";
import { CoretanSketsa, GarisBawahSketsa, KotakSketsa } from "../components/Sketsa";
import { keluargaFont, koreksiFont } from "../fonts";
import { coretanTarget, progresTulis, useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

type PotonganTeks = { teks: string; sorot?: { indeks: number; gaya: Dokumen["sorotan"][number]["gaya"]; pada_kata: number } };

/** Memecah paragraf menjadi potongan biasa dan potongan yang diberi sorotan secara case-insensitive. */
const pecahSorotan = (paragraf: string, sorotan: Dokumen["sorotan"]): PotonganTeks[] => {
  const awal: PotonganTeks[] = [{ teks: paragraf }];
  return sorotan.reduce<PotonganTeks[]>((hasil, sr, idx) => {
    const target = sr.teks.toLowerCase();
    const lanjut: PotonganTeks[] = [];
    for (const seg of hasil) {
      if (seg.sorot) {
        lanjut.push(seg);
        continue;
      }
      const pos = seg.teks.toLowerCase().indexOf(target);
      if (pos === -1) {
        lanjut.push(seg);
        continue;
      }
      if (pos > 0) lanjut.push({ teks: seg.teks.slice(0, pos) });
      lanjut.push({ teks: seg.teks.slice(pos, pos + sr.teks.length), sorot: { indeks: idx + 1, gaya: sr.gaya, pada_kata: sr.pada_kata } });
      if (pos + sr.teks.length < seg.teks.length) lanjut.push({ teks: seg.teks.slice(pos + sr.teks.length) });
    }
    return lanjut;
  }, awal);
};

/**
 * Dokumen: artikel web, kertas riset/PDF, koran digital, dan kutipan bersumber.
 * Bagian penting disorot stabilo, garis bawah, lingkaran, atau coretan sesuai narasi.
 */
export const DokumenScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const d = scene.dokumen;
  if (!d) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const lanskap = konten.lebar > konten.tinggi;

  const ruangHeading = headingTampil(scene) ? 160 * s : 24 * s;
  const judulOp = spring({ frame, fps, config: { damping: 13 } });
  const masuk = spring({ frame, fps, config: { damping: 14 } });

  const lebarKartu = Math.min(konten.lebar * 0.96, lanskap ? 1280 * s : 920 * s);
  const tinggiKartu = Math.min(konten.tinggi - ruangHeading - 30 * s, lanskap ? 680 * s : 920 * s);
  const gulir = interpolate(frame, [0, Math.max(30, waktu.durasi_frame)], [0, -16 * s], { extrapolateRight: "clamp" });

  const potongan = pecahSorotan(d.paragraf, d.sorotan);
  const labelBentuk: Record<Dokumen["bentuk"], string> = {
    artikel: "ARTIKEL WEB",
    riset: "JURNAL / PDF",
    koran: "BERITA KORAN",
    kutipan: "KUTIPAN SUMBER",
  };

  const fontJudul = keluargaFont(sketsa ? "caveat" : tema.font.judul);
  const fontTeks = keluargaFont(sketsa ? "caveat" : tema.font.teks);
  const korJudul = sketsa ? 1.18 : koreksiFont(tema.font.judul);
  const korTeks = sketsa ? 1.2 : koreksiFont(tema.font.teks);

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi, display: "flex", flexDirection: "column", alignItems: "center" }}>
      {headingTampil(scene) && (
        <div style={{ height: ruangHeading, display: "flex", alignItems: "center", justifyContent: "center", opacity: judulOp }}>
          <Heading teks={scene.heading} tema={tema} ukuran={(lanskap ? 60 : 68) * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
        </div>
      )}
      <div
        style={{
          position: "relative",
          width: lebarKartu,
          height: tinggiKartu,
          marginTop: 12 * s,
          boxSizing: "border-box",
          padding: `${32 * s}px ${38 * s}px`,
          background: sketsa ? "transparent" : w.panel,
          border: sketsa ? "none" : `${2 * s}px solid ${w.garis}`,
          borderTop: !sketsa && d.bentuk === "koran" ? `${8 * s}px double ${w.teks}` : undefined,
          borderRadius: sketsa ? 0 : tema.sudut * 1.8 * s,
          boxShadow: !sketsa ? (tema.gelap ? `0 ${20 * s}px ${50 * s}px rgba(0,0,0,0.4)` : `0 ${10 * s}px 0 ${w.aksen}`) : "none",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 20 * s,
          opacity: masuk,
          transform: `translateY(${interpolate(masuk, [0, 1], [36 * s, 0]) + gulir}px)`,
        }}
      >
        {sketsa && (
          <KotakSketsa lebar={lebarKartu} tinggi={tinggiKartu} warnaGaris={w.teks} warnaIsi={`${w.panel}DC`} tebal={3.2 * s} sudut={tema.sudut * 1.5 * s} seed={`${scene.id}-doc`} progres={progresTulis(frame, 0, 14)} />
        )}

        {/* Header dokumen sesuai varian */}
        <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", gap: 12 * s, borderBottom: `${2 * s}px solid ${w.garis}`, paddingBottom: 16 * s }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 * s }}>
            <span style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 21 * s, color: w.aksen2, letterSpacing: "0.06em" }}>
              {d.bentuk === "artikel" ? `https://${d.sumber.replace(/^https?:\/\//, "")}` : labelBentuk[d.bentuk]}
            </span>
            {d.tanggal && <span style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 21 * s, color: w.teksRedup }}>{d.tanggal}</span>}
          </div>
          <div style={{ fontFamily: fontJudul, fontWeight: 700, fontSize: (lanskap ? 42 : 44) * korJudul * s, lineHeight: 1.15, color: w.teks }}>
            {d.judul_dokumen}
          </div>
          {sketsa && <GarisBawahSketsa lebar={lebarKartu - 80 * s} tinggi={10 * s} warna={w.aksen} tebal={4 * s} seed={`${scene.id}-dh`} progres={progresTulis(frame, 2, 14)} />}
        </div>

        {/* Paragraf + sorotan bertahap sesuai pada_kata */}
        <div
          style={{
            position: "relative",
            zIndex: 1,
            flex: 1,
            display: "flex",
            alignItems: "center",
            fontFamily: fontTeks,
            fontWeight: 700,
            fontSize: (lanskap ? 38 : 42) * korTeks * s,
            lineHeight: 1.48,
            color: w.teks,
          }}
        >
          <p style={{ margin: 0 }}>
            {d.bentuk === "kutipan" && <span style={{ color: w.aksen, marginRight: 8 * s }}>“</span>}
            {potongan.map((seg, idx) => {
              if (!seg.sorot) return <span key={idx}>{seg.teks}</span>;
              const { indeks, gaya, pada_kata } = seg.sorot;
              const mulai = fKata(pada_kata);
              const p = progresTulis(frame, mulai, 14);
              const coretan = coretanTarget(scene, String(indeks), frame, fKata);
              const gayaAktif = coretan?.aksi ?? gaya;
              const progAktif = coretan ? coretan.progres : p;
              const warnaStabilo = gayaAktif === "coret" ? `${w.bahaya}44` : `${w.aksen}4D`;
              const warnaTeks = gayaAktif === "coret" ? w.bahaya : gayaAktif === "stabilo" ? w.teks : w.aksen;
              return (
                <span
                  key={idx}
                  style={{
                    position: "relative",
                    display: "inline",
                    padding: `${2 * s}px ${6 * s}px`,
                    borderRadius: 6 * s,
                    background:
                      gayaAktif === "stabilo"
                        ? `linear-gradient(to right, ${warnaStabilo} ${Math.round(progAktif * 100)}%, transparent ${Math.round(progAktif * 100)}%)`
                        : "transparent",
                    borderBottom: gayaAktif === "garis-bawah" && progAktif > 0 ? `${4 * s}px solid ${w.aksen}` : undefined,
                    outline: gayaAktif === "lingkari" && progAktif > 0.2 ? `${3 * s}px solid ${w.aksen}` : undefined,
                    textDecoration: gayaAktif === "coret" && progAktif > 0.2 ? "line-through" : undefined,
                    textDecorationThickness: gayaAktif === "coret" ? `${4 * s}px` : undefined,
                    color: progAktif > 0.1 ? warnaTeks : w.teks,
                  }}
                >
                  {seg.teks}
                </span>
              );
            })}
            {d.bentuk === "kutipan" && <span style={{ color: w.aksen, marginLeft: 8 * s }}>”</span>}
          </p>
        </div>

        {/* Badge sumber di bawah kartu */}
        <div style={{ position: "relative", zIndex: 1, display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: `${2 * s}px solid ${w.garis}`, paddingTop: 14 * s }}>
          <span style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 22 * s, color: w.teksRedup }}>Sumber: {d.sumber}</span>
          {d.sorotan.some((sr) => coretanTarget(scene, String(d.sorotan.indexOf(sr) + 1), frame, fKata)) && (
            <span style={{ position: "relative", width: 40 * s, height: 40 * s }}>
              <CoretanSketsa jenis="centang" lebar={40 * s} tinggi={40 * s} warna={w.sukses} tebal={4 * s} seed={`${scene.id}-dok-ok`} />
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

