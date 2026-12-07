import React from "react";
import { Img, staticFile } from "remotion";
import { keluargaFont } from "../fonts";
import { Ikon } from "../ikon";
import { LOGO, modeSketsa } from "@creative-hub/core";
import { KotakSketsa } from "./Sketsa";
import type { Gambar as DataGambar } from "@creative-hub/core";
import type { Tema } from "@creative-hub/core";

type Props = {
  gambar: DataGambar;
  ukuran: number;
  tema: Tema;
  warna?: string;
};

/**
 * Menggambar ikon library atau logo dari brand kit. Logo yang berkasnya belum
 * diunggah digambar sebagai ilustrasi teks (nama produk dalam lencana bergaya
 * tema; kotak coretan di gaya sketsa), jadi video tetap bisa dirender final
 * tanpa logo resmi.
 */
export const Gambar: React.FC<Props> = ({ gambar, ukuran, tema, warna }) => {
  if ("ikon" in gambar) {
    return <Ikon id={gambar.ikon} ukuran={ukuran} warna={warna ?? tema.warna.teks} />;
  }
  const logo = LOGO[gambar.logo];
  if (logo.berkas) {
    return <Img src={staticFile(logo.berkas)} style={{ width: ukuran, height: ukuran, objectFit: "contain" }} />;
  }
  return <LogoTeks nama={logo.nama} ukuran={ukuran} tema={tema} warna={warna} />;
};

/** Pengganti logo: nama produk sebagai wordmark di lencana, ukurannya menyesuaikan panjang nama. */
const LogoTeks: React.FC<{ nama: string; ukuran: number; tema: Tema; warna?: string }> = ({ nama, ukuran, tema, warna }) => {
  const sketsa = modeSketsa(tema);
  const tinggi = ukuran * 0.62;
  const huruf = Math.min(ukuran * 0.3, (ukuran * 1.5) / Math.max(nama.length, 3));
  const garis = warna ?? tema.warna.aksen;
  return (
    <div
      style={{
        width: ukuran,
        height: ukuran,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "relative",
          width: ukuran * 0.98,
          height: tinggi,
          padding: `0 ${ukuran * 0.08}px`,
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: sketsa ? 0 : Math.min(tema.sudut, tinggi / 2),
          border: sketsa ? undefined : `${Math.max(2, ukuran * 0.035)}px solid ${garis}`,
          fontFamily: keluargaFont(tema.font.judul),
          fontWeight: 700,
          fontSize: huruf,
          letterSpacing: "-0.02em",
          color: warna ?? tema.warna.teks,
          whiteSpace: "nowrap",
        }}
      >
        {sketsa && (
          <KotakSketsa lebar={ukuran * 0.98} tinggi={tinggi} warnaGaris={garis} tebal={Math.max(2, ukuran * 0.03)} seed={`logo-${nama}`} />
        )}
        <span style={{ position: "relative" }}>{nama}</span>
      </div>
    </div>
  );
};
