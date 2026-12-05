import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Karakter } from "./characters/Karakter";
import { keluargaFont } from "./fonts";
import { EKSPRESI_IDS, KARAKTER_IDS, type KarakterId } from "@creative-hub/core";
import { TEMA, type Tema } from "@creative-hub/core";

/**
 * Lembar tinjauan semua karakter terdaftar dan semua ekspresinya.
 * Ekspresi "bicara" membuka-menutup mulut untuk cek lip-sync.
 */
export const GaleriKarakter: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mulut = (Math.sin((frame / fps) * Math.PI * 2.5) + 1) / 2;
  const temaUntuk: Record<KarakterId, Tema> = { kursor: TEMA["cetak-biru"], ginjal: TEMA["merah-muda"], stickman: TEMA.stickman };

  return (
    <AbsoluteFill style={{ background: "#F4F3EE", padding: 60, display: "flex", flexDirection: "column", gap: 40, fontFamily: keluargaFont("space-grotesk") }}>
      {KARAKTER_IDS.map((id) => (
        <div key={id} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 44, fontWeight: 700, color: "#111111" }}>{id}</div>
          <div style={{ display: "flex", gap: 24, alignItems: "flex-end" }}>
            {EKSPRESI_IDS.map((e) => (
              <div key={e} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                <Karakter id={id} ekspresi={e} tema={temaUntuk[id]} mulaiFrame={0} lebar={300} mulutManual={e === "bicara" ? mulut : 0} />
                <div style={{ fontFamily: keluargaFont("jetbrains-mono"), fontSize: 24, color: "#55534E" }}>{e}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </AbsoluteFill>
  );
};
