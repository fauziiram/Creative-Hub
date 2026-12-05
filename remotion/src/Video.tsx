import React, { useMemo } from "react";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Html5Audio,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useAudioData } from "@remotion/media-utils";
import { ATURAN } from "@creative-hub/core";
import { RASIO } from "@creative-hub/core";
import { Caption } from "./components/Caption";
import { Latar } from "./components/Latar";
import { SafeZoneOverlay } from "./components/SafeZoneOverlay";
import { LipsyncContext } from "./lib/lipsync";
import { useTataLetak } from "./lib/tata-letak";
import { hitungWaktuScene, jendelaNarasi, msKeFrame, totalMs, volumeMusikPadaMs, type WaktuScene } from "@creative-hub/core";
import { VideoPropsSchema, type VideoProps } from "@creative-hub/core";
import { formatHasil, periksaVideo } from "@creative-hub/core";
import { TEMPLATE } from "./templates";
import { TEMA } from "@creative-hub/core";

/**
 * Data dari Studio, CLI, atau pipeline divalidasi dulu. Aturan kaku yang gagal
 * menghentikan render dengan pesan yang menyebut scene dan aturannya.
 */
export const hitungMetadata: CalculateMetadataFunction<VideoProps> = ({ props }) => {
  const hasilParse = VideoPropsSchema.safeParse(props);
  if (!hasilParse.success) {
    throw new Error(`Data video tidak sesuai skema:\n${hasilParse.error.message}`);
  }
  const data = hasilParse.data;
  const rasio = RASIO[data.rasio];
  const hasil = periksaVideo(data, rasio.fps);
  const gagal = hasil.filter((h) => h.jenis === "kaku");
  if (gagal.length > 0) {
    throw new Error(`Pemeriksaan kualitas gagal (${gagal.length} aturan kaku):\n${formatHasil(gagal)}`);
  }
  const saran = hasil.filter((h) => h.jenis === "saran");
  if (saran.length > 0) console.warn(`Saran pemeriksaan kualitas:\n${formatHasil(saran)}`);

  const durasiMs = totalMs(data.transkrip);
  if (durasiMs / 1000 > rasio.batas_durasi_detik) {
    throw new Error(`Durasi ${(durasiMs / 1000).toFixed(1)} detik melebihi batas platform ${rasio.batas_durasi_detik} detik`);
  }

  return {
    durationInFrames: msKeFrame(durasiMs, rasio.fps),
    fps: rasio.fps,
    width: rasio.width,
    height: rasio.height,
    props: data,
  };
};

/**
 * Isi scene. Sequence-nya diperpanjang sepanjang transisi sehingga scene lama
 * memudar keluar bersamaan dengan scene baru memudar masuk (crossfade), tanpa
 * layar kosong di antaranya.
 */
const IsiScene: React.FC<{ waktu: WaktuScene; props: VideoProps; pertama: boolean; terakhir: boolean }> = ({ waktu, props, pertama, terakhir }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tata = useTataLetak(props.rasio);
  const Template = TEMPLATE[waktu.scene.template];
  const fade = msKeFrame(ATURAN.scene.transisi_ms, fps);
  const masuk = pertama ? 1 : interpolate(frame, [0, fade], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const keluar = terakhir ? 1 : interpolate(frame, [waktu.durasi_frame, waktu.durasi_frame + fade], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const opacity = Math.min(masuk, keluar);
  return (
    <AbsoluteFill style={{ opacity }}>
      <Template scene={waktu.scene} waktu={waktu} bible={props.bible} tema={TEMA[props.bible.tema]} kata={props.transkrip.kata} tata={tata} />
    </AbsoluteFill>
  );
};

/** Latar scene, ditumpuk dengan crossfade ke latar scene berikutnya. */
const LatarScene: React.FC<{ waktu: WaktuScene; props: VideoProps; pertama: boolean }> = ({ waktu, props, pertama }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fade = msKeFrame(ATURAN.scene.transisi_ms, fps);
  const tema = TEMA[props.bible.tema];
  const opacity = pertama ? 1 : interpolate(frame, [0, fade], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity }}>
      <Latar latar={waktu.scene.latar ?? tema.latar} tema={tema} mulaiFrame={waktu.mulai_frame} />
    </AbsoluteFill>
  );
};

const IntiVideo: React.FC<VideoProps & { audioData: ReturnType<typeof useAudioData> }> = ({ audioData, ...props }) => {
  const { fps } = useVideoConfig();
  const tata = useTataLetak(props.rasio);
  const { transkrip, scenes, musik } = props;

  const waktu = useMemo(() => hitungWaktuScene(scenes, transkrip, fps), [scenes, transkrip, fps]);
  const awalScene = useMemo(() => new Set(waktu.map((w) => w.kata_mulai)), [waktu]);
  const durasiTotalMs = totalMs(transkrip);
  const jendelaMusik = useMemo(() => (musik ? jendelaNarasi(transkrip.kata) : []), [musik, transkrip.kata]);
  const fade = msKeFrame(ATURAN.scene.transisi_ms, fps);

  return (
    <LipsyncContext.Provider value={{ kata: transkrip.kata, audioData }}>
      <AbsoluteFill style={{ backgroundColor: TEMA[props.bible.tema].warna.latar[0] }}>
        {waktu.map((w, i) => (
          <Sequence
            key={`latar-${w.scene.id}`}
            from={w.mulai_frame}
            durationInFrames={w.durasi_frame + (i < waktu.length - 1 ? fade : 0)}
            name={`Latar ${w.scene.id}`}
          >
            <LatarScene waktu={w} props={props} pertama={i === 0} />
          </Sequence>
        ))}

        {waktu.map((w, i) => (
          <Sequence
            key={w.scene.id}
            from={w.mulai_frame}
            durationInFrames={w.durasi_frame + (i < waktu.length - 1 ? fade : 0)}
            premountFor={fps}
            name={`${w.scene.id} · ${w.scene.template}`}
          >
            <IsiScene waktu={w} props={props} pertama={i === 0} terakhir={i === waktu.length - 1} />
          </Sequence>
        ))}

        {!props.tanpa_caption && (
          <Caption
            kata={transkrip.kata}
            awalScene={awalScene}
            akhirMs={totalMs(transkrip)}
            tema={TEMA[props.bible.tema]}
            tata={tata}
          />
        )}

        {transkrip.audio.berkas && <Html5Audio src={staticFile(transkrip.audio.berkas)} />}
        {musik && (
          <Html5Audio
            src={staticFile(musik.berkas)}
            loop
            loopVolumeCurveBehavior="extend"
            volume={(f) =>
              volumeMusikPadaMs((f / fps) * 1000, {
                jendela: jendelaMusik,
                durasi_ms: durasiTotalMs,
                volume_db: musik.volume_db,
                ducking_db: musik.ducking_db,
              })
            }
          />
        )}
        {props.debug_safezone && <SafeZoneOverlay tata={tata} />}
      </AbsoluteFill>
    </LipsyncContext.Provider>
  );
};

const VideoDenganAudio: React.FC<VideoProps & { berkas: string }> = ({ berkas, ...props }) => {
  const audioData = useAudioData(staticFile(berkas));
  return <IntiVideo {...props} audioData={audioData} />;
};

export const Video: React.FC<VideoProps> = (props) => {
  const berkas = props.transkrip.audio.berkas;
  if (berkas) return <VideoDenganAudio {...props} berkas={berkas} />;
  return <IntiVideo {...props} audioData={null} />;
};
