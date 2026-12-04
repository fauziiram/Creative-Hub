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
      {LATAR[latar].partikel > 0 && <Partikel latar={latar} tema={tema} t={t} width={width} height={height} s={s} />}
      {tema.gelap && (
        // Vignette lembut supaya konten di tengah lebih menonjol.
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.45) 100%)" }} />
      )}
    </AbsoluteFill>
  );
};
