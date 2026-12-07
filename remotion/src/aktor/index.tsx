import React from "react";
import type { AktorId, Tema } from "@creative-hub/core";
import { modeSketsa } from "@creative-hub/core";

/**
 * Aktor ilustrasi untuk template adegan: gambar datar bergaris tepi (gaya
 * stiker), bukan ikon garis. Semua digambar di kotak 200×200 dengan kaki di
 * y≈190, sehingga renderer cukup menaruh dan menskalakannya. Warna diambil
 * dari tema; animasi kecil (lampu berkedip, jarum jam, asap) memakai frame.
 */

export type Palet = {
  /** Tema sketsa/papan: tanpa gradasi dan kilap. */
  datar: boolean;
  garis: string;
  tebal: number;
  isi: string;
  isi2: string;
  layar: string;
  aksen: string;
  aksen2: string;
  bahaya: string;
  sukses: string;
  kulit: string[];
  baju: string[];
  rambut: string[];
};

const hex = (h: string) => {
  const x = h.replace("#", "");
  const n = parseInt(x.length === 3 ? x.replace(/./g, (c) => c + c) : x.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** Campuran dua warna hex: t=0 → a, t=1 → b. */
export const campur = (a: string, b: string, t: number) => {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`;
};

export const paletDariTema = (tema: Tema): Palet => {
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  if (sketsa) {
    // Papan/sketsa: garis kapur/spidol warna teks, isi tipis dari latar.
    return {
      datar: true,
      garis: w.teks,
      tebal: 5,
      isi: campur(w.latar[0], w.teks, 0.1),
      isi2: campur(w.latar[0], w.teks, 0.22),
      layar: campur(w.latar[0], "#000000", 0.35),
      aksen: w.aksen,
      aksen2: w.aksen2,
      bahaya: w.bahaya,
      sukses: w.sukses,
      kulit: [campur(w.latar[0], w.teks, 0.1)],
      baju: [w.aksen, w.aksen2, w.sukses, campur(w.teks, w.latar[0], 0.4)],
      rambut: [w.teks],
    };
  }
  return {
    datar: false,
    garis: tema.gelap ? "#0B0E14" : campur(w.teks, "#000000", 0.2),
    tebal: 4.5,
    isi: tema.gelap ? "#EEF1F6" : "#FFFFFF",
    isi2: tema.gelap ? "#C3CBD6" : "#DDE2EA",
    layar: "#1A2130",
    aksen: w.aksen,
    aksen2: w.aksen2,
    bahaya: w.bahaya,
    sukses: w.sukses,
    kulit: ["#F2C7A0", "#D9A27A", "#B57A52", "#F6D9BE"],
    baju: [w.aksen, w.aksen2, w.sukses, "#5B8DEF", "#E86A9E", "#8E7CF0"],
    rambut: ["#2B2118", "#5A3A22", "#111111", "#7A4A2A"],
  };
};

/** arah: 1 = menghadap kanan, -1 = kiri (pose menunjuk/mengetik mengarah ke sana). */
/** Id gradasi untuk sebuah warna (satu definisi per warna, dipakai bersama). */
const idGradasi = (warna: string) => `gr-${warna.replace("#", "").toLowerCase()}`;
/** Isi bergradasi (terang di atas, sedikit gelap di bawah) untuk memberi volume; datar di tema sketsa. */
export const gr = (p: Palet, warna: string) => (p.datar || !warna.startsWith("#") ? warna : `url(#${idGradasi(warna)})`);
/** Definisi gradasi untuk warna-warna yang dipakai aktor; taruh sekali di dalam svg aktor. */
export const DefGradasi: React.FC<{ warna: string[] }> = ({ warna }) => (
  <defs>
    {[...new Set(warna.filter((w) => w.startsWith("#")))].map((w) => (
      <linearGradient key={w} id={idGradasi(w)} x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stopColor={campur(w, "#FFFFFF", 0.28)} />
        <stop offset="0.55" stopColor={w} />
        <stop offset="1" stopColor={campur(w, "#000000", 0.16)} />
      </linearGradient>
    ))}
  </defs>
);

/** Kilap tipis di sisi kiri atas benda (tidak di tema sketsa). */
const Kilap: React.FC<{ p: Palet; d: string }> = ({ p, d }) => (p.datar ? null : <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.55} />);

/** Semua gradasi warna palet; taruh sekali di halaman adegan (id dipakai bersama semua aktor). */
export const DefPalet: React.FC<{ p: Palet }> = ({ p }) => (
  <DefGradasi warna={[p.isi, p.isi2, p.aksen, p.aksen2, p.bahaya, p.sukses, ...p.kulit, ...p.baju, ...p.rambut]} />
);

export type PropsAktor = { k: string; f: number; fps: number; p: Palet; varian?: number; arah?: 1 | -1 };

const kedip = (f: number, periode: number, fase = 0) => Math.floor((f + fase) / periode) % 2 === 0;
const garisP = (p: Palet, lebih = 1) => ({ stroke: p.garis, strokeWidth: p.tebal * lebih, strokeLinejoin: "round" as const, strokeLinecap: "round" as const });

/** Lencana kecil di pojok: centang (sukses), silang (mati/galat), seru (kewalahan). */
export const Lencana: React.FC<{ jenis: "centang" | "silang" | "seru" | "tanya"; p: Palet; x?: number; y?: number; f: number }> = ({ jenis, p, x = 158, y = 40, f }) => {
  const warna = jenis === "centang" ? p.sukses : jenis === "tanya" ? p.aksen2 : p.bahaya;
  const denyut = jenis === "seru" ? 1 + 0.08 * Math.sin(f / 3) : 1;
  return (
    <g transform={`translate(${x} ${y}) scale(${denyut})`}>
      <circle r="22" fill={warna} {...garisP(p)} />
      {jenis === "centang" && <path d="M-10 0 l7 8 l13 -15" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />}
      {jenis === "silang" && <path d="M-9 -9 L9 9 M9 -9 L-9 9" stroke="#fff" strokeWidth="6" strokeLinecap="round" />}
      {jenis === "seru" && (
        <>
          <path d="M0 -12 V3" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
          <circle cy="11" r="3.5" fill="#fff" />
        </>
      )}
      {jenis === "tanya" && <path d="M-7 -6 a7 7 0 1 1 9 7 v4 M2 12 v0.5" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />}
    </g>
  );
};

/** Kepulan asap/uap di atas aktor yang kewalahan. */
const Asap: React.FC<{ f: number; p: Palet; x?: number; y?: number }> = ({ f, p, x = 100, y = 30 }) => (
  <g>
    {[0, 1, 2].map((i) => {
      const t = ((f + i * 12) % 36) / 36;
      return <circle key={i} cx={x - 20 + i * 20 + Math.sin(t * 6 + i) * 6} cy={y - t * 40} r={8 + t * 10} fill={p.isi2} opacity={0.85 * (1 - t)} stroke={p.garis} strokeWidth={p.tebal * 0.6} />;
    })}
  </g>
);

// ---------- Tokoh ----------
type Titik2 = [number, number];

/** Lengan dua ruas (lengan baju lalu kulit) dengan tangan bulat; titik: bahu → siku → tangan. */
const Lengan: React.FC<{ bahu: Titik2; siku: Titik2; tangan: Titik2; baju: string; kulit: string; p: Palet; telunjuk?: 1 | -1 }> = ({ bahu, siku, tangan, baju, kulit, p, telunjuk }) => {
  const ruas = (a: Titik2, b: Titik2) => `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`;
  return (
    <g>
      <path d={ruas(bahu, siku) + ruas(siku, tangan).replace("M", " M")} stroke={p.garis} strokeWidth={15 + p.tebal * 1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={ruas(siku, tangan)} stroke={kulit} strokeWidth={13} strokeLinecap="round" fill="none" />
      <path d={ruas(bahu, siku)} stroke={baju} strokeWidth={15} strokeLinecap="round" fill="none" />
      {telunjuk && <path d={`M${tangan[0]} ${tangan[1]} l${telunjuk * 13} -3`} stroke={p.garis} strokeWidth={9 + p.tebal} strokeLinecap="round" />}
      {telunjuk && <path d={`M${tangan[0]} ${tangan[1]} l${telunjuk * 13} -3`} stroke={kulit} strokeWidth={8} strokeLinecap="round" />}
      <circle cx={tangan[0]} cy={tangan[1]} r={8.5} fill={kulit} stroke={p.garis} strokeWidth={p.tebal * 0.8} />
    </g>
  );
};

/** Rambut: empat gaya bergantian per varian supaya kerumunan terlihat beragam. */
const Rambut: React.FC<{ gaya: number; warna: string; p: Palet }> = ({ gaya, warna, p }) => {
  const g = { fill: warna, stroke: p.garis, strokeWidth: p.tebal * 0.8, strokeLinejoin: "round" as const };
  if (gaya === 1)
    return <path d="M70 74 Q64 26 100 26 Q136 26 130 74 L122 74 Q122 48 100 46 Q80 46 78 74 Z" {...g} />;
  if (gaya === 2)
    return (
      <g>
        <circle cx="100" cy="24" r="12" {...g} />
        <path d="M72 58 Q72 28 100 28 Q128 28 128 58 Q116 44 100 44 Q84 44 72 58 Z" {...g} />
      </g>
    );
  if (gaya === 3)
    return (
      <g>
        {[[76, 46], [86, 34], [100, 30], [114, 34], [124, 46]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={12} {...g} />
        ))}
      </g>
    );
  return <path d="M72 58 Q70 26 102 27 Q132 30 128 58 Q120 42 104 44 Q96 36 88 46 Q80 48 72 58 Z" {...g} />;
};

/**
 * Tokoh orang bergaya chibi: kepala besar, alis dan mulut mengikuti keadaan,
 * mata berkedip, lengan bersiku. arah = hadap (pose menunjuk/mengetik ke sana).
 */
export const Orang: React.FC<PropsAktor> = ({ k, f, p, varian = 0, arah = 1 }) => {
  const kulit = p.kulit[varian % p.kulit.length];
  const baju = p.baju[varian % p.baju.length];
  const rambut = p.rambut[(varian * 7) % p.rambut.length];
  const celana = p.datar ? campur(baju, p.garis, 0.35) : ["#3B4A6B", "#4A3F35", "#2F3A44", "#5A4B7A"][varian % 4];
  const panik = k === "panik";
  const senang = k === "senang";
  const tunggu = k === "menunggu";
  const tunjuk = k === "menunjuk";
  const ketik = k === "mengetik";
  const pikir = k === "berpikir";
  /** Cermin titik x terhadap sumbu badan (x=100) sesuai arah hadap. */
  const mx = (x: number) => (arah === 1 ? x : 200 - x);
  const t = (x: number, y: number): Titik2 => [mx(x), y];
  const ayun = ketik ? Math.sin(f / 2.2) * 4 : 0;
  const goyang = panik ? Math.sin(f / 2) * 5 : 0;
  const lompat = panik ? Math.abs(Math.sin((f + varian * 5) / 3)) * 6 : senang ? Math.abs(Math.sin((f + varian * 4) / 5)) * 5 : 0;
  const ketuk = tunggu ? Math.max(0, Math.sin(f / 4)) * 5 : 0;
  const kedipMata = (f + varian * 37) % 96 < 4;
  const lirik = tunjuk || ketik || pikir ? arah * 2.5 : 0;

  // Lengan per pose: [bahu, siku, tangan] kiri dan kanan (sebelum dicerminkan).
  const kiri: [Titik2, Titik2, Titik2] = [t(76, 104), t(68, 124), t(70, 145)];
  let kanan: [Titik2, Titik2, Titik2] = [t(124, 104), t(132, 124), t(130, 145)];
  let lenganKiri = kiri;
  if (senang) {
    lenganKiri = [t(76, 102), t(62, 86), t(54, 64)];
    kanan = [t(124, 102), t(138, 86), t(146, 64)];
  } else if (panik) {
    lenganKiri = [t(76, 102), t(58, 90), t(66, 62 + goyang)];
    kanan = [t(124, 102), t(142, 90), t(134, 62 - goyang)];
  } else if (tunggu) {
    lenganKiri = [t(76, 104), t(80, 126), t(118, 120)];
    kanan = [t(124, 104), t(120, 126), t(84, 122)];
  } else if (tunjuk) {
    kanan = [t(124, 104), t(148, 100), t(168, 90 + Math.sin(f / 6) * 2)];
  } else if (ketik) {
    lenganKiri = [t(76, 104), t(90, 128), t(118, 130 + ayun)];
    kanan = [t(124, 104), t(138, 126), t(150, 128 - ayun)];
  } else if (pikir) {
    kanan = [t(124, 104), t(136, 128), t(112, 92)];
  }
  const lengan = (l: [Titik2, Titik2, Titik2], tunjukIni = false) => (
    <Lengan bahu={l[0]} siku={l[1]} tangan={l[2]} baju={baju} kulit={kulit} p={p} telunjuk={tunjukIni ? arah : undefined} />
  );
  // Lengan yang menyilang di depan badan digambar setelah badan.
  const depan = tunggu || ketik || pikir;

  const alis = panik
    ? "M82 46 L94 50 M118 46 L106 50"
    : senang
      ? "M82 48 Q88 43 94 48 M106 48 Q112 43 118 48"
      : pikir
        ? `M${mx(82)} 50 L${mx(94)} 49 M${mx(106)} 46 Q${mx(112)} 42 ${mx(118)} 46`
        : tunggu
          ? "M82 50 L94 50 M106 50 L118 50"
          : "M83 49 Q88 47 93 49 M107 49 Q112 47 117 49";

  return (
    <g transform={`translate(0 ${-lompat})`}>
      {/* kaki dan sepatu */}
      <path d={`M90 148 V180 M110 148 V${180 - ketuk}`} stroke={p.garis} strokeWidth={17 + p.tebal * 1.6} strokeLinecap="round" />
      <path d={`M90 148 V180 M110 148 V${180 - ketuk}`} stroke={celana} strokeWidth={17} strokeLinecap="round" />
      <ellipse cx={mx(92) + arah * 2} cy="186" rx="13" ry="7" fill={p.garis} />
      <ellipse cx={mx(112) + arah * 2} cy={186 - ketuk} rx="13" ry="7" fill={p.garis} />
      {!depan && lengan(lenganKiri)}
      {!depan && lengan(kanan, tunjuk)}
      {/* badan: kaus dengan kerah */}
      <path d="M72 152 V112 Q72 92 100 92 Q128 92 128 112 V152 Z" fill={gr(p, baju)} stroke={p.garis} strokeWidth={p.tebal} strokeLinejoin="round" />
      <path d="M90 93 Q100 104 110 93" fill="none" stroke={campur(baju, "#000000", 0.3)} strokeWidth={p.tebal * 0.9} strokeLinecap="round" />
      {varian % 3 === 1 && <path d="M84 132 H116" stroke={campur(baju, "#000000", 0.25)} strokeWidth={p.tebal * 0.9} strokeLinecap="round" />}
      {depan && lengan(lenganKiri)}
      {depan && lengan(kanan)}
      {/* kepala */}
      <circle cx="72" cy="62" r="7" fill={kulit} stroke={p.garis} strokeWidth={p.tebal * 0.8} />
      <circle cx="128" cy="62" r="7" fill={kulit} stroke={p.garis} strokeWidth={p.tebal * 0.8} />
      <circle cx="100" cy="58" r="29" fill={gr(p, kulit)} stroke={p.garis} strokeWidth={p.tebal} />
      <Rambut gaya={varian % 4} warna={rambut} p={p} />
      {/* wajah */}
      <path d={alis} fill="none" stroke={p.garis} strokeWidth={p.tebal * 0.8} strokeLinecap="round" />
      {kedipMata ? (
        <path d="M85 62 H95 M105 62 H115" stroke={p.garis} strokeWidth={p.tebal * 0.8} strokeLinecap="round" />
      ) : (
        <g>
          <ellipse cx={90 + lirik} cy={pikir ? 59 : 62} rx="4" ry={panik ? 5.5 : 4.8} fill={p.garis} />
          <ellipse cx={110 + lirik} cy={pikir ? 59 : 62} rx="4" ry={panik ? 5.5 : 4.8} fill={p.garis} />
          {!p.datar && <circle cx={91.5 + lirik} cy={pikir ? 57.5 : 60.5} r="1.5" fill="#FFFFFF" />}
          {!p.datar && <circle cx={111.5 + lirik} cy={pikir ? 57.5 : 60.5} r="1.5" fill="#FFFFFF" />}
        </g>
      )}
      {!p.datar && <ellipse cx="82" cy="72" rx="5" ry="3" fill="#FF7A8A" opacity={senang ? 0.55 : 0.3} />}
      {!p.datar && <ellipse cx="118" cy="72" rx="5" ry="3" fill="#FF7A8A" opacity={senang ? 0.55 : 0.3} />}
      {senang ? (
        <path d="M90 72 Q100 86 110 72 Z" fill={p.garis} stroke={p.garis} strokeWidth={p.tebal * 0.6} strokeLinejoin="round" />
      ) : panik ? (
        <ellipse cx="100" cy="77" rx="6" ry={7 + Math.abs(goyang) * 0.3} fill={p.garis} />
      ) : tunggu ? (
        <path d="M93 76 H107" stroke={p.garis} strokeWidth={p.tebal * 0.8} strokeLinecap="round" />
      ) : pikir ? (
        <path d={`M${mx(94)} 77 Q${mx(100)} 74 ${mx(106)} 76`} fill="none" stroke={p.garis} strokeWidth={p.tebal * 0.8} strokeLinecap="round" />
      ) : (
        <path d="M92 74 Q100 80 108 74" fill="none" stroke={p.garis} strokeWidth={p.tebal * 0.8} strokeLinecap="round" />
      )}
      {panik && <path d={`M130 ${38 + (f % 20)} q5 7 0 11 q-5 -4 0 -11`} fill="#7CC4FF" stroke={p.garis} strokeWidth={p.tebal * 0.5} opacity={1 - (f % 20) / 20} />}
      {pikir &&
        [0, 1, 2].map((i) => (
          <circle key={i} cx={mx(132 + i * 10)} cy={30 - i * 9} r={3 + i * 1.5} fill={p.isi} stroke={p.garis} strokeWidth={p.tebal * 0.5} opacity={Math.floor(f / 8) % 4 > i ? 1 : 0.15} />
        ))}
    </g>
  );
};

/** Kerumunan: beberapa orang berdesakan dalam dua baris (jumlah 3–12). */
export const Kerumunan: React.FC<PropsAktor & { jumlah?: number }> = ({ jumlah = 6, ...o }) => {
  const n = Math.max(2, Math.min(12, jumlah));
  const baris = n > 5 ? 2 : 1;
  const perBaris = Math.ceil(n / baris);
  const orang: React.ReactNode[] = [];
  for (let b = baris - 1; b >= 0; b--) {
    for (let i = 0; i < perBaris && b * perBaris + i < n; i++) {
      const idx = b * perBaris + i;
      const lebar = 200 / Math.max(perBaris, 2);
      const x = -100 + lebar * (i + 0.5) + (b ? lebar * 0.35 : 0);
      const skala = b ? 0.5 : 0.58;
      const y = b ? -26 : 0;
      orang.push(
        <g key={idx} transform={`translate(${100 + x} ${190 + y}) scale(${skala}) translate(-100 -190)`}>
          <Orang {...o} varian={idx + 1} f={o.f + idx * 3} />
        </g>,
      );
    }
  }
  return <g>{orang}</g>;
};

// ---------- Mesin ----------
export const Server: React.FC<PropsAktor> = ({ k, f, p }) => {
  const kewalahan = k === "kewalahan";
  const mati = k === "mati";
  const badan = kewalahan ? campur(p.isi, p.bahaya, 0.35) : mati ? p.isi2 : p.isi;
  const lampu = (i: number) => {
    if (mati) return "#555B66";
    if (kewalahan) return kedip(f, 3, i * 2) ? p.bahaya : "#5A1F1F";
    if (k === "sibuk") return kedip(f, 4, i * 3) ? p.aksen : campur(p.aksen, "#000000", 0.6);
    return kedip(f, 24, i * 9) ? p.sukses : campur(p.sukses, "#000000", 0.45);
  };
  return (
    <g>
      {kewalahan && <Asap f={f} p={p} y={22} />}
      <rect x="44" y="28" width="112" height="158" rx="14" fill={kewalahan ? badan : gr(p, badan)} {...garisP(p)} />
      <Kilap p={p} d="M58 40 H104" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="56" y={42 + i * 46} width="88" height="34" rx="7" fill={mati ? "#3A3F48" : p.layar} {...garisP(p, 0.7)} />
          <circle cx="70" cy={59 + i * 46} r="5.5" fill={lampu(i)} />
          <circle cx="86" cy={59 + i * 46} r="5.5" fill={lampu(i + 1)} />
          <path d={`M100 ${59 + i * 46} H132`} stroke={campur(p.isi2, "#000000", 0.3)} strokeWidth="5" strokeLinecap="round" />
        </g>
      ))}
      {kewalahan && <Lencana jenis="seru" p={p} f={f} x={156} y={30} />}
      {mati && <Lencana jenis="silang" p={p} f={f} x={156} y={30} />}
      {k === "sukses" && <Lencana jenis="centang" p={p} f={f} x={156} y={30} />}
    </g>
  );
};

export const Database: React.FC<PropsAktor> = ({ k, f, p }) => {
  const kewalahan = k === "kewalahan";
  const mati = k === "mati";
  const badan = kewalahan ? campur(p.isi, p.bahaya, 0.35) : mati ? p.isi2 : p.isi;
  const cincin = k === "sibuk" ? (kedip(f, 5) ? p.aksen : p.aksen2) : kewalahan ? p.bahaya : mati ? "#555B66" : p.aksen;
  return (
    <g>
      {kewalahan && <Asap f={f} p={p} y={20} />}
      <path d="M40 46 V160 a60 22 0 0 0 120 0 V46" fill={kewalahan ? badan : gr(p, badan)} {...garisP(p)} />
      <Kilap p={p} d="M52 74 V140" />
      <path d="M40 84 a60 22 0 0 0 120 0 M40 122 a60 22 0 0 0 120 0" fill="none" stroke={cincin} strokeWidth={p.tebal * 1.4} />
      <ellipse cx="100" cy="46" rx="60" ry="22" fill={campur(badan, "#FFFFFF", 0.3)} {...garisP(p)} />
      {kewalahan && <path d="M118 96 l-10 14 l9 6 l-12 18" fill="none" stroke={p.garis} strokeWidth={p.tebal * 0.9} strokeLinecap="round" strokeLinejoin="round" />}
      {kewalahan && <Lencana jenis="seru" p={p} f={f} x={158} y={34} />}
      {mati && <Lencana jenis="silang" p={p} f={f} x={158} y={34} />}
      {k === "sukses" && <Lencana jenis="centang" p={p} f={f} x={158} y={34} />}
    </g>
  );
};

const Layar: React.FC<{ k: string; f: number; p: Palet; x: number; y: number; w: number; h: number }> = ({ k, f, p, x, y, w, h }) => {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const warna = k === "galat" ? campur(p.layar, p.bahaya, 0.55) : k === "sukses" ? campur(p.layar, p.sukses, 0.35) : p.layar;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="6" fill={warna} />
      {!p.datar && <path d={`M${x + 4} ${y + h * 0.55} L${x + w * 0.55} ${y + 4} H${x + w * 0.8} L${x + 4} ${y + h * 0.85} Z`} fill="#FFFFFF" opacity={0.07} />}
      {k === "memuat" && (
        <g transform={`rotate(${(f * 12) % 360} ${cx} ${cy})`}>
          <path d={`M${cx} ${cy - 16} a16 16 0 1 1 -16 16`} fill="none" stroke={p.aksen} strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {k === "galat" && (
        <>
          <path d={`M${cx} ${cy - 16} V${cy + 4}`} stroke="#fff" strokeWidth="7" strokeLinecap="round" />
          <circle cx={cx} cy={cy + 15} r="4" fill="#fff" />
        </>
      )}
      {k === "sukses" && <path d={`M${cx - 14} ${cy} l9 10 l18 -20`} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />}
      {k === "normal" && (
        <>
          <rect x={x + 10} y={y + 12} width={w - 20} height="10" rx="5" fill={p.aksen} />
          <rect x={x + 10} y={y + 30} width={(w - 20) * 0.7} height="8" rx="4" fill={campur(p.layar, "#FFFFFF", 0.3)} />
          <rect x={x + 10} y={y + 44} width={(w - 20) * 0.85} height="8" rx="4" fill={campur(p.layar, "#FFFFFF", 0.3)} />
        </>
      )}
    </g>
  );
};

export const Ponsel: React.FC<PropsAktor> = ({ k, f, p }) => (
  <g>
    <rect x="58" y="22" width="84" height="164" rx="16" fill={gr(p, p.isi)} {...garisP(p)} />
    <Layar k={k} f={f} p={p} x={66} y={40} w={68} h={124} />
    <rect x="90" y="172" width="20" height="5" rx="2.5" fill={p.isi2} />
  </g>
);

export const Laptop: React.FC<PropsAktor> = ({ k, f, p }) => (
  <g>
    <rect x="38" y="52" width="124" height="96" rx="10" fill={gr(p, p.isi)} {...garisP(p)} />
    <Layar k={k} f={f} p={p} x={48} y={62} w={104} h={76} />
    <path d="M22 150 H178 l-12 22 H34 Z" fill={gr(p, p.isi2)} {...garisP(p)} />
    {!p.datar && <path d="M84 160 H116" stroke={campur(p.isi2, "#000000", 0.25)} strokeWidth="5" strokeLinecap="round" />}
  </g>
);

export const Awan: React.FC<PropsAktor> = ({ k, f, p }) => {
  const badan = k === "kewalahan" ? campur(p.isi, p.bahaya, 0.3) : p.isi;
  return (
    <g>
      <path d="M52 150 a30 30 0 0 1 4 -60 a40 40 0 0 1 76 -12 a32 32 0 0 1 20 72 z" fill={k === "kewalahan" ? badan : gr(p, badan)} {...garisP(p)} />
      <Kilap p={p} d="M76 84 Q90 70 108 72" />
      {k === "sibuk" && [0, 1, 2].map((i) => <circle key={i} cx={80 + i * 20} cy="120" r="6" fill={kedip(f, 6, i * 3) ? p.aksen : p.isi2} />)}
      {k === "kewalahan" && <path d={`M104 152 l-12 18 h12 l-8 18`} fill="none" stroke={p.bahaya} strokeWidth={p.tebal * 1.3} strokeLinejoin="round" opacity={kedip(f, 4) ? 1 : 0.4} />}
    </g>
  );
};

export const Gerbang: React.FC<PropsAktor> = ({ k, f, p }) => {
  const tutup = k === "tertutup";
  const sudut = tutup ? 0 : -70;
  return (
    <g>
      <rect x="30" y="60" width="26" height="126" rx="6" fill={gr(p, p.isi)} {...garisP(p)} />
      <rect x="144" y="60" width="26" height="126" rx="6" fill={gr(p, p.isi)} {...garisP(p)} />
      <path d="M30 70 a70 60 0 0 1 140 0" fill="none" stroke={p.garis} strokeWidth={p.tebal * 3.2} />
      <path d="M30 70 a70 60 0 0 1 140 0" fill="none" stroke={p.aksen} strokeWidth={p.tebal * 1.6} />
      <g transform={`rotate(${sudut} 56 120)`}>
        <rect x="56" y="112" width="88" height="16" rx="8" fill={tutup ? p.bahaya : p.sukses} {...garisP(p)} />
      </g>
      <circle cx="43" cy="80" r="6" fill={tutup ? (kedip(f, 8) ? p.bahaya : "#5A1F1F") : p.sukses} />
    </g>
  );
};

export const Penyeimbang: React.FC<PropsAktor> = ({ k, f, p }) => {
  const badan = k === "kewalahan" ? campur(p.isi, p.bahaya, 0.35) : p.isi;
  const putar = k === "sibuk" ? f * 6 : k === "kewalahan" ? f * 14 : f * 1.5;
  return (
    <g>
      {k === "kewalahan" && <Asap f={f} p={p} y={30} />}
      <rect x="36" y="56" width="128" height="110" rx="18" fill={k === "kewalahan" ? badan : gr(p, badan)} {...garisP(p)} />
      <Kilap p={p} d="M52 70 H96" />
      <g transform={`rotate(${putar} 100 111)`}>
        {[0, 120, 240].map((a) => (
          <path key={a} transform={`rotate(${a} 100 111)`} d="M100 111 V80 l-10 10 M100 80 l10 10" fill="none" stroke={p.aksen} strokeWidth={p.tebal * 1.3} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        <circle cx="100" cy="111" r="9" fill={p.aksen2} {...garisP(p, 0.7)} />
      </g>
    </g>
  );
};

export const Cache: React.FC<PropsAktor> = ({ k, f, p }) => {
  const nyala = k === "sibuk" ? 0.5 + 0.5 * Math.sin(f / 2) : k === "sukses" ? 1 : 0.35;
  return (
    <g>
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${62 + i * 25} 42 V28 M${62 + i * 25} 172 V186`} {...garisP(p, 1.2)} />
      ))}
      <rect x="40" y="42" width="120" height="130" rx="14" fill={gr(p, p.isi)} {...garisP(p)} />
      <Kilap p={p} d="M54 56 H96" />
      <circle cx="100" cy="107" r="44" fill={p.aksen} opacity={0.25 + nyala * 0.35} />
      <path d="M108 66 L78 112 h20 l-6 36 l32 -50 h-20 z" fill={p.aksen} {...garisP(p, 0.9)} />
      {k === "sukses" && <Lencana jenis="centang" p={p} f={f} x={158} y={44} />}
    </g>
  );
};

export const Tiket: React.FC<PropsAktor> = ({ k, f, p }) => {
  const habis = k === "habis";
  const warna = habis ? p.isi2 : p.aksen;
  return (
    <g transform="rotate(-8 100 110)">
      <path d="M30 70 H170 V96 a14 14 0 0 0 0 28 V150 H30 V124 a14 14 0 0 0 0 -28 Z" fill={gr(p, warna)} {...garisP(p)} />
      <path d="M124 74 V146" stroke={p.garis} strokeWidth={p.tebal * 0.6} strokeDasharray="6 8" />
      <path d="M50 96 H104 M50 112 H96 M50 128 H86" stroke={campur(warna, "#FFFFFF", 0.55)} strokeWidth="7" strokeLinecap="round" />
      <path d="M140 110 l7 -14 l7 14 l-7 14 z" fill={campur(warna, "#FFFFFF", 0.55)} />
      {habis && <path d="M40 76 L160 146 M160 76 L40 146" stroke={p.bahaya} strokeWidth={p.tebal * 2} strokeLinecap="round" />}
      {k === "sukses" && <Lencana jenis="centang" p={p} f={f} x={164} y={66} />}
    </g>
  );
};

export const Gembok: React.FC<PropsAktor> = ({ k, p }) => {
  const buka = k === "terbuka";
  return (
    <g>
      <path d={buka ? "M66 96 V64 a34 34 0 0 1 66 -10" : "M66 96 V64 a34 34 0 0 1 68 0 V96"} fill="none" stroke={p.garis} strokeWidth={p.tebal * 4.4} strokeLinecap="round" />
      <path d={buka ? "M66 96 V64 a34 34 0 0 1 66 -10" : "M66 96 V64 a34 34 0 0 1 68 0 V96"} fill="none" stroke={p.isi2} strokeWidth={p.tebal * 2.4} strokeLinecap="round" />
      <rect x="44" y="94" width="112" height="90" rx="16" fill={gr(p, buka ? p.sukses : p.aksen)} {...garisP(p)} />
      <Kilap p={p} d="M58 108 H96" />
      <circle cx="100" cy="130" r="11" fill={p.garis} />
      <path d="M100 136 V158" stroke={p.garis} strokeWidth="9" strokeLinecap="round" />
    </g>
  );
};

export const Jam: React.FC<PropsAktor> = ({ k, f, p }) => {
  const lama = k === "lama";
  const menit = (f * (lama ? 18 : 3)) % 360;
  return (
    <g>
      <path d="M58 40 l-14 -12 M142 40 l14 -12" {...garisP(p, 1.6)} />
      <circle cx="100" cy="108" r="74" fill={lama ? campur(p.isi, p.bahaya, 0.25) : gr(p, p.isi)} {...garisP(p)} />
      <Kilap p={p} d="M52 82 Q62 56 88 46" />
      <circle cx="100" cy="108" r="62" fill="none" stroke={p.isi2} strokeWidth="4" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} transform={`rotate(${i * 30} 100 108)`} d="M100 52 V60" stroke={p.garis} strokeWidth="4" strokeLinecap="round" />
      ))}
      <path transform={`rotate(${menit / 12} 100 108)`} d="M100 108 V76" stroke={p.garis} strokeWidth="8" strokeLinecap="round" />
      <path transform={`rotate(${menit} 100 108)`} d="M100 108 V58" stroke={lama ? p.bahaya : p.aksen} strokeWidth="6" strokeLinecap="round" />
      <circle cx="100" cy="108" r="7" fill={p.garis} />
    </g>
  );
};

export const Robot: React.FC<PropsAktor> = ({ k, f, p }) => {
  const bingung = k === "bingung";
  const kedipMata = f % 70 < 4;
  return (
    <g>
      <path d="M100 30 V12" {...garisP(p, 1.2)} />
      <circle cx="100" cy="10" r="8" fill={kedip(f, 10) ? p.aksen : p.aksen2} {...garisP(p, 0.7)} />
      <rect x="40" y="30" width="120" height="96" rx="24" fill={gr(p, p.isi)} {...garisP(p)} />
      <rect x="54" y="46" width="92" height="56" rx="14" fill={p.layar} />
      {kedipMata ? (
        <path d="M70 74 H88 M112 74 H130" stroke={p.aksen} strokeWidth="6" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="79" cy="72" r="9" fill={p.aksen} />
          <circle cx="121" cy="72" r={bingung ? 6 : 9} fill={p.aksen} />
        </>
      )}
      <path d={bingung ? "M84 92 q8 -6 16 0 q8 6 16 0" : k === "sukses" ? "M84 88 q16 12 32 0" : "M86 92 H114"} fill="none" stroke={p.aksen} strokeWidth="5" strokeLinecap="round" />
      <rect x="60" y="130" width="80" height="56" rx="14" fill={gr(p, p.isi2)} {...garisP(p)} />
      <circle cx="100" cy="158" r="10" fill={p.aksen2} {...garisP(p, 0.7)} />
      {bingung && <Lencana jenis="tanya" p={p} f={f} x={160} y={30} />}
      {k === "sukses" && <Lencana jenis="centang" p={p} f={f} x={160} y={30} />}
    </g>
  );
};

export const Dokumen: React.FC<PropsAktor> = ({ k, f, p }) => (
  <g>
    <path d="M50 22 H124 L156 54 V186 H50 Z" fill={gr(p, p.isi)} {...garisP(p)} />
    <path d="M124 22 V54 H156" fill={p.isi2} {...garisP(p)} />
    {[0, 1, 2, 3, 4].map((i) => (
      <path key={i} d={`M66 ${80 + i * 20} H${i % 2 ? 122 : 140}`} stroke={k === "galat" && i === 2 ? p.bahaya : p.isi2} strokeWidth="8" strokeLinecap="round" />
    ))}
    {k === "galat" && <Lencana jenis="silang" p={p} f={f} x={152} y={164} />}
    {k === "sukses" && <Lencana jenis="centang" p={p} f={f} x={152} y={164} />}
  </g>
);

export const Koin: React.FC<PropsAktor & { jumlah?: number }> = ({ k, p, jumlah = 4 }) => {
  const habis = k === "habis";
  const n = habis ? 1 : Math.max(1, Math.min(8, jumlah));
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(0 ${-i * 16})`}>
          <ellipse cx="100" cy="172" rx="52" ry="16" fill={habis ? p.isi2 : campur("#F5C542", "#000000", 0.15)} {...garisP(p)} />
          <path d="M48 164 V172 M152 164 V172" {...garisP(p)} />
          <ellipse cx="100" cy="164" rx="52" ry="16" fill={habis ? p.isi : "#F5C542"} {...garisP(p)} />
        </g>
      ))}
      {habis && <path d="M70 150 q30 -26 60 0" fill="none" stroke={p.bahaya} strokeWidth={p.tebal * 1.4} strokeDasharray="8 8" />}
    </g>
  );
};

export const Bug: React.FC<PropsAktor> = ({ f, p }) => {
  const kaki = Math.sin(f / 2) * 6;
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M64 ${92 + i * 26} l-26 ${-8 + (i % 2 ? kaki : -kaki)} M136 ${92 + i * 26} l26 ${-8 + (i % 2 ? -kaki : kaki)}`} {...garisP(p, 1.4)} />
      ))}
      <path d="M84 56 l-14 -20 M116 56 l14 -20" {...garisP(p, 1.2)} />
      <ellipse cx="100" cy="122" rx="42" ry="56" fill={gr(p, p.bahaya)} {...garisP(p)} />
      <path d="M100 70 V176" stroke={p.garis} strokeWidth={p.tebal * 0.8} />
      <circle cx="100" cy="64" r="22" fill={campur(p.bahaya, "#000000", 0.35)} {...garisP(p)} />
      <circle cx="80" cy="112" r="7" fill={campur(p.bahaya, "#000000", 0.35)} />
      <circle cx="120" cy="140" r="7" fill={campur(p.bahaya, "#000000", 0.35)} />
    </g>
  );
};

export const Bom: React.FC<PropsAktor> = ({ f, p }) => {
  const s = 1 + 0.06 * Math.sin(f / 2);
  const titik = (r1: number, r2: number) =>
    Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 ? r1 : r2;
      return `${100 + Math.cos(a) * r},${108 + Math.sin(a) * r}`;
    }).join(" ");
  return (
    <g transform={`translate(100 108) scale(${s}) translate(-100 -108)`}>
      <polygon points={titik(52, 84)} fill={p.bahaya} {...garisP(p)} />
      <polygon points={titik(30, 52)} fill="#FFC93C" {...garisP(p, 0.7)} />
      <circle cx="100" cy="108" r="18" fill="#FFF3C4" />
    </g>
  );
};

export const AKTOR_GAMBAR: Record<AktorId, React.FC<PropsAktor & { jumlah?: number }>> = {
  orang: Orang,
  kerumunan: Kerumunan,
  server: Server,
  database: Database,
  ponsel: Ponsel,
  laptop: Laptop,
  awan: Awan,
  gerbang: Gerbang,
  penyeimbang: Penyeimbang,
  cache: Cache,
  tiket: Tiket,
  gembok: Gembok,
  jam: Jam,
  robot: Robot,
  dokumen: Dokumen,
  koin: Koin,
  bug: Bug,
  bom: Bom,
};

/** Keadaan bawaan tiap aktor (keadaan pertama di library). */
export const keadaanAwal = (jenis: AktorId, AKTOR: Record<AktorId, { keadaan: readonly string[] }>) => AKTOR[jenis].keadaan[0];
