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
import { GaleriKarakter } from "./GaleriKarakter";
import { LembarTema } from "./LembarTema";
import { VideoPropsSchema } from "@creative-hub/core";
import { TEMA_IDS } from "@creative-hub/core";
import { hitungMetadata, Video } from "./Video";

// Data contoh dengan waktu kata tiruan. Di tahap suara, data ini datang dari pipeline.
const ginjal = VideoPropsSchema.parse(contohGinjal);
const redis = VideoPropsSchema.parse(contohRedis);
const pesan = VideoPropsSchema.parse(contohPesan);
const nullish = VideoPropsSchema.parse(contohNullish);
const papanTulis = VideoPropsSchema.parse(contohPapanTulis);
const kanvas = VideoPropsSchema.parse(contohKanvas);
const kanvasPapan = VideoPropsSchema.parse(contohKanvasPapan);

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
      <Folder name="Aset">
        <Composition id="Galeri-Karakter" component={GaleriKarakter} width={1920} height={1080} fps={30} durationInFrames={120} />
        {TEMA_IDS.map((t) => (
          <Composition key={t} id={`Tema-${t}`} component={LembarTema} defaultProps={{ tema: t }} width={1920} height={1080} fps={30} durationInFrames={90} />
        ))}
      </Folder>
    </>
  );
};
