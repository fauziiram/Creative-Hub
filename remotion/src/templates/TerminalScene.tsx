import React from "react";
import { interpolate, spring } from "remotion";
import { Heading } from "../components/Heading";
import { Panel } from "../components/Panel";
import { keluargaFont } from "../fonts";
import { useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/** Karakter yang diketik per frame (sekitar 42 karakter per detik pada 30 fps). */
const KECEPATAN = 1.4;

/**
 * Terminal: perintah diketik per karakter, output muncul setelah perintah
 * selesai. Semuanya dihitung dari nomor frame, jadi deterministik.
 */
export const TerminalScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const term = scene.terminal;
  if (!term) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const lanskap = konten.lebar > konten.tinggi;

  // Jadwal setiap baris: kapan mulai dan kapan selesai.
  let t = 8;
  const jadwal = term.baris.map((b) => {
    if (b.tipe === "perintah") {
      const mulai = Math.max(t, b.pada_kata !== undefined ? fKata(b.pada_kata) : t);
      const selesai = mulai + Math.ceil(b.teks.length / KECEPATAN);
      t = selesai + 6;
      return { mulai, selesai };
    }
    const mulai = t + 2;
    t = mulai + 6;
    return { mulai, selesai: mulai };
  });

  const ruangHeading = 200 * s;
  const lebarPanel = lanskap ? konten.lebar * 0.86 : konten.lebar;
  const terpanjang = Math.max(...term.baris.map((b) => b.teks.length + (b.tipe === "perintah" ? term.prompt.length + 1 : 0)), 16);
  const ukuran = Math.min(lanskap ? 38 * s : 42 * s, (lebarPanel - 64 * s) / (terpanjang * 0.6));
  const masuk = spring({ frame, fps, config: { damping: 15 } });
  const judul = spring({ frame, fps, config: { damping: 13 } });
  const kedip = Math.floor(frame / 15) % 2 === 0;

  // Kursor ada di baris perintah yang sedang diketik, atau setelah baris terakhir yang tampil.
  const sedangDiketik = jadwal.findIndex((j, i) => term.baris[i].tipe === "perintah" && frame >= j.mulai && frame < j.selesai);

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ height: ruangHeading, display: "flex", alignItems: "center", opacity: judul }}>
        <Heading teks={scene.heading} tema={tema} ukuran={(lanskap ? 64 : 72) * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
      </div>
      <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
        <Panel tema={tema} s={s} label="terminal" lebar={lebarPanel} style={{ opacity: masuk, transform: `translateY(${interpolate(masuk, [0, 1], [60 * s, 0])}px)` }}>
          <div style={{ padding: `${26 * s}px ${32 * s}px ${32 * s}px`, minHeight: ukuran * 1.6 * Math.min(term.baris.length, 4), fontFamily: keluargaFont(tema.font.kode), fontSize: ukuran, lineHeight: 1.6, whiteSpace: "pre" }}>
            {term.baris.map((b, i) => {
              const j = jadwal[i];
              if (frame < j.mulai) return null;
              if (b.tipe === "output") {
                const o = interpolate(frame, [j.mulai, j.mulai + 4], [0, 1], { extrapolateRight: "clamp" });
                return <div key={i} style={{ color: tema.kode.teks, opacity: o * 0.85 }}>{b.teks}</div>;
              }
              const jumlah = Math.min(b.teks.length, Math.floor((frame - j.mulai) * KECEPATAN));
              return (
                <div key={i}>
                  <span style={{ color: tema.kode.prompt }}>{term.prompt} </span>
                  <span style={{ color: w.teks }}>{b.teks.slice(0, jumlah)}</span>
                  {sedangDiketik === i && <span style={{ display: "inline-block", width: ukuran * 0.55, height: ukuran * 1.1, verticalAlign: "text-bottom", background: w.aksen }} />}
                </div>
              );
            })}
            {sedangDiketik === -1 && frame >= t - 6 && (
              <div>
                <span style={{ color: tema.kode.prompt }}>{term.prompt} </span>
                <span style={{ display: "inline-block", width: ukuran * 0.55, height: ukuran * 1.1, verticalAlign: "text-bottom", background: w.aksen, opacity: kedip ? 1 : 0 }} />
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
};
