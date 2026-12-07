import React from "react";
import { interpolate, spring } from "remotion";
import { headingTampil, GERAK } from "@creative-hub/core";
import { Heading } from "../components/Heading";
import { kameraKetukan } from "../lib/fokus";
import { Panel } from "../components/Panel";
import { keluargaFont } from "../fonts";
import { sorotAktif, useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/**
 * Code: potongan kode dengan token berwarna dari tema. Baris disorot mengikuti
 * ketukan "sorot" (target = nomor baris); saat ada sorotan, baris lain meredup.
 */
export const CodeScene: React.FC<TemplateProps> = ({ scene, waktu, bible, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const kode = scene.kode;
  if (!kode) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const lanskap = konten.lebar > konten.tinggi;

  const ruangHeading = headingTampil(scene) ? 200 * s : 40 * s;
  const lebarPanel = lanskap ? konten.lebar * 0.86 : konten.lebar;
  const terpanjang = Math.max(...kode.baris.map((b) => b.length), 12);
  const padding = 32 * s;
  const lebarNomor = 56 * s;
  // Lebar karakter monospace sekitar 0,6 em.
  const ukuran = Math.min(lanskap ? 40 * s : 46 * s, (lebarPanel - padding * 2 - lebarNomor) / (terpanjang * 0.6));

  const sorot = sorotAktif(scene, frame, fKata);
  const masukSorot = sorot ? spring({ frame: frame - sorot.mulai, fps, config: { damping: 18 } }) : 0;
  const masuk = spring({ frame, fps, config: { damping: 15 } });
  const judul = spring({ frame, fps, config: { damping: 13 } });

  // Fokus kamera ke baris yang disorot (koordinat relatif terhadap pusat panel).
  const tinggiBaris = ukuran * 1.65;
  const kepalaPanel = 66 * s;
  const tinggiPanel = kepalaPanel + padding * 1.5 + kode.baris.length * tinggiBaris;
  const tinggiArea = konten.tinggi - ruangHeading;
  const rectBaris = (t: string) => {
    const i = Number(t) - 1;
    if (!Number.isInteger(i) || i < 0 || i >= kode.baris.length) return null;
    const lebar = Math.min(lebarPanel, lebarNomor + padding + (kode.baris[i].length + 2) * 0.6 * ukuran);
    const y = -tinggiPanel / 2 + kepalaPanel + padding * 0.75 + i * tinggiBaris;
    // Ambil satu baris konteks di atas dan bawah supaya tetap terbaca.
    return { x: -lebarPanel / 2, y: y - tinggiBaris, lebar, tinggi: tinggiBaris * 3 };
  };
  const kamera = kameraKetukan(frame, fps, {
    ketukan: scene.ketukan,
    fKata,
    area: { x: -lebarPanel / 2, y: -tinggiArea / 2, lebar: lebarPanel, tinggi: tinggiArea },
    rect: rectBaris,
    fokus: GERAK[bible.tema].fokus,
  });

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ height: ruangHeading, display: "flex", alignItems: "center", opacity: judul }}>
        <Heading teks={headingTampil(scene) ? scene.heading : ""} tema={tema} ukuran={(lanskap ? 64 : 72) * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
      </div>
      <div style={{ flex: 1, display: "flex", alignItems: "center", transform: `translate(${kamera.x}px, ${kamera.y}px) scale(${kamera.skala})` }}>
        <Panel tema={tema} s={s} label={kode.bahasa} lebar={lebarPanel} style={{ opacity: masuk, transform: `translateY(${interpolate(masuk, [0, 1], [60 * s, 0])}px)` }}>
          <div style={{ padding: `${padding * 0.75}px 0`, fontFamily: keluargaFont(tema.font.kode), fontSize: ukuran, lineHeight: 1.65, whiteSpace: "pre" }}>
            {kode.baris.map((baris, i) => {
              const no = String(i + 1);
              const disorot = sorot?.target === no;
              const redup = sorot && !disorot ? interpolate(masukSorot, [0, 1], [1, 0.38]) : 1;
              const muncul = interpolate(frame, [4 + i * 2, 10 + i * 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
              const token = kode.token?.[i] ?? [[baris, "teks"] as const];
              return (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    padding: `0 ${padding}px 0 0`,
                    background: disorot ? `${w.aksen}${Math.round(masukSorot * 0x2e).toString(16).padStart(2, "0")}` : "transparent",
                    boxShadow: disorot ? `inset ${6 * s}px 0 0 ${w.aksen}` : "none",
                    opacity: Math.min(muncul, redup),
                  }}
                >
                  <span style={{ width: lebarNomor, flex: "none", textAlign: "right", paddingRight: 20 * s, color: tema.kode.komentar }}>{no}</span>
                  <span>
                    {token.map(([t, jenis], j) => (
                      <span key={j} style={{ color: tema.kode[jenis] }}>
                        {t}
                      </span>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
};
