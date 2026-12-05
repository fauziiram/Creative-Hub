import React from "react";
import { AbsoluteFill } from "remotion";
import { Karakter } from "./characters/Karakter";
import { Heading } from "./components/Heading";
import { Latar } from "./components/Latar";
import { keluargaFont } from "./fonts";
import { GayaIkonContext, Ikon } from "./ikon";
import { EKSPRESI_IDS, FONT, IKON_IDS } from "@creative-hub/core";
import { TEMA, type Tema, type TemaId } from "@creative-hub/core";

/**
 * Lembar tema: satu halaman yang menunjukkan semua aset sebuah tema
 * (warna, font, maskot, ikon, kode, terminal, caption) untuk ditinjau.
 */
export type LembarTemaProps = { tema: TemaId };

type Token = [string, keyof Tema["kode"]];
const KODE: Token[][] = [
  [["const", "kunci"], [" TTL ", "teks"], ["=", "teks"], [" 60", "angka"], [";", "teks"]],
  [["async function", "kunci"], [" ambil", "fungsi"], ["(id) {", "teks"]],
  [["  if", "kunci"], [" (cache.", "teks"], ["has", "fungsi"], ["(id)) ", "teks"], ["return", "kunci"], [" cache.", "teks"], ["get", "fungsi"], ["(id);", "teks"]],
  [["  // ambil dari database kalau belum ada", "komentar"]],
  [["  return", "kunci"], [" db.", "teks"], ["cari", "fungsi"], ["(", "teks"], ["`user:${id}`", "string"], [");", "teks"]],
  [["}", "teks"]],
];

const Label: React.FC<{ tema: Tema; children: React.ReactNode }> = ({ tema, children }) => (
  <div style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 18, letterSpacing: "0.06em", color: tema.warna.teksRedup, textTransform: "uppercase" }}>{children}</div>
);

export const LembarTema: React.FC<LembarTemaProps> = ({ tema: id }) => {
  const tema = TEMA[id];
  const w = tema.warna;
  const swatch: [string, string][] = [
    ["latar", w.latar[0]],
    ["panel", w.panel],
    ["garis", w.garis],
    ["teks", w.teks],
    ["aksen", w.aksen],
    ["aksen 2", w.aksen2],
    ["kata aktif", w.captionAktif],
  ];
  const panel: React.CSSProperties = { background: w.panel, border: `2px solid ${w.garis}`, borderRadius: tema.sudut, padding: 24, boxSizing: "border-box" };

  return (
    <GayaIkonContext.Provider value={tema.ikon}>
      <AbsoluteFill style={{ fontSynthesis: "none" }}>
        <Latar latar={tema.latar} tema={tema} mulaiFrame={0} />
        <AbsoluteFill style={{ padding: 64, boxSizing: "border-box", display: "grid", gridTemplateColumns: "1.15fr 1fr", gap: 48, color: w.teks }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 32, minWidth: 0 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Label tema={tema}>Tema · {tema.id}</Label>
              <div style={{ fontFamily: keluargaFont(tema.font.judul), fontWeight: 700, fontSize: 84, lineHeight: 1, letterSpacing: "-0.03em" }}>{tema.nama}</div>
              <div style={{ fontFamily: keluargaFont(tema.font.teks), fontWeight: 700, fontSize: 26, color: w.teksRedup }}>{tema.untuk}</div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Label tema={tema}>Warna</Label>
              <div style={{ display: "flex", gap: 12 }}>
                {swatch.map(([nama, hex]) => (
                  <div key={nama} style={{ display: "flex", flexDirection: "column", gap: 8, width: 104 }}>
                    <div style={{ height: 72, borderRadius: tema.sudut * 0.6, background: hex, border: `2px solid ${w.garis}` }} />
                    <div style={{ fontFamily: keluargaFont(tema.font.teks), fontWeight: 700, fontSize: 17 }}>{nama}</div>
                    <div style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 15, color: w.teksRedup }}>{hex}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Label tema={tema}>Maskot · {tema.maskot.id}</Label>
              <div style={{ display: "flex", gap: 14, alignItems: "flex-end" }}>
                {EKSPRESI_IDS.map((e) => (
                  <div key={e} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                    <Karakter id={tema.maskot.id} ekspresi={e} tema={tema} mulaiFrame={0} lebar={150} diam mulutManual={e === "bicara" ? 0.7 : 0} />
                    <div style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 16, color: w.teksRedup }}>{e}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Label tema={tema}>Ikon</Label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(15, 1fr)", gap: 14 }}>
                {IKON_IDS.map((i, n) => (
                  <Ikon key={i} id={i} ukuran={44} warna={n % 7 === 0 ? w.aksen : w.teks} />
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
              <Label tema={tema}>Heading</Label>
              <Heading teks="Kenapa Redis cepat?" tema={tema} ukuran={52} s={0.7} varian="kecil" lebarMaks={760} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Label tema={tema}>Kode · {FONT[tema.font.kode].family}</Label>
              <div style={{ ...panel, background: tema.kode.latar, fontFamily: keluargaFont(tema.font.kode), fontSize: 23, lineHeight: 1.6, whiteSpace: "pre" }}>
                {KODE.map((baris, b) => (
                  <div key={b} style={{ display: "flex", gap: 20, background: b === 2 ? `${w.aksen}22` : "transparent", margin: "0 -24px", padding: "0 24px" }}>
                    <span style={{ color: tema.kode.komentar, width: 22, textAlign: "right" }}>{b + 1}</span>
                    <span>
                      {baris.map(([t, k], i) => (
                        <span key={i} style={{ color: tema.kode[k] }}>{t}</span>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Label tema={tema}>Terminal</Label>
              <div style={{ ...panel, background: tema.kode.latar, fontFamily: keluargaFont(tema.font.kode), fontSize: 23, lineHeight: 1.6 }}>
                <div><span style={{ color: tema.kode.prompt }}>$ </span><span style={{ color: tema.kode.teks }}>redis-cli SET user:42 "Fauzi"</span></div>
                <div style={{ color: tema.kode.komentar }}>OK</div>
                <div><span style={{ color: tema.kode.prompt }}>$ </span><span style={{ color: tema.kode.teks }}>redis-cli GET user:42</span><span style={{ display: "inline-block", width: 13, height: 26, marginLeft: 4, verticalAlign: "middle", background: w.aksen }} /></div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Label tema={tema}>Caption · {FONT[tema.font.teks].family}</Label>
              <div style={{ fontFamily: keluargaFont(tema.font.teks), fontWeight: tema.beratCaption, fontSize: 46, lineHeight: 1.25, textAlign: "center" }}>
                {["Datanya", "ada", "di", "memori,", "bukan", "di", "disk"].map((k, i) => (
                  <span
                    key={i}
                    style={{
                      display: "inline-block",
                      marginRight: 12,
                      color: i === 3 ? w.captionAktif : w.caption,
                      WebkitTextStroke: `9px ${w.captionGaris}`,
                      paintOrder: "stroke fill",
                    }}
                  >
                    {k}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </GayaIkonContext.Provider>
  );
};
