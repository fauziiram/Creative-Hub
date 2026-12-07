import React, { useMemo } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  bingkaiKe,
  GERAK,
  lintasKamera,
  modeSketsa,
  msKeFrame,
  tataKanvas,
  TEMA,
  type BlokScene,
  type Kotak,
  type Scene,
  type TitikKamera,
  type VideoProps,
  type WaktuScene,
  headingTampil,
} from "@creative-hub/core";
import { EdgeDiagram, NodeDiagram } from "../components/DiagramUnsur";
import { Heading } from "../components/Heading";
import { coretanTarget, frameMunculkan, sorotAktif } from "../lib/adegan";
import { gayaBingkai, maskerHeading, titikKetukan } from "../lib/fokus";
import type { TataLetak } from "../lib/tata-letak";

type BlokKanvas = Extract<BlokScene, { jenis: "kanvas" }>;

/** Lama kamera menyusuri kanvas ke bagian berikutnya (detik). */
const DETIK_SUSUR = 0.8;

/**
 * Kanvas bersambung: beberapa scene diagram yang membahas sistem yang sama
 * digambar sebagai SATU gambar yang tumbuh. Node lama tetap di tempatnya,
 * node baru ditambahkan, dan kamera menyusuri kanvas:
 * - shot lebar: seluruh gambar sejauh ini,
 * - shot sedang: komponen scene ini,
 * - shot dekat: komponen yang baru ditambahkan.
 * Sorot, lingkari, dan coret mendekatkan kamera ke elemennya. Coretan dari
 * scene sebelumnya tetap tertinggal di papan.
 */
export const KanvasScene: React.FC<{
  blok: BlokKanvas;
  waktu: WaktuScene[];
  props: VideoProps;
  tata: TataLetak;
}> = ({ blok, waktu, props, tata }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tema = TEMA[props.bible.tema];
  const gerak = GERAK[props.bible.tema];
  const sketsa = modeSketsa(tema);
  const { s, konten } = tata;
  const lanskap = konten.lebar > konten.tinggi;
  const kata = props.transkrip.kata;

  const awal = waktu[0].mulai_frame;
  const offset = waktu.map((w) => w.mulai_frame - awal);
  let kini = 0;
  offset.forEach((o, j) => frame >= o && (kini = j));
  const fKata = (i: number) => msKeFrame(kata[i].mulai_ms, fps) - awal;

  // Ruang heading dipesan bila ada scene di blok ini yang menampilkan heading.
  const adaHeading = blok.scene.some((x) =>
    headingTampil(props.scenes[x.indeks]),
  );
  const ruangHeading = adaHeading ? 200 * s : 40 * s;
  const area: Kotak = {
    x: 0,
    y: ruangHeading,
    lebar: konten.lebar,
    tinggi: konten.tinggi - ruangHeading,
  };
  const cx = area.x + area.lebar / 2;
  const cy = area.y + area.tinggi / 2;
  const tk = useMemo(
    () => tataKanvas(blok.gabungan, { lanskap, s }),
    [blok.gabungan, lanskap, s],
  );
  const layar = (id: string) => {
    const p = tk.posisi.get(id);
    return p ? { x: cx + p.x, y: cy + p.y } : null;
  };
  const batasLayar = (ids: Iterable<string>, tepi = 0): Kotak | null => {
    const b = tk.batas(ids, tepi);
    return b ? { ...b, x: b.x + cx, y: b.y + cy } : null;
  };
  const rectTarget = (t: string) => batasLayar(t.split("->"));

  const idScene = blok.scene.map(
    (x) => new Set(x.diagram.node.map((n) => n.id)),
  );
  const sampai = idScene.map(
    (_, j) => new Set(idScene.slice(0, j + 1).flatMap((x) => [...x])),
  );
  // Scene pseudo dengan ketukan yang sudah diselaraskan (untuk pembantu adegan).
  const sebagaiScene = (ketukan: Scene["ketukan"]) => ({ ketukan }) as Scene;

  // Waktu muncul node dan edge, dalam frame lokal kanvas.
  const munculNode = new Map<string, number>();
  const munculEdge = new Map<string, number>();
  blok.scene.forEach((x, j) => {
    const sc = sebagaiScene(x.ketukan);
    x.nodeBaru.forEach((id, k) =>
      munculNode.set(
        id,
        frameMunculkan(sc, id, fKata) ?? offset[j] + 6 + k * 8,
      ),
    );
    for (const kunci of x.edgeBaru) {
      const [dari, ke] = kunci.split("->");
      const cadangan =
        Math.max(
          offset[j],
          munculNode.get(dari) ?? 0,
          munculNode.get(ke) ?? 0,
        ) + 6;
      munculEdge.set(kunci, frameMunculkan(sc, kunci, fKata) ?? cadangan);
    }
  });

  // Lintasan kamera: bingkai per scene sesuai shot, ditambah fokus dari ketukan.
  const titik: TitikKamera[] = blok.scene.flatMap((x, j) => {
    const shot = props.scenes[x.indeks].shot;
    const ids =
      shot === "lebar"
        ? sampai[j]
        : shot === "dekat" && x.nodeBaru.length
          ? x.nodeBaru
          : idScene[j];
    const r = batasLayar(ids, 30 * s) ?? area;
    // Kanvas dibatasi MAKS_NODE_KANVAS node per halaman (maks 3 sejajar),
    // jadi shot lebar tidak perlu mengecil di bawah 0,75: teks tetap terbaca
    // di HP; node scene lain di tepi boleh terpotong.
    const dasar = bingkaiKe(r, area, {
      isi: 0.9,
      min: 0.75,
      maks:
        shot === "dekat"
          ? Math.max(gerak.fokus, 1.35)
          : shot === "lebar"
            ? 1.15
            : 1.3,
    });
    return titikKetukan({
      ketukan: x.ketukan,
      fKata,
      area,
      rect: rectTarget,
      fokus: gerak.fokus,
      dasar,
      mulai: offset[j],
      // Shot lebar memperlihatkan gambar utuh: ketukan tetap terlihat tanpa zoom.
      bingkai: (rect) =>
        shot === "lebar"
          ? dasar
          : bingkaiKe(rect, area, {
              isi: 0.55,
              min: dasar.skala,
              maks: Math.max(dasar.skala, gerak.fokus),
            }),
    });
  });
  const kamera = lintasKamera(titik, frame, fps * DETIK_SUSUR);

  // Node yang tidak dibahas scene ini diredupkan (berpindah halus di awal scene).
  const REDUP = sketsa ? 0.5 : 0.4;
  const tujuan = (id: string, j: number) =>
    j < 0 || idScene[j].has(id) ? 1 : REDUP;
  const pindah = interpolate(frame, [offset[kini], offset[kini] + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const redup = (id: string) =>
    kini === 0
      ? tujuan(id, 0)
      : tujuan(id, kini - 1) +
        (tujuan(id, kini) - tujuan(id, kini - 1)) * pindah;

  const sorot = sorotAktif(
    sebagaiScene(blok.scene[kini].ketukan),
    frame,
    fKata,
  );
  // Di papan/sketsa coretan dan lingkaran scene sebelumnya tetap tertinggal (kapur
  // tidak dihapus); di gaya lain tanda hanya berlaku di scene-nya.
  const jejak = sebagaiScene(
    sketsa
      ? blok.scene.slice(0, kini + 1).flatMap((x) => x.ketukan)
      : blok.scene[kini].ketukan,
  );
  const adaGambar = blok.gabungan.node.some((n) => n.gambar);
  const scene = props.scenes[blok.scene[kini].indeks];
  const judul = spring({
    frame: frame - offset[kini],
    fps,
    config: { damping: 13 },
  });

  return (
    <div
      style={{
        position: "absolute",
        left: konten.x,
        top: konten.y,
        width: konten.lebar,
        height: konten.tinggi,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          ...maskerHeading(ruangHeading),
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            ...gayaBingkai(kamera, area),
          }}
        >
          <svg
            width={konten.lebar}
            height={konten.tinggi}
            style={{ position: "absolute", inset: 0, overflow: "visible" }}
          >
            {blok.gabungan.edge.map((e) => {
              const a = layar(e.dari);
              const b = layar(e.ke);
              const kunci = `${e.dari}->${e.ke}`;
              const mulai = munculEdge.get(kunci);
              if (!a || !b || mulai === undefined) return null;
              return (
                <EdgeDiagram
                  key={kunci}
                  a={a}
                  b={b}
                  lebarKotak={tk.kotak.lebar}
                  tinggiKotak={tk.kotak.tinggi}
                  frame={frame}
                  mulai={mulai}
                  tema={tema}
                  s={s}
                  lanskap={lanskap}
                  label={e.label}
                  menyala={sorot?.target === kunci}
                  coretan={coretanTarget(jejak, kunci, frame, fKata)}
                  seed={`kanvas-${e.dari}-${e.ke}`}
                  lebarLabelMaks={tk.kotak.lebar * 1.1}
                  redup={Math.min(redup(e.dari), redup(e.ke))}
                />
              );
            })}
          </svg>
          {blok.gabungan.node.map((n) => {
            const pos = layar(n.id);
            const mulai = munculNode.get(n.id);
            if (!pos || mulai === undefined) return null;
            return (
              <NodeDiagram
                key={n.id}
                node={n}
                pos={pos}
                lebarKotak={tk.kotak.lebar}
                tinggiKotak={tk.kotak.tinggi}
                frame={frame}
                fps={fps}
                frameAwal={mulai}
                tema={tema}
                s={s}
                disorot={sorot?.target === n.id}
                coretan={coretanTarget(jejak, n.id, frame, fKata)}
                seed={`kanvas-${n.id}`}
                adaGambar={adaGambar}
                redup={redup(n.id)}
              />
            );
          })}
        </div>
      </div>

      {/* Heading tetap di layar (tidak ikut kamera), berganti per scene. */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: ruangHeading,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          opacity: judul,
          transform: `translateY(${interpolate(judul, [0, 1], [-16 * s, 0])}px)`,
        }}
      >
        <Heading
          key={scene.id}
          teks={headingTampil(scene) ? scene.heading : ""}
          tema={tema}
          ukuran={(lanskap ? 64 : 72) * s}
          s={s}
          varian="kecil"
          lebarMaks={konten.lebar * 0.94}
        />
      </div>
    </div>
  );
};
