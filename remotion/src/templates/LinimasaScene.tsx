import React from "react";
import { spring } from "remotion";
import { headingTampil, modeSketsa } from "@creative-hub/core";
import { Gambar } from "../components/Gambar";
import { Heading } from "../components/Heading";
import { CatatanTulis, CoretanSketsa, GarisSketsa, KotakSketsa, PanahSketsa } from "../components/Sketsa";
import { keluargaFont, koreksiFont } from "../fonts";
import { coretanTarget, progresTulis, sorotAktif, useAdegan } from "../lib/adegan";
import type { TemplateProps } from "./types";

/**
 * Linimasa: kronologi waktu/tahap atau pohon keputusan bercabang.
 * Setiap titik menyala saat kata pemicunya diucapkan.
 */
export const LinimasaScene: React.FC<TemplateProps> = ({ scene, waktu, tema, kata, tata }) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const lm = scene.linimasa;
  if (!lm) return null;
  const { s, konten } = tata;
  const w = tema.warna;
  const sketsa = modeSketsa(tema);
  const lanskap = konten.lebar > konten.tinggi;

  const ruangHeading = headingTampil(scene) ? (lanskap ? 165 : 185) * s : 24 * s;
  const judulOp = spring({ frame, fps, config: { damping: 13 } });
  const sorot = sorotAktif(scene, frame, fKata);

  const fontJudul = keluargaFont(sketsa ? "caveat" : tema.font.judul);
  const fontTeks = keluargaFont(sketsa ? "caveat" : tema.font.teks);
  const korJudul = sketsa ? 1.2 : koreksiFont(tema.font.judul);
  const korTeks = sketsa ? 1.2 : koreksiFont(tema.font.teks);

  const warnaNada = (nada: "netral" | "baik" | "buruk") =>
    nada === "baik" ? w.sukses : nada === "buruk" ? w.bahaya : w.aksen;

  const areaTop = ruangHeading;
  const areaTinggi = konten.tinggi - ruangHeading - 24 * s;

  if (lm.pola === "keputusan") {
    const akarTeks = lm.akar ?? scene.heading;
    const lebarAkar = Math.min(konten.lebar * 0.72, 620 * s);
    const tinggiAkar = 112 * s;
    const akarX = konten.lebar / 2;
    const akarY = areaTop + tinggiAkar / 2 + 12 * s;
    const cabangY = areaTop + areaTinggi * 0.62;
    const n = lm.titik.length;
    const berjajar = lanskap || n <= 2;
    const gap = 24 * s;
    const lebarCabang = berjajar ? Math.min(480 * s, (konten.lebar - (n - 1) * gap) / n) : konten.lebar * 0.92;
    const tinggiCabang = berjajar ? Math.min(340 * s, areaTinggi * 0.48) : Math.min(190 * s, (areaTinggi * 0.66 - (n - 1) * 18 * s) / n);
    const totalLebar = n * lebarCabang + (n - 1) * gap;
    const masukAkar = spring({ frame, fps, config: { damping: 13 } });

    return (
      <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi }}>
        {headingTampil(scene) && (
          <div style={{ height: ruangHeading, display: "flex", alignItems: "center", justifyContent: "center", opacity: judulOp }}>
            <Heading teks={scene.heading} tema={tema} ukuran={(lanskap ? 60 : 68) * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
          </div>
        )}

        <svg width={konten.lebar} height={konten.tinggi} style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
          {lm.titik.map((t, i) => {
            const cx = berjajar ? (konten.lebar - totalLebar) / 2 + i * (lebarCabang + gap) + lebarCabang / 2 : konten.lebar / 2;
            const cy = berjajar ? cabangY - tinggiCabang / 2 - 8 * s : areaTop + tinggiAkar + 52 * s + i * (tinggiCabang + 18 * s);
            const mulai = fKata(t.pada_kata);
            const p = progresTulis(frame, mulai - 4, 14);
            const warna = warnaNada(t.nada);
            return (
              <g key={t.id}>
                {sketsa ? (
                  <PanahSketsa x1={akarX} y1={akarY + tinggiAkar / 2 + 8 * s} x2={cx} y2={cy} warna={warna} tebal={4 * s} kepala={16 * s} seed={`${scene.id}-kp-${t.id}`} progres={p} />
                ) : (
                  <path
                    d={`M ${akarX} ${akarY + tinggiAkar / 2 + 6 * s} Q ${akarX} ${(akarY + cy) / 2} ${cx} ${cy}`}
                    fill="none"
                    stroke={warna}
                    strokeWidth={4 * s}
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray={p >= 0.999 ? undefined : "2 2"}
                    strokeDashoffset={p >= 0.999 ? undefined : 2 * (1 - p)}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Node Akar Keputusan */}
        <div
          style={{
            position: "absolute",
            left: akarX - lebarAkar / 2,
            top: akarY - tinggiAkar / 2,
            width: lebarAkar,
            height: tinggiAkar,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: `0 ${24 * s}px`,
            boxSizing: "border-box",
            background: sketsa ? "transparent" : w.panel,
            border: sketsa ? "none" : `${3 * s}px solid ${w.aksen2}`,
            borderRadius: sketsa ? 0 : tema.sudut * 1.8 * s,
            opacity: masukAkar,
          }}
        >
          {sketsa && <KotakSketsa lebar={lebarAkar} tinggi={tinggiAkar} warnaGaris={w.aksen2} warnaIsi={`${w.panel}D0`} tebal={3.5 * s} sudut={tema.sudut * 1.5 * s} seed={`${scene.id}-akar`} progres={progresTulis(frame, 0, 12)} />}
          <span style={{ position: "relative", zIndex: 1, fontFamily: fontJudul, fontWeight: 700, fontSize: 40 * korJudul * s, color: w.teks, textAlign: "center" }}>{akarTeks}</span>
        </div>

        {/* Cabang-cabang */}
        {lm.titik.map((t, i) => {
          const mulai = fKata(t.pada_kata);
          const sp = spring({ frame: frame - mulai, fps, config: { damping: 13 } });
          const pTulis = progresTulis(frame, mulai, 14);
          const warna = warnaNada(t.nada);
          const disorot = sorot?.target === t.id;
          const coretan = coretanTarget(scene, t.id, frame, fKata);
          const x = berjajar ? (konten.lebar - totalLebar) / 2 + i * (lebarCabang + gap) : (konten.lebar - lebarCabang) / 2;
          const y = berjajar ? cabangY - tinggiCabang / 2 : areaTop + tinggiAkar + 52 * s + i * (tinggiCabang + 18 * s);
          return (
            <div
              key={t.id}
              style={{
                position: "absolute",
                left: x,
                top: y,
                width: lebarCabang,
                height: tinggiCabang,
                padding: `${20 * s}px ${22 * s}px`,
                boxSizing: "border-box",
                background: sketsa ? "transparent" : w.panel,
                border: sketsa ? "none" : `${(disorot ? 4 : 2.5) * s}px solid ${disorot ? w.aksen : warna}`,
                borderRadius: sketsa ? 0 : tema.sudut * 1.6 * s,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: 10 * s,
                opacity: sketsa ? Math.min(1, pTulis * 2.5) : sp,
              }}
            >
              {sketsa && <KotakSketsa lebar={lebarCabang} tinggi={tinggiCabang} warnaGaris={warna} warnaIsi={`${w.panel}CE`} tebal={(disorot ? 4.5 : 3.2) * s} sudut={tema.sudut * 1.4 * s} seed={`${scene.id}-cb-${t.id}`} progres={pTulis} arsir={disorot} />}
              <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 10 * s }}>
                <span style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 22 * s, padding: `${4 * s}px ${12 * s}px`, borderRadius: 999, background: `${warna}28`, color: warna, fontWeight: 700 }}>{t.penanda}</span>
                {t.gambar && <Gambar gambar={t.gambar} ukuran={38 * s} tema={tema} warna={warna} />}
              </div>
              <div style={{ position: "relative", zIndex: 1, fontFamily: fontJudul, fontWeight: 700, fontSize: 36 * korJudul * s, color: w.teks, lineHeight: 1.15 }}>{t.judul}</div>
              {t.detail && <div style={{ position: "relative", zIndex: 1, fontFamily: fontTeks, fontWeight: 700, fontSize: 28 * korTeks * s, color: w.teksRedup, lineHeight: 1.25 }}>{t.detail}</div>}
              {coretan && <CoretanSketsa jenis={coretan.aksi} lebar={lebarCabang} tinggi={tinggiCabang} warna={coretan.aksi === "coret" ? w.bahaya : w.aksen} tebal={4.5 * s} seed={`${scene.id}-cc-${t.id}`} progres={coretan.progres} />}
            </div>
          );
        })}
      </div>
    );
  }

  // Pola kronologi: mendatar di 16:9, menurun rapi di 9:16.
  const n = lm.titik.length;
  const awalGaris = fKata(lm.titik[0].pada_kata);
  const akhirGaris = fKata(lm.titik[n - 1].pada_kata) + 12;
  const pGaris = Math.max(0.15, Math.min(1, (frame - awalGaris + 8) / Math.max(12, akhirGaris - awalGaris)));

  if (lanskap) {
    const sumbuY = areaTop + areaTinggi * 0.44;
    const xMulai = 90 * s;
    const xAkhir = konten.lebar - 90 * s;
    const jarakX = (xAkhir - xMulai) / Math.max(1, n - 1);
    const lebarKartu = Math.min(340 * s, (konten.lebar - 80 * s) / n - 18 * s);
    const tinggiKartu = 230 * s;
    return (
      <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi }}>
        {headingTampil(scene) && (
          <div style={{ height: ruangHeading, display: "flex", alignItems: "center", justifyContent: "center", opacity: judulOp }}>
            <Heading teks={scene.heading} tema={tema} ukuran={62 * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
          </div>
        )}
        <svg width={konten.lebar} height={konten.tinggi} style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
          {sketsa ? (
            <GarisSketsa x1={xMulai} y1={sumbuY} x2={xAkhir} y2={sumbuY} warna={w.garis} tebal={4.5 * s} seed={`${scene.id}-sp`} progres={pGaris} />
          ) : (
            <line x1={xMulai} y1={sumbuY} x2={xAkhir} y2={sumbuY} stroke={w.garis} strokeWidth={5 * s} strokeLinecap="round" pathLength={1} strokeDasharray={pGaris >= 0.999 ? undefined : "2 2"} strokeDashoffset={pGaris >= 0.999 ? undefined : 2 * (1 - pGaris)} />
          )}
        </svg>
        {lm.titik.map((t, i) => {
          const cx = n === 1 ? konten.lebar / 2 : xMulai + i * jarakX;
          const atas = i % 2 === 0;
          const mulai = fKata(t.pada_kata);
          const sp = spring({ frame: frame - mulai, fps, config: { damping: 13 } });
          const pTulis = progresTulis(frame, mulai, 14);
          const warna = warnaNada(t.nada);
          const disorot = sorot?.target === t.id;
          const coretan = coretanTarget(scene, t.id, frame, fKata);
          const kartuTop = atas ? sumbuY - tinggiKartu - 36 * s : sumbuY + 36 * s;
          return (
            <React.Fragment key={t.id}>
              <div style={{ position: "absolute", left: cx - 18 * s, top: sumbuY - 18 * s, width: 36 * s, height: 36 * s, borderRadius: "50%", background: w.panel, border: `${5 * s}px solid ${warna}`, transform: `scale(${sp})` }} />
              <div
                style={{
                  position: "absolute",
                  left: Math.max(0, Math.min(konten.lebar - lebarKartu, cx - lebarKartu / 2)),
                  top: kartuTop,
                  width: lebarKartu,
                  height: tinggiKartu,
                  padding: `${18 * s}px ${20 * s}px`,
                  boxSizing: "border-box",
                  background: sketsa ? "transparent" : w.panel,
                  border: sketsa ? "none" : `${(disorot ? 4 : 2) * s}px solid ${disorot ? w.aksen : w.garis}`,
                  borderRadius: sketsa ? 0 : tema.sudut * 1.5 * s,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  gap: 8 * s,
                  opacity: sp,
                }}
              >
                {sketsa && <KotakSketsa lebar={lebarKartu} tinggi={tinggiKartu} warnaGaris={disorot ? w.aksen : warna} warnaIsi={`${w.panel}C8`} tebal={3 * s} sudut={tema.sudut * 1.3 * s} seed={`${scene.id}-lm-${t.id}`} progres={pTulis} arsir={disorot} />}
                <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 10 * s }}>
                  <span style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 20 * s, color: warna, fontWeight: 700 }}>{t.penanda}</span>
                  {t.gambar && <Gambar gambar={t.gambar} ukuran={32 * s} tema={tema} warna={warna} />}
                </div>
                <div style={{ position: "relative", zIndex: 1, fontFamily: fontJudul, fontWeight: 700, fontSize: 32 * korJudul * s, color: w.teks, lineHeight: 1.15 }}>{t.judul}</div>
                {t.detail && <div style={{ position: "relative", zIndex: 1, fontFamily: fontTeks, fontWeight: 700, fontSize: 24 * korTeks * s, color: w.teksRedup, lineHeight: 1.2 }}>{t.detail}</div>}
                {coretan && <CoretanSketsa jenis={coretan.aksi} lebar={lebarKartu} tinggi={tinggiKartu} warna={coretan.aksi === "coret" ? w.bahaya : w.aksen} tebal={4 * s} seed={`${scene.id}-lc-${t.id}`} progres={coretan.progres} />}
              </div>
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  // Portrait 9:16 vertikal
  const sumbuX = 68 * s;
  const gapBaris = 22 * s;
  const tinggiKartu = Math.min(220 * s, (areaTinggi - (n - 1) * gapBaris) / n);
  const lebarKartu = konten.lebar - sumbuX - 48 * s;
  const yPertama = areaTop + tinggiKartu / 2;
  const yTerakhir = areaTop + (n - 1) * (tinggiKartu + gapBaris) + tinggiKartu / 2;

  return (
    <div style={{ position: "absolute", left: konten.x, top: konten.y, width: konten.lebar, height: konten.tinggi }}>
      {headingTampil(scene) && (
        <div style={{ height: ruangHeading, display: "flex", alignItems: "center", justifyContent: "center", opacity: judulOp }}>
          <Heading teks={scene.heading} tema={tema} ukuran={68 * s} s={s} varian="kecil" lebarMaks={konten.lebar * 0.94} />
        </div>
      )}
      <svg width={konten.lebar} height={konten.tinggi} style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
        {sketsa ? (
          <GarisSketsa x1={sumbuX} y1={yPertama} x2={sumbuX} y2={yTerakhir} warna={w.garis} tebal={4.5 * s} seed={`${scene.id}-spv`} progres={pGaris} />
        ) : (
          <line x1={sumbuX} y1={yPertama} x2={sumbuX} y2={yTerakhir} stroke={w.garis} strokeWidth={5 * s} strokeLinecap="round" pathLength={1} strokeDasharray={pGaris >= 0.999 ? undefined : "2 2"} strokeDashoffset={pGaris >= 0.999 ? undefined : 2 * (1 - pGaris)} />
        )}
      </svg>
      {lm.titik.map((t, i) => {
        const y = areaTop + i * (tinggiKartu + gapBaris);
        const cy = y + tinggiKartu / 2;
        const mulai = fKata(t.pada_kata);
        const sp = spring({ frame: frame - mulai, fps, config: { damping: 13 } });
        const pTulis = progresTulis(frame, mulai, 14);
        const warna = warnaNada(t.nada);
        const disorot = sorot?.target === t.id;
        const coretan = coretanTarget(scene, t.id, frame, fKata);
        return (
          <React.Fragment key={t.id}>
            <div style={{ position: "absolute", left: sumbuX - 18 * s, top: cy - 18 * s, width: 36 * s, height: 36 * s, borderRadius: "50%", background: w.panel, border: `${5 * s}px solid ${warna}`, transform: `scale(${sp})` }} />
            <div
              style={{
                position: "absolute",
                left: sumbuX + 44 * s,
                top: y,
                width: lebarKartu,
                height: tinggiKartu,
                padding: `${18 * s}px ${24 * s}px`,
                boxSizing: "border-box",
                background: sketsa ? "transparent" : w.panel,
                border: sketsa ? "none" : `${(disorot ? 4 : 2) * s}px solid ${disorot ? w.aksen : w.garis}`,
                borderRadius: sketsa ? 0 : tema.sudut * 1.6 * s,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: 6 * s,
                opacity: sp,
              }}
            >
              {sketsa && <KotakSketsa lebar={lebarKartu} tinggi={tinggiKartu} warnaGaris={disorot ? w.aksen : warna} warnaIsi={`${w.panel}CC`} tebal={3 * s} sudut={tema.sudut * 1.3 * s} seed={`${scene.id}-lv-${t.id}`} progres={pTulis} arsir={disorot} />}
              <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 12 * s }}>
                <span style={{ fontFamily: keluargaFont(tema.font.kode), fontSize: 22 * s, color: warna, fontWeight: 700 }}>{t.penanda}</span>
                {t.gambar && <Gambar gambar={t.gambar} ukuran={34 * s} tema={tema} warna={warna} />}
              </div>
              <div style={{ position: "relative", zIndex: 1, fontFamily: fontJudul, fontWeight: 700, fontSize: 38 * korJudul * s, color: w.teks, lineHeight: 1.12 }}>{t.judul}</div>
              {t.detail && <div style={{ position: "relative", zIndex: 1, fontFamily: fontTeks, fontWeight: 700, fontSize: 28 * korTeks * s, color: w.teksRedup, lineHeight: 1.2 }}>{t.detail}</div>}
              {coretan && <CoretanSketsa jenis={coretan.aksi} lebar={lebarKartu} tinggi={tinggiKartu} warna={coretan.aksi === "coret" ? w.bahaya : w.aksen} tebal={4.5 * s} seed={`${scene.id}-lcv-${t.id}`} progres={coretan.progres} />}
              {disorot && sketsa && <CatatanTulis teks="sorot" warna={w.aksen} s={s} gaya={{ position: "absolute", top: -28 * s, right: 0 }} />}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

