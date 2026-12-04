import React from "react";
import { interpolate, spring } from "remotion";
import { Gambar } from "../components/Gambar";
import { Heading } from "../components/Heading";
import { keluargaFont } from "../fonts";
import { Ikon } from "../ikon";
import { frameMunculkan, useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/**
 * Compare: 2–3 sisi berdampingan. Setiap sisi punya nada (baik, buruk, netral)
 * yang menentukan warna dan ikon poinnya, dan batang relatif opsional tanpa angka.
 * Ketukan "munculkan" menargetkan id sisi.
 */
export const CompareScene: React.FC<TemplateProps> = ({
  scene,
  waktu,
  tema,
  kata,
  tata,
}) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const c = scene.compare;
  if (!c) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const lanskap = konten.lebar > konten.tinggi;
  const berjajar = lanskap;

  const ruangHeading = 200 * s;
  const judul = spring({ frame, fps, config: { damping: 13 } });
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
          teks={scene.heading}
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
            const warna = warnaNada[x.nada];
            const ikon = ikonNada[x.nada];
            const isiBatang =
              x.batang !== undefined
                ? interpolate(frame - mulai, [6, 26], [0, x.batang], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  })
                : 0;
            return (
              <div
                key={x.id}
                style={{
                  flex: berjajar ? "1 1 0" : "none",
                  maxWidth: berjajar ? 560 * s : "100%",
                  display: "flex",
                  flexDirection: "column",
                  gap: 22 * s,
                  padding: `${28 * s}px ${30 * s}px`,
                  boxSizing: "border-box",
                  background: w.panel,
                  border: `${2 * s}px solid ${w.garis}`,
                  borderTop: `${8 * s}px solid ${warna}`,
                  borderRadius: tema.sudut * 1.6 * s,
                  opacity: sp,
                  transform: `translateY(${interpolate(sp, [0, 1], [50 * s, 0])}px)`,
                }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", gap: 18 * s }}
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
                      fontSize: (berjajar && c.sisi.length === 3 ? 42 : 48) * s,
                      color: w.teks,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {x.judul}
                  </span>
                </div>
                {x.batang !== undefined && (
                  <div
                    style={{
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
                          fontFamily: keluargaFont(tema.font.teks),
                          fontWeight: 700,
                          fontSize: 34 * s,
                          lineHeight: 1.3,
                          color: w.teks,
                        }}
                      >
                        {p}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
