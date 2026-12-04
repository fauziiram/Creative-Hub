import React from "react";
import { Img, staticFile } from "remotion";
import { keluargaFont } from "../fonts";
import { Ikon } from "../ikon";
import { LOGO } from "@creative-hub/core";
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
 * diunggah tampil sebagai slot bergaris putus-putus dengan nama produknya,
 * supaya kelihatan jelas mana yang masih perlu diisi.
 */
export const Gambar: React.FC<Props> = ({ gambar, ukuran, tema, warna }) => {
  if ("ikon" in gambar) {
    return <Ikon id={gambar.ikon} ukuran={ukuran} warna={warna ?? tema.warna.teks} />;
  }
  const logo = LOGO[gambar.logo];
  if (logo.berkas) {
    return <Img src={staticFile(logo.berkas)} style={{ width: ukuran, height: ukuran, objectFit: "contain" }} />;
  }
  return (
    <div
      style={{
        width: ukuran,
        height: ukuran,
        boxSizing: "border-box",
        border: `${Math.max(2, ukuran * 0.03)}px dashed ${tema.warna.teksRedup}`,
        borderRadius: ukuran * 0.18,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: ukuran * 0.04,
        fontFamily: keluargaFont(tema.font.kode),
        color: tema.warna.teksRedup,
        textAlign: "center",
      }}
    >
      <span style={{ fontSize: ukuran * 0.13, letterSpacing: "0.06em" }}>LOGO</span>
      <span style={{ fontSize: ukuran * 0.17, fontWeight: 500, color: tema.warna.teks }}>{logo.nama}</span>
    </div>
  );
};
