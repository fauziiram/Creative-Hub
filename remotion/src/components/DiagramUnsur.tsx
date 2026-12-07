import React from "react";
import { interpolate, spring } from "remotion";
import { modeSketsa, type Diagram, type Tema } from "@creative-hub/core";
import { Gambar } from "./Gambar";
import { CatatanTulis, CoretanSketsa, KotakSketsa, PanahSketsa } from "./Sketsa";
import { keluargaFont, ukuranMuat } from "../fonts";
import { progresTulis } from "../lib/adegan";

type Coretan = { aksi: "lingkari" | "coret"; progres: number } | null;
type Titik = { x: number; y: number };

/** Titik di tepi kotak (setengah lebar hw, setengah tinggi hh) ke arah (dx, dy). */
const tepi = (cx: number, cy: number, hw: number, hh: number, dx: number, dy: number) => {
  const sx = dx === 0 ? Infinity : hw / Math.abs(dx);
  const sy = dy === 0 ? Infinity : hh / Math.abs(dy);
  const k = Math.min(sx, sy);
  return { x: cx + dx * k, y: cy + dy * k };
};

/**
 * Panah antar node diagram (di dalam <svg>). Digambar dari `mulai` selama 14
 * frame; label muncul di tengah panah.
 */
export const EdgeDiagram: React.FC<{
  a: Titik;
  b: Titik;
  lebarKotak: number;
  tinggiKotak: number;
  frame: number;
  mulai: number;
  tema: Tema;
  s: number;
  lanskap: boolean;
  label?: string;
  menyala: boolean;
  coretan: Coretan;
  seed: string;
  /** Lebar maksimal label pada tata menurun. */
  lebarLabelMaks: number;
  redup?: number;
}> = ({ a, b, lebarKotak, tinggiKotak, frame, mulai, tema, s, lanskap, label, menyala, coretan, seed, lebarLabelMaks, redup = 1 }) => {
  const p = interpolate(frame, [mulai, mulai + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (p <= 0) return null;
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const jarak = Math.hypot(dx, dy) || 1;
  const ux = dx / jarak;
  const uy = dy / jarak;
  const celah = 10 * s;
  const p0 = tepi(a.x, a.y, lebarKotak / 2 + celah, tinggiKotak / 2 + celah, ux, uy);
  const p1 = tepi(b.x, b.y, lebarKotak / 2 + celah, tinggiKotak / 2 + celah, -ux, -uy);
  const panjang = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const ujung = { x: p0.x + (p1.x - p0.x) * p, y: p0.y + (p1.y - p0.y) * p };
  const kepala = 18 * s;
  const warna = coretan?.aksi === "coret" ? w.bahaya : menyala || coretan?.aksi === "lingkari" ? w.aksen : sketsa ? w.teks : w.teksRedup;
  const fontLabel = sketsa ? tema.font.judul : tema.font.kode;
  return (
    <g opacity={redup}>
      {sketsa ? (
        <PanahSketsa x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} warna={warna} tebal={4.5 * s} kepala={kepala} seed={seed} progres={p} />
      ) : (
        <>
          <line x1={p0.x} y1={p0.y} x2={ujung.x} y2={ujung.y} stroke={warna} strokeWidth={(menyala ? 6 : 4) * s} strokeLinecap="round" />
          {p > 0.95 && (
            <polygon
              points={`${p1.x},${p1.y} ${p1.x - ux * kepala - uy * kepala * 0.55},${p1.y - uy * kepala + ux * kepala * 0.55} ${p1.x - ux * kepala + uy * kepala * 0.55},${p1.y - uy * kepala - ux * kepala * 0.55}`}
              fill={warna}
            />
          )}
        </>
      )}
      {label && p > 0.6 && panjang > 80 * s && (
        <text
          x={(p0.x + p1.x) / 2 + (lanskap ? 0 : 16 * s)}
          y={(p0.y + p1.y) / 2 + (lanskap ? 42 * s : 8 * s)}
          textAnchor={lanskap ? "middle" : "start"}
          fontFamily={keluargaFont(fontLabel)}
          fontWeight={sketsa ? 700 : 500}
          fontSize={ukuranMuat({ teks: label, font: fontLabel, berat: sketsa ? 700 : 500, ukuran: (sketsa ? 34 : 26) * s, lebarMaks: lanskap ? panjang - 12 * s : lebarLabelMaks })}
          fill={coretan?.aksi === "coret" ? w.bahaya : w.teksRedup}
        >
          {label}
        </text>
      )}
    </g>
  );
};

/** Kotak node diagram: muncul (pegas atau ditulis tangan), bisa disorot, dilingkari, atau dicoret. */
export const NodeDiagram: React.FC<{
  node: Diagram["node"][number];
  pos: Titik;
  lebarKotak: number;
  tinggiKotak: number;
  frame: number;
  fps: number;
  frameAwal: number;
  tema: Tema;
  s: number;
  disorot: boolean;
  coretan: Coretan;
  seed: string;
  /** Ada node lain yang bergambar: label rata kiri supaya sejajar. */
  adaGambar: boolean;
  /** 0..1, node yang tidak sedang dibahas di kanvas diredupkan. */
  redup?: number;
}> = ({ node: n, pos, lebarKotak, tinggiKotak, frame, fps, frameAwal, tema, s, disorot, coretan, seed, adaGambar, redup = 1 }) => {
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const sp = spring({ frame: frame - frameAwal, fps, config: { damping: 13 } });
  const pTulis = progresTulis(frame, frameAwal, 15);
  const warnaGaris = coretan?.aksi === "coret" ? w.bahaya : disorot || coretan?.aksi === "lingkari" ? w.aksen : sketsa ? w.teks : w.garis;
  const fontLabel = sketsa ? tema.font.judul : tema.font.teks;
  const ukuranGambar = Math.min(tinggiKotak * 0.5, 76 * s);
  const muncul = sketsa ? interpolate(pTulis, [0, 0.25], [0, 1], { extrapolateRight: "clamp" }) : sp;
  return (
    <div
      // Penanda untuk thumbnail: kartu scene di-zoom ke node yang difokuskan.
      data-node-label={n.label}
      style={{
        position: "absolute",
        left: pos.x - lebarKotak / 2,
        top: pos.y - tinggiKotak / 2,
        width: lebarKotak,
        height: tinggiKotak,
        boxSizing: "border-box",
        borderRadius: sketsa ? 0 : tema.sudut * 1.6 * s,
        background: sketsa ? "transparent" : w.panel,
        border: sketsa ? "none" : `${(disorot ? 5 : 3) * s}px solid ${warnaGaris}`,
        boxShadow: !sketsa && disorot ? `0 0 ${40 * s}px ${w.aksen}55` : "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 16 * s,
        padding: `0 ${18 * s}px`,
        opacity: muncul * redup,
        transform: sketsa ? "none" : `scale(${interpolate(sp, [0, 1], [0.7, 1])})`,
      }}
    >
      {sketsa && (
        <KotakSketsa
          lebar={lebarKotak}
          tinggi={tinggiKotak}
          warnaGaris={warnaGaris}
          warnaIsi={tema.gelap ? `${w.panel}B8` : `${w.panel}E6`}
          tebal={(disorot || coretan ? 4.5 : 3.2) * s}
          sudut={tema.sudut * 1.5 * s}
          seed={seed}
          progres={pTulis}
          arsir={disorot || coretan?.aksi === "lingkari"}
        />
      )}
      {n.gambar && (
        <div style={{ position: "relative", zIndex: 1, display: "flex" }}>
          <Gambar gambar={n.gambar} ukuran={ukuranGambar} tema={tema} warna={coretan?.aksi === "coret" ? w.bahaya : disorot ? w.aksen : w.teks} />
        </div>
      )}
      <span
        style={{
          position: "relative",
          zIndex: 1,
          fontFamily: keluargaFont(fontLabel),
          fontWeight: sketsa ? 700 : 800,
          fontSize: ukuranMuat({
            teks: n.label,
            font: fontLabel,
            berat: sketsa ? 700 : 800,
            ukuran: Math.min((sketsa ? 48 : 42) * s, tinggiKotak * (sketsa ? 0.36 : 0.32)),
            // Ruang label: lebar kotak dikurangi ikon dan jarak tepi.
            lebarMaks: lebarKotak * 0.86 - (adaGambar ? ukuranGambar + 14 * s : 0),
            perKata: true,
          }),
          lineHeight: 1.12,
          color: w.teks,
          textAlign: adaGambar ? "left" : "center",
        }}
      >
        {n.label}
      </span>
      {coretan && (
        <CoretanSketsa
          jenis={coretan.aksi}
          lebar={lebarKotak}
          tinggi={tinggiKotak}
          warna={coretan.aksi === "coret" ? w.bahaya : w.aksen}
          tebal={5.5 * s}
          seed={`${seed}-cor`}
          progres={coretan.progres}
        />
      )}
      {n.catatan && (
        <CatatanTulis
          teks={n.catatan}
          warna={coretan?.aksi === "coret" ? w.bahaya : w.aksen}
          s={s}
          font={sketsa ? tema.font.judul : "caveat"}
          progres={progresTulis(frame, frameAwal + 10, 10)}
          gaya={{ position: "absolute", top: -38 * s, right: -8 * s, zIndex: 2 }}
        />
      )}
    </div>
  );
};
