import React from "react";
import type { GayaIkon, IkonId } from "@creative-hub/core";

/**
 * Set ikon garis orisinal untuk konten teknologi. Grid 24×24, garis 1,75,
 * ujung membulat, satu warna (dari tema). Logo merek sengaja tidak ada:
 * nama teknologi ditulis sebagai teks (PRD §8.5).
 */
const BENTUK: Record<IkonId, React.ReactNode> = {
  server: (
    <>
      <rect x="3" y="4" width="18" height="7" rx="2" />
      <rect x="3" y="13" width="18" height="7" rx="2" />
      <path d="M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.5" />
      <path d="M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13" />
      <path d="M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5" />
    </>
  ),
  cache: <path d="M13 2.5L5 13.5h6l-1 8 9-12h-6z" />,
  antrean: (
    <>
      <rect x="2" y="8" width="4.5" height="8" rx="1" />
      <rect x="8.5" y="8" width="4.5" height="8" rx="1" />
      <path d="M15.5 12h6M18.5 9l3 3-3 3" />
    </>
  ),
  laptop: (
    <>
      <rect x="4" y="5" width="16" height="11" rx="1.5" />
      <path d="M2 19h20" />
    </>
  ),
  ponsel: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </>
  ),
  awan: <path d="M7 19a4.5 4.5 0 0 1-.7-8.95A6 6 0 0 1 17.8 9.6 4.75 4.75 0 0 1 17.25 19z" />,
  gembok: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5V17" />
    </>
  ),
  kunci: (
    <>
      <circle cx="7.5" cy="12" r="4" />
      <path d="M11.5 12H21M18 12v3M21 12v2.5" />
    </>
  ),
  pengguna: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </>
  ),
  api: (
    <>
      <path d="M9 2.5v4.5M15 2.5v4.5" />
      <path d="M6 7h12v4a6 6 0 0 1-12 0z" />
      <path d="M12 17v4.5" />
    </>
  ),
  jaringan: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </>
  ),
  terminal: (
    <>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="M6.5 9.5l3 2.5-3 2.5M12 15h5" />
    </>
  ),
  kode: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  cabang: (
    <>
      <circle cx="6" cy="5" r="2.2" />
      <circle cx="6" cy="19" r="2.2" />
      <circle cx="18" cy="7" r="2.2" />
      <path d="M6 7.2v9.6M18 9.2c0 4.5-5 4-10.5 8" />
    </>
  ),
  commit: (
    <>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M2 12h6.5M15.5 12H22" />
    </>
  ),
  bug: (
    <>
      <rect x="7" y="7" width="10" height="13" rx="5" />
      <path d="M12 7V4.5M9.5 4l1.5 3M14.5 4L13 7M3 11h4M17 11h4M3.5 17H7M17 17h3.5M12 11v9" />
    </>
  ),
  centang: <path d="M4 12.5l5 5L20 6.5" />,
  silang: <path d="M6 6l12 12M18 6L6 18" />,
  peringatan: (
    <>
      <path d="M12 3.5L2.5 20h19z" />
      <path d="M12 10v4.5M12 17.5h.01" />
    </>
  ),
  jam: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  cpu: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="0.5" />
      <path d="M9 2.5V6M15 2.5V6M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5" />
    </>
  ),
  memori: (
    <>
      <rect x="2" y="7" width="20" height="9" rx="1.5" />
      <path d="M6 10.5V13M10 10.5V13M14 10.5V13M18 10.5V13M5 16v3M9 16v3M15 16v3M19 16v3" />
    </>
  ),
  disk: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="12" cy="12" r="4" />
      <path d="M12 12h.01M17.5 16.5h.01" />
    </>
  ),
  folder: <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" />,
  dokumen: (
    <>
      <path d="M6 2.5h8l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z" />
      <path d="M14 2.5v5h5M8.5 13h7M8.5 17h5" />
    </>
  ),
  gir: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <circle cx="12" cy="12" r="6.5" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </>
  ),
  penyeimbang: (
    <>
      <circle cx="12" cy="5" r="2.5" />
      <path d="M12 7.5v4M12 11.5L5 17M12 11.5L19 17M12 11.5V17" />
      <rect x="3" y="17" width="4" height="4" rx="1" />
      <rect x="10" y="17" width="4" height="4" rx="1" />
      <rect x="17" y="17" width="4" height="4" rx="1" />
    </>
  ),
  kontainer: (
    <>
      <path d="M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5z" />
      <path d="M3.5 7.25L12 12l8.5-4.75M12 12v9.5" />
    </>
  ),
  roket: (
    <>
      <path d="M12 2.5c3.5 2.5 5 6 5 10l-2.5 3h-5L7 12.5c0-4 1.5-7.5 5-10z" />
      <circle cx="12" cy="9.5" r="1.8" />
      <path d="M9.5 15.5L8 20l2-1.5M14.5 15.5L16 20l-2-1.5" />
    </>
  ),
};

type Props = {
  id: IkonId;
  ukuran: number;
  warna: string;
  /** Tebal garis dalam satuan grid 24. */
  tebal?: number;
};

/** Gaya ikon tema aktif; disediakan sekali di akar video. */
export const GayaIkonContext = React.createContext<GayaIkon>("garis");

/** Angka seed kecil dari id ikon supaya goyangan "tangan" berbeda per ikon tapi tetap deterministik. */
const seedDari = (teks: string) => [...teks].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);

/**
 * Satu set bentuk, empat cara gambar sesuai tema:
 * garis (tipis), tebal (tegas berujung siku), duotone (isian lembut + garis),
 * tangan (garis bergoyang lewat filter turbulensi, seperti spidol).
 */
export const Ikon: React.FC<Props> = ({ id, ukuran, warna, tebal = 1.75 }) => {
  const gaya = React.useContext(GayaIkonContext);
  const idFilter = `ikon-tangan-${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const garis = gaya === "tebal" ? tebal * 1.45 : gaya === "tangan" ? tebal * 1.15 : tebal;
  return (
    <svg
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="none"
      stroke={warna}
      strokeWidth={garis}
      strokeLinecap={gaya === "tebal" ? "square" : "round"}
      strokeLinejoin={gaya === "tebal" ? "miter" : "round"}
      overflow="visible"
      aria-hidden="true"
    >
      {gaya === "tangan" && (
        <defs>
          <filter id={idFilter} x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves={2} seed={seedDari(id)} />
            <feDisplacementMap in="SourceGraphic" scale={1.4} />
          </filter>
        </defs>
      )}
      {gaya === "duotone" && (
        <g fill={warna} fillOpacity={0.22} stroke="none">
          {BENTUK[id]}
        </g>
      )}
      <g filter={gaya === "tangan" ? `url(#${idFilter})` : undefined}>{BENTUK[id]}</g>
    </svg>
  );
};
