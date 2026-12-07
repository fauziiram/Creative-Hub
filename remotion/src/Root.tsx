import "./fonts";
import React from "react";
import { Composition, Folder } from "remotion";
import contohGinjal from "./data/contoh-ginjal.json";
import contohRedis from "./data/contoh-redis.json";
import contohPesan from "./data/contoh-pesan.json";
import contohNullish from "./data/contoh-nullish.json";
import contohPapanTulis from "./data/contoh-papan-tulis.json";
import contohKanvas from "./data/contoh-kanvas.json";
import contohKanvasPapan from "./data/contoh-kanvas-papan.json";
import contohData from "./data/contoh-data.json";
import contohInteraktif from "./data/contoh-interaktif.json";
import contohEditorial from "./data/contoh-editorial.json";
import { LembarTema } from "./LembarTema";
import { VideoPropsSchema } from "@creative-hub/core";
import { TEMA_IDS } from "@creative-hub/core";
import { hitungMetadata, Video } from "./Video";
import { hitungMetadataSampul, Sampul } from "./Sampul";
import type { SampulProps } from "@creative-hub/core";

// Data contoh dengan waktu kata tiruan. Di tahap suara, data ini datang dari pipeline.
const ginjal = VideoPropsSchema.parse(contohGinjal);
const redis = VideoPropsSchema.parse(contohRedis);
const pesan = VideoPropsSchema.parse(contohPesan);
const nullish = VideoPropsSchema.parse(contohNullish);
const papanTulis = VideoPropsSchema.parse(contohPapanTulis);
const kanvas = VideoPropsSchema.parse(contohKanvas);
const kanvasPapan = VideoPropsSchema.parse(contohKanvasPapan);
const dataVisual = VideoPropsSchema.parse(contohData);
const interaktif = VideoPropsSchema.parse(contohInteraktif);
const editorial = VideoPropsSchema.parse(contohEditorial);

// Contoh sampul (thumbnail desain) untuk meninjau gaya per tema.
const CONTOH_SAMPUL: { id: string; props: SampulProps }[] = [
  { id: "Sampul-Kanvas", props: { video: kanvas, desain: { teks: "1 juta klik, 1 detik", sorot: "1 juta", label: "system design", visual: { jenis: "scene", scene: "s6" }, tata: "teks-kiri" } } },
  { id: "Sampul-Redis", props: { video: redis, desain: { teks: "Kenapa Redis secepat ini?", sorot: "secepat", visual: { jenis: "ikon", ikon: ["cache"], relasi: "tunggal" }, tata: "teks-kiri" } } },
  { id: "Sampul-Nullish", props: { video: nullish, desain: { teks: "?? bukan ||", sorot: "??", visual: { jenis: "ikon", ikon: ["kode", "bug"], relasi: "lawan" }, tata: "teks-kanan" } } },
  { id: "Sampul-Papan", props: { video: kanvasPapan, desain: { teks: "Server tumbang? Pasang antrean", sorot: "antrean", visual: { jenis: "ikon", ikon: ["pengguna", "antrean", "server"], relasi: "alur" }, tata: "teks-kiri" } } },
  { id: "Sampul-Ginjal", props: { video: ginjal, desain: { teks: "Minum air saat haus? Salah", sorot: "Salah", label: "kesehatan", visual: { jenis: "scene", scene: "s1" }, tata: "teks-kiri" } } },
];

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Video">
        <Composition
          id="Video-9x16"
          component={Video}
          defaultProps={ginjal}
          calculateMetadata={hitungMetadata}
          // Nilai awal; ukuran, fps, dan durasi sebenarnya dihitung dari data.
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-16x9"
          component={Video}
          defaultProps={redis}
          calculateMetadata={hitungMetadata}
          width={1920}
          height={1080}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-9x16-Pesan"
          component={Video}
          defaultProps={pesan}
          calculateMetadata={hitungMetadata}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-9x16-Nullish"
          component={Video}
          defaultProps={nullish}
          calculateMetadata={hitungMetadata}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-9x16-PapanTulis"
          component={Video}
          defaultProps={papanTulis}
          calculateMetadata={hitungMetadata}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-9x16-Data"
          component={Video}
          defaultProps={dataVisual}
          calculateMetadata={hitungMetadata}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-9x16-Interaktif"
          component={Video}
          defaultProps={interaktif}
          calculateMetadata={hitungMetadata}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-9x16-Editorial"
          component={Video}
          defaultProps={editorial}
          calculateMetadata={hitungMetadata}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-16x9-Kanvas"
          component={Video}
          defaultProps={kanvas}
          calculateMetadata={hitungMetadata}
          width={1920}
          height={1080}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-9x16-KanvasPapan"
          component={Video}
          defaultProps={kanvasPapan}
          calculateMetadata={hitungMetadata}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={300}
        />
        <Composition
          id="Video-9x16-SafeZone"
          component={Video}
          defaultProps={{ ...ginjal, debug_safezone: true }}
          calculateMetadata={hitungMetadata}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={300}
        />
      </Folder>
      <Folder name="Sampul">
        {/* Dipakai pipeline thumbnail: hub thumbnail --desain dan Studio. */}
        <Composition id="Sampul" component={Sampul} defaultProps={CONTOH_SAMPUL[0].props} calculateMetadata={hitungMetadataSampul} width={1920} height={1080} fps={30} durationInFrames={1} />
        {CONTOH_SAMPUL.map((c) => (
          <Composition key={c.id} id={c.id} component={Sampul} defaultProps={c.props} calculateMetadata={hitungMetadataSampul} width={1920} height={1080} fps={30} durationInFrames={1} />
        ))}
      </Folder>
      <Folder name="Aset">
        {TEMA_IDS.map((t) => (
          <Composition key={t} id={`Tema-${t}`} component={LembarTema} defaultProps={{ tema: t }} width={1920} height={1080} fps={30} durationInFrames={90} />
        ))}
      </Folder>
    </>
  );
};
