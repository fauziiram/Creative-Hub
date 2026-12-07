import React, { useMemo } from "react";
import { interpolate, spring } from "remotion";
import {
  AKTOR,
  headingTampil,
  type AksiAdegan,
  type AktorAdegan,
  type SlotAdegan,
} from "@creative-hub/core";
import { Gelembung, TeksPop } from "./adegan-teks";
import { AKTOR_GAMBAR, campur, DefPalet, paletDariTema, type Palet } from "../aktor";
import { Heading } from "../components/Heading";
import { keluargaFont } from "../fonts";
import { useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/** Durasi (detik) aktor berpindah slot, paket menempuh jalur, dan kamera bergeser. */
const DETIK_PINDAH = 0.7;
const DETIK_PAKET = 1.1;
const DETIK_GETAR = 0.9;

type Titik = { x: number; y: number };

const DETIK_LOMPAT = 0.6;
const DETIK_GELEMBUNG = 2.6;

/**
 * Adegan: ilustrasi animasi dengan teks minimal. Aktor berdiri di 9 slot
 * panggung (kolom kiri/tengah/kanan × baris atas/tengah/bawah). Baris bawah
 * sedikit lebih besar dan digambar paling depan supaya panggung terasa
 * berkedalaman. Semua aksi terjadi tepat pada kata yang diucapkan. Teks
 * pendukung (judul, teks pop, gelembung) digambar di ruang layar, jadi
 * ukurannya tetap terbaca berapa pun zoom kamera.
 */
export const AdeganScene: React.FC<TemplateProps> = ({
  scene,
  waktu,
  tema,
  kata,
  tata,
}) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const { s, konten } = tata;
  const adegan = scene.adegan;
  const p = useMemo(() => paletDariTema(tema), [tema]);
  if (!adegan) return null;

  const lanskap = konten.lebar > konten.tinggi;
  const judul = adegan.judul ?? (headingTampil(scene) ? scene.heading : undefined);
  const ruangAtas = judul ? (lanskap ? 165 : 210) * s : 30 * s;
  const area = {
    x: 0,
    y: ruangAtas,
    lebar: konten.lebar,
    tinggi: konten.tinggi - ruangAtas,
  };
  /** Ukuran dasar aktor (lebar kotak 200 unit). */
  // 16:9 pendek: aktor lebih besar; aturan QC mencegah dua aktor bertumpuk di satu kolom.
  const u = lanskap
    ? Math.min(area.tinggi * 0.46, area.lebar * 0.2)
    : Math.min(area.lebar * 0.4, area.tinggi * 0.27);
  const perspektif = [0.88, 1, 1.12];
  const kolom = lanskap ? [0.18, 0.5, 0.82] : [0.2, 0.5, 0.8];
  const kakiBaris = [
    area.y + u * (lanskap ? 1.02 : 1.12),
    area.y + area.tinggi * 0.6 + u * (lanskap ? 0.1 : 0.15),
    area.y + area.tinggi - u * 0.06,
  ];
  const posSlot = (slot: SlotAdegan): Titik & { baris: number } => {
    const [b, c] = (
      {
        "kiri-atas": [0, 0],
        atas: [0, 1],
        "kanan-atas": [0, 2],
        kiri: [1, 0],
        tengah: [1, 1],
        kanan: [1, 2],
        "kiri-bawah": [2, 0],
        bawah: [2, 1],
        "kanan-bawah": [2, 2],
      } as const
    )[slot];
    return {
      x: area.x + area.lebar * kolom[c],
      y: Math.min(kakiBaris[b], area.y + area.tinggi),
      baris: b,
    };
  };

  const aksi = [...adegan.aksi].sort((a, b) => a.pada_kata - b.pada_kata);
  const fAksi = (x: AksiAdegan) => fKata(x.pada_kata);

  /**
   * Skala aktor di posisinya. Lebarnya dibatasi supaya tetap di dalam layar dan
   * tidak menutupi kolom tetangga (kerumunan besar di slot pinggir).
   */
  const skalaAktor = (a: AktorAdegan, q: Titik & { baris: number }) => {
    const ingin = (a.skala ?? 1) * perspektif[q.baris] * (a.jenis === "kerumunan" ? 1.5 : 1);
    const ruang = Math.min(q.x - area.x, area.x + area.lebar - q.x) * 2;
    const lebarMaks = Math.min(ruang * 0.96, area.lebar * (a.jenis === "kerumunan" ? 0.5 : 0.42));
    return Math.min(ingin, lebarMaks / u);
  };

  /** Keadaan aktor pada frame ini: posisi (dengan perpindahan halus), keadaan, jumlah, muncul/keluar. */
  const keadaan = (a: AktorAdegan) => {
    let pos: Titik & { baris: number } = posSlot(a.slot);
    let k = a.keadaan ?? AKTOR[a.jenis].keadaan[0];
    let jumlah = a.jumlah ?? (a.jenis === "kerumunan" ? 6 : 4);
    let getar = 0;
    let keluar = 0;
    let keluarKe: AksiAdegan & { aksi: "keluar" } | undefined;
    let fKeluar = 0;
    let lompat = 0;
    let pop = 0;
    for (const x of aksi) {
      const f0 = fAksi(x);
      if (frame < f0) break;
      if (x.aksi === "pindah" && x.aktor === a.id) {
        const tujuan = posSlot(x.ke);
        const t = spring({
          frame: frame - f0,
          fps,
          durationInFrames: Math.round(DETIK_PINDAH * fps),
          config: { damping: 16 },
        });
        pos = {
          x: pos.x + (tujuan.x - pos.x) * t,
          y: pos.y + (tujuan.y - pos.y) * t,
          baris: t > 0.5 ? tujuan.baris : pos.baris,
        };
      }
      if (x.aksi === "ubah" && x.aktor === a.id) {
        if (x.keadaan) k = x.keadaan;
        if (x.jumlah) jumlah = x.jumlah;
        // Denyut kecil saat berubah, supaya perubahan keadaan terbaca.
        pop = Math.max(pop, 0.16 * Math.max(0, 1 - (frame - f0) / 9));
      }
      if (x.aksi === "lompat" && x.aktor === a.id) {
        const t = (frame - f0) / (DETIK_LOMPAT * fps);
        if (t < 1) lompat = Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t * 0.4);
      }
      if (x.aksi === "getar" && x.aktor === a.id)
        getar = Math.max(getar, 1 - (frame - f0) / (DETIK_GETAR * fps));
      if (x.aksi === "keluar" && x.aktor === a.id) {
        if (x.ke) {
          keluarKe = x;
          fKeluar = f0;
        } else keluar = Math.min(1, (frame - f0) / (0.35 * fps));
      }
    }
    const fMuncul =
      a.pada_kata !== undefined
        ? fKata(a.pada_kata)
        : Math.round(adegan.aktor.indexOf(a) * 4);
    const muncul = spring({
      frame: frame - fMuncul,
      fps,
      config: { damping: 12, mass: 0.7 },
    });
    const skala = skalaAktor(a, pos);
    // Meluncur masuk dari luar layar / keluar ke luar layar.
    const geserArah = (arah: "kiri" | "kanan" | "atas" | "bawah") =>
      ({
        kiri: { x: -(pos.x - area.x) - u * skala, y: 0 },
        kanan: { x: area.x + area.lebar - pos.x + u * skala, y: 0 },
        atas: { x: 0, y: -(pos.y - area.y) - u * skala * 1.2 },
        bawah: { x: 0, y: area.y + area.tinggi - pos.y + u * skala * 1.2 },
      })[arah];
    let geser = { x: 0, y: 0 };
    if (a.masuk_dari && frame >= fMuncul) {
      const t = spring({ frame: frame - fMuncul, fps, durationInFrames: Math.round(DETIK_PINDAH * fps * 1.2), config: { damping: 14 } });
      const g = geserArah(a.masuk_dari);
      geser = { x: g.x * (1 - t), y: g.y * (1 - t) };
    }
    if (keluarKe?.ke && frame >= fKeluar) {
      const t = interpolate(frame - fKeluar, [0, DETIK_PINDAH * fps], [0, 1], { extrapolateRight: "clamp", easing: (x) => x * x });
      const g = geserArah(keluarKe.ke);
      geser = { x: geser.x + g.x * t, y: geser.y + g.y * t };
      if (t >= 1) keluar = 1;
    }
    return {
      pos,
      k,
      jumlah,
      getar: Math.max(0, getar),
      keluar,
      muncul: frame < fMuncul ? 0 : a.masuk_dari ? 1 : muncul,
      skala,
      geser,
      lompat,
      pop,
    };
  };

  const daftar = adegan.aktor.map((a, i) => ({ a, i, ...keadaan(a) }));
  const peta = new Map(daftar.map((d) => [d.a.id, d]));
  /** Titik tengah badan aktor (untuk jalur aliran dan kamera). */
  const tengah = (id: string): Titik | null => {
    const d = peta.get(id);
    if (!d) return null;
    return { x: d.pos.x + d.geser.x, y: d.pos.y + d.geser.y - u * d.skala * 0.5 - d.lompat * u * 0.22 };
  };

  // Bingkai dasar: kamera membingkai semua slot yang pernah ditempati aktor
  // (termasuk tujuan pindah), supaya adegan memenuhi layar berapa pun aktornya.
  const kotakAktor = adegan.aktor.flatMap((a) => {
    const slot = [
      a.slot,
      ...aksi
        .filter(
          (x): x is Extract<AksiAdegan, { aksi: "pindah" }> =>
            x.aksi === "pindah" && x.aktor === a.id,
        )
        .map((x) => x.ke),
    ];
    return slot.map((sl) => {
      const q = posSlot(sl);
      const l = u * skalaAktor(a, q);
      return {
        x0: q.x - l * 0.5,
        x1: q.x + l * 0.5,
        y0: q.y - l * 0.95,
        y1: q.y + (a.label ? l * 0.22 : l * 0.06),
      };
    });
  });
  const bb = kotakAktor.reduce((a, b) => ({
    x0: Math.min(a.x0, b.x0),
    x1: Math.max(a.x1, b.x1),
    y0: Math.min(a.y0, b.y0),
    y1: Math.max(a.y1, b.y1),
  }));
  const skalaDasar = Math.min(
    2.2,
    Math.max(
      0.85,
      Math.min(
        (area.lebar * 0.94) / (bb.x1 - bb.x0),
        (area.tinggi * 0.94) / (bb.y1 - bb.y0),
      ),
    ),
  );
  const pusatBingkai = { x: (bb.x0 + bb.x1) / 2, y: (bb.y0 + bb.y1) / 2 };
  const pusatArea = { x: konten.lebar / 2, y: area.y + area.tinggi / 2 };

  // Kamera: mendekat perlahan sepanjang scene; condong dan zoom ke aktor yang disorot terakhir.
  const sorot = [...aksi]
    .reverse()
    .find(
      (x): x is Extract<AksiAdegan, { aksi: "sorot" }> =>
        x.aksi === "sorot" && frame >= fAksi(x),
    );
  const tSorot = sorot
    ? spring({
        frame: frame - fAksi(sorot),
        fps,
        durationInFrames: Math.round(DETIK_PINDAH * fps),
        config: { damping: 18 },
      })
    : 0;
  const target = sorot ? (tengah(sorot.aktor) ?? pusatBingkai) : pusatBingkai;
  const zoomMentah =
    skalaDasar *
    interpolate(frame, [0, Math.max(1, waktu.durasi_frame)], [1, 1.04], {
      extrapolateRight: "clamp",
    }) *
    (1 + 0.16 * tSorot);
  // Zoom tidak boleh membuat panggung lebih lebar dari layar (aktor lain terpotong);
  // penekanan sorot tetap terlihat lewat condong kamera dan cahaya di aktornya.
  const muat = Math.min(area.lebar / (bb.x1 - bb.x0), area.tinggi / (bb.y1 - bb.y0));
  const zoom = Math.max(skalaDasar, Math.min(zoomMentah, muat));
  // Condong ke aktor yang disorot, tapi jangan sampai aktor lain keluar bingkai:
  // titik fokus dijepit agar kotak semua aktor tetap terlihat (bila muat).
  const jepit = (v: number, lo: number, hi: number, tgh: number) =>
    lo > hi ? tgh : Math.min(hi, Math.max(lo, v));
  const setLebar = area.lebar / 2 / zoom;
  const setTinggi = area.tinggi / 2 / zoom;
  const fokus = {
    x: jepit(
      pusatBingkai.x + (target.x - pusatBingkai.x) * tSorot * 0.6,
      bb.x1 - setLebar,
      bb.x0 + setLebar,
      pusatBingkai.x,
    ),
    y: jepit(
      pusatBingkai.y + (target.y - pusatBingkai.y) * tSorot * 0.6,
      bb.y1 - setTinggi,
      bb.y0 + setTinggi,
      pusatBingkai.y,
    ),
  };
  const kamera = `translate(${pusatArea.x}px, ${pusatArea.y}px) scale(${zoom}) translate(${-fokus.x}px, ${-fokus.y}px)`;

  // Aliran: paket/orang kecil bergerak di jalur melengkung.
  const aliran = aksi.filter(
    (x): x is Extract<AksiAdegan, { aksi: "alir" }> =>
      x.aksi === "alir" && frame >= fAksi(x),
  );
  const durPaket = Math.round(DETIK_PAKET * fps);

  /** Titik dunia (panggung) → titik layar setelah kamera. */
  const layar = (q: Titik): Titik => ({ x: pusatArea.x + (q.x - fokus.x) * zoom, y: pusatArea.y + (q.y - fokus.y) * zoom });
  // Hadap tokoh: ke arah pusat aktor lain (pose menunjuk/mengetik mengarah ke sana).
  const arahHadap = (id: string): 1 | -1 => {
    const d = peta.get(id);
    const lain = daftar.filter((x) => x.a.id !== id);
    if (!d || !lain.length) return 1;
    const cx = lain.reduce((t, x) => t + x.pos.x, 0) / lain.length;
    return cx >= d.pos.x ? 1 : -1;
  };

  /** Masa tampil teks pop & gelembung: [mulai, selesai) dalam frame. */
  const akhirScene = Math.max(1, waktu.durasi_frame);
  const teksPop = aksi
    .filter((x): x is Extract<AksiAdegan, { aksi: "teks" }> => x.aksi === "teks")
    .map((x, i, semua) => {
      const f0 = fAksi(x);
      const berikut = semua.slice(i + 1).find((y) => (y.dekat ?? "") === (x.dekat ?? ""));
      const f1 = x.sampai_kata !== undefined ? fKata(x.sampai_kata) : berikut ? fAksi(berikut) : akhirScene + 10;
      return { x, f0, f1 };
    });
  const gelembung = aksi
    .filter((x): x is Extract<AksiAdegan, { aksi: "bicara" }> => x.aksi === "bicara")
    .map((x, i, semua) => {
      const f0 = fAksi(x);
      const berikut = semua.slice(i + 1).find((y) => y.aktor === x.aktor);
      const batas = x.sampai_kata !== undefined ? fKata(x.sampai_kata) : f0 + Math.round(DETIK_GELEMBUNG * fps);
      return { x, f0, f1: berikut ? Math.min(batas, fAksi(berikut)) : batas };
    });
  const tepi = 24 * s;
  const ukTeks = (lanskap ? 60 : 56) * s;

  // ---- Penempatan teks di layar: cari posisi kosong yang tidak menutupi aktor, label, judul, atau teks lain. ----
  type Kotak = { x0: number; y0: number; x1: number; y1: number };
  const kotakLayar = (d: (typeof daftar)[number]): Kotak => {
    const l = u * d.skala * zoom;
    const kaki = layar({ x: d.pos.x + d.geser.x, y: d.pos.y + d.geser.y - d.lompat * u * 0.22 });
    // Lebar/tinggi gambar sebenarnya di kotak 200×200 (tokoh ramping, kerumunan lebar).
    const [setengah, tinggi] = d.a.jenis === "orang" ? [0.22, 0.8] : d.a.jenis === "kerumunan" ? [0.5, 0.62] : [0.36, 0.86];
    const lebarLabel = d.a.label ? d.a.label.length * 17 * s + 40 * s : 0;
    return {
      x0: kaki.x - Math.max(l * setengah, lebarLabel / 2),
      x1: kaki.x + Math.max(l * setengah, lebarLabel / 2),
      y0: kaki.y - l * tinggi,
      y1: kaki.y + (d.a.label ? 58 * s : 6 * s),
    };
  };
  const rintangan = daftar.filter((d) => d.muncul > 0.3 && d.keluar < 1).map(kotakLayar);
  const terpakai: Kotak[] = [];
  const batasAtas = ruangAtas + 10 * s;
  const iris = (a: Kotak, b: Kotak) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  /** Pilih kandidat pertama yang bebas tabrakan; kalau semua menabrak, yang tabrakannya paling kecil. Kandidat = kotak teks. */
  const tempatkan = (kandidat: Kotak[]): Kotak => {
    let terbaik: Kotak | null = null;
    let skor = Infinity;
    for (const k0 of kandidat) {
      const w = k0.x1 - k0.x0;
      const h = k0.y1 - k0.y0;
      // Geser masuk ke dalam layar (di bawah judul).
      const x0 = Math.min(konten.lebar - tepi - w, Math.max(tepi, k0.x0));
      const y0 = Math.min(konten.tinggi - tepi - h, Math.max(batasAtas, k0.y0));
      const k = { x0, y0, x1: x0 + w, y1: y0 + h };
      const geser = Math.abs(x0 - k0.x0) + Math.abs(y0 - k0.y0);
      // Menutupi teks lain jauh lebih buruk daripada menyentuh tepi aktor.
      const t = rintangan.reduce((n, r) => n + iris(k, r), 0) + terpakai.reduce((n, r) => n + iris(k, r) * 4, 0) + geser * h * 0.15;
      if (t < skor) [terbaik, skor] = [k, t];
      // Sentuhan sangat kecil (≤ 3% luas teks) dianggap bebas: kandidat yang lebih awal lebih disukai.
      if (t <= w * h * 0.03) break;
    }
    terpakai.push(terbaik!);
    return terbaik!;
  };
  const ukGelembung = ukTeks * 0.9;
  const tengahLayar = konten.lebar / 2;
  const jeda = 12 * s;
  const aktif = [
    ...teksPop.map((t, i) => ({ jenis: "teks" as const, i, ...t })),
    ...gelembung.map((g, i) => ({ jenis: "bicara" as const, i, ...g })),
  ]
    .filter((t) => frame >= t.f0 && frame <= t.f1 + 8)
    .sort((a, b) => a.f0 - b.f0);
  const teksLayar = aktif.map((t) => {
    const masuk = spring({ frame: frame - t.f0, fps, config: { damping: 11, mass: 0.6 } });
    const keluar = interpolate(frame, [t.f1, t.f1 + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    if (t.jenis === "teks") {
      const x = t.x as Extract<AksiAdegan, { aksi: "teks" }>;
      const w = x.teks.length * ukTeks * 0.6 + ukTeks * 0.95;
      const h = ukTeks * 1.55;
      const d = x.dekat ? peta.get(x.dekat) : undefined;
      const R = d ? kotakLayar(d) : null;
      const kotak = (cx: number, yBawah: number): Kotak => ({ x0: cx - w / 2, x1: cx + w / 2, y0: yBawah - h, y1: yBawah });
      const kandidat = R
        ? [
            kotak((R.x0 + R.x1) / 2, R.y0 - jeda),
            kotak(R.x1 + jeda + w / 2, (R.y0 + R.y1) / 2 + h / 2),
            kotak(R.x0 - jeda - w / 2, (R.y0 + R.y1) / 2 + h / 2),
            kotak((R.x0 + R.x1) / 2, R.y1 + jeda + h),
            kotak(R.x1 + w / 2, R.y0 - jeda),
            kotak(R.x0 - w / 2, R.y0 - jeda),
            kotak((R.x0 + R.x1) / 2, R.y0 - jeda - h * 1.1),
          ]
        : [kotak(tengahLayar, batasAtas + h + jeda), kotak(tengahLayar, konten.tinggi - tepi * 4), kotak(tengahLayar, konten.tinggi * 0.5)];
      const k = tempatkan(kandidat);
      return (
        <TeksPop
          key={`t-${t.i}`}
          teks={x.teks}
          nada={x.nada}
          x={(k.x0 + k.x1) / 2}
          y={k.y1}
          masuk={masuk}
          keluar={keluar}
          ukuran={ukTeks}
          miring={t.i % 2 ? 2 : -2}
          tema={tema}
          p={p}
          s={s}
        />
      );
    }
    const x = t.x as Extract<AksiAdegan, { aksi: "bicara" }>;
    const d = peta.get(x.aktor);
    if (!d) return null;
    const R = kotakLayar(d);
    const w = (x.ikon ? ukGelembung * 1.15 : 0) + (x.teks ? x.teks.length * ukGelembung * 0.58 : 0) + (x.ikon && x.teks ? ukGelembung * 0.25 : 0) + ukGelembung * (x.teks ? 1 : 0.64);
    const h = ukGelembung * 1.75;
    const cx = (R.x0 + R.x1) / 2;
    const kotak = (pusatX: number, pusatY: number): Kotak => ({ x0: pusatX - w / 2, x1: pusatX + w / 2, y0: pusatY - h / 2, y1: pusatY + h / 2 });
    const kanan = kotak(R.x1 - (R.x1 - R.x0) * 0.15 + w / 2, R.y0 - h / 2);
    const kiri = kotak(R.x0 + (R.x1 - R.x0) * 0.15 - w / 2, R.y0 - h / 2);
    const kandidat = [
      ...(cx < tengahLayar ? [kanan, kiri] : [kiri, kanan]),
      kotak(cx, R.y0 - h / 2 - jeda),
      kotak(R.x1 + jeda + w / 2, R.y0 + h / 2),
      kotak(R.x0 - jeda - w / 2, R.y0 + h / 2),
      kotak(cx, R.y0 - h * 1.6 - jeda),
    ];
    const k = tempatkan(kandidat);
    return (
      <Gelembung
        key={`g-${t.i}`}
        teks={x.teks}
        ikon={x.ikon}
        x={(k.x0 + k.x1) / 2}
        y={(k.y0 + k.y1) / 2}
        ekor={{ x: Math.min(R.x1, Math.max(R.x0, (k.x0 + k.x1) / 2)), y: R.y0 + (R.y1 - R.y0) * 0.12 }}
        masuk={masuk}
        keluar={keluar}
        ukuran={ukGelembung}
        tema={tema}
        p={p}
        s={s}
      />
    );
  });

  return (
    <div
      style={{
        position: "absolute",
        left: konten.x,
        top: konten.y,
        width: konten.lebar,
        height: konten.tinggi,
        overflow: "hidden",
      }}
    >
      {judul && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: ruangAtas,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2,
            opacity: spring({ frame, fps, config: { damping: 14 } }),
          }}
        >
          <Heading
            teks={judul}
            tema={tema}
            ukuran={72 * s}
            s={s}
            varian="kecil"
            lebarMaks={konten.lebar * 0.94}
            maksBaris={2}
          />
        </div>
      )}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: kamera,
          transformOrigin: "0 0",
        }}
      >
        <svg
          width={konten.lebar}
          height={konten.tinggi}
          style={{ position: "absolute", inset: 0, overflow: "visible" }}
        >
          <DefPalet p={p} />
          {/* lantai: bayangan lembut di bawah tiap aktor */}
          {daftar.map((d) => (
            <ellipse
              key={`b-${d.a.id}`}
              cx={d.pos.x + d.geser.x}
              cy={d.pos.y + d.geser.y}
              rx={u * d.skala * 0.42}
              ry={u * d.skala * 0.07}
              fill={
                tema.gelap
                  ? "#000000"
                  : campur(tema.warna.latar[0], "#000000", 0.5)
              }
              opacity={0.28 * d.muncul * (1 - d.keluar)}
            />
          ))}
          {/* jalur aliran */}
          {aliran.map((x, i) => {
            const a = tengah(x.dari);
            const b = tengah(x.ke);
            if (!a || !b) return null;
            const jalur = jalurLengkung(a, b, u);
            const berhenti =
              x.sampai_kata !== undefined &&
              frame > fKata(x.sampai_kata) + durPaket;
            return (
              <path
                key={`j-${i}`}
                d={jalur.d}
                fill="none"
                stroke={tema.warna.aksen}
                strokeWidth={4 * s}
                strokeDasharray={`${10 * s} ${12 * s}`}
                strokeDashoffset={-frame * 2 * s}
                strokeLinecap="round"
                opacity={
                  berhenti ? 0.15 : 0.45 * Math.min(1, (frame - fAksi(x)) / 8)
                }
              />
            );
          })}
        </svg>

        {/* paket yang sedang mengalir (di belakang aktor: masuk ke badan tujuan) */}
        <svg
          width={konten.lebar}
          height={konten.tinggi}
          style={{
            position: "absolute",
            inset: 0,
            overflow: "visible",
            pointerEvents: "none",
          }}
        >
          {aliran.flatMap((x, i) => {
            const a = tengah(x.dari);
            const b = tengah(x.ke);
            if (!a || !b) return [];
            const jalur = jalurLengkung(a, b, u);
            const jarak = x.deras === "banyak" ? 4 : 13;
            const f0 = fAksi(x);
            const fAkhir =
              x.sampai_kata !== undefined ? fKata(x.sampai_kata) : Infinity;
            const orang = ["orang", "kerumunan"].includes(
              peta.get(x.dari)?.a.jenis ?? "",
            );
            const paket: React.ReactNode[] = [];
            for (
              let mulai = f0;
              mulai <= frame && mulai <= fAkhir;
              mulai += jarak
            ) {
              const t = (frame - mulai) / durPaket;
              if (t < 0 || t > 1) continue;
              const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
              const q = jalur.titik(e);
              const acak = ((mulai * 7919) % 13) / 13 - 0.5;
              paket.push(
                <g
                  key={`${i}-${mulai}`}
                  transform={`translate(${q.x + acak * 16 * s} ${q.y + acak * 10 * s}) scale(${s})`}
                  opacity={Math.min(1, t * 6, (1 - t) * 6)}
                >
                  {orang ? <OrangMini p={p} varian={mulai} /> : <Paket p={p} />}
                </g>,
              );
            }
            return paket;
          })}
        </svg>
        {/* aktor, dari belakang (baris atas) ke depan */}
        {[...daftar]
          .sort((x, y) => x.pos.y - y.pos.y)
          .map((d) => {
            const Gambar = AKTOR_GAMBAR[d.a.jenis];
            const lebar = u * d.skala;
            const kewalahan = d.k === "kewalahan";
            const getarX =
              (d.getar > 0 ? Math.sin(frame * 1.9) * 9 * s * d.getar : 0) +
              (kewalahan ? Math.sin(frame * 2.3) * 2.5 * s : 0);
            const napas = Math.sin((frame + d.i * 13) / 22) * 2 * s;
            const disorot = sorot?.aktor === d.a.id;
            // Fokus: saat ada sorotan, aktor lain meredup supaya mata langsung ke satu titik.
            const redup = sorot && !disorot ? 1 - 0.42 * tSorot : 1;
            const keluarSkala = (1 - d.keluar * 0.6) * (1 + d.pop);
            const masukSkala = interpolate(d.muncul, [0, 1], [0.35, 1]);
            return (
              <div
                key={d.a.id}
                style={{
                  position: "absolute",
                  left: d.pos.x - lebar / 2 + getarX + d.geser.x,
                  top: d.pos.y - lebar * 0.95 + napas + (1 - d.muncul) * 40 * s + d.geser.y - d.lompat * u * 0.22,
                  width: lebar,
                  height: lebar,
                  opacity: Math.min(1, d.muncul * 1.4) * (1 - d.keluar) * redup,
                  filter: redup < 1 ? `saturate(${0.4 + 0.6 * redup})` : undefined,
                  transform: `scale(${masukSkala * keluarSkala})`,
                  transformOrigin: "50% 95%",
                }}
              >
                {disorot && (
                  <div
                    style={{
                      position: "absolute",
                      left: "-12%",
                      right: "-12%",
                      top: "-6%",
                      bottom: "-6%",
                      borderRadius: "50%",
                      background: `radial-gradient(closest-side, ${tema.warna.aksen}55, transparent)`,
                      opacity: tSorot * (0.75 + 0.25 * Math.sin(frame / 5)),
                    }}
                  />
                )}
                <svg
                  viewBox="0 0 200 200"
                  width={lebar}
                  height={lebar}
                  style={{
                    position: "relative",
                    overflow: "visible",
                    // Bayangan stiker: memberi kedalaman dan memisahkan aktor dari latar.
                    filter: p.datar ? undefined : `drop-shadow(${lebar * 0.018}px ${lebar * 0.026}px 0 rgba(0,0,0,0.32))`,
                  }}
                >
                  <Gambar
                    k={d.k}
                    f={frame + d.i * 7}
                    fps={fps}
                    p={p}
                    jumlah={d.jumlah}
                    varian={d.i}
                    arah={arahHadap(d.a.id)}
                  />
                </svg>
                {d.a.label && (
                  <LabelAktor teks={d.a.label} p={p} tema={tema} s={s} />
                )}
              </div>
            );
          })}
      </div>

      {/* Teks pendukung di ruang layar (tidak ikut zoom). */}
      {teksLayar}
    </div>
  );
};

/** Jalur kurva kuadrat dari a ke b yang melengkung ke atas, dengan ujung dijauhkan dari badan aktor. */
const jalurLengkung = (a: Titik, b: Titik, u: number) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  const pad = Math.min(u * 0.42, d * 0.3);
  const p0 = { x: a.x + (dx / d) * pad, y: a.y + (dy / d) * pad };
  const p2 = { x: b.x - (dx / d) * pad, y: b.y - (dy / d) * pad };
  const k = { x: (p0.x + p2.x) / 2, y: Math.min(p0.y, p2.y) - d * 0.18 };
  return {
    d: `M${p0.x} ${p0.y} Q${k.x} ${k.y} ${p2.x} ${p2.y}`,
    titik: (t: number) => ({
      x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * k.x + t * t * p2.x,
      y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * k.y + t * t * p2.y,
    }),
  };
};

const Paket: React.FC<{ p: Palet }> = ({ p }) => (
  <g>
    <rect
      x={-17}
      y={-12}
      width={34}
      height={24}
      rx={6}
      fill={p.aksen}
      stroke={p.garis}
      strokeWidth={3}
    />
    <path
      d="M-17 -10 L0 2 L17 -10"
      fill="none"
      stroke={p.garis}
      strokeWidth={2.5}
      strokeLinejoin="round"
    />
  </g>
);

const OrangMini: React.FC<{ p: Palet; varian: number }> = ({ p, varian }) => (
  <g>
    <path
      d="M-12 22 V4 a12 9 0 0 1 24 0 V22 Z"
      fill={p.baju[varian % p.baju.length]}
      stroke={p.garis}
      strokeWidth={3}
    />
    <circle
      cy={-10}
      r={10}
      fill={p.kulit[varian % p.kulit.length]}
      stroke={p.garis}
      strokeWidth={3}
    />
  </g>
);

const LabelAktor: React.FC<{
  teks: string;
  p: Palet;
  tema: TemplateProps["tema"];
  s: number;
}> = ({ teks, p, tema, s }) => (
  <div
    style={{
      position: "absolute",
      left: "50%",
      top: "100%",
      transform: "translate(-50%, 4px)",
      whiteSpace: "nowrap",
      fontFamily: keluargaFont(tema.font.teks),
      fontWeight: 700,
      fontSize: 34 * s,
      lineHeight: 1.1,
      padding: `${6 * s}px ${16 * s}px`,
      borderRadius: 999,
      background: p.isi,
      color: p.garis,
      border: `${3 * s}px solid ${p.garis}`,
    }}
  >
    {teks}
  </div>
);
