import React from "react";
import { interpolate, spring } from "remotion";
import { headingTampil, modeSketsa } from "@creative-hub/core";
import { Heading } from "../components/Heading";
import { CoretanSketsa, GarisBawahSketsa, KotakSketsa } from "../components/Sketsa";
import { keluargaFont, koreksiFont } from "../fonts";
import { coretanTarget, progresTulis, sorotAktif, useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

const formatNilai = (nilai: number, satuan?: string, tampil?: string) => {
  if (tampil) return tampil;
  const bulat = Number.isInteger(nilai) ? String(nilai) : nilai.toFixed(1);
  return satuan ? `${bulat}${satuan.startsWith("%") || satuan.startsWith("x") ? "" : " "}${satuan}` : bulat;
};

/**
 * Grafik: bar, line, donut, angka counter, ranking, dan progress bar.
 * Mengikuti gaya tema (bersih atau coretan sketsa papan tulis).
 */
export const GrafikScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const g = scene.grafik;
  if (!g) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const lanskap = konten.lebar > konten.tinggi;

  const ruangHeading = headingTampil(scene) ? (lanskap ? 180 : 190) * s : 32 * s;
  const ruangSumber = g.sumber ? 54 * s : 12 * s;
  const judulOp = spring({ frame, fps, config: { damping: 13 } });
  const sorot = sorotAktif(scene, frame, fKata);

  const items = g.jenis === "ranking" ? [...g.data].sort((a, b) => b.nilai - a.nilai) : g.data;
  const maks = Math.max(1, ...items.map((d) => d.nilai));
  const total = Math.max(1, items.reduce((a, b) => a + b.nilai, 0));

  const warnaNada = (nada: "netral" | "baik" | "buruk", indeks: number) =>
    nada === "baik" ? w.sukses : nada === "buruk" ? w.bahaya : indeks % 2 === 0 ? w.aksen : w.aksen2;

  const fontJudul = keluargaFont(sketsa ? "caveat" : tema.font.judul);
  const fontTeks = keluargaFont(sketsa ? "caveat" : tema.font.teks);
  const korJudul = sketsa ? 1.2 : koreksiFont(tema.font.judul);
  const korTeks = sketsa ? 1.22 : koreksiFont(tema.font.teks);

  const areaTinggi = konten.tinggi - ruangHeading - ruangSumber;
  const areaLebar = konten.lebar;

  const isi = () => {
    if (g.jenis === "angka") {
      const kolom = lanskap || items.length > 1 ? Math.min(items.length, lanskap ? 3 : 1) : 1;
      const gap = 24 * s;
      const lebarKartu = Math.min(540 * s, (areaLebar - (kolom - 1) * gap) / kolom);
      const tinggiKartu = Math.min(areaTinggi * 0.85, (lanskap ? 340 : 250) * s);
      return (
        <div style={{ display: "flex", flexDirection: lanskap ? "row" : "column", flexWrap: "wrap", gap, alignItems: "center", justifyContent: "center", width: "100%", height: "100%" }}>
          {items.map((d, i) => {
            const mulai = d.pada_kata !== undefined ? fKata(d.pada_kata) : i * 8;
            const p = progresTulis(frame, mulai, 22);
            const sp = spring({ frame: frame - mulai, fps, config: { damping: 14 } });
            const nilaiNow = d.nilai * Math.min(1, p);
            const warna = warnaNada(d.nada, i);
            const coretan = coretanTarget(scene, d.id, frame, fKata);
            const disorot = sorot?.target === d.id;
            const teksAngka = p >= 0.96 && d.tampil ? d.tampil : formatNilai(Math.round(nilaiNow * 10) / 10, g.satuan);
            return (
              <div
                key={d.id}
                style={{
                  position: "relative",
                  width: lebarKartu,
                  height: tinggiKartu,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 12 * s,
                  padding: `${20 * s}px ${26 * s}px`,
                  boxSizing: "border-box",
                  background: sketsa ? "transparent" : w.panel,
                  border: sketsa ? "none" : `${(disorot ? 4 : 2) * s}px solid ${disorot ? w.aksen : w.garis}`,
                  borderRadius: sketsa ? 0 : tema.sudut * 1.8 * s,
                  opacity: sketsa ? Math.min(1, p * 3) : sp,
                  transform: sketsa ? "none" : `scale(${interpolate(sp, [0, 1], [0.85, 1])})`,
                }}
              >
                {sketsa && (
                  <KotakSketsa lebar={lebarKartu} tinggi={tinggiKartu} warnaGaris={disorot ? w.aksen : w.teks} warnaIsi={`${w.panel}C8`} tebal={(disorot ? 4.5 : 3) * s} sudut={tema.sudut * 1.5 * s} seed={`${scene.id}-g-${d.id}`} progres={Math.min(1, p * 1.4)} arsir={disorot} />
                )}
                <div style={{ position: "relative", zIndex: 1, fontFamily: fontJudul, fontWeight: 700, fontSize: 108 * korJudul * s, lineHeight: 1, color: warna }}>
                  {teksAngka}
                </div>
                <div style={{ position: "relative", zIndex: 1, fontFamily: fontTeks, fontWeight: 700, fontSize: 34 * korTeks * s, color: w.teks, textAlign: "center" }}>
                  {d.label}
                </div>
                {coretan && (
                  <CoretanSketsa jenis={coretan.aksi} lebar={lebarKartu} tinggi={tinggiKartu} warna={coretan.aksi === "coret" ? w.bahaya : w.aksen} tebal={4.5 * s} seed={`${scene.id}-gc-${d.id}`} progres={coretan.progres} />
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (g.jenis === "line") {
      const svgW = Math.min(areaLebar * 0.94, 1360 * s);
      const svgH = Math.min(areaTinggi * 0.8, (lanskap ? 580 : 720) * s);
      const padX = 84 * s;
      const padY = 70 * s;
      const plotW = svgW - padX * 2;
      const plotH = svgH - padY * 2;
      const titik = items.map((d, i) => ({
        d,
        x: padX + (items.length === 1 ? plotW / 2 : (i / (items.length - 1)) * plotW),
        y: padY + plotH - (d.nilai / maks) * plotH * 0.9,
      }));
      const pathD = titik.map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x} ${pt.y}`).join(" ");
      const progGaris = progresTulis(frame, 4, 24);
      return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%" }}>
          <svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`} style={{ overflow: "visible" }}>
            <line x1={padX} y1={padY} x2={padX} y2={padY + plotH} stroke={w.garis} strokeWidth={3 * s} strokeLinecap="round" />
            <line x1={padX} y1={padY + plotH} x2={padX + plotW} y2={padY + plotH} stroke={w.garis} strokeWidth={3 * s} strokeLinecap="round" />
            <path d={pathD} fill="none" stroke={w.aksen} strokeWidth={6 * s} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={progGaris >= 0.999 ? undefined : "2 2"} strokeDashoffset={progGaris >= 0.999 ? undefined : 2 * (1 - progGaris)} />
            {titik.map(({ d, x, y }, i) => {
              const muncul = d.pada_kata !== undefined ? fKata(d.pada_kata) : 6 + i * 5;
              const sp = spring({ frame: frame - muncul, fps, config: { damping: 12 } });
              const disorot = sorot?.target === d.id;
              const warna = d.nada === "buruk" ? w.bahaya : d.nada === "baik" ? w.sukses : w.aksen;
              return (
                <g key={d.id} opacity={sp}>
                  <circle cx={x} cy={y} r={(disorot ? 15 : 11) * s} fill={w.panel} stroke={warna} strokeWidth={5 * s} />
                  <text x={x} y={y - 24 * s} textAnchor="middle" fontFamily={fontJudul} fontWeight={700} fontSize={34 * korJudul * s} fill={warna}>
                    {formatNilai(d.nilai, g.satuan, d.tampil)}
                  </text>
                  <text x={x} y={padY + plotH + 42 * s} textAnchor="middle" fontFamily={fontTeks} fontWeight={700} fontSize={28 * korTeks * s} fill={w.teks}>
                    {d.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      );
    }

    if (g.jenis === "donut") {
      const uk = Math.min(areaLebar * (lanskap ? 0.42 : 0.62), areaTinggi * (lanskap ? 0.72 : 0.48), 520 * s);
      const r = uk * 0.37;
      const strokeW = uk * 0.16;
      const kel = 2 * Math.PI * r;
      let akumulasi = 0;
      const fokusItem = items.find((d) => sorot?.target === d.id) ?? items[0];
      return (
        <div style={{ display: "flex", flexDirection: lanskap ? "row" : "column", alignItems: "center", justifyContent: "center", gap: 44 * s, width: "100%", height: "100%" }}>
          <div style={{ position: "relative", width: uk, height: uk, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width={uk} height={uk} viewBox={`0 0 ${uk} ${uk}`} style={{ transform: "rotate(-90deg)" }}>
              <circle cx={uk / 2} cy={uk / 2} r={r} fill="none" stroke={w.garis} strokeWidth={strokeW} opacity={0.35} />
              {items.map((d, i) => {
                const fraksi = d.nilai / total;
                const mulai = d.pada_kata !== undefined ? fKata(d.pada_kata) : 4 + i * 6;
                const p = progresTulis(frame, mulai, 18);
                const panjang = kel * fraksi * p;
                const offset = -kel * akumulasi;
                akumulasi += fraksi;
                return (
                  <circle
                    key={d.id}
                    cx={uk / 2}
                    cy={uk / 2}
                    r={r}
                    fill="none"
                    stroke={warnaNada(d.nada, i)}
                    strokeWidth={sorot?.target === d.id ? strokeW * 1.12 : strokeW}
                    strokeDasharray={`${panjang} ${kel}`}
                    strokeDashoffset={offset}
                    strokeLinecap={sketsa ? "round" : "butt"}
                  />
                );
              })}
            </svg>
            <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", maxWidth: r * 1.35 }}>
              <span style={{ fontFamily: fontJudul, fontWeight: 700, fontSize: 64 * korJudul * s, color: w.aksen, lineHeight: 1 }}>
                {formatNilai(fokusItem.nilai, g.satuan, fokusItem.tampil)}
              </span>
              <span style={{ fontFamily: fontTeks, fontWeight: 700, fontSize: 26 * korTeks * s, color: w.teksRedup }}>{fokusItem.label}</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 * s, minWidth: lanskap ? 360 * s : "80%" }}>
            {items.map((d, i) => {
              const mulai = d.pada_kata !== undefined ? fKata(d.pada_kata) : 4 + i * 6;
              const sp = spring({ frame: frame - mulai, fps, config: { damping: 13 } });
              return (
                <div key={d.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 * s, opacity: sp }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 14 * s }}>
                    <span style={{ width: 22 * s, height: 22 * s, borderRadius: "50%", background: warnaNada(d.nada, i), flex: "none" }} />
                    <span style={{ fontFamily: fontTeks, fontWeight: 700, fontSize: 36 * korTeks * s, color: w.teks }}>{d.label}</span>
                  </div>
                  <span style={{ fontFamily: fontJudul, fontWeight: 700, fontSize: 38 * korJudul * s, color: warnaNada(d.nada, i) }}>
                    {formatNilai(d.nilai, g.satuan, d.tampil)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // bar, ranking, progress
    const lebarBaris = Math.min(areaLebar * 0.94, 1280 * s);
    return (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: (items.length > 4 ? 22 : 30) * s, width: lebarBaris, margin: "0 auto", height: "100%" }}>
        {items.map((d, i) => {
          const mulai = d.pada_kata !== undefined ? fKata(d.pada_kata) : 4 + i * 6;
          const p = progresTulis(frame, mulai, 18);
          const sp = spring({ frame: frame - mulai, fps, config: { damping: 13 } });
          const fraksi = g.jenis === "progress" && g.satuan === "%" ? Math.min(1, d.nilai / 100) : d.nilai / maks;
          const warna = warnaNada(d.nada, i);
          const coretan = coretanTarget(scene, d.id, frame, fKata);
          const disorot = sorot?.target === d.id;
          return (
            <div key={d.id} style={{ position: "relative", display: "flex", flexDirection: "column", gap: 10 * s, opacity: Math.min(1, sp * 1.4) }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 * s }}>
                <span style={{ fontFamily: fontTeks, fontWeight: 700, fontSize: 36 * korTeks * s, color: coretan?.aksi === "coret" ? w.teksRedup : w.teks }}>
                  {g.jenis === "ranking" ? `#${i + 1} · ` : ""}
                  {d.label}
                </span>
                <span style={{ fontFamily: fontJudul, fontWeight: 700, fontSize: 42 * korJudul * s, color: coretan?.aksi === "coret" ? w.bahaya : warna }}>
                  {formatNilai(Math.round(d.nilai * p * 10) / 10, g.satuan, p >= 0.96 ? d.tampil : undefined)}
                </span>
              </div>
              <div
                style={{
                  position: "relative",
                  height: (g.jenis === "progress" ? 30 : 38) * s,
                  borderRadius: sketsa ? 8 * s : 999,
                  background: `${w.garis}55`,
                  border: sketsa ? `${2.5 * s}px solid ${w.teks}` : disorot ? `${2.5 * s}px solid ${w.aksen}` : "none",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.max(2, fraksi * p * 100)}%`,
                    height: "100%",
                    borderRadius: sketsa ? 4 * s : 999,
                    background: coretan?.aksi === "coret" ? w.bahaya : warna,
                  }}
                />
              </div>
              {sketsa && <GarisBawahSketsa lebar={lebarBaris} tinggi={10 * s} warna={w.garis} tebal={2.5 * s} seed={`${scene.id}-b-${d.id}`} progres={p} />}
              {coretan && <CoretanSketsa jenis={coretan.aksi} lebar={lebarBaris} tinggi={90 * s} warna={coretan.aksi === "coret" ? w.bahaya : w.aksen} tebal={4.5 * s} seed={`${scene.id}-bc-${d.id}`} progres={coretan.progres} />}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi, display: "flex", flexDirection: "column" }}>
      {headingTampil(scene) && (
        <div style={{ height: ruangHeading, display: "flex", alignItems: "center", justifyContent: "center", opacity: judulOp }}>
          <Heading teks={scene.heading} tema={tema} ukuran={(lanskap ? 64 : 72) * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0 }}>{isi()}</div>
      {g.sumber && (
        <div style={{ height: ruangSumber, display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
          <span style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 22 * s, color: w.teksRedup }}>Sumber: {g.sumber}</span>
        </div>
      )}
    </div>
  );
};

