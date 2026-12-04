import React from "react";
import { random, useCurrentFrame, useVideoConfig } from "remotion";
import type { EkspresiId, KarakterId } from "@creative-hub/core";
import { frameKeMs } from "@creative-hub/core";
import { mulutDariAudio, mulutDariKata, useDataLipsync } from "../lib/lipsync";
import type { Tema } from "@creative-hub/core";
import { REGISTRI_KARAKTER } from "./registry";

/** Kedip tiap 3–5 detik, jadwalnya dari seed tetap supaya deterministik. */
const nilaiKedip = (ms: number, seed: string) => {
  const DURASI = 160;
  let mulai = 1200;
  let n = 0;
  while (mulai <= ms) {
    if (ms < mulai + DURASI) {
      const p = (ms - mulai) / DURASI;
      return 1 - Math.abs(p * 2 - 1);
    }
    mulai += 3000 + random(`${seed}-kedip-${n}`) * 2000;
    n++;
  }
  return 0;
};

type Props = {
  id: KarakterId;
  ekspresi: EkspresiId;
  tema: Tema;
  /** Frame absolut tempat Sequence induk dimulai, untuk menyelaraskan dengan audio. */
  mulaiFrame: number;
  /** Lebar karakter dalam px. */
  lebar: number;
  /** Matikan lip-sync (misalnya di galeri). */
  bisu?: boolean;
  /** Paksa bukaan mulut (untuk galeri). */
  mulutManual?: number;
  /** Matikan gerak idle (untuk lembar tema statis). */
  diam?: boolean;
};

export const Karakter: React.FC<Props> = ({ id, ekspresi, tema, mulaiFrame, lebar, bisu, mulutManual, diam }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { kata, audioData } = useDataLipsync();
  const frameAbsolut = frame + mulaiFrame;
  const ms = frameKeMs(frameAbsolut, fps);

  let mulut = 0;
  if (mulutManual !== undefined) mulut = mulutManual;
  else if (!bisu) mulut = audioData ? mulutDariAudio(audioData, frameAbsolut, fps) : mulutDariKata(kata, ms);

  // Idle: mengambang dengan periode ~3 detik, sedikit miring.
  const t = diam ? 0 : ms / 1000;
  const ambang = Math.sin((2 * Math.PI * t) / 3);
  const naikTurun = ambang * lebar * 0.018;
  const miring = Math.sin((2 * Math.PI * t) / 4.2) * 2;
  const napas = 1 + ambang * 0.012;

  const lihat = diam ? { x: 0, y: 0 } : { x: Math.sin(t * 0.9) * 0.6, y: Math.sin(t * 0.6 + 1) * 0.3 };
  const { Komponen, viewbox } = REGISTRI_KARAKTER[id];

  return (
    <div
      style={{
        width: lebar,
        height: (lebar * viewbox.tinggi) / viewbox.lebar,
        transform: `translateY(${naikTurun}px) rotate(${miring}deg) scale(${1 / napas}, ${napas})`,
        transformOrigin: "50% 100%",
      }}
    >
      <Komponen
        ekspresi={ekspresi}
        mulut={mulut}
        kedip={diam ? 0 : nilaiKedip(ms, id)}
        lihat={lihat}
        warna={tema.maskot}
        uid={`${id}-${mulaiFrame}`}
      />
    </div>
  );
};
