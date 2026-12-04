import React from "react";
import type { KomponenKarakterProps } from "../types";
import type { EkspresiId } from "@creative-hub/core";

/**
 * Maskot ginjal. Semua ekspresi digambar di viewBox yang sama (PRD §19.2)
 * dengan lapisan bernama: badan, mata, pupil, mulut, pipi, detail.
 * Komponen ini murni: semua gerak datang dari props, bukan dari waktu.
 */
export const VIEWBOX_GINJAL = { lebar: 400, tinggi: 420 };

const WARNA = {
  garis: "#7A2230",
  badanTerang: "#F7868D",
  badan: "#E0525F",
  badanGelap: "#B8323F",
  mulut: "#5A1A22",
  lidah: "#FF7A8A",
  pipi: "#FF9AA6",
  alis: "#5A1A22",
  pupil: "#2B0F14",
};

const MATA = { kiri: { x: 188, y: 188 }, kanan: { x: 262, y: 188 } };
const PUSAT_MULUT = { x: 226, y: 252 };

const ALIS: Record<EkspresiId, { kiri: number[]; kanan: number[] }> = {
  // [x1, y1, cx, cy, x2, y2] untuk kurva kuadrat.
  netral: { kiri: [168, 146, 188, 140, 207, 146], kanan: [243, 146, 262, 140, 282, 146] },
  bicara: { kiri: [168, 142, 188, 134, 207, 141], kanan: [243, 141, 262, 134, 282, 142] },
  senang: { kiri: [168, 140, 188, 128, 207, 138], kanan: [243, 138, 262, 128, 282, 140] },
  sedih: { kiri: [168, 150, 190, 146, 208, 134], kanan: [242, 134, 260, 146, 282, 150] },
  kaget: { kiri: [166, 130, 188, 114, 208, 128], kanan: [242, 128, 262, 114, 284, 130] },
};

const MULUT: Record<EkspresiId, { lebar: number; senyum: number; dasar: number; buka: number }> = {
  netral: { lebar: 44, senyum: 7, dasar: 0, buka: 26 },
  bicara: { lebar: 46, senyum: 5, dasar: 3, buka: 30 },
  senang: { lebar: 64, senyum: 14, dasar: 10, buka: 26 },
  sedih: { lebar: 44, senyum: -9, dasar: 0, buka: 22 },
  kaget: { lebar: 38, senyum: 0, dasar: 26, buka: 12 },
};

const Mulut: React.FC<{ ekspresi: EkspresiId; buka: number }> = ({ ekspresi, buka }) => {
  const m = MULUT[ekspresi];
  const { x, y } = PUSAT_MULUT;
  const w = m.lebar / 2;
  const c = m.senyum;
  const h = m.dasar + buka * m.buka;
  const minimal = c < 0 ? Math.abs(c) + 6 : 4;

  if (h < minimal) {
    // Mulut tertutup: satu garis lengkung.
    return (
      <path
        d={`M ${x - w} ${y - c} Q ${x} ${y + c} ${x + w} ${y - c}`}
        fill="none"
        stroke={WARNA.mulut}
        strokeWidth={6}
        strokeLinecap="round"
      />
    );
  }

  const bawahCy = y + 2 * c + 2 * h;
  const bawahTengah = (y - c + bawahCy) / 2;
  return (
    <g>
      <path
        d={`M ${x - w} ${y - c} Q ${x} ${y + c} ${x + w} ${y - c} Q ${x} ${bawahCy} ${x - w} ${y - c} Z`}
        fill={WARNA.mulut}
        stroke={WARNA.mulut}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      {h > 10 && (
        <ellipse
          cx={x}
          cy={bawahTengah - h * 0.28}
          rx={Math.min(w * 0.55, 16)}
          ry={h * 0.22}
          fill={WARNA.lidah}
        />
      )}
    </g>
  );
};

const Mata: React.FC<{
  x: number;
  y: number;
  ekspresi: EkspresiId;
  kedip: number;
  lihat: { x: number; y: number };
}> = ({ x, y, ekspresi, kedip, lihat }) => {
  const skala = ekspresi === "kaget" ? 1.22 : 1;
  const rx = 23 * skala;
  const ryPenuh = 28 * skala;
  const ry = Math.max(2, ryPenuh * (1 - kedip));

  if (ekspresi === "senang") {
    // Mata tersenyum: lengkung ke atas, tidak perlu kedip.
    return (
      <path
        d={`M ${x - rx} ${y + 6} Q ${x} ${y - 26} ${x + rx} ${y + 6}`}
        fill="none"
        stroke={WARNA.pupil}
        strokeWidth={8}
        strokeLinecap="round"
      />
    );
  }

  if (kedip > 0.85) {
    return (
      <path
        d={`M ${x - rx} ${y} Q ${x} ${y + 8} ${x + rx} ${y}`}
        fill="none"
        stroke={WARNA.pupil}
        strokeWidth={6}
        strokeLinecap="round"
      />
    );
  }

  const rPupil = ekspresi === "kaget" ? 10 : 13;
  const px = x + lihat.x * 6;
  const py = y + lihat.y * 5 + (ekspresi === "sedih" ? 6 : 0);
  const sy = ry / ryPenuh;
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#FFFFFF" stroke={WARNA.garis} strokeWidth={4} />
      <g transform={`translate(${px} ${y}) scale(1 ${sy}) translate(${-px} ${-y})`}>
        <circle cx={px} cy={py} r={rPupil} fill={WARNA.pupil} />
        <circle cx={px - 4} cy={py - 5} r={4} fill="#FFFFFF" />
      </g>
    </g>
  );
};

export const Ginjal: React.FC<KomponenKarakterProps> = ({ ekspresi, mulut, kedip, lihat }) => {
  const alis = ALIS[ekspresi];
  const garisAlis = (p: number[]) => `M ${p[0]} ${p[1]} Q ${p[2]} ${p[3]} ${p[4]} ${p[5]}`;
  const { lebar, tinggi } = VIEWBOX_GINJAL;

  return (
    <svg viewBox={`0 0 ${lebar} ${tinggi}`} width="100%" height="100%" style={{ overflow: "visible" }}>
      <defs>
        <radialGradient id="ginjal-badan" cx="0.62" cy="0.3" r="0.8">
          <stop offset="0" stopColor={WARNA.badanTerang} />
          <stop offset="0.55" stopColor={WARNA.badan} />
          <stop offset="1" stopColor={WARNA.badanGelap} />
        </radialGradient>
      </defs>

      {/* detail: kaki */}
      <g id="kaki">
        <rect x={168} y={338} width={30} height={52} rx={15} fill={WARNA.badanGelap} stroke={WARNA.garis} strokeWidth={6} />
        <rect x={236} y={338} width={30} height={52} rx={15} fill={WARNA.badanGelap} stroke={WARNA.garis} strokeWidth={6} />
      </g>

      {/* detail: tangan */}
      <g id="tangan" strokeLinecap="round" fill="none">
        <path d="M 84 262 Q 52 270 40 300" stroke={WARNA.garis} strokeWidth={24} />
        <path d="M 84 262 Q 52 270 40 300" stroke={WARNA.badanGelap} strokeWidth={13} />
        <path d="M 350 250 Q 380 262 388 292" stroke={WARNA.garis} strokeWidth={24} />
        <path d="M 350 250 Q 380 262 388 292" stroke={WARNA.badanGelap} strokeWidth={13} />
      </g>

      {/* badan: bentuk kacang dengan lekukan di sisi kiri */}
      <path
        id="badan"
        d="M 214 42 C 304 38 362 112 360 208 C 358 302 296 364 208 362 C 140 360 88 324 84 270 C 82 240 104 226 116 210 C 124 198 122 184 112 170 C 96 150 82 134 86 108 C 92 66 148 46 214 42 Z"
        fill="url(#ginjal-badan)"
        stroke={WARNA.garis}
        strokeWidth={7}
        strokeLinejoin="round"
      />
      {/* detail: kilap */}
      <ellipse cx={292} cy={102} rx={34} ry={17} transform="rotate(38 292 102)" fill="#FFFFFF" opacity={0.35} />
      <ellipse cx={318} cy={140} rx={8} ry={6} fill="#FFFFFF" opacity={0.3} />

      {/* pipi */}
      <g id="pipi" opacity={ekspresi === "senang" ? 0.95 : 0.65}>
        <ellipse cx={162} cy={238} rx={19} ry={11} fill={WARNA.pipi} />
        <ellipse cx={292} cy={238} rx={19} ry={11} fill={WARNA.pipi} />
      </g>

      {/* mata + pupil */}
      <g id="mata">
        <Mata {...MATA.kiri} ekspresi={ekspresi} kedip={kedip} lihat={lihat} />
        <Mata {...MATA.kanan} ekspresi={ekspresi} kedip={kedip} lihat={lihat} />
      </g>

      {/* alis */}
      <g id="alis" fill="none" stroke={WARNA.alis} strokeWidth={7} strokeLinecap="round">
        <path d={garisAlis(alis.kiri)} />
        <path d={garisAlis(alis.kanan)} />
      </g>

      {/* mulut */}
      <g id="mulut">
        <Mulut ekspresi={ekspresi} buka={mulut} />
      </g>

      {ekspresi === "sedih" && (
        // detail: tetes keringat
        <path d="M 318 150 Q 330 172 318 180 Q 306 172 318 150 Z" fill="#8FD3FF" stroke="#3F7FB0" strokeWidth={3} />
      )}
    </svg>
  );
};
