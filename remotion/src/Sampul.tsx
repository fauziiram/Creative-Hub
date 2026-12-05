import React, { useMemo } from "react";
import { AbsoluteFill, Sequence, useVideoConfig, type CalculateMetadataFunction } from "remotion";
import { measureText } from "@remotion/layout-utils";
import {
  FONT,
  GERAK,
  hitungWaktuScene,
  karakterUtama,
  modeSketsa,
  RASIO,
  rangkaiKanvas,
  SampulPropsSchema,
  TEMA,
  type BlokScene,
  type DesainThumbnail,
  type FontId,
  type SampulProps,
  type Tema,
  type VideoProps,
} from "@creative-hub/core";
import { Karakter } from "./characters/Karakter";
import { REGISTRI_KARAKTER } from "./characters/registry";
import { Latar } from "./components/Latar";
import { GarisBawahSketsa, KotakSketsa, PanahSketsa } from "./components/Sketsa";
import { keluargaFont, koreksiFont } from "./fonts";
import { GayaIkonContext, Ikon } from "./ikon";
import { useTataLetak } from "./lib/tata-letak";
import { TEMPLATE } from "./templates";
import { KanvasScene } from "./templates/KanvasScene";

/**
 * Sampul (thumbnail desain): teks hook besar + satu fokus visual, dengan
 * bahasa visual tema video: font judul, warna, latar, gaya ikon, dan cara
 * menyorot kata yang sama dengan gaya caption tema. Dirender sebagai still.
 */
export const hitungMetadataSampul: CalculateMetadataFunction<SampulProps> = ({ props }) => {
  const p = SampulPropsSchema.parse(props);
  const r = RASIO[p.video.rasio];
  return { width: r.width, height: r.height, fps: r.fps, durationInFrames: 1, props: p };
};

const normal = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const alfa = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

/** Ukuran huruf terbesar yang membuat teks muat dalam kotak, dengan pembungkusan per kata. */
const susunTeks = (o: { kata: string[]; font: FontId; berat: number; lebar: number; tinggi: number; maks: number; min: number; maksBaris: number; spasi: number }) => {
  const lebarKata = (k: string, u: number) => measureText({ text: k, fontFamily: keluargaFont(o.font), fontWeight: o.berat, fontSize: u }).width;
  for (let u = o.maks; u >= o.min; u *= 0.96) {
    const spasi = lebarKata(" ", u) + o.spasi * u;
    const baris: string[][] = [[]];
    let lebarBaris = 0;
    let muat = true;
    for (const k of o.kata) {
      const lk = lebarKata(k, u) + o.spasi * u;
      if (lk > o.lebar) muat = false;
      const tambah = baris[baris.length - 1].length ? spasi + lk : lk;
      if (lebarBaris + tambah > o.lebar && baris[baris.length - 1].length) {
        baris.push([k]);
        lebarBaris = lk;
      } else {
        baris[baris.length - 1].push(k);
        lebarBaris += tambah;
      }
    }
    if (muat && baris.length <= o.maksBaris && baris.length * u * 1.08 <= o.tinggi) return { ukuran: u, baris };
  }
  return { ukuran: o.min, baris: [o.kata] };
};

/** Teks hook dengan kata sorotan, diperlakukan sesuai gaya caption tema. */
const TeksSampul: React.FC<{ desain: DesainThumbnail; tema: Tema; lebar: number; tinggi: number; s: number; rata: "left" | "center" | "right"; seed: string }> = ({
  desain,
  tema,
  lebar,
  tinggi,
  s,
  rata,
  seed,
}) => {
  const w = tema.warna;
  const gaya = tema.caption.gaya;
  const sketsa = modeSketsa(tema);
  const terminal = gaya === "terminal";
  const font = terminal ? tema.font.kode : tema.font.judul;
  const berat = Math.max(...FONT[font].berat);
  const besar = Boolean(tema.caption.huruf_besar) || tema.gayaHeading === "stiker";
  const teks = besar ? desain.teks.toUpperCase() : desain.teks;
  const kata = teks.trim().split(/\s+/);
  // Kata sorotan: kemunculan pertama frasa sorot (berurutan) di teks, bukan setiap kata yang sama.
  const frasa = (desain.sorot ?? "").split(/\s+/).map(normal).filter(Boolean);
  const kataNormal = kata.map(normal);
  const awalSorot = frasa.length ? kataNormal.findIndex((_, i) => frasa.every((f, j) => kataNormal[i + j] === f)) : -1;
  const indeksSorot = new Set(awalSorot < 0 ? [] : frasa.map((_, j) => awalSorot + j));
  const koreksi = koreksiFont(font);
  const { ukuran, baris } = susunTeks({ kata: terminal ? ["›", ...kata] : kata, font, berat, lebar: lebar * 0.94, tinggi, maks: 210 * s * koreksi, min: 60 * s, maksBaris: 4, spasi: besar ? 0.02 : 0 });

  const dasar: React.CSSProperties = {
    fontFamily: keluargaFont(font),
    fontWeight: berat,
    fontSize: ukuran,
    lineHeight: 1.04,
    letterSpacing: besar ? `${0.02}em` : sketsa ? 0 : "-0.02em",
    color: w.teks,
  };
  // Kontras di latar gelap: bayangan lembut. Stiker dan komik punya garis tepi sendiri.
  if (gaya === "komik") Object.assign(dasar, { color: "#FFFFFF", WebkitTextStroke: `${ukuran * 0.11}px #111111`, paintOrder: "stroke fill", textShadow: `${ukuran * 0.05}px ${ukuran * 0.06}px 0 #111111` });
  else if (gaya === "stiker") Object.assign(dasar, { WebkitTextStroke: `${ukuran * 0.12}px #FFFFFF`, paintOrder: "stroke fill", textShadow: `0 ${ukuran * 0.07}px 0 ${w.aksen}` });
  else if (tema.gelap) dasar.textShadow = `0 ${6 * s}px ${28 * s}px rgba(0,0,0,0.55)`;

  const gayaSorot = (): React.CSSProperties => {
    switch (gaya) {
      case "kotak":
      case "pil":
        return { color: tema.gelap ? w.latar[0] : "#FFFFFF", background: w.aksen, padding: `0 ${ukuran * 0.14}px`, borderRadius: gaya === "pil" ? ukuran : tema.sudut * s, textShadow: "none", boxDecorationBreak: "clone" };
      case "chip":
        return { color: "#FFFFFF", background: w.bahaya, padding: `0 ${ukuran * 0.12}px`, textShadow: "none" };
      case "sorot":
        return { color: w.teks, background: `linear-gradient(transparent 52%, ${alfa(w.aksen, 0.75)} 52%, ${alfa(w.aksen, 0.75)} 92%, transparent 92%)`, textShadow: "none" };
      case "komik":
      case "stiker":
        return { color: w.aksen };
      default:
        return { color: w.aksen };
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: rata === "left" ? "flex-start" : rata === "right" ? "flex-end" : "center", gap: ukuran * 0.04, transform: gaya === "komik" ? "rotate(-3deg)" : undefined }}>
      {baris.map((b, i) => (
        <div key={i} style={{ ...dasar, display: "flex", gap: `0 ${ukuran * 0.26}px`, whiteSpace: "nowrap", alignItems: "baseline" }}>
          {b.map((k, j) => {
            if (terminal && i === 0 && j === 0) return <span key={j} style={{ color: w.aksen }}>{k}</span>;
            const indeks = baris.slice(0, i).reduce((n, x) => n + x.length, 0) + j - (terminal ? 1 : 0);
            const disorot = indeksSorot.has(indeks);
            return (
              <span key={j} style={{ position: "relative", display: "inline-block", ...(disorot ? gayaSorot() : {}) }}>
                {k}
                {disorot && gaya === "kapur" && (
                  <span style={{ position: "absolute", left: 0, right: 0, bottom: -ukuran * 0.14 }}>
                    <GarisBawahSketsa lebar={measureText({ text: k, fontFamily: keluargaFont(font), fontWeight: berat, fontSize: ukuran }).width} tinggi={ukuran * 0.16} warna={w.aksen} tebal={ukuran * 0.07} seed={`${seed}-${k}`} />
                  </span>
                )}
              </span>
            );
          })}
          {terminal && i === baris.length - 1 && <span style={{ display: "inline-block", width: ukuran * 0.5, height: ukuran * 0.85, background: w.aksen, alignSelf: "center" }} />}
        </div>
      ))}
    </div>
  );
};

/** Pita kecil (topik/seri) di atas teks. */
const Label: React.FC<{ teks: string; tema: Tema; s: number }> = ({ teks, tema, s }) => {
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  return (
    <div
      style={{
        fontFamily: keluargaFont(sketsa ? tema.font.judul : tema.font.kode),
        fontWeight: 700,
        fontSize: (sketsa ? 46 : 34) * s,
        letterSpacing: sketsa ? 0 : "0.08em",
        textTransform: sketsa ? "none" : "uppercase",
        color: sketsa ? w.aksen2 : tema.gelap ? w.latar[0] : "#FFFFFF",
        background: sketsa ? "transparent" : w.aksen2,
        padding: sketsa ? 0 : `${8 * s}px ${20 * s}px`,
        borderRadius: tema.sudut * 0.8 * s,
        alignSelf: "flex-start",
      }}
    >
      {teks}
    </div>
  );
};

/** Panel ikon: kotak bergaya tema (sketsa = digambar tangan). */
const PanelIkon: React.FC<{ ikon: string; ukuran: number; tema: Tema; s: number; seed: string; warna?: string; miring?: number }> = ({ ikon, ukuran, tema, s, seed, warna, miring = 0 }) => {
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  return (
    <div
      style={{
        position: "relative",
        width: ukuran,
        height: ukuran,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transform: `rotate(${miring}deg)`,
        background: sketsa ? "transparent" : w.panel,
        border: sketsa ? "none" : `${5 * s}px solid ${warna ?? w.aksen}`,
        borderRadius: sketsa ? 0 : tema.sudut * 2.2 * s,
        boxShadow: sketsa ? "none" : `0 0 ${70 * s}px ${alfa(warna ?? w.aksen, 0.35)}, 0 ${18 * s}px ${40 * s}px rgba(0,0,0,0.35)`,
      }}
    >
      {sketsa && <KotakSketsa lebar={ukuran} tinggi={ukuran} warnaGaris={warna ?? w.teks} warnaIsi={alfa(w.panel, 0.85)} tebal={6 * s} sudut={tema.sudut * 2 * s} seed={seed} />}
      <div style={{ position: "relative", zIndex: 1, display: "flex" }}>
        <Ikon id={ikon as never} ukuran={ukuran * 0.62} warna={warna ?? w.teks} tebal={1.6} />
      </div>
    </div>
  );
};

type Area = { x: number; y: number; lebar: number; tinggi: number };

/**
 * Satu scene video yang dibekukan di akhir scene, sebagai kartu bergambar.
 * Kartu memotong ke area konten di bawah heading scene (teks thumbnail sudah
 * jadi judulnya). Scene yang bagian dari kanvas bersambung memakai keadaan
 * kanvas di akhir scene itu.
 */
const KartuScene: React.FC<{ video: VideoProps; scene: string; area: Area; tema: Tema; s: number }> = ({ video, scene, area, tema, s }) => {
  const { width, height, fps } = useVideoConfig();
  const tata = useTataLetak(video.rasio);
  const waktu = useMemo(() => hitungWaktuScene(video.scenes, video.transkrip, fps), [video, fps]);
  const blok = useMemo(() => rangkaiKanvas(video.scenes, GERAK[video.bible.tema].kanvas), [video.scenes, video.bible.tema]);
  const iScene = waktu.findIndex((x) => x.scene.id === scene);
  if (iScene < 0) return null;
  const w = waktu[iScene];
  const kanvas = blok.find((b): b is Extract<BlokScene, { jenis: "kanvas" }> => b.jenis === "kanvas" && b.mulai <= iScene && iScene <= b.selesai);
  const Template = TEMPLATE[w.scene.template];

  const ruangHeading = 200 * tata.s;
  const isi = { x: tata.konten.x, y: tata.konten.y + ruangHeading, lebar: tata.konten.lebar, tinggi: tata.konten.tinggi - ruangHeading };
  // Kartu mengikuti bentuk area konten scene, sebesar mungkin di dalam area visual.
  const lebarKartu = Math.min(area.lebar, (area.tinggi * isi.lebar) / isi.tinggi);
  const kartu = { x: area.x + (area.lebar - lebarKartu) / 2, y: area.y + (area.tinggi - (lebarKartu * isi.tinggi) / isi.lebar) / 2, lebar: lebarKartu, tinggi: (lebarKartu * isi.tinggi) / isi.lebar };
  const k = (kartu.lebar / isi.lebar) * 1.06;
  const sketsa = modeSketsa(tema);
  // Frame lokal yang dibekukan: akhir scene (atau akhir scene itu di dalam kanvas).
  const frameBeku = kanvas ? w.mulai_frame + w.durasi_frame - 1 - waktu[kanvas.mulai].mulai_frame : w.durasi_frame - 1;
  return (
    <div
      style={{
        position: "absolute",
        left: kartu.x,
        top: kartu.y,
        width: kartu.lebar,
        height: kartu.tinggi,
        overflow: "hidden",
        borderRadius: sketsa ? 6 * s : tema.sudut * 2 * s,
        border: `${6 * s}px solid ${sketsa ? tema.warna.teks : tema.warna.aksen}`,
        boxShadow: `0 ${24 * s}px ${60 * s}px rgba(0,0,0,0.45)`,
        transform: "rotate(-2.5deg)",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: kartu.lebar / 2 - (isi.x + isi.lebar / 2) * k,
          top: kartu.tinggi / 2 - (isi.y + isi.tinggi / 2) * k,
          width,
          height,
          transform: `scale(${k})`,
          transformOrigin: "0 0",
        }}
      >
        <AbsoluteFill>
          <Latar latar={w.scene.latar ?? tema.latar} tema={tema} mulaiFrame={0} />
        </AbsoluteFill>
        {/* Sequence bermula negatif: frame lokal = frame yang dibekukan (semua unsur sudah muncul). */}
        <Sequence from={-Math.max(0, frameBeku)} layout="none">
          {kanvas ? (
            <KanvasScene blok={kanvas} waktu={waktu.slice(kanvas.mulai, kanvas.selesai + 1)} props={video} tata={tata} />
          ) : (
            <Template scene={w.scene} waktu={w} bible={video.bible} tema={tema} kata={video.transkrip.kata} tata={tata} />
          )}
        </Sequence>
      </div>
    </div>
  );
};

const VisualSampul: React.FC<{ video: VideoProps; desain: DesainThumbnail; area: Area; tema: Tema; s: number }> = ({ video, desain, area, tema, s }) => {
  const v = desain.visual;
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const sisi = Math.min(area.lebar, area.tinggi);
  const cx = area.x + area.lebar / 2;
  const cy = area.y + area.tinggi / 2;

  if (v.jenis === "scene") return <KartuScene video={video} scene={v.scene} area={{ x: area.x, y: area.y + area.tinggi * 0.05, lebar: area.lebar, tinggi: area.tinggi * 0.9 }} tema={tema} s={s} />;

  if (v.jenis === "maskot") {
    const id = karakterUtama(video.bible);
    if (!id) return null;
    const vb = REGISTRI_KARAKTER[id].viewbox;
    // Maskot besar menempel di bawah, sedikit terpotong supaya terasa dekat.
    const tinggi = area.tinggi * (v.ikon ? 0.92 : 1.02);
    const lebar = Math.min(area.lebar * (v.ikon ? 0.7 : 0.95), (tinggi * vb.lebar) / vb.tinggi);
    const ukuranIkon = sisi * 0.36;
    return (
      <>
        <div style={{ position: "absolute", left: cx - lebar / 2 + (v.ikon ? -area.lebar * 0.12 : 0), top: area.y + area.tinggi - (lebar * vb.tinggi) / vb.lebar + area.tinggi * 0.06 }}>
          <Karakter id={id} ekspresi={v.ekspresi} tema={tema} mulaiFrame={0} lebar={lebar} diam bisu />
        </div>
        {v.ikon && (
          <div style={{ position: "absolute", left: area.x + area.lebar - ukuranIkon - area.lebar * 0.02, top: area.y + area.tinggi * 0.1 }}>
            <PanelIkon ikon={v.ikon} ukuran={ukuranIkon} tema={tema} s={s} seed="sampul-maskot" miring={8} />
          </div>
        )}
      </>
    );
  }

  const ikon = v.ikon;
  if (v.relasi === "tunggal" || ikon.length === 1) {
    const u = sisi * 0.62;
    return (
      <div style={{ position: "absolute", left: cx - u / 2, top: cy - u / 2 }}>
        <PanelIkon ikon={ikon[0]} ukuran={u} tema={tema} s={s} seed="sampul-tunggal" miring={-4} />
      </div>
    );
  }

  // Alur dan lawan: ikon disusun diagonal, dihubungkan panah atau tanda VS.
  const n = ikon.length;
  const u = sisi * (n === 2 ? 0.44 : 0.36);
  const titik = ikon.map((_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    return { x: area.x + u / 2 + (area.lebar - u) * t, y: area.y + area.tinggi * 0.12 + u / 2 + (area.tinggi * 0.76 - u) * t };
  });
  const lawan = v.relasi === "lawan";
  return (
    <>
      {!lawan && (
        <svg width={area.x + area.lebar} height={area.y + area.tinggi} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {titik.slice(1).map((b, i) => {
            const a = titik[i];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const ux = dx / d;
            const uy = dy / d;
            const jarak = u * 0.62;
            const p0 = { x: a.x + ux * jarak, y: a.y + uy * jarak };
            const p1 = { x: b.x - ux * jarak, y: b.y - uy * jarak };
            const kepala = 30 * s;
            return sketsa ? (
              <PanahSketsa key={i} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} warna={w.aksen} tebal={8 * s} kepala={kepala} seed={`sampul-${i}`} />
            ) : (
              <g key={i}>
                <line x1={p0.x} y1={p0.y} x2={p1.x - ux * kepala * 0.6} y2={p1.y - uy * kepala * 0.6} stroke={w.aksen} strokeWidth={9 * s} strokeLinecap="round" />
                <polygon
                  points={`${p1.x},${p1.y} ${p1.x - ux * kepala - uy * kepala * 0.6},${p1.y - uy * kepala + ux * kepala * 0.6} ${p1.x - ux * kepala + uy * kepala * 0.6},${p1.y - uy * kepala - ux * kepala * 0.6}`}
                  fill={w.aksen}
                />
              </g>
            );
          })}
        </svg>
      )}
      {ikon.map((id, i) => (
        <div key={i} style={{ position: "absolute", left: titik[i].x - u / 2, top: titik[i].y - u / 2 }}>
          <PanelIkon ikon={id} ukuran={u} tema={tema} s={s} seed={`sampul-${i}`} miring={i % 2 ? 4 : -4} warna={lawan ? (i === 0 ? w.bahaya : w.sukses) : undefined} />
        </div>
      ))}
      {lawan && (
        <div
          style={{
            position: "absolute",
            left: cx - 70 * s,
            top: cy - 70 * s,
            width: 140 * s,
            height: 140 * s,
            borderRadius: "50%",
            background: w.aksen,
            color: tema.gelap ? w.latar[0] : "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: keluargaFont(tema.font.judul),
            fontWeight: Math.max(...FONT[tema.font.judul].berat),
            fontSize: 64 * s,
            transform: "rotate(-8deg)",
            boxShadow: `0 ${10 * s}px ${30 * s}px rgba(0,0,0,0.4)`,
          }}
        >
          VS
        </div>
      )}
    </>
  );
};

export const Sampul: React.FC<SampulProps> = ({ video, desain }) => {
  const { width, height } = useVideoConfig();
  const tema = TEMA[video.bible.tema];
  const w = tema.warna;
  const s = Math.min(width, height) / 1080;
  const lanskap = width > height;
  const pad = 80 * s;
  const kiri = desain.tata !== "teks-kanan";

  // Lanskap: teks di satu sisi (54%), visual di sisi lain. Tegak: teks di atas, visual di bawah.
  // Scene video berbentuk lebar: di lanskap teks di atas dan kartu scene melebar di bawah.
  const sceneLebar = lanskap && desain.visual.jenis === "scene";
  const areaTeks: Area = sceneLebar
    ? { x: pad, y: pad * 0.7, lebar: width - pad * 2, tinggi: height * 0.36 }
    : lanskap
      ? { x: kiri ? pad : width * 0.46, y: pad, lebar: width * 0.54 - pad, tinggi: height - pad * 2 }
      : { x: pad, y: pad * 1.6, lebar: width - pad * 2, tinggi: height * 0.4 };
  const areaVisual: Area = sceneLebar
    ? { x: pad * 0.6, y: height * 0.42, lebar: width - pad * 1.2, tinggi: height * 0.54 }
    : lanskap
      ? { x: kiri ? width * 0.52 : pad * 0.5, y: pad * 0.5, lebar: width * 0.48 - pad, tinggi: height - pad }
      : { x: pad * 0.5, y: height * 0.46, lebar: width - pad, tinggi: height * 0.5 };
  const tinggiLabel = desain.label ? 90 * s : 0;
  // Gelapkan/terangkan latar di sisi teks supaya teks tetap kontras.
  const arah = lanskap && !sceneLebar ? (kiri ? "to right" : "to left") : "to bottom";

  return (
    <GayaIkonContext.Provider value={tema.ikon}>
      <AbsoluteFill style={{ backgroundColor: w.latar[0], fontSynthesis: "none", overflow: "hidden" }}>
        <AbsoluteFill style={{ transform: "scale(1.06)" }}>
          <Latar latar={tema.latar} tema={tema} mulaiFrame={0} />
        </AbsoluteFill>
        <AbsoluteFill style={{ background: `linear-gradient(${arah}, ${alfa(w.latar[0], 0.82)} 0%, ${alfa(w.latar[0], 0.45)} 45%, transparent 70%)` }} />

        <VisualSampul video={video} desain={desain} area={areaVisual} tema={tema} s={s} />

        <div
          style={{
            position: "absolute",
            left: areaTeks.x,
            top: areaTeks.y,
            width: areaTeks.lebar,
            height: areaTeks.tinggi,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: lanskap ? (kiri ? "flex-start" : "flex-end") : "center",
            gap: 24 * s,
          }}
        >
          {desain.label && <Label teks={desain.label} tema={tema} s={s} />}
          <TeksSampul desain={desain} tema={tema} lebar={areaTeks.lebar} tinggi={areaTeks.tinggi - tinggiLabel} s={s} rata={lanskap ? (kiri ? "left" : "right") : "center"} seed={video.judul} />
        </div>
      </AbsoluteFill>
    </GayaIkonContext.Provider>
  );
};
