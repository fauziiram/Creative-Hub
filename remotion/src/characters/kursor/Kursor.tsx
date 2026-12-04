import React from "react";
import type { EkspresiId } from "@creative-hub/core";
import type { KomponenKarakterProps } from "../types";

/**
 * Kursor: maskot umum untuk seri teknologi. Badannya monitor kecil dengan
 * wajah di layar. Warna badan dan layar datang dari tema, jadi satu karakter
 * bisa tampil berbeda di setiap seri tanpa menggambar ulang.
 *
 * Lapisan bernama tetap: badan, layar, mata, mulut, pipi, detail.
 */
export const VIEWBOX_KURSOR = { lebar: 400, tinggi: 420 };

const PUTIH = "#FFFFFF";
const PIPI = "#FF8FA3";
const MATA = { kiri: 164, kanan: 236, y: 162 };
const MULUT = { x: 200, y: 214 };

const Mata: React.FC<{
  x: number;
  ekspresi: EkspresiId;
  kedip: number;
  dx: number;
  dy: number;
  kiri: boolean;
  layar: string;
}> = ({ x, ekspresi, kedip, dx, dy, kiri, layar }) => {
  const cx = x + dx;
  const cy = MATA.y + dy;

  if (ekspresi === "senang") {
    return (
      <path
        d={`M ${cx - 15} ${cy + 6} Q ${cx} ${cy - 18} ${cx + 15} ${cy + 6}`}
        fill="none"
        stroke={PUTIH}
        strokeWidth={9}
        strokeLinecap="round"
      />
    );
  }

  if (ekspresi === "kaget") {
    const r = 18 * Math.max(0.12, 1 - kedip);
    return (
      <g>
        <ellipse cx={cx} cy={cy} rx={18} ry={r} fill={PUTIH} />
        {kedip < 0.5 && <circle cx={cx + dx * 0.3} cy={cy + dy * 0.3} r={6} fill={layar} />}
      </g>
    );
  }

  const lebar = 22;
  const tinggi = ekspresi === "sedih" ? 28 : 34;
  const t = Math.max(4, tinggi * (1 - kedip));
  const y = cy - t / 2 + (ekspresi === "sedih" ? 4 : 0);

  return (
    <g>
      <rect x={cx - lebar / 2} y={y} width={lebar} height={t} rx={Math.min(9, t / 2)} fill={PUTIH} />
      {ekspresi === "sedih" && (
        // Kelopak miring: sisi luar turun, sisi dalam naik.
        <polygon
          points={
            kiri
              ? `${cx - 16},${y - 4} ${cx + 16},${y - 4} ${cx + 16},${y - 2} ${cx - 16},${y + 12}`
              : `${cx - 16},${y - 4} ${cx + 16},${y - 4} ${cx + 16},${y + 12} ${cx - 16},${y - 2}`
          }
          fill={layar}
        />
      )}
    </g>
  );
};

const Mulut: React.FC<{ ekspresi: EkspresiId; buka: number; dx: number }> = ({ ekspresi, buka, dx }) => {
  const x = MULUT.x + dx * 0.6;
  const y = MULUT.y;

  if (ekspresi === "kaget") {
    const ry = 9 + buka * 9;
    return <ellipse cx={x} cy={y + 2} rx={11 + buka * 3} ry={ry} fill={PUTIH} />;
  }

  const lebar = ekspresi === "senang" ? 46 : ekspresi === "sedih" ? 30 : 36;
  const tinggi = 6 + buka * 26;

  if (buka < 0.12) {
    if (ekspresi === "senang") {
      return (
        <path
          d={`M ${x - lebar / 2} ${y - 4} Q ${x} ${y + 16} ${x + lebar / 2} ${y - 4}`}
          fill="none"
          stroke={PUTIH}
          strokeWidth={8}
          strokeLinecap="round"
        />
      );
    }
    if (ekspresi === "sedih") {
      return (
        <path
          d={`M ${x - lebar / 2} ${y + 8} Q ${x} ${y - 8} ${x + lebar / 2} ${y + 8}`}
          fill="none"
          stroke={PUTIH}
          strokeWidth={8}
          strokeLinecap="round"
        />
      );
    }
    return <rect x={x - lebar / 2} y={y - 3} width={lebar} height={7} rx={3.5} fill={PUTIH} />;
  }

  if (ekspresi === "senang") {
    // Mulut tertawa: atas datar, bawah membulat.
    const d = 8 + buka * 22;
    return (
      <path
        d={`M ${x - lebar / 2} ${y - 4} H ${x + lebar / 2} Q ${x + lebar / 2} ${y - 4 + d * 1.6} ${x} ${y - 4 + d * 1.6} Q ${x - lebar / 2} ${y - 4 + d * 1.6} ${x - lebar / 2} ${y - 4} Z`}
        fill={PUTIH}
      />
    );
  }

  return <rect x={x - lebar / 2} y={y - tinggi / 2} width={lebar} height={tinggi} rx={Math.min(10, tinggi / 2)} fill={PUTIH} />;
};

export const Kursor: React.FC<KomponenKarakterProps> = ({ ekspresi, mulut, kedip, lihat, warna }) => {
  const { lebar, tinggi } = VIEWBOX_KURSOR;
  const dx = lihat.x * 7;
  const dy = lihat.y * 5;

  return (
    <svg viewBox={`0 0 ${lebar} ${tinggi}`} width="100%" height="100%" style={{ overflow: "visible" }}>
      {/* detail: antena dengan blok kursor */}
      <g id="detail-antena">
        <rect x={194} y={22} width={12} height={46} rx={6} fill={warna.badanGelap} />
        <rect x={180} y={8} width={40} height={30} rx={8} fill={warna.badan} stroke={warna.badanGelap} strokeWidth={6} />
        <rect x={191} y={17} width={8} height={13} rx={2} fill={warna.layar} />
      </g>

      {/* detail: kaki dan tangan */}
      <g id="detail-kaki">
        <rect x={138} y={312} width={40} height={64} rx={18} fill={warna.badanGelap} />
        <rect x={222} y={312} width={40} height={64} rx={18} fill={warna.badanGelap} />
      </g>
      <g id="detail-tangan" fill="none" strokeLinecap="round" stroke={warna.badanGelap} strokeWidth={22}>
        <path d="M 76 214 Q 44 228 36 266" />
        <path d="M 324 214 Q 356 228 364 266" />
      </g>

      {/* badan */}
      <g id="badan">
        <rect x={64} y={58} width={272} height={262} rx={58} fill={warna.badan} stroke={warna.badanGelap} strokeWidth={8} />
        <path d="M 72 262 Q 200 300 328 262 L 328 262 Q 326 314 278 316 L 122 316 Q 74 314 72 262 Z" fill={warna.badanGelap} opacity={0.35} />
        <rect x={86} y={74} width={64} height={12} rx={6} fill={PUTIH} opacity={0.4} />
        <circle cx={316} cy={292} r={7} fill={warna.layar} opacity={0.55} />
      </g>

      {/* layar */}
      <g id="layar">
        <rect x={96} y={96} width={208} height={160} rx={34} fill={warna.layar} />
        <path d="M 112 118 L 150 104" stroke={PUTIH} strokeWidth={6} strokeLinecap="round" opacity={0.12} />
      </g>

      {/* pipi */}
      <g id="pipi" opacity={ekspresi === "senang" ? 0.85 : 0.5}>
        <ellipse cx={136} cy={204} rx={13} ry={7} fill={PIPI} />
        <ellipse cx={264} cy={204} rx={13} ry={7} fill={PIPI} />
      </g>

      {/* mata */}
      <g id="mata">
        <Mata x={MATA.kiri} ekspresi={ekspresi} kedip={kedip} dx={dx} dy={dy} kiri layar={warna.layar} />
        <Mata x={MATA.kanan} ekspresi={ekspresi} kedip={kedip} dx={dx} dy={dy} kiri={false} layar={warna.layar} />
      </g>

      {/* mulut */}
      <g id="mulut">
        <Mulut ekspresi={ekspresi} buka={mulut} dx={dx} />
      </g>

      {ekspresi === "sedih" && (
        // detail: tetes keringat
        <path d="M 330 100 Q 344 124 330 134 Q 316 124 330 100 Z" fill="#8FD3FF" stroke="#3F7FB0" strokeWidth={3} />
      )}
    </svg>
  );
};
