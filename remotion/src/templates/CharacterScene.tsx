import React from "react";
import { interpolate, spring } from "remotion";
import { karakterUtama, type EkspresiId } from "@creative-hub/core";
import { Karakter } from "../characters/Karakter";
import { REGISTRI_KARAKTER } from "../characters/registry";
import { Heading } from "../components/Heading";
import { useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/**
 * Character: karakter berbicara atau bereaksi. Di 9:16 heading di atas dan
 * karakter di bawahnya; di 16:9 heading di kiri dan karakter di kanan.
 * Karakter masuk dengan spring ~0,5 detik lalu idle. Ketukan "ekspresi"
 * mengganti ekspresi saat kata pemicunya diucapkan.
 */
export const CharacterScene: React.FC<TemplateProps> = ({ scene, waktu, bible, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const { s, konten } = tata;
  const lanskap = konten.lebar > konten.tinggi;
  const idBawaan = karakterUtama(bible);
  const tanpaMaskot = bible.tanpa_maskot || idBawaan === null;
  const karakter = scene.karakter ?? (idBawaan ? { id: idBawaan, ekspresi: "netral" as EkspresiId } : null);

  // Ekspresi aktif: ekspresi scene, diganti oleh ketukan ekspresi yang sudah lewat.
  let ekspresi: EkspresiId = karakter?.ekspresi ?? "netral";
  let frameGanti = 0;
  for (const k of scene.ketukan) {
    if (k.aksi !== "ekspresi") continue;
    const mulai = fKata(k.pada_kata);
    if (frame >= mulai) {
      ekspresi = k.nilai;
      frameGanti = mulai;
    }
  }
  const pop = frameGanti > 0 ? spring({ frame: frame - frameGanti, fps, config: { damping: 8 }, from: 1.08, to: 1 }) : 1;
  const masuk = spring({ frame, fps, config: { damping: 12 }, durationInFrames: Math.round(fps * 0.5) });
  const judul = spring({ frame: frame - 3, fps, config: { damping: 13 } });

  const vb = karakter ? REGISTRI_KARAKTER[karakter.id].viewbox : { lebar: 1, tinggi: 1 };
  const ruangHeading = 230 * s;
  const lebarKarakter = lanskap
    ? Math.min(konten.lebar * 0.42, (konten.tinggi * 0.92 * vb.lebar) / vb.tinggi)
    : Math.min(konten.lebar * 0.8, ((konten.tinggi - ruangHeading) * 0.92 * vb.lebar) / vb.tinggi);

  const heading = (
    <div
      style={{
        height: lanskap ? "auto" : ruangHeading,
        maxWidth: lanskap ? konten.lebar * 0.46 : "100%",
        display: "flex",
        alignItems: "center",
        opacity: judul,
        transform: lanskap ? `translateX(${interpolate(judul, [0, 1], [-40 * s, 0])}px)` : `translateY(${interpolate(judul, [0, 1], [-40 * s, 0])}px)`,
      }}
    >
      <Heading teks={scene.heading} tema={tema} ukuran={(lanskap ? 84 : 76) * s} s={s} varian="kecil" lebarMaks={lanskap ? konten.lebar * 0.46 : konten.lebar * 0.94} />
    </div>
  );

  const tokoh = karakter ? (
    <div
      style={{
        flex: lanskap ? "none" : 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: Math.min(1, masuk * 1.5),
        transform: `translateY(${interpolate(masuk, [0, 1], [konten.tinggi * 0.35, 0])}px) scale(${interpolate(masuk, [0, 1], [0.6, 1]) * pop})`,
      }}
    >
      <Karakter id={karakter.id} ekspresi={ekspresi} tema={tema} mulaiFrame={waktu.mulai_frame} lebar={lebarKarakter} />
    </div>
  ) : null;

  if (tanpaMaskot || !tokoh) {
    return (
      <div
        style={{
          position: "absolute",
          left: konten.x,
          top: konten.y,
          width: konten.lebar,
          height: konten.tinggi,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: judul,
        }}
      >
        <Heading teks={scene.heading} tema={tema} ukuran={(lanskap ? 96 : 84) * s} s={s} varian="besar" lebarMaks={konten.lebar * 0.92} />
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        left: konten.x,
        top: konten.y,
        width: konten.lebar,
        height: konten.tinggi,
        display: "flex",
        flexDirection: lanskap ? "row" : "column",
        alignItems: "center",
        justifyContent: lanskap ? "center" : "flex-start",
        gap: lanskap ? 80 * s : 0,
      }}
    >
      {heading}
      {tokoh}
    </div>
  );
};
