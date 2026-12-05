import React from "react";
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from "remotion";
import { LATAR, type LatarId } from "@creative-hub/core";
import type { Tema } from "@creative-hub/core";

type Props = {
  latar: LatarId;
  tema: Tema;
  /** Frame absolut awal Sequence, supaya gerak latar menyambung antar scene. */
  mulaiFrame: number;
};

const alfa = (hex: string, a: number) =>
  hex + Math.round(a * 255).toString(16).padStart(2, "0");

/** Grid cetak biru: garis tipis dan garis utama tiap 4 sel, bergeser pelan. */
const Grid: React.FC<{ tema: Tema; t: number; s: number }> = ({ tema, t, s }) => {
  const sel = 64 * s;
  const geser = (t * 6 * s) % (sel * 4);
  const tipis = alfa(tema.warna.garis, 0.55);
  const tebal = alfa(tema.warna.garis, 1);
  return (
    <AbsoluteFill
      style={{
        backgroundImage: [
          `linear-gradient(${tebal} ${2 * s}px, transparent ${2 * s}px)`,
          `linear-gradient(90deg, ${tebal} ${2 * s}px, transparent ${2 * s}px)`,
          `linear-gradient(${tipis} ${1 * s}px, transparent ${1 * s}px)`,
          `linear-gradient(90deg, ${tipis} ${1 * s}px, transparent ${1 * s}px)`,
        ].join(", "),
        backgroundSize: `${sel * 4}px ${sel * 4}px, ${sel * 4}px ${sel * 4}px, ${sel}px ${sel}px, ${sel}px ${sel}px`,
        backgroundPosition: `${geser}px ${geser * 0.5}px`,
      }}
    />
  );
};

/** Matriks titik. */
const Titik: React.FC<{ tema: Tema; t: number; s: number }> = ({ tema, t, s }) => {
  const jarak = 40 * s;
  const geser = (t * 5 * s) % jarak;
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `radial-gradient(circle, ${alfa(tema.warna.garis, 1)} ${2.2 * s}px, transparent ${2.6 * s}px)`,
        backgroundSize: `${jarak}px ${jarak}px`,
        backgroundPosition: `0px ${-geser}px`,
      }}
    />
  );
};

/** Jalur sirkuit dengan denyut cahaya yang berjalan di sepanjang jalur. */
const Sirkuit: React.FC<{ tema: Tema; t: number; width: number; height: number; s: number }> = ({ tema, t, width, height, s }) => {
  const jalur = Array.from({ length: 12 }, (_, i) => {
    const r = (k: string) => random(`sirkuit-${k}-${i}`);
    const y = r("y") * height;
    const x0 = r("x") < 0.5 ? -20 : width + 20;
    const arah = x0 < 0 ? 1 : -1;
    const p1 = x0 + arah * (120 + r("a") * 260) * s;
    const turun = (r("t") < 0.5 ? -1 : 1) * (60 + r("b") * 80) * s;
    const p2 = p1 + arah * Math.abs(turun);
    const p3 = p2 + arah * (80 + r("c") * 240) * s;
    const d = `M ${x0} ${y} H ${p1} L ${p2} ${y + turun} H ${p3}`;
    const kecepatan = 0.08 + r("v") * 0.1;
    const fase = r("f");
    return { d, ujung: { x: p3, y: y + turun }, kecepatan, fase };
  });
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
      {jalur.map((j, i) => (
        <g key={i}>
          <path d={j.d} fill="none" stroke={tema.warna.garis} strokeWidth={3 * s} strokeLinejoin="round" />
          <circle cx={j.ujung.x} cy={j.ujung.y} r={7 * s} fill="none" stroke={tema.warna.garis} strokeWidth={3 * s} />
          <path
            d={j.d}
            pathLength={1000}
            fill="none"
            stroke={tema.warna.aksen}
            strokeOpacity={0.55}
            strokeWidth={3 * s}
            strokeLinecap="round"
            strokeDasharray="60 1940"
            strokeDashoffset={-(((t * j.kecepatan + j.fase) * 2000) % 2000)}
          />
        </g>
      ))}
    </svg>
  );
};

/** Partikel lama (gelembung, sel darah, bintik, polos) untuk tema ramah. */
const Partikel: React.FC<{ latar: LatarId; tema: Tema; t: number; width: number; height: number; s: number }> = ({ latar, tema, t, width, height, s }) => {
  const jumlah = LATAR[latar].partikel;
  const aksen = tema.warna.aksen;
  return (
    <>
      {Array.from({ length: jumlah }, (_, i) => {
        const r = (k: string) => random(`${latar}-${k}-${i}`);
        const dasar = latar === "bintik" ? 10 + r("u") * 14 : latar === "polos" ? 160 + r("u") * 220 : 40 + r("u") * 70;
        const ukuran = dasar * s;
        const kecepatan = (latar === "polos" ? 8 : 18 + r("v") * 30) * s;
        const rentang = height + ukuran * 2;
        const y = ((((r("y") * rentang - kecepatan * t) % rentang) + rentang) % rentang) - ukuran;
        const x = r("x") * width + Math.sin(t * (0.3 + r("f") * 0.4) + r("p") * 6.28) * 24 * s;
        const putar = (r("r") * 360 + t * (r("w") - 0.5) * 30) % 360;
        const terang = tema.gelap ? 0.12 : 0.22;
        let gaya: React.CSSProperties;
        if (latar === "sel-darah") {
          gaya = {
            background: `radial-gradient(circle, ${alfa(aksen, 0.12)} 0 32%, ${alfa(aksen, 0.38)} 48% 64%, transparent 70%)`,
            transform: `rotate(${putar}deg) scaleY(0.78)`,
          };
        } else if (latar === "gelembung") {
          gaya = {
            border: `${4 * s}px solid rgba(255,255,255,0.55)`,
            background: "radial-gradient(circle at 32% 30%, rgba(255,255,255,0.55) 0 10%, rgba(255,255,255,0.10) 18%)",
          };
        } else if (latar === "bintik") {
          gaya = { background: "rgba(255,255,255,0.6)" };
        } else {
          gaya = { background: `rgba(255,255,255,${terang})`, filter: `blur(${30 * s}px)` };
        }
        return (
          <div key={i} style={{ position: "absolute", left: x - ukuran / 2, top: y, width: ukuran, height: ukuran, borderRadius: "50%", ...gaya }} />
        );
      })}
    </>
  );
};

/** Latar papan tulis / blue board: bingkai kapur tipis, garis buku samar, dan coretan kapur halus. */
const PapanTulis: React.FC<{ tema: Tema; t: number; width: number; height: number; s: number }> = ({ tema, t, width, height, s }) => {
  const kapur = alfa(tema.warna.teks, 0.14);
  const aksen = alfa(tema.warna.aksen, 0.22);
  const item = Array.from({ length: 12 }, (_, i) => {
    const r = (k: string) => random(`papan-${k}-${i}`);
    const x = r("x") * width;
    const y = (r("y") * height + Math.sin(t * 0.4 + i) * 14 * s) % height;
    const jenis = i % 4;
    const putar = (r("r") - 0.5) * 28;
    return { x, y, jenis, putar, ukuran: (22 + r("u") * 18) * s };
  });
  return (
    <AbsoluteFill>
      {/* Tekstur garis papan tipis */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${alfa(tema.warna.garis, 0.22)} ${1 * s}px, transparent ${1 * s}px)`,
          backgroundSize: `100% ${72 * s}px`,
        }}
      />
      {/* Bingkai kapur halus */}
      <div
        style={{
          position: "absolute",
          inset: 28 * s,
          border: `${2 * s}px dashed ${kapur}`,
          borderRadius: 16 * s,
          pointerEvents: "none",
        }}
      />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {item.map((d, i) => (
          <g key={i} transform={`translate(${d.x} ${d.y}) rotate(${d.putar})`} fill="none" stroke={i % 3 === 0 ? aksen : kapur} strokeWidth={2.5 * s} strokeLinecap="round" strokeLinejoin="round">
            {d.jenis === 0 && <path d={`M ${-d.ukuran * 0.5} 0 Q 0 ${-d.ukuran * 0.45} ${d.ukuran * 0.5} 0`} />}
            {d.jenis === 1 && <path d={`M 0 ${-d.ukuran * 0.5} L ${d.ukuran * 0.14} ${-d.ukuran * 0.14} L ${d.ukuran * 0.5} 0 L ${d.ukuran * 0.14} ${d.ukuran * 0.14} L 0 ${d.ukuran * 0.5} L ${-d.ukuran * 0.14} ${d.ukuran * 0.14} L ${-d.ukuran * 0.5} 0 L ${-d.ukuran * 0.14} ${-d.ukuran * 0.14} Z`} />}
            {d.jenis === 2 && <path d={`M ${-d.ukuran * 0.5} 0 H ${d.ukuran * 0.4} M ${d.ukuran * 0.18} ${-d.ukuran * 0.22} L ${d.ukuran * 0.45} 0 L ${d.ukuran * 0.18} ${d.ukuran * 0.22}`} />}
            {d.jenis === 3 && <circle cx={0} cy={0} r={d.ukuran * 0.38} strokeDasharray={`${6 * s} ${6 * s}`} />}
          </g>
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/** Latar kertas sketsa / doodle: titik buku catatan + coretan doodle mengambang. */
const Sketsa: React.FC<{ tema: Tema; t: number; width: number; height: number; s: number }> = ({ tema, t, width, height, s }) => {
  const tinta = alfa(tema.warna.teks, 0.12);
  const aksen = alfa(tema.warna.aksen, 0.24);
  const aksen2 = alfa(tema.warna.aksen2, 0.22);
  const coretan = Array.from({ length: 14 }, (_, i) => {
    const r = (k: string) => random(`sketsa-${k}-${i}`);
    const x = r("x") * width;
    const y = ((((r("y") * height - t * (12 + r("v") * 12) * s) % height) + height) % height);
    const putar = (r("r") - 0.5) * 35 + Math.sin(t * 0.6 + i) * 6;
    const u = (20 + r("u") * 20) * s;
    const warna = i % 3 === 0 ? aksen : i % 3 === 1 ? aksen2 : tinta;
    return { x, y, putar, u, jenis: i % 4, warna };
  });
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(circle, ${alfa(tema.warna.garis, 0.75)} ${1.8 * s}px, transparent ${2.2 * s}px)`,
          backgroundSize: `${36 * s}px ${36 * s}px`,
        }}
      />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {coretan.map((c, i) => (
          <g key={i} transform={`translate(${c.x} ${c.y}) rotate(${c.putar})`} fill="none" stroke={c.warna} strokeWidth={3 * s} strokeLinecap="round" strokeLinejoin="round">
            {c.jenis === 0 && <path d={`M ${-c.u * 0.6} 0 Q ${-c.u * 0.3} ${-c.u * 0.35} 0 0 T ${c.u * 0.6} 0`} />}
            {c.jenis === 1 && <path d={`M ${-c.u * 0.25} ${-c.u * 0.45} Q ${-c.u * 0.45} 0 ${-c.u * 0.25} ${c.u * 0.45} M ${c.u * 0.25} ${-c.u * 0.45} Q ${c.u * 0.45} 0 ${c.u * 0.25} ${c.u * 0.45}`} />}
            {c.jenis === 2 && <polygon points={`0,${-c.u * 0.45} ${c.u * 0.42},${c.u * 0.35} ${-c.u * 0.42},${c.u * 0.35}`} />}
            {c.jenis === 3 && <path d={`M ${-c.u * 0.35} 0 A ${c.u * 0.35} ${c.u * 0.35} 0 1 1 ${c.u * 0.3} ${c.u * 0.16}`} />}
          </g>
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/** Latar UI Animation: pendar aksen lembut + kartu wireframe UI mengambang halus. */
const UiKanvas: React.FC<{ tema: Tema; t: number; width: number; height: number; s: number }> = ({ tema, t, width, height, s }) => {
  const kartu = Array.from({ length: 6 }, (_, i) => {
    const r = (k: string) => random(`ui-${k}-${i}`);
    const w = (140 + r("w") * 120) * s;
    const h = (84 + r("h") * 64) * s;
    const x = r("x") * (width - w);
    const y = r("y") * (height - h) + Math.sin(t * 0.7 + i * 1.3) * 18 * s;
    return { x, y, w, h, aksen: i % 2 === 0 ? tema.warna.aksen : tema.warna.aksen2 };
  });
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: width * 0.12,
          top: height * 0.08,
          width: 480 * s,
          height: 480 * s,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${alfa(tema.warna.aksen, 0.14)} 0%, transparent 70%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: width * 0.08,
          bottom: height * 0.1,
          width: 440 * s,
          height: 440 * s,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${alfa(tema.warna.aksen2, 0.16)} 0%, transparent 70%)`,
        }}
      />
      {kartu.map((k, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: k.x,
            top: k.y,
            width: k.w,
            height: k.h,
            borderRadius: 14 * s,
            border: `${1.5 * s}px solid ${alfa(tema.warna.garis, 0.7)}`,
            background: alfa(tema.warna.panel, 0.45),
            padding: 14 * s,
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: 10 * s,
          }}
        >
          <div style={{ width: "42%", height: 8 * s, borderRadius: 4 * s, background: alfa(k.aksen, 0.25) }} />
          <div style={{ width: "78%", height: 6 * s, borderRadius: 3 * s, background: alfa(tema.warna.garis, 0.55) }} />
          <div style={{ width: "58%", height: 6 * s, borderRadius: 3 * s, background: alfa(tema.warna.garis, 0.4) }} />
        </div>
      ))}
    </AbsoluteFill>
  );
};

/**
 * Latar scene. Warna selalu dari tema; jenis latar dari scene atau bawaan tema.
 * Semua gerak deterministik (nomor frame dan random() ber-seed).
 */
export const Latar: React.FC<Props> = ({ latar, tema, mulaiFrame }) => {
  const frame = useCurrentFrame() + mulaiFrame;
  const { width, height, fps } = useVideoConfig();
  const s = Math.min(width, height) / 1080;
  const t = frame / fps;
  const latarWarna = tema.warna.latar.length > 1 ? `linear-gradient(165deg, ${tema.warna.latar.join(", ")})` : tema.warna.latar[0];

  return (
    <AbsoluteFill style={{ background: latarWarna, overflow: "hidden" }}>
      {latar === "grid" && <Grid tema={tema} t={t} s={s} />}
      {latar === "titik" && <Titik tema={tema} t={t} s={s} />}
      {latar === "sirkuit" && <Sirkuit tema={tema} t={t} width={width} height={height} s={s} />}
      {latar === "papan-tulis" && <PapanTulis tema={tema} t={t} width={width} height={height} s={s} />}
      {latar === "sketsa" && <Sketsa tema={tema} t={t} width={width} height={height} s={s} />}
      {latar === "ui-kanvas" && <UiKanvas tema={tema} t={t} width={width} height={height} s={s} />}
      {LATAR[latar].partikel > 0 && <Partikel latar={latar} tema={tema} t={t} width={width} height={height} s={s} />}
      {tema.gelap && (
        // Vignette lembut supaya konten di tengah lebih menonjol.
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.45) 100%)" }} />
      )}
    </AbsoluteFill>
  );
};
