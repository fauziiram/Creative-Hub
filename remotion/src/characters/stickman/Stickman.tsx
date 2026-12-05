import React from "react";
import type { EkspresiId } from "@creative-hub/core";
import type { KomponenKarakterProps } from "../types";

/**
 * Stickman: karakter garis tangan ekspresif untuk gaya papan tulis, doodle,
 * sketsa, dan storytelling. Garis utama memakai warna.badan dan aksen memakai
 * warna.badanGelap, sehingga cocok di papan gelap maupun kertas terang.
 */
export const VIEWBOX_STICKMAN = { lebar: 400, tinggi: 420 };

const MATA = { kiri: 176, kanan: 224, y: 112 };
const MULUT = { x: 200, y: 152 };

const Mata: React.FC<{
  x: number;
  ekspresi: EkspresiId;
  kedip: number;
  dx: number;
  dy: number;
  warnaGaris: string;
  warnaIsi: string;
}> = ({ x, ekspresi, kedip, dx, dy, warnaGaris, warnaIsi }) => {
  const cx = x + dx;
  const cy = MATA.y + dy;

  if (ekspresi === "senang") {
    return (
      <path
        d={`M ${cx - 11} ${cy + 4} Q ${cx} ${cy - 13} ${cx + 11} ${cy + 4}`}
        fill="none"
        stroke={warnaGaris}
        strokeWidth={7}
        strokeLinecap="round"
      />
    );
  }

  if (ekspresi === "kaget") {
    const r = 13 * Math.max(0.15, 1 - kedip);
    return (
      <g>
        <ellipse
          cx={cx}
          cy={cy}
          rx={13}
          ry={r}
          fill={warnaIsi}
          stroke={warnaGaris}
          strokeWidth={5}
        />
        {kedip < 0.5 && (
          <circle
            cx={cx + dx * 0.25}
            cy={cy + dy * 0.25}
            r={4.5}
            fill={warnaGaris}
          />
        )}
      </g>
    );
  }

  const ry = Math.max(2, 9 * (1 - kedip));
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={7.5} ry={ry} fill={warnaGaris} />
      {ekspresi === "sedih" && (
        <path
          d={
            x < 200
              ? `M ${cx - 13} ${cy - 10} L ${cx + 9} ${cy - 17}`
              : `M ${cx - 9} ${cy - 17} L ${cx + 13} ${cy - 10}`
          }
          stroke={warnaGaris}
          strokeWidth={5.5}
          strokeLinecap="round"
        />
      )}
    </g>
  );
};

const Mulut: React.FC<{
  ekspresi: EkspresiId;
  buka: number;
  dx: number;
  warnaGaris: string;
  warnaAksen: string;
}> = ({ ekspresi, buka, dx, warnaGaris, warnaAksen }) => {
  const x = MULUT.x + dx * 0.5;
  const y = MULUT.y;

  if (ekspresi === "kaget") {
    return (
      <ellipse
        cx={x}
        cy={y + 2}
        rx={9 + buka * 3}
        ry={8 + buka * 7}
        fill={warnaAksen}
        stroke={warnaGaris}
        strokeWidth={5}
      />
    );
  }

  if (buka < 0.12) {
    if (ekspresi === "senang") {
      return (
        <path
          d={`M ${x - 20} ${y - 4} Q ${x} ${y + 15} ${x + 20} ${y - 4}`}
          fill="none"
          stroke={warnaGaris}
          strokeWidth={6}
          strokeLinecap="round"
        />
      );
    }
    if (ekspresi === "sedih") {
      return (
        <path
          d={`M ${x - 16} ${y + 8} Q ${x} ${y - 7} ${x + 16} ${y + 8}`}
          fill="none"
          stroke={warnaGaris}
          strokeWidth={6}
          strokeLinecap="round"
        />
      );
    }
    return (
      <path
        d={`M ${x - 15} ${y} Q ${x} ${y + 2} ${x + 15} ${y}`}
        fill="none"
        stroke={warnaGaris}
        strokeWidth={6}
        strokeLinecap="round"
      />
    );
  }

  const d = 7 + buka * 18;
  return (
    <path
      d={`M ${x - 17} ${y - 3} H ${x + 17} Q ${x + 17} ${y - 3 + d * 1.4} ${x} ${y - 3 + d * 1.4} Q ${x - 17} ${y - 3 + d * 1.4} ${x - 17} ${y - 3} Z`}
      fill={warnaAksen}
      stroke={warnaGaris}
      strokeWidth={5}
      strokeLinejoin="round"
    />
  );
};

export const Stickman: React.FC<KomponenKarakterProps> = ({
  ekspresi,
  mulut,
  kedip,
  lihat,
  warna,
}) => {
  const { lebar, tinggi } = VIEWBOX_STICKMAN;
  const dx = lihat.x * 5;
  const dy = lihat.y * 4;
  const garis = warna.badan;
  const aksen = warna.badanGelap;
  const isiKepala = warna.layar;
  const ayun = ekspresi === "bicara" ? mulut * 20 : 0;

  // Pose lengan mengikuti ekspresi.
  const lenganKiri =
    ekspresi === "senang"
      ? "M 200 220 Q 152 190 120 140"
      : ekspresi === "kaget"
        ? "M 200 220 Q 145 205 112 162"
        : ekspresi === "sedih"
          ? "M 200 220 Q 162 252 152 294"
          : `M 200 220 Q 156 ${236 - ayun * 0.6} 126 ${260 - ayun}`;

  const lenganKanan =
    ekspresi === "senang"
      ? "M 200 220 Q 248 190 280 140"
      : ekspresi === "kaget"
        ? "M 200 220 Q 255 205 288 162"
        : ekspresi === "sedih"
          ? "M 200 220 Q 238 252 248 294"
          : ekspresi === "bicara"
            ? `M 200 220 Q 246 ${208 - ayun} 284 ${180 - ayun * 0.8}`
            : "M 200 220 Q 244 236 274 260";

  return (
    <svg
      viewBox={`0 0 ${lebar} ${tinggi}`}
      width="100%"
      height="100%"
      style={{ overflow: "visible" }}
    >
      {/* bayangan pijak lembut */}
      <ellipse cx={200} cy={388} rx={64} ry={10} fill={garis} opacity={0.14} />

      {/* kaki */}
      <g
        id="detail-kaki"
        fill="none"
        stroke={garis}
        strokeWidth={13}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M 200 294 L 160 378" />
        <path d="M 200 294 L 240 378" />
        <path d="M 160 378 L 138 380" stroke={aksen} strokeWidth={13} />
        <path d="M 240 378 L 262 380" stroke={aksen} strokeWidth={13} />
      </g>

      {/* badan */}
      <g id="badan" fill="none" strokeLinecap="round">
        <path d="M 200 184 L 200 294" stroke={garis} strokeWidth={14} />
        {/* aksen syal/kerah tipis agar siluet khas */}
        <path d="M 182 198 Q 200 208 218 198" stroke={aksen} strokeWidth={10} />
      </g>

      {/* lengan */}
      <g
        id="detail-tangan"
        fill="none"
        stroke={garis}
        strokeWidth={12}
        strokeLinecap="round"
      >
        <path d={lenganKiri} />
        <path d={lenganKanan} />
      </g>

      {/* kepala */}
      <g id="layar">
        <circle
          cx={200}
          cy={122}
          r={62}
          fill={isiKepala}
          stroke={garis}
          strokeWidth={12}
        />
      </g>

      {/* pipi */}
      <g id="pipi" opacity={ekspresi === "senang" ? 0.55 : 0.28}>
        <ellipse cx={162} cy={140} rx={9} ry={5} fill={aksen} />
        <ellipse cx={238} cy={140} rx={9} ry={5} fill={aksen} />
      </g>

      {/* mata */}
      <g id="mata">
        <Mata
          x={MATA.kiri}
          ekspresi={ekspresi}
          kedip={kedip}
          dx={dx}
          dy={dy}
          warnaGaris={garis}
          warnaIsi={isiKepala}
        />
        <Mata
          x={MATA.kanan}
          ekspresi={ekspresi}
          kedip={kedip}
          dx={dx}
          dy={dy}
          warnaGaris={garis}
          warnaIsi={isiKepala}
        />
      </g>

      {/* mulut */}
      <g id="mulut">
        <Mulut
          ekspresi={ekspresi}
          buka={mulut}
          dx={dx}
          warnaGaris={garis}
          warnaAksen={aksen}
        />
      </g>

      {/* detail ekspresi */}
      {ekspresi === "kaget" && (
        <g
          id="detail-kaget"
          stroke={aksen}
          strokeWidth={6}
          strokeLinecap="round"
        >
          <line x1={276} y1={72} x2={294} y2={54} />
          <line x1={284} y1={94} x2={308} y2={88} />
        </g>
      )}
      {ekspresi === "senang" && (
        <g
          id="detail-senang"
          stroke={aksen}
          strokeWidth={6}
          strokeLinecap="round"
        >
          <path d="M 104 114 L 112 98 L 120 114" fill="none" />
          <path d="M 284 102 L 292 86 L 300 102" fill="none" />
        </g>
      )}
      {ekspresi === "sedih" && (
        <path
          d="M 272 90 Q 284 110 272 118 Q 260 110 272 90 Z"
          fill="#8FD3FF"
          stroke="#3F7FB0"
          strokeWidth={3}
        />
      )}
    </svg>
  );
};
