import React from "react";
import { Img, interpolate, spring, staticFile } from "remotion";
import { headingTampil, modeSketsa } from "@creative-hub/core";
import { Heading } from "../components/Heading";
import { KotakSketsa } from "../components/Sketsa";
import { keluargaFont, koreksiFont } from "../fonts";
import { coretanTarget, sorotAktif, useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/**
 * Media: gambar B-Roll, ilustrasi, atau tangkapan layar unggahan
 * dengan gerak Ken Burns (zoom/pan) dan anotasi panah/lingkaran/kotak/teks.
 */
export const MediaScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const durasi = waktu.durasi_frame;
  const m = scene.media;
  if (!m) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const lanskap = konten.lebar > konten.tinggi;

  const ruangHeading = headingTampil(scene) ? 160 * s : 24 * s;
  const judulOp = spring({ frame, fps, config: { damping: 13 } });
  const masuk = spring({ frame, fps, config: { damping: 14 } });

  const bingkaiW = Math.min(konten.lebar * 0.96, lanskap ? 1280 * s : 920 * s);
  const bingkaiH = Math.min(konten.tinggi - ruangHeading - 30 * s, lanskap ? 720 * s : 920 * s);
  const bingkaiX = (konten.lebar - bingkaiW) / 2;
  const bingkaiY = ruangHeading + Math.max(8 * s, (konten.tinggi - ruangHeading - bingkaiH) / 2);

  // Gerak Ken Burns sepanjang durasi scene
  const t = durasi > 1 ? Math.min(1, frame / (durasi - 1)) : 0;
  let skalaKb = 1;
  let geserX = 0;
  if (m.gerak === "zoom-masuk") skalaKb = interpolate(t, [0, 1], [1.0, 1.1]);
  else if (m.gerak === "zoom-keluar") skalaKb = interpolate(t, [0, 1], [1.1, 1.0]);
  else if (m.gerak === "geser-kiri") {
    skalaKb = 1.08;
    geserX = interpolate(t, [0, 1], [bingkaiW * 0.03, -bingkaiW * 0.03]);
  } else if (m.gerak === "geser-kanan") {
    skalaKb = 1.08;
    geserX = interpolate(t, [0, 1], [-bingkaiW * 0.03, bingkaiW * 0.03]);
  }

  const fontJudul = keluargaFont(sketsa ? "caveat" : tema.font.judul);
  const fontTeks = keluargaFont(sketsa ? "caveat" : tema.font.teks);
  const fontMono = keluargaFont(tema.font.kode);
  const korJudul = sketsa ? 1.18 : koreksiFont(tema.font.judul);
  const korTeks = sketsa ? 1.18 : koreksiFont(tema.font.teks);
  const ketukSorot = sorotAktif(scene, frame, fKata);

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi }}>
      {headingTampil(scene) && (
        <div style={{ height: ruangHeading, display: "flex", alignItems: "center", justifyContent: "center", opacity: judulOp }}>
          <Heading teks={scene.heading} tema={tema} ukuran={(lanskap ? 60 : 68) * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
        </div>
      )}

      <div
        style={{
          position: "absolute",
          left: bingkaiX,
          top: bingkaiY,
          width: bingkaiW,
          height: bingkaiH,
          borderRadius: sketsa ? 6 * s : tema.sudut * 1.4 * s,
          background: w.panel,
          border: sketsa ? "none" : `${2 * s}px solid ${w.garis}`,
          boxShadow: sketsa ? undefined : `0 ${20 * s}px ${44 * s}px rgba(0,0,0,0.12)`,
          overflow: "hidden",
          opacity: masuk,
          transform: `scale(${0.96 + 0.04 * masuk})`,
        }}
      >
        {/* Isi visual: gambar unggahan atau kartu brief B-Roll */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `translate(${geserX}px, 0px) scale(${skalaKb})`,
            transformOrigin: "center center",
          }}
        >
          {m.berkas ? (
            <Img src={staticFile(m.berkas)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: m.anotasi.length ? "flex-start" : "center",
                justifyContent: m.anotasi.length ? "space-between" : "center",
                gap: 18 * s,
                padding: 36 * s,
                boxSizing: "border-box",
                background: tema.gelap
                  ? `radial-gradient(circle at 30% 25%, ${w.aksen}22, transparent 58%), repeating-linear-gradient(0deg, ${w.garis}22 0 1px, transparent 1px 44px), repeating-linear-gradient(90deg, ${w.garis}22 0 1px, transparent 1px 44px), ${w.panel}`
                  : `radial-gradient(circle at 30% 25%, ${w.aksen}18, transparent 58%), repeating-linear-gradient(0deg, ${w.garis}45 0 1px, transparent 1px 44px), repeating-linear-gradient(90deg, ${w.garis}45 0 1px, transparent 1px 44px), ${w.latar[0]}`,
                textAlign: m.anotasi.length ? "left" : "center",
              }}
            >
              {/* Header B-Roll & ikon lensa */}
              <div style={{ display: "flex", alignItems: "center", gap: 14 * s, flexDirection: m.anotasi.length ? "row" : "column" }}>
                <svg width={(m.anotasi.length ? 44 : 84) * s} height={(m.anotasi.length ? 44 : 84) * s} viewBox="0 0 64 64" fill="none">
                  <rect x="6" y="14" width="52" height="38" rx="6" stroke={w.aksen} strokeWidth="2.8" />
                  <circle cx="32" cy="33" r="10" stroke={w.teks} strokeWidth="2.8" />
                  <circle cx="48" cy="22" r="2.5" fill={w.aksen} />
                  <path d="M22 14 L26 8 H38 L42 14" stroke={w.aksen} strokeWidth="2.8" strokeLinejoin="round" />
                </svg>
                <div
                  style={{
                    fontFamily: fontMono,
                    fontSize: 18 * s,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: w.aksen,
                    fontWeight: 700,
                  }}
                >
                  Visual B-Roll
                </div>
              </div>
              <div
                style={{
                  fontFamily: fontJudul,
                  fontSize: (m.anotasi.length ? 26 : lanskap ? 34 : 38) * s * korJudul,
                  fontWeight: 700,
                  lineHeight: 1.32,
                  color: w.teks,
                  maxWidth: m.anotasi.length ? "100%" : "82%",
                  padding: m.anotasi.length ? `${14 * s}px ${18 * s}px` : 0,
                  paddingBottom: m.anotasi.length && m.sumber ? 42 * s : m.anotasi.length ? 14 * s : 0,
                  borderRadius: m.anotasi.length ? 8 * s : 0,
                  background: m.anotasi.length ? `${w.panel}E8` : "transparent",
                  border: m.anotasi.length ? `${1.5 * s}px solid ${w.garis}` : "none",
                }}
              >
                {m.deskripsi}
              </div>
            </div>
          )}
        </div>

        {/* Lapisan anotasi vektor di atas gambar */}
        <svg width={bingkaiW} height={bingkaiH} viewBox={`0 0 ${bingkaiW} ${bingkaiH}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {m.anotasi.map((an) => {
            const prog = spring({ frame: frame - fKata(an.pada_kata), fps, config: { damping: 14, stiffness: 150 } });
            if (prog <= 0.01) return null;
            const cx = (an.x / 100) * bingkaiW;
            const cy = (an.y / 100) * bingkaiH;
            const rw = ((an.lebar ?? 24) / 100) * bingkaiW;
            const rh = rw * 0.52;
            const disorot = ketukSorot?.target === an.id;
            const coretan = coretanTarget(scene, an.id, frame, fKata);
            const dicoret = coretan?.aksi === "coret";
            const dilingkari = coretan?.aksi === "lingkari";
            const warnaA = dicoret ? w.bahaya : disorot || dilingkari ? w.aksen2 : w.aksen;
            const sw = (sketsa ? 5 : 4.5) * s;

            return (
              <g key={an.id} style={{ opacity: Math.min(1, prog) }}>
                {an.bentuk === "lingkari" && (
                  <ellipse
                    cx={cx}
                    cy={cy}
                    rx={rw * 0.5}
                    ry={rh * 0.56}
                    fill={`${warnaA}16`}
                    stroke={warnaA}
                    strokeWidth={sw}
                    pathLength={1}
                    strokeDasharray={prog >= 0.99 ? undefined : "1 1"}
                    strokeDashoffset={prog >= 0.99 ? 0 : 1 - prog}
                  />
                )}
                {an.bentuk === "kotak" && (
                  <rect
                    x={cx - rw * 0.5}
                    y={cy - rh * 0.5}
                    width={rw}
                    height={rh}
                    rx={10 * s}
                    fill={`${warnaA}16`}
                    stroke={warnaA}
                    strokeWidth={sw}
                    pathLength={1}
                    strokeDasharray={prog >= 0.99 ? undefined : "1 1"}
                    strokeDashoffset={prog >= 0.99 ? 0 : 1 - prog}
                  />
                )}
                {an.bentuk === "panah" && (
                  <g>
                    <line
                      x1={cx - rw * 0.45}
                      y1={cy - rh * 0.55}
                      x2={cx}
                      y2={cy}
                      stroke={warnaA}
                      strokeWidth={sw}
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray={prog >= 0.99 ? undefined : "1 1"}
                      strokeDashoffset={prog >= 0.99 ? 0 : 1 - prog}
                    />
                    <path
                      d={`M ${cx - 14 * s} ${cy - 4 * s} L ${cx} ${cy} L ${cx - 4 * s} ${cy - 14 * s}`}
                      fill="none"
                      stroke={warnaA}
                      strokeWidth={sw}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                )}
                {dicoret && (
                  <line
                    x1={cx - rw * 0.45}
                    y1={cy + rh * 0.25}
                    x2={cx + rw * 0.45}
                    y2={cy - rh * 0.25}
                    stroke={w.bahaya}
                    strokeWidth={sw * 1.1}
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Lencana label anotasi */}
        {m.anotasi.map((an) => {
          if (!an.label && an.bentuk !== "teks") return null;
          const teksLabel = an.label ?? m.deskripsi.slice(0, 24);
          const prog = spring({ frame: frame - fKata(an.pada_kata), fps, config: { damping: 14, stiffness: 150 } });
          if (prog <= 0.01) return null;
          const cx = (an.x / 100) * bingkaiW;
          const cy = (an.y / 100) * bingkaiH;
          const offsetTop = an.bentuk === "teks" ? 0 : -(((an.lebar ?? 24) / 100) * bingkaiW * 0.34 + 18 * s);
          return (
            <div
              key={`${an.id}-lbl`}
              style={{
                position: "absolute",
                left: Math.max(18 * s, Math.min(bingkaiW - 220 * s, cx - 80 * s)),
                top: Math.max(18 * s, Math.min(bingkaiH - 72 * s, cy + offsetTop)),
                padding: `${6 * s}px ${14 * s}px`,
                borderRadius: sketsa ? 4 * s : 999,
                background: w.aksen,
                color: "#FFFFFF",
                fontFamily: fontTeks,
                fontSize: 22 * s * korTeks,
                fontWeight: 700,
                boxShadow: `0 ${6 * s}px ${16 * s}px rgba(0,0,0,0.22)`,
                opacity: prog,
                transform: `scale(${0.86 + 0.14 * prog})`,
                whiteSpace: "nowrap",
              }}
            >
              {teksLabel}
            </div>
          );
        })}

        {/* Sumber kredit */}
        {m.sumber && (
          <div
            style={{
              position: "absolute",
              right: 18 * s,
              bottom: 16 * s,
              padding: `${5 * s}px ${12 * s}px`,
              borderRadius: 6 * s,
              background: "rgba(15, 23, 42, 0.78)",
              color: "#F8FAFC",
              fontFamily: fontMono,
              fontSize: 18 * s,
              fontWeight: 600,
            }}
          >
            Sumber: {m.sumber}
          </div>
        )}

        {sketsa && (
          <KotakSketsa lebar={bingkaiW} tinggi={bingkaiH} warnaGaris={w.garis} tebal={3 * s} sudut={6 * s} seed={`media-${scene.id}`} />
        )}
      </div>
    </div>
  );
};

