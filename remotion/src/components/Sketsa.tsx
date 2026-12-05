import React from "react";
import { interpolate, random } from "remotion";
import type { FontId } from "@creative-hub/core";
import { keluargaFont, koreksiFont } from "../fonts";

const acak = (seed: string) => (random(seed) - 0.5) * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

const atributTulis = (progres: number) => {
  const p = clamp(progres);
  if (p >= 0.999) return {};
  return {
    pathLength: 1,
    strokeDasharray: "2 2",
    strokeDashoffset: 2 * (1 - p),
  };
};

/** Membuat path garis tangan sedikit melengkung secara deterministik. */
const pathGarisTangan = (x1: number, y1: number, x2: number, y2: number, seed: string, lengkung = 0) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const jarak = Math.hypot(dx, dy) || 1;
  const nx = -dy / jarak;
  const ny = dx / jarak;
  const amp = (lengkung || Math.min(14, jarak * 0.04)) * (lengkung ? 1 : acak(`${seed}-b`));
  const mx = (x1 + x2) / 2 + nx * amp;
  const my = (y1 + y2) / 2 + ny * amp;
  return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
};

/** Garis coretan tunggal/ganda yang tergambar progresif sesuai narasi. */
export const GarisSketsa: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  warna: string;
  tebal: number;
  seed: string;
  progres?: number;
  lengkung?: number;
  ganda?: boolean;
}> = ({ x1, y1, x2, y2, warna, tebal, seed, progres = 1, lengkung = 0, ganda = true }) => {
  const p = clamp(progres);
  if (p <= 0) return null;
  const g1 = pathGarisTangan(x1, y1, x2, y2, `${seed}-1`, lengkung);
  const o = tebal * 0.45;
  const g2 = pathGarisTangan(x1 + acak(`${seed}-a`) * o, y1 + acak(`${seed}-c`) * o, x2 + acak(`${seed}-d`) * o, y2 + acak(`${seed}-e`) * o, `${seed}-2`, lengkung * 0.7);
  return (
    <g>
      <path d={g1} fill="none" stroke={warna} strokeWidth={tebal} strokeLinecap="round" {...atributTulis(p)} />
      {ganda && (
        <path
          d={g2}
          fill="none"
          stroke={warna}
          strokeWidth={tebal * 0.6}
          strokeLinecap="round"
          opacity={0.48}
          {...atributTulis(clamp((p - 0.12) / 0.88))}
        />
      )}
    </g>
  );
};

/** Garis bawah coretan kapur/spidol untuk judul dan poin papan. */
export const GarisBawahSketsa: React.FC<{
  lebar: number;
  tinggi?: number;
  warna: string;
  tebal: number;
  seed: string;
  progres?: number;
}> = ({ lebar, tinggi = 22, warna, tebal, seed, progres = 1 }) => {
  const p = clamp(progres);
  if (p <= 0 || lebar <= 4) return null;
  const y = tinggi * 0.52;
  return (
    <svg width={lebar} height={tinggi} viewBox={`0 0 ${lebar} ${tinggi}`} style={{ overflow: "visible", display: "block" }}>
      <GarisSketsa x1={4} y1={y + 2} x2={lebar - 4} y2={y - 2} warna={warna} tebal={tebal} seed={`${seed}-u`} progres={p} lengkung={-tinggi * 0.25} />
    </svg>
  );
};

/** Kotak sketsa SVG bergaris ganda organik yang terlukis bertahap. */
export const KotakSketsa: React.FC<{
  lebar: number;
  tinggi: number;
  warnaGaris: string;
  warnaIsi?: string;
  tebal: number;
  sudut?: number;
  seed: string;
  progres?: number;
  arsir?: boolean;
}> = ({ lebar, tinggi, warnaGaris, warnaIsi, tebal, sudut = 12, seed, progres = 1, arsir = false }) => {
  const p = clamp(progres);
  if (p <= 0 || lebar <= 8 || tinggi <= 8) return null;
  const m = Math.max(4, tebal * 1.4);
  const w = lebar - m * 2;
  const h = tinggi - m * 2;
  const r = Math.min(sudut, w * 0.2, h * 0.2);

  const buatKotak = (tag: string, jit: number) => {
    const j = (k: string) => acak(`${seed}-${tag}-${k}`) * jit;
    const x0 = m + j("x0");
    const y0 = m + j("y0");
    const x1 = m + w + j("x1");
    const y1 = m + h + j("y1");
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    return [
      `M ${x0 + r} ${y0 + j("t0")}`,
      `Q ${mx} ${y0 + j("tm")} ${x1 - r} ${y0 + j("t1")}`,
      `Q ${x1 + j("c1")} ${y0 + j("c2")} ${x1 + j("r0")} ${y0 + r}`,
      `Q ${x1 + j("rm")} ${my} ${x1 + j("r1")} ${y1 - r}`,
      `Q ${x1 + j("c3")} ${y1 + j("c4")} ${x1 - r} ${y1 + j("b1")}`,
      `Q ${mx} ${y1 + j("bm")} ${x0 + r} ${y1 + j("b0")}`,
      `Q ${x0 + j("c5")} ${y1 + j("c6")} ${x0 + j("l1")} ${y1 - r}`,
      `Q ${x0 + j("lm")} ${my} ${x0 + j("l0")} ${y0 + r}`,
      `Q ${x0 + j("c7")} ${y0 + j("c8")} ${x0 + r} ${y0 + j("t0")}`,
    ].join(" ");
  };

  const isiOpasitas = interpolate(p, [0.18, 0.75], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <svg width={lebar} height={tinggi} viewBox={`0 0 ${lebar} ${tinggi}`} style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
      {warnaIsi && (
        <rect
          x={m}
          y={m}
          width={w}
          height={h}
          rx={r}
          fill={warnaIsi}
          opacity={isiOpasitas}
        />
      )}
      {arsir && isiOpasitas > 0.05 && (
        <g opacity={isiOpasitas * 0.22}>
          {[0.18, 0.36, 0.54, 0.72, 0.88].map((t, idx) => (
            <line
              key={idx}
              x1={m + w * t}
              y1={m + 3}
              x2={m + Math.max(4, w * t - h * 0.3)}
              y2={m + h - 3}
              stroke={warnaGaris}
              strokeWidth={tebal * 0.45}
              strokeLinecap="round"
            />
          ))}
        </g>
      )}
      <path d={buatKotak("p1", tebal * 0.8)} fill="none" stroke={warnaGaris} strokeWidth={tebal} strokeLinecap="round" strokeLinejoin="round" {...atributTulis(p)} />
      <path
        d={buatKotak("p2", tebal * 1.15)}
        fill="none"
        stroke={warnaGaris}
        strokeWidth={tebal * 0.55}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.45}
        {...atributTulis(clamp((p - 0.14) / 0.86))}
      />
    </svg>
  );
};

/** Panah melengkung buatan tangan dengan ujung dua goresan kapur/spidol. */
export const PanahSketsa: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  warna: string;
  tebal: number;
  kepala?: number;
  seed: string;
  progres?: number;
}> = ({ x1, y1, x2, y2, warna, tebal, kepala = 18, seed, progres = 1 }) => {
  const p = clamp(progres);
  if (p <= 0) return null;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const jarak = Math.hypot(dx, dy) || 1;
  const ux = dx / jarak;
  const uy = dy / jarak;
  const nx = -uy;
  const ny = ux;
  const lengkung = Math.min(26, jarak * 0.12) * (acak(`${seed}-l`) >= 0 ? 1 : -1);
  const mx = (x1 + x2) / 2 + nx * lengkung;
  const my = (y1 + y2) / 2 + ny * lengkung;
  const tx = x2 - mx;
  const ty = y2 - my;
  const tl = Math.hypot(tx, ty) || 1;
  const ax = tx / tl;
  const ay = ty / tl;
  const kx1 = x2 - ax * kepala - ay * kepala * 0.62;
  const ky1 = y2 - ay * kepala + ax * kepala * 0.62;
  const kx2 = x2 - ax * kepala + ay * kepala * 0.62;
  const ky2 = y2 - ay * kepala - ax * kepala * 0.62;

  const pBatang = clamp(p / 0.78);
  const pKepala1 = clamp((p - 0.68) / 0.18);
  const pKepala2 = clamp((p - 0.8) / 0.2);

  return (
    <g>
      <path d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} fill="none" stroke={warna} strokeWidth={tebal} strokeLinecap="round" {...atributTulis(pBatang)} />
      {pKepala1 > 0 && <line x1={x2} y1={y2} x2={kx1} y2={ky1} stroke={warna} strokeWidth={tebal} strokeLinecap="round" {...atributTulis(pKepala1)} />}
      {pKepala2 > 0 && <line x1={x2} y1={y2} x2={kx2} y2={ky2} stroke={warna} strokeWidth={tebal} strokeLinecap="round" {...atributTulis(pKepala2)} />}
    </g>
  );
};

/** Coretan semantik papan tulis: lingkari, coret silang/miring, centang, atau garis bawah. */
export const CoretanSketsa: React.FC<{
  jenis: "lingkari" | "coret" | "centang" | "garis-bawah";
  lebar: number;
  tinggi: number;
  warna: string;
  tebal: number;
  seed: string;
  progres?: number;
}> = ({ jenis, lebar, tinggi, warna, tebal, seed, progres = 1 }) => {
  const p = clamp(progres);
  if (p <= 0 || lebar <= 8 || tinggi <= 8) return null;
  const svgProps = {
    width: lebar,
    height: tinggi,
    viewBox: `0 0 ${lebar} ${tinggi}`,
    style: {
      position: "absolute" as const,
      inset: 0,
      overflow: "visible",
      pointerEvents: "none" as const,
    },
  };

  if (jenis === "lingkari") {
    const padX = tebal * 2.6;
    const padY = tebal * 2.6;
    const rx = lebar / 2 + padX;
    const ry = tinggi / 2 + padY;
    const cx = lebar / 2;
    const cy = tinggi / 2;
    const d = [
      `M ${cx - rx * 0.82} ${cy - ry * 0.45}`,
      `Q ${cx} ${cy - ry * 1.1} ${cx + rx * 0.92} ${cy - ry * 0.32}`,
      `Q ${cx + rx * 1.06} ${cy + ry * 0.68} ${cx + rx * 0.1} ${cy + ry * 1.02}`,
      `Q ${cx - rx * 1.04} ${cy + ry * 0.9} ${cx - rx * 0.96} ${cy - ry * 0.08}`,
      `Q ${cx - rx * 0.88} ${cy - ry * 0.85} ${cx - rx * 0.12} ${cy - ry * 0.94}`,
    ].join(" ");
    return (
      <svg {...svgProps}>
        <path d={d} fill="none" stroke={warna} strokeWidth={tebal} strokeLinecap="round" {...atributTulis(p)} />
      </svg>
    );
  }

  if (jenis === "coret") {
    const ox = Math.max(8, lebar * 0.06);
    const oy = Math.max(8, tinggi * 0.08);
    const p1 = clamp(p / 0.55);
    const p2 = clamp((p - 0.45) / 0.55);
    const g1 = pathGarisTangan(ox, oy, lebar - ox, tinggi - oy, `${seed}-x1`, 6);
    const g2 = pathGarisTangan(lebar - ox, oy, ox, tinggi - oy, `${seed}-x2`, -6);
    return (
      <svg {...svgProps}>
        <path d={g1} fill="none" stroke={warna} strokeWidth={tebal * 1.15} strokeLinecap="round" {...atributTulis(p1)} />
        {p2 > 0 && <path d={g2} fill="none" stroke={warna} strokeWidth={tebal * 1.15} strokeLinecap="round" {...atributTulis(p2)} />}
      </svg>
    );
  }

  if (jenis === "centang") {
    const x0 = lebar * 0.15;
    const y0 = tinggi * 0.55;
    const x1 = lebar * 0.42;
    const y1 = tinggi * 0.82;
    const x2 = lebar * 0.88;
    const y2 = tinggi * 0.18;
    return (
      <svg {...svgProps}>
        <path d={`M ${x0} ${y0} L ${x1} ${y1} Q ${(x1 + x2) / 2 - 4} ${(y1 + y2) / 2 + 4} ${x2} ${y2}`} fill="none" stroke={warna} strokeWidth={tebal} strokeLinecap="round" strokeLinejoin="round" {...atributTulis(p)} />
      </svg>
    );
  }

  const gb = pathGarisTangan(4, tinggi + tebal, lebar - 4, tinggi + tebal * 0.5, `${seed}-gb`, -5);
  return (
    <svg {...svgProps}>
      <path d={gb} fill="none" stroke={warna} strokeWidth={tebal} strokeLinecap="round" {...atributTulis(p)} />
    </svg>
  );
};

/** Bingkai kotak sketsa tanpa dasharray untuk panel tinggi dinamis (Kode/Terminal). */
export const BingkaiSketsa: React.FC<{
  warnaGaris: string;
  tebal: number;
  seed: string;
}> = ({ warnaGaris, tebal, seed }) => {
  const w = 400;
  const h = 300;
  const m = 6;
  const j = (k: string) => acak(`${seed}-bk-${k}`) * 3.5;
  const d = [
    `M ${m + 10} ${m + j("t0")}`,
    `Q ${w / 2} ${m + j("tm")} ${w - m - 10} ${m + j("t1")}`,
    `Q ${w - m} ${m} ${w - m + j("r0")} ${m + 12}`,
    `Q ${w - m + j("rm")} ${h / 2} ${w - m + j("r1")} ${h - m - 12}`,
    `Q ${w - m} ${h - m} ${w - m - 10} ${h - m + j("b1")}`,
    `Q ${w / 2} ${h - m + j("bm")} ${m + 10} ${h - m + j("b0")}`,
    `Q ${m} ${h - m} ${m + j("l1")} ${h - m - 12}`,
    `Q ${m + j("lm")} ${h / 2} ${m + j("l0")} ${m + 12}`,
    `Q ${m} ${m} ${m + 10} ${m + j("t0")}`,
  ].join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }}>
      <path d={d} fill="none" stroke={warnaGaris} strokeWidth={tebal} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
};

/** Catatan tulis tangan kecil di pinggir kotak/elemen papan tulis. */
export const CatatanTulis: React.FC<{
  teks: string;
  warna: string;
  s: number;
  progres?: number;
  gaya?: React.CSSProperties;
  /** Font tulisan tangan tema. */
  font?: FontId;
}> = ({ teks, warna, s, progres = 1, gaya, font = "caveat" }) => {
  const p = clamp(progres);
  if (p <= 0 || !teks) return null;
  return (
    <div
      style={{
        fontFamily: keluargaFont(font),
        fontWeight: 700,
        fontSize: 34 * s * koreksiFont(font) / 1.18,
        lineHeight: 1.05,
        color: warna,
        whiteSpace: "nowrap",
        transform: `rotate(-4deg) scale(${interpolate(p, [0, 1], [0.85, 1])})`,
        opacity: p,
        pointerEvents: "none",
        ...gaya,
      }}
    >
      {teks}
    </div>
  );
};
