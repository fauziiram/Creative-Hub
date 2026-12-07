import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, Sequence, useVideoConfig, type CalculateMetadataFunction } from "remotion";
import { measureText } from "@remotion/layout-utils";
import {
  FONT,
  GERAK,
  hitungWaktuScene,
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

/** Membagi kata ke n baris berurutan dengan baris terpanjang sependek mungkin (teks thumbnail pendek: coba semua potongan). */
const seimbangkan = (kata: string[], n: number, lebar: (k: string) => number, spasi: number, minAwal = 1): string[][] => {
  const lb = kata.map(lebar);
  const lebarBaris = (a: number, b: number) => lb.slice(a, b).reduce((x, y) => x + y, 0) + spasi * (b - a - 1);
  let terbaik: { baris: string[][]; maks: number } | null = null;
  const cari = (mulai: number, sisa: number, acc: string[][], maks: number) => {
    if (sisa === 1) {
      const m = Math.max(maks, lebarBaris(mulai, kata.length));
      if (!terbaik || m < terbaik.maks) terbaik = { baris: [...acc, kata.slice(mulai)], maks: m };
      return;
    }
    for (let akhir = mulai + (mulai === 0 ? minAwal : 1); akhir <= kata.length - sisa + 1; akhir++) cari(akhir, sisa - 1, [...acc, kata.slice(mulai, akhir)], Math.max(maks, lebarBaris(mulai, akhir)));
  };
  if (n <= 1) return [kata];
  cari(0, n, [], 0);
  return (terbaik as { baris: string[][] } | null)?.baris ?? [kata];
};

/** Ukuran huruf terbesar yang membuat teks muat dalam kotak, dengan pembungkusan per kata. */
/** `minAwal`: jumlah kata minimal di baris pertama (2 untuk tanda prompt "›" + kata pertama). */
const susunTeks = (o: { kata: string[]; font: FontId; berat: number; lebar: number; tinggi: number; maks: number; min: number; maksBaris: number; spasi: number; minAwal?: number }) => {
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
    if (muat && baris.length <= o.maksBaris && baris.length * u * 1.08 <= o.tinggi) return { ukuran: u, baris: o.kata.length <= 12 ? seimbangkan(o.kata, baris.length, (k) => lebarKata(k, u) + o.spasi * u, spasi, o.minAwal) : baris };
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
  // Teks pendek tidak dipecah satu kata per baris (kata raksasa bertumpuk sulit dibaca sebagai kalimat).
  const maksBaris = kata.length <= 3 ? 2 : kata.length <= 5 ? 3 : 4;
  const susun = (n: number) => susunTeks({ kata: terminal ? ["›", ...kata] : kata, font, berat, lebar: lebar * 0.94, tinggi, maks: (terminal ? 170 : 210) * s * koreksi, min: 60 * s, maksBaris: n, spasi: besar ? 0.02 : 0, minAwal: terminal ? 2 : 1 });
  // Lebih sedikit baris lebih mudah dibaca sekilas: dipilih kalau hurufnya hanya sedikit lebih kecil.
  const banyak = susun(maksBaris);
  const sedikit = maksBaris > 2 ? susun(maksBaris - 1) : banyak;
  const { ukuran, baris } = sedikit.baris.length < banyak.baris.length && sedikit.ukuran >= banyak.ukuran * 0.85 ? sedikit : banyak;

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
        <div key={i} style={{ ...dasar, display: "flex", gap: `0 ${ukuran * (terminal ? 0.34 : 0.26)}px`, whiteSpace: "nowrap", alignItems: "baseline" }}>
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
          {terminal && i === baris.length - 1 && <span style={{ display: "inline-block", width: ukuran * 0.34, height: ukuran * 0.72, background: alfa(w.aksen, 0.85), alignSelf: "center", marginLeft: -ukuran * 0.1 }} />}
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
const KartuScene: React.FC<{ video: VideoProps; scene: string; fokus?: string[]; area: Area; tema: Tema; s: number }> = ({ video, scene, fokus, area, tema, s }) => {
  const { width, height, fps } = useVideoConfig();
  const tata = useTataLetak(video.rasio);
  const waktu = useMemo(() => hitungWaktuScene(video.scenes, video.transkrip, fps), [video, fps]);
  const blok = useMemo(() => rangkaiKanvas(video.scenes, GERAK[video.bible.tema].kanvas), [video.scenes, video.bible.tema]);
  const iScene = waktu.findIndex((x) => x.scene.id === scene);

  const ruangHeading = 200 * tata.s;
  const isi = { x: tata.konten.x, y: tata.konten.y + ruangHeading, lebar: tata.konten.lebar, tinggi: tata.konten.tinggi - ruangHeading };
  // Kartu mengikuti bentuk area konten scene, sebesar mungkin di dalam area visual.
  const lebarKartu = Math.min(area.lebar, (area.tinggi * isi.lebar) / isi.tinggi);
  const kartu = { x: area.x + (area.lebar - lebarKartu) / 2, y: area.y + (area.tinggi - (lebarKartu * isi.tinggi) / isi.lebar) / 2, lebar: lebarKartu, tinggi: (lebarKartu * isi.tinggi) / isi.lebar };
  const kDasar = (kartu.lebar / isi.lebar) * 1.06;
  const sketsa = modeSketsa(tema);
  // Zoom ke node fokus: posisinya diukur dari DOM setelah scene dirender (tata letak diagram dihitung di template).
  const label = useMemo(() => {
    const sc = video.scenes.find((x) => x.id === scene);
    return (fokus ?? []).map((f) => sc?.diagram?.node.find((n) => n.id === f)?.label).filter((x): x is string => Boolean(x));
  }, [video.scenes, scene, fokus]);
  const dalam = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<{ k: number; cx: number; cy: number } | null>(null);
  const [tunda] = useState(() => (label.length ? delayRender("Mengukur node fokus thumbnail") : null));
  useLayoutEffect(() => {
    if (tunda === null) return;
    // Dua frame animasi: font dan tata letak template sudah final.
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = dalam.current;
        if (el) {
          const c = el.getBoundingClientRect();
          const skala = c.width / width; // piksel layar per piksel video (sudah termasuk scale k)
          const kotak = [...el.querySelectorAll<HTMLElement>("[data-node-label]")]
            .filter((x) => label.includes(x.dataset.nodeLabel ?? ""))
            .map((x) => x.getBoundingClientRect())
            .map((r) => ({ x0: (r.left - c.left) / skala, y0: (r.top - c.top) / skala, x1: (r.right - c.left) / skala, y1: (r.bottom - c.top) / skala }));
          if (kotak.length) {
            const b = kotak.reduce((a, r) => ({ x0: Math.min(a.x0, r.x0), y0: Math.min(a.y0, r.y0), x1: Math.max(a.x1, r.x1), y1: Math.max(a.y1, r.y1) }));
            const pad = 0.12;
            const lb = (b.x1 - b.x0) * (1 + pad * 2);
            const tb = (b.y1 - b.y0) * (1 + pad * 2);
            const k = Math.min(Math.max(Math.min(kartu.lebar / lb, kartu.tinggi / tb), kDasar), kDasar * 2.8);
            setZoom({ k, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 });
          }
        }
        continueRender(tunda);
      }),
    );
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (iScene < 0) return null;
  const w = waktu[iScene];
  const kanvas = blok.find((b): b is Extract<BlokScene, { jenis: "kanvas" }> => b.jenis === "kanvas" && b.mulai <= iScene && iScene <= b.selesai);
  const Template = TEMPLATE[w.scene.template];
  const k = zoom?.k ?? kDasar;
  const pusat = zoom ? { x: zoom.cx, y: zoom.cy } : { x: isi.x + isi.lebar / 2, y: isi.y + isi.tinggi / 2 };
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
        ref={dalam}
        style={{
          position: "absolute",
          left: kartu.lebar / 2 - pusat.x * k,
          top: kartu.tinggi / 2 - pusat.y * k,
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

/** Angka hasil besar (opsional angka awal dicoret → angka akhir), dalam panel bergaya tema. */
const VisualAngka: React.FC<{ v: Extract<DesainThumbnail["visual"], { jenis: "angka" }>; area: Area; tema: Tema; s: number }> = ({ v, area, tema, s }) => {
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const font = tema.font.judul;
  const berat = Math.max(...FONT[font].berat);
  const koreksi = koreksiFont(font);
  const lebarPanel = area.lebar * 0.9;
  const tinggiPanel = area.tinggi * 0.86;
  const ukur = (t: string, u: number) => measureText({ text: t, fontFamily: keluargaFont(font), fontWeight: berat, fontSize: u }).width;
  // Angka akhir sebesar mungkin; angka awal ~45% ukurannya.
  const ruangAkhir = tinggiPanel * (v.sebelum ? 0.4 : 0.52) * koreksi;
  const uAkhir = Math.min(ruangAkhir, (ruangAkhir * lebarPanel * 0.76) / Math.max(ukur(v.sesudah, ruangAkhir), 1));
  const uAwal = v.sebelum ? Math.min(uAkhir * 0.45, (uAkhir * 0.45 * lebarPanel * 0.7) / Math.max(ukur(v.sebelum, uAkhir * 0.45), 1)) : 0;
  const x = area.x + (area.lebar - lebarPanel) / 2;
  const y = area.y + (area.tinggi - tinggiPanel) / 2;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: lebarPanel,
        height: tinggiPanel,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 10 * s,
        transform: "rotate(-2deg)",
        background: sketsa ? "transparent" : w.panel,
        border: sketsa ? "none" : `${6 * s}px solid ${w.aksen}`,
        borderRadius: sketsa ? 0 : tema.sudut * 2.2 * s,
        boxShadow: sketsa ? "none" : `0 0 ${80 * s}px ${alfa(w.aksen, 0.3)}, 0 ${18 * s}px ${40 * s}px rgba(0,0,0,0.35)`,
        fontFamily: keluargaFont(font),
        fontWeight: berat,
        lineHeight: 1,
      }}
    >
      {sketsa && (
        <div style={{ position: "absolute", inset: 0 }}>
          <KotakSketsa lebar={lebarPanel} tinggi={tinggiPanel} warnaGaris={w.teks} warnaIsi={alfa(w.panel, 0.85)} tebal={6 * s} sudut={tema.sudut * 2 * s} seed="sampul-angka" />
        </div>
      )}
      {v.sebelum && (
        <div style={{ position: "relative", fontSize: uAwal, color: w.teksRedup, display: "flex", alignItems: "center", gap: uAwal * 0.3 }}>
          <span style={{ position: "relative" }}>
            {v.sebelum}
            <span style={{ position: "absolute", left: "-6%", right: "-6%", top: "52%", height: Math.max(6 * s, uAwal * 0.1), background: w.bahaya, transform: "rotate(-6deg)", borderRadius: 99 }} />
          </span>
        </div>
      )}
      {v.sebelum && (
        <div style={{ position: "relative", display: "flex" }}>
          <svg width={uAwal * 0.6} height={uAwal * 0.6} viewBox="0 0 24 24" fill="none" stroke={w.aksen} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v17M5 13l7 7 7-7" />
          </svg>
        </div>
      )}
      <div style={{ position: "relative", fontSize: uAkhir, color: w.aksen, textShadow: tema.gelap ? `0 0 ${40 * s}px ${alfa(w.aksen, 0.45)}` : undefined, whiteSpace: "nowrap" }}>{v.sesudah}</div>
      {v.label && (
        <div style={{ position: "relative", fontFamily: keluargaFont(tema.font.teks), fontWeight: 600, fontSize: 52 * s, color: w.teks, marginTop: 4 * s }}>{v.label}</div>
      )}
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

  if (v.jenis === "angka") return <VisualAngka v={v} area={area} tema={tema} s={s} />;
  if (v.jenis === "scene") return <KartuScene video={video} scene={v.scene} fokus={v.fokus} area={{ x: area.x, y: area.y + area.tinggi * 0.05, lebar: area.lebar, tinggi: area.tinggi * 0.9 }} tema={tema} s={s} />;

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
