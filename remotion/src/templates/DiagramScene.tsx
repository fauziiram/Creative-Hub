import React from "react";
import { spring } from "remotion";
import {
  GERAK,
  gabungKotak,
  hitungTingkat,
  type Kotak,
  headingTampil,
} from "@creative-hub/core";
import { EdgeDiagram, NodeDiagram } from "../components/DiagramUnsur";
import { Heading } from "../components/Heading";
import {
  coretanTarget,
  frameMunculkan,
  sorotAktif,
  useAdegan,
} from "../lib/adegan";
import { gayaBingkai, kameraKetukan, maskerHeading } from "../lib/fokus";
import type { TemplateProps } from "./types";

/**
 * Diagram: kotak dan panah yang muncul sesuai narasi. Node disusun per tingkat
 * (dari node tanpa panah masuk): mendatar di 16:9, menurun di 9:16.
 * Ketukan "munculkan" bisa menargetkan id node atau "dari->ke"; sorot,
 * lingkari, dan coret membuat kamera mendekat ke target itu.
 * Di gaya kanvas, diagram berturut-turut dirender KanvasScene.
 */
export const DiagramScene: React.FC<TemplateProps> = ({
  scene,
  waktu,
  bible,
  tema,
  kata,
  tata,
}) => {
  const { frame, fps, fKata } = useAdegan(waktu, kata);
  const d = scene.diagram;
  if (!d) return null;
  const { s, konten } = tata;
  const lanskap = konten.lebar > konten.tinggi;

  const ruangHeading = headingTampil(scene) ? 200 * s : 40 * s;
  const area = {
    x: 0,
    y: ruangHeading,
    lebar: konten.lebar,
    tinggi: konten.tinggi - ruangHeading,
  };
  const tingkat = hitungTingkat(d);
  const jumlahTingkat = Math.max(...tingkat.values()) + 1;
  const perTingkat = Array.from({ length: jumlahTingkat }, (_, t) =>
    d.node.filter((n) => tingkat.get(n.id) === t),
  );
  const maksSejajar = Math.max(...perTingkat.map((x) => x.length));

  // Ukuran sel: sumbu utama = arah tingkat, sumbu silang = node dalam satu tingkat.
  const utama = lanskap ? area.lebar : area.tinggi;
  const silang = lanskap ? area.tinggi : area.lebar;
  const selUtama = utama / jumlahTingkat;
  const selSilang = silang / maksSejajar;
  // Di layar tegak kotak boleh lebih besar supaya diagram mengisi layar dan
  // labelnya terbaca di HP.
  const lebarKotak = Math.min(
    lanskap ? selUtama * 0.6 : selSilang * 0.82,
    (lanskap ? 340 : 460) * s,
  );
  const tinggiKotak = Math.min(
    lanskap ? selSilang * 0.62 : selUtama * 0.5,
    (lanskap ? 150 : 180) * s,
  );
  const adaGambar = d.node.some((n) => n.gambar);

  const posisi = new Map<string, { x: number; y: number }>();
  perTingkat.forEach((daftar, t) => {
    daftar.forEach((n, i) => {
      const u = selUtama * (t + 0.5);
      const c =
        (silang - daftar.length * selSilang) / 2 + selSilang * (i + 0.5);
      posisi.set(
        n.id,
        lanskap
          ? { x: area.x + u, y: area.y + c }
          : { x: area.x + c, y: area.y + u },
      );
    });
  });

  const kotakNode = (id: string): Kotak | null => {
    const p = posisi.get(id);
    return p
      ? {
          x: p.x - lebarKotak / 2,
          y: p.y - tinggiKotak / 2 - 40 * s,
          lebar: lebarKotak,
          tinggi: tinggiKotak + 40 * s,
        }
      : null;
  };
  const rectTarget = (t: string) =>
    t.includes("->")
      ? gabungKotak(t.split("->").flatMap((id) => kotakNode(id) ?? []))
      : kotakNode(t);
  const kamera = kameraKetukan(frame, fps, {
    ketukan: scene.ketukan,
    fKata,
    area,
    rect: rectTarget,
    fokus: GERAK[bible.tema].fokus,
  });

  const muncul = (id: string, cadangan: number) =>
    frameMunculkan(scene, id, fKata) ?? cadangan;
  const munculNode = new Map(
    d.node.map((n) => [n.id, muncul(n.id, 6 + (tingkat.get(n.id) ?? 0) * 8)]),
  );
  const sorot = sorotAktif(scene, frame, fKata);
  const judul = spring({ frame, fps, config: { damping: 13 } });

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
          top: 0,
          left: 0,
          right: 0,
          height: ruangHeading,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          opacity: judul,
        }}
      >
        <Heading
          teks={headingTampil(scene) ? scene.heading : ""}
          tema={tema}
          ukuran={(lanskap ? 64 : 72) * s}
          s={s}
          varian="kecil"
          lebarMaks={konten.lebar * 0.94}
        />
      </div>

      <div
        style={{
          position: "absolute",
          inset: 0,
          ...(kamera.skala > 1.001 ? maskerHeading(ruangHeading) : {}),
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
            {d.edge.map((e, i) => {
              const a = posisi.get(e.dari);
              const b = posisi.get(e.ke);
              if (!a || !b) return null;
              const kunci = `${e.dari}->${e.ke}`;
              return (
                <EdgeDiagram
                  key={i}
                  a={a}
                  b={b}
                  lebarKotak={lebarKotak}
                  tinggiKotak={tinggiKotak}
                  frame={frame}
                  mulai={muncul(
                    kunci,
                    Math.max(
                      munculNode.get(e.dari) ?? 0,
                      munculNode.get(e.ke) ?? 0,
                    ) + 6,
                  )}
                  tema={tema}
                  s={s}
                  lanskap={lanskap}
                  label={e.label}
                  menyala={sorot?.target === kunci}
                  coretan={coretanTarget(scene, kunci, frame, fKata)}
                  seed={`${scene.id}-${e.dari}-${e.ke}`}
                  lebarLabelMaks={konten.lebar * 0.4}
                />
              );
            })}
          </svg>

          {d.node.map((n) => {
            const pos = posisi.get(n.id);
            if (!pos) return null;
            return (
              <NodeDiagram
                key={n.id}
                node={n}
                pos={pos}
                lebarKotak={lebarKotak}
                tinggiKotak={tinggiKotak}
                frame={frame}
                fps={fps}
                frameAwal={munculNode.get(n.id) ?? 0}
                tema={tema}
                s={s}
                disorot={sorot?.target === n.id}
                coretan={coretanTarget(scene, n.id, frame, fKata)}
                seed={`${scene.id}-${n.id}`}
                adaGambar={adaGambar}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
