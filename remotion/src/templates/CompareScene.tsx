import React from "react";
import { interpolate, spring } from "remotion";
import { headingTampil, GERAK, modeSketsa } from "@creative-hub/core";
import { kameraKetukan } from "../lib/fokus";
import { Gambar } from "../components/Gambar";
import { Heading } from "../components/Heading";
import { CoretanSketsa, GarisBawahSketsa, KotakSketsa } from "../components/Sketsa";
import { keluargaFont, koreksiFont } from "../fonts";
import { Ikon } from "../ikon";
import { coretanTarget, frameMunculkan, progresTulis, useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/**
 * Compare: 2–3 sisi berdampingan. Setiap sisi punya nada (baik, buruk, netral)
 * yang menentukan warna dan ikon poinnya, dan batang relatif opsional tanpa angka.
 * Ketukan "munculkan" menargetkan id sisi.
 */
export const CompareScene: React.FC<TemplateProps> = ({
  scene,
  waktu,
  bible,
  tema,
  kata,
  tata,
}) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const c = scene.compare;
  if (!c) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const lanskap = konten.lebar > konten.tinggi;
  const berjajar = lanskap;

  const ruangHeading = headingTampil(scene) ? 200 * s : 40 * s;
  const gapKartu = 28 * s;
  const lebarKartu = berjajar
    ? Math.min(560 * s, (konten.lebar - (c.sisi.length - 1) * gapKartu) / c.sisi.length)
    : konten.lebar;
  const maksTinggi = Math.floor((konten.tinggi - ruangHeading - 40 * s - (berjajar ? 0 : (c.sisi.length - 1) * gapKartu)) / (berjajar ? 1 : c.sisi.length));
  const judul = spring({ frame, fps, config: { damping: 13 } });

  // Fokus kamera ke sisi yang disorot/dilingkari/dicoret. Koordinat relatif
  // terhadap pusat deretan kartu (transform-origin bawaan di tengah).
  const tinggiSisi = c.sisi.map((x) => Math.min(maksTinggi, Math.max(210 * s, (150 + x.poin.length * 64) * s + (x.batang !== undefined ? 40 * s : 0))));
  const tinggiArea = konten.tinggi - ruangHeading - 30 * s;
  const areaPusat = { x: -konten.lebar / 2, y: -tinggiArea / 2, lebar: konten.lebar, tinggi: tinggiArea };
  const rectSisi = (id: string) => {
    const i = c.sisi.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const n = c.sisi.length;
    if (berjajar) {
      const tinggi = Math.max(...tinggiSisi);
      return { x: (i - (n - 1) / 2) * (lebarKartu + gapKartu) - lebarKartu / 2, y: -tinggi / 2, lebar: lebarKartu, tinggi };
    }
    const total = tinggiSisi.reduce((a, b) => a + b, 0) + (n - 1) * gapKartu;
    const atas = -total / 2 + tinggiSisi.slice(0, i).reduce((a, b) => a + b, 0) + i * gapKartu;
    return { x: -lebarKartu / 2, y: atas, lebar: lebarKartu, tinggi: tinggiSisi[i] };
  };
  const kamera = kameraKetukan(frame, fps, { ketukan: scene.ketukan, fKata, area: areaPusat, rect: rectSisi, fokus: GERAK[bible.tema].fokus });
  const warnaNada = {
    baik: w.sukses,
    buruk: w.bahaya,
    netral: w.aksen2,
  } as const;
  const ikonNada = { baik: "centang", buruk: "silang", netral: null } as const;

  return (
    <div
      style={{
        position: "absolute",
        left: konten.x,
        top: konten.y,
        width: konten.lebar,
        height: konten.tinggi,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <div
        style={{
          height: ruangHeading,
          display: "flex",
          alignItems: "center",
          opacity: judul,
        }}
      >
        <Heading
          teks={headingTampil(scene) ? scene.heading : ""}
          tema={tema}
          ukuran={(lanskap ? 64 : 72) * s}
          s={s}
          varian="kecil"
          lebarMaks={konten.lebar * 0.94}
        />
      </div>
      <div
        style={{
          flex: 1,
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          paddingBottom: 30 * s,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: berjajar ? "row" : "column",
            transform: `translate(${kamera.x}px, ${kamera.y}px) scale(${kamera.skala})`,
            alignItems: "stretch",
            justifyContent: "center",
            gap: 28 * s,
          }}
        >
          {c.sisi.map((x, i) => {
            const mulai = frameMunculkan(scene, x.id, fKata) ?? 6 + i * 10;
            const sp = spring({
              frame: frame - mulai,
              fps,
              config: { damping: 14 },
            });
            const pTulis = progresTulis(frame, mulai, 15);
            const coretan = coretanTarget(scene, x.id, frame, fKata);
            const pCoretOtomatis = sketsa && !coretan && (x.nada === "buruk" || x.nada === "baik")
              ? progresTulis(frame, mulai + 12 + x.poin.length * 6, 14)
              : 0;
            const warna = warnaNada[x.nada];
            const ikon = ikonNada[x.nada];
            const isiBatang =
              x.batang !== undefined
                ? interpolate(frame - mulai, [6, 26], [0, x.batang], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  })
                : 0;
            const butuhBatang = x.batang !== undefined ? 40 * s : 0;
            const tinggiKartu = Math.min(maksTinggi, Math.max(210 * s, (150 + x.poin.length * 64) * s + butuhBatang));
            return (
              <div
                key={x.id}
                style={{
                  position: "relative",
                  flex: sketsa ? "none" : berjajar ? "1 1 0" : "none",
                  width: sketsa ? lebarKartu : undefined,
                  height: sketsa ? tinggiKartu : undefined,
                  maxWidth: berjajar ? 560 * s : "100%",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: sketsa ? "center" : "flex-start",
                  gap: 20 * s,
                  padding: `${26 * s}px ${30 * s}px`,
                  boxSizing: "border-box",
                  background: sketsa ? "transparent" : w.panel,
                  border: sketsa ? "none" : `${2 * s}px solid ${w.garis}`,
                  borderTop: sketsa ? "none" : `${8 * s}px solid ${warna}`,
                  borderRadius: sketsa ? 0 : tema.sudut * 1.6 * s,
                  opacity: sketsa ? interpolate(pTulis, [0, 0.2], [0, 1], { extrapolateRight: "clamp" }) : sp,
                  transform: sketsa ? "none" : `translateY(${interpolate(sp, [0, 1], [50 * s, 0])}px)`,
                }}
              >
                {sketsa && (
                  <>
                    <KotakSketsa
                      lebar={lebarKartu}
                      tinggi={tinggiKartu}
                      warnaGaris={w.teks}
                      warnaIsi={tema.gelap ? `${w.panel}A8` : `${w.panel}E0`}
                      tebal={3.2 * s}
                      sudut={tema.sudut * 1.5 * s}
                      seed={`${scene.id}-${x.id}`}
                      progres={pTulis}
                    />
                    <div style={{ position: "relative", zIndex: 1 }}>
                      <GarisBawahSketsa lebar={lebarKartu - 60 * s} tinggi={12 * s} warna={warna} tebal={5.5 * s} seed={`${scene.id}-t-${x.id}`} progres={pTulis} />
                    </div>
                  </>
                )}
                <div
                  style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 18 * s }}
                >
                  {x.gambar && (
                    <Gambar
                      gambar={x.gambar}
                      ukuran={56 * s}
                      tema={tema}
                      warna={warna}
                    />
                  )}
                  <span
                    style={{
                      fontFamily: keluargaFont(tema.font.judul),
                      fontWeight: 700,
                      fontSize: ((berjajar && c.sisi.length === 3 ? 42 : 48) * koreksiFont(tema.font.judul)) * s,
                      color: w.teks,
                      letterSpacing: sketsa ? 0 : "-0.02em",
                    }}
                  >
                    {x.judul}
                  </span>
                </div>
                {x.batang !== undefined && (
                  <div
                    style={{
                      position: "relative",
                      zIndex: 1,
                      height: 18 * s,
                      borderRadius: 9 * s,
                      background: w.garis,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${isiBatang * 100}%`,
                        height: "100%",
                        borderRadius: 9 * s,
                        background: warna,
                      }}
                    />
                  </div>
                )}
                {x.poin.map((p, j) => {
                  const o = interpolate(
                    frame - mulai,
                    [10 + j * 6, 16 + j * 6],
                    [0, 1],
                    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
                  );
                  return (
                    <div
                      key={j}
                      style={{
                        position: "relative",
                        zIndex: 1,
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 14 * s,
                        opacity: o,
                      }}
                    >
                      <span style={{ flex: "none", marginTop: 6 * s }}>
                        {ikon ? (
                          <Ikon
                            id={ikon}
                            ukuran={32 * s}
                            warna={warna}
                            tebal={2.5}
                          />
                        ) : (
                          <span
                            style={{
                              display: "block",
                              width: 14 * s,
                              height: 14 * s,
                              margin: 9 * s,
                              borderRadius: "50%",
                              background: warna,
                            }}
                          />
                        )}
                      </span>
                      <span
                        style={{
                          fontFamily: keluargaFont(sketsa ? tema.font.judul : tema.font.teks),
                          fontWeight: 700,
                          fontSize: (sketsa ? 42 : 34) * s,
                          lineHeight: sketsa ? 1.15 : 1.3,
                          color: w.teks,
                        }}
                      >
                        {p}
                      </span>
                    </div>
                  );
                })}
                {sketsa && (coretan || pCoretOtomatis > 0) && (
                  <CoretanSketsa
                    jenis={coretan ? coretan.aksi : x.nada === "buruk" ? "coret" : "lingkari"}
                    lebar={lebarKartu}
                    tinggi={tinggiKartu}
                    warna={coretan ? (coretan.aksi === "coret" ? w.bahaya : w.aksen) : warna}
                    tebal={4.5 * s}
                    seed={`${scene.id}-cc-${x.id}`}
                    progres={coretan ? coretan.progres : pCoretOtomatis}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
