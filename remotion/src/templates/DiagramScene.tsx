import React from "react";
import { interpolate, spring } from "remotion";
import { Gambar } from "../components/Gambar";
import { Heading } from "../components/Heading";
import { keluargaFont } from "../fonts";
import { frameMunculkan, sorotAktif, useAdegan } from "../lib/adegan";
import type { Diagram } from "@creative-hub/core";
import type { TemplateProps } from "./types";

/** Tingkat setiap node: jarak terpanjang dari node tanpa panah masuk. */
const hitungTingkat = (d: Diagram) => {
  const tingkat = new Map<string, number>(d.node.map((n) => [n.id, 0]));
  // Relaksasi berulang; graf kecil (≤ 8 node), siklus dibatasi jumlah putaran.
  for (let putaran = 0; putaran < d.node.length; putaran++) {
    for (const e of d.edge) {
      const a = tingkat.get(e.dari) ?? 0;
      if ((tingkat.get(e.ke) ?? 0) < a + 1) tingkat.set(e.ke, Math.min(a + 1, d.node.length - 1));
    }
  }
  return tingkat;
};

/** Titik di tepi kotak (setengah lebar hw, setengah tinggi hh) ke arah (dx, dy). */
const tepi = (cx: number, cy: number, hw: number, hh: number, dx: number, dy: number) => {
  const sx = dx === 0 ? Infinity : hw / Math.abs(dx);
  const sy = dy === 0 ? Infinity : hh / Math.abs(dy);
  const k = Math.min(sx, sy);
  return { x: cx + dx * k, y: cy + dy * k };
};

/**
 * Diagram: kotak dan panah yang muncul sesuai narasi. Node disusun per tingkat
 * (dari node tanpa panah masuk): mendatar di 16:9, menurun di 9:16.
 * Ketukan "munculkan" bisa menargetkan id node atau "dari->ke".
 */
export const DiagramScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const d = scene.diagram;
  if (!d) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const lanskap = konten.lebar > konten.tinggi;

  const ruangHeading = 200 * s;
  const area = { x: 0, y: ruangHeading, lebar: konten.lebar, tinggi: konten.tinggi - ruangHeading };
  const tingkat = hitungTingkat(d);
  const jumlahTingkat = Math.max(...tingkat.values()) + 1;
  const perTingkat = Array.from({ length: jumlahTingkat }, (_, t) => d.node.filter((n) => tingkat.get(n.id) === t));
  const maksSejajar = Math.max(...perTingkat.map((x) => x.length));

  // Ukuran sel: sumbu utama = arah tingkat, sumbu silang = node dalam satu tingkat.
  const utama = lanskap ? area.lebar : area.tinggi;
  const silang = lanskap ? area.tinggi : area.lebar;
  const selUtama = utama / jumlahTingkat;
  const selSilang = silang / maksSejajar;
  const lebarKotak = Math.min(lanskap ? selUtama * 0.6 : selSilang * 0.82, 340 * s);
  const tinggiKotak = Math.min(lanskap ? selSilang * 0.62 : selUtama * 0.58, 150 * s);
  const adaGambar = d.node.some((n) => n.gambar);

  const posisi = new Map<string, { x: number; y: number }>();
  perTingkat.forEach((daftar, t) => {
    daftar.forEach((n, i) => {
      const u = selUtama * (t + 0.5);
      const c = (silang - daftar.length * selSilang) / 2 + selSilang * (i + 0.5);
      posisi.set(n.id, lanskap ? { x: area.x + u, y: area.y + c } : { x: area.x + c, y: area.y + u });
    });
  });

  const muncul = (id: string, cadangan: number) => frameMunculkan(scene, id, fKata) ?? cadangan;
  const munculNode = new Map(d.node.map((n) => [n.id, muncul(n.id, 6 + (tingkat.get(n.id) ?? 0) * 8)]));
  const sorot = sorotAktif(scene, frame, fKata);
  const judul = spring({ frame, fps, config: { damping: 13 } });

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: ruangHeading, display: "flex", justifyContent: "center", alignItems: "center", opacity: judul }}>
        <Heading teks={scene.heading} tema={tema} ukuran={(lanskap ? 64 : 72) * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
      </div>

      <svg width={konten.lebar} height={konten.tinggi} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {d.edge.map((e, i) => {
          const a = posisi.get(e.dari);
          const b = posisi.get(e.ke);
          if (!a || !b) return null;
          const mulai = muncul(`${e.dari}->${e.ke}`, Math.max(munculNode.get(e.dari) ?? 0, munculNode.get(e.ke) ?? 0) + 6);
          const p = interpolate(frame, [mulai, mulai + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          if (p <= 0) return null;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const jarak = Math.hypot(dx, dy) || 1;
          const ux = dx / jarak;
          const uy = dy / jarak;
          const celah = 10 * s;
          const p0 = tepi(a.x, a.y, lebarKotak / 2 + celah, tinggiKotak / 2 + celah, ux, uy);
          const p1 = tepi(b.x, b.y, lebarKotak / 2 + celah, tinggiKotak / 2 + celah, -ux, -uy);
          const panjang = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          const ujung = { x: p0.x + (p1.x - p0.x) * p, y: p0.y + (p1.y - p0.y) * p };
          const kepala = 18 * s;
          const menyala = sorot && (sorot.target === `${e.dari}->${e.ke}`);
          const warna = menyala ? w.aksen : w.teksRedup;
          return (
            <g key={i}>
              <line x1={p0.x} y1={p0.y} x2={ujung.x} y2={ujung.y} stroke={warna} strokeWidth={4 * s} strokeLinecap="round" />
              {p > 0.95 && (
                <polygon
                  points={`${p1.x},${p1.y} ${p1.x - ux * kepala - uy * kepala * 0.55},${p1.y - uy * kepala + ux * kepala * 0.55} ${p1.x - ux * kepala + uy * kepala * 0.55},${p1.y - uy * kepala - ux * kepala * 0.55}`}
                  fill={warna}
                />
              )}
              {e.label && p > 0.6 && panjang > 80 * s && (
                <text
                  x={(p0.x + p1.x) / 2 + (lanskap ? 0 : 16 * s)}
                  y={(p0.y + p1.y) / 2 + (lanskap ? 40 * s : 8 * s)}
                  textAnchor={lanskap ? "middle" : "start"}
                  fontFamily={keluargaFont(tema.font.kode)}
                  fontSize={22 * s}
                  fill={w.teksRedup}
                >
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {d.node.map((n) => {
        const pos = posisi.get(n.id);
        if (!pos) return null;
        const sp = spring({ frame: frame - (munculNode.get(n.id) ?? 0), fps, config: { damping: 13 } });
        const disorot = sorot?.target === n.id;
        return (
          <div
            key={n.id}
            style={{
              position: "absolute",
              left: pos.x - lebarKotak / 2,
              top: pos.y - tinggiKotak / 2,
              width: lebarKotak,
              height: tinggiKotak,
              boxSizing: "border-box",
              borderRadius: tema.sudut * 1.6 * s,
              background: w.panel,
              border: `${(disorot ? 5 : 3) * s}px solid ${disorot ? w.aksen : w.garis}`,
              boxShadow: disorot ? `0 0 ${40 * s}px ${w.aksen}55` : "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 16 * s,
              padding: `0 ${18 * s}px`,
              opacity: sp,
              transform: `scale(${interpolate(sp, [0, 1], [0.7, 1])})`,
            }}
          >
            {n.gambar && <Gambar gambar={n.gambar} ukuran={Math.min(tinggiKotak * 0.5, 64 * s)} tema={tema} warna={disorot ? w.aksen : w.teks} />}
            <span
              style={{
                fontFamily: keluargaFont(tema.font.teks),
                fontWeight: 800,
                fontSize: Math.min(34 * s, tinggiKotak * 0.3),
                lineHeight: 1.15,
                color: w.teks,
                textAlign: adaGambar ? "left" : "center",
              }}
            >
              {n.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};
