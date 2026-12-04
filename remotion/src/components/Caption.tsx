import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import { ATURAN } from "@creative-hub/core";
import { keluargaFont } from "../fonts";
import { buatHalamanCaption } from "@creative-hub/core";
import type { TataLetak } from "../lib/tata-letak";
import { frameKeMs, msKeFrame } from "@creative-hub/core";
import type { Kata } from "@creative-hub/core";
import type { Tema } from "@creative-hub/core";

type Props = {
  kata: Kata[];
  awalScene: Set<number>;
  akhirMs: number;
  tema: Tema;
  tata: TataLetak;
};

/** Caption kata per kata dengan sorotan pada kata yang sedang diucapkan (PRD §19.4). */
export const Caption: React.FC<Props> = ({ kata, awalScene, akhirMs, tema, tata }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = frameKeMs(frame, fps);

  const halaman = useMemo(
    () =>
      buatHalamanCaption({
        kata,
        awalScene,
        maksKarakter: tata.caption.maksKarakter,
        maksBaris: ATURAN.caption.maks_baris,
        jedaMs: ATURAN.caption.jeda_halaman_ms,
        akhirMs,
      }),
    [kata, awalScene, tata.caption.maksKarakter, akhirMs],
  );

  const aktif = halaman.find((h) => ms >= h.mulai_ms && ms < h.selesai_ms);
  if (!aktif) return null;

  // Kata aktif: kata terakhir yang sudah mulai diucapkan di halaman ini.
  const semua = aktif.baris.flat();
  const kataAktif = [...semua].reverse().find((i) => kata[i].mulai_ms <= ms) ?? -1;

  const masuk = frame - msKeFrame(aktif.mulai_ms, fps);
  const skalaMasuk = interpolate(masuk, [0, 4], [0.9, 1], { extrapolateRight: "clamp" });
  const { s, caption, safePx, width } = tata;
  const gaya = tema.warna;

  // Jika baris terpanjang tidak muat, kecilkan huruf sampai batas minimal (PRD §15.7).
  const keluarga = keluargaFont(tema.font.teks);
  const lebarTersedia = width - safePx.kiri - safePx.kanan - 24 * s;
  const lebarBaris = (b: number[], ukuran: number) =>
    measureText({
      text: b.map((i) => kata[i].teks).join(" "),
      fontFamily: keluarga,
      fontWeight: tema.beratCaption,
      fontSize: ukuran,
    }).width + ukuran * 0.1 * b.length;
  const terlebar = Math.max(...aktif.baris.map((b) => lebarBaris(b, caption.ukuran)));
  const ukuran = Math.max(
    ATURAN.caption.ukuran_min_px * s,
    Math.min(caption.ukuran, (caption.ukuran * lebarTersedia) / terlebar),
  );

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: safePx.kiri,
          right: safePx.kanan,
          bottom: safePx.bawah + 16 * s,
          height: caption.tinggiArea,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          alignItems: "center",
          transform: `scale(${skalaMasuk})`,
          fontFamily: keluarga,
          fontWeight: tema.beratCaption,
          fontSize: ukuran,
          lineHeight: `${caption.tinggiBaris}px`,
        }}
      >
        {aktif.baris.map((b, bi) => (
          <div key={bi} style={{ whiteSpace: "nowrap" }}>
            {b.map((i, wi) => {
              const sorot = i === kataAktif;
              return (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    marginRight: wi < b.length - 1 ? ukuran * 0.28 : 0,
                    color: sorot ? gaya.captionAktif : gaya.caption,
                    transform: `scale(${sorot ? 1.06 : 1})`,
                    WebkitTextStroke: `${11 * s}px ${gaya.captionGaris}`,
                    paintOrder: "stroke fill",
                    textShadow: `0 ${6 * s}px 0 rgba(0,0,0,0.35)`,
                  }}
                >
                  {kata[i].teks}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
