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
import { RASIO } from "@creative-hub/core";
import { Caption } from "./components/Caption";
import { Latar } from "./components/Latar";
import { GayaIkonContext } from "./ikon";
import { SafeZoneOverlay } from "./components/SafeZoneOverlay";
import { useTataLetak } from "./lib/tata-letak";
import { hitungWaktuScene, jendelaNarasi, msKeFrame, totalMs, volumeMusikPadaMs, type WaktuScene } from "@creative-hub/core";
import { VideoPropsSchema, type VideoProps } from "@creative-hub/core";
import { formatHasil, periksaVideo } from "@creative-hub/core";
import { TEMPLATE } from "./templates";
import { adaCaption, GERAK, gayaTransisi, kameraPada, rangkaiKanvas, TEMA, transisiAktif, type BlokScene, type EfekKameraId, type ShotId } from "@creative-hub/core";
import { KanvasScene } from "./templates/KanvasScene";

type TransisiAktif = ReturnType<typeof transisiAktif>;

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
 * Lapisan isi sebuah blok (satu scene, atau satu kanvas bersambung). Sequence-nya
 * diperpanjang sepanjang transisi sehingga blok lama dan blok baru tumpang
 * tindih; jenis transisi dan gerak kamera mengikuti bahasa gerak tema
 * (core/src/tema/gerak.ts). Kanvas mengatur zoom sendiri, jadi di sana kamera
 * gaya hanya menyumbang drift, goyang, dan getar.
 */
const LapisanIsi: React.FC<{
  durasi: number;
  seed: string;
  shot?: ShotId;
  efek?: EfekKameraId;
  hook: boolean;
  kameraPenuh: boolean;
  props: VideoProps;
  pertama: boolean;
  terakhir: boolean;
  transisiMasuk: TransisiAktif;
  transisiKeluar: TransisiAktif;
  children: React.ReactNode;
}> = ({ durasi, seed, shot, efek, hook, kameraPenuh, props, pertama, terakhir, transisiMasuk, transisiKeluar, children }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tata = useTataLetak(props.rasio);
  const fadeMasuk = msKeFrame(transisiMasuk.ms, fps);
  const fadeKeluar = msKeFrame(transisiKeluar.ms, fps);
  const ukuran = { width, height, s: tata.s, frame };

  // Blok baru berada di atas blok lama, jadi efek masuk dipakai untuk blok ini
  // dan efek keluar dipakai saat blok berikutnya sedang masuk.
  const gaya =
    !pertama && fadeMasuk > 0 && frame < fadeMasuk
      ? gayaTransisi(transisiMasuk.jenis, "masuk", frame / fadeMasuk, ukuran)
      : !terakhir && fadeKeluar > 0 && frame >= durasi
        ? gayaTransisi(transisiKeluar.jenis, "keluar", (frame - durasi) / fadeKeluar, ukuran)
        : {};

  const kamera = kameraPada({ gerak: GERAK[props.bible.tema], shot, efek, hook, frame, durasi: durasi + fadeKeluar, fps, s: tata.s, seed });
  const skala = kameraPenuh ? kamera.skala : 1;
  const pusatX = tata.konten.x + tata.konten.lebar / 2;
  const pusatY = tata.konten.y + tata.konten.tinggi / 2;

  return (
    <AbsoluteFill style={gaya}>
      <AbsoluteFill
        style={{
          transformOrigin: `${pusatX}px ${pusatY}px`,
          transform: `translate(${kamera.x}px, ${kamera.y}px) scale(${skala}) rotate(${kamera.rotasi}deg)`,
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Isi satu scene dengan template-nya. */
const IsiScene: React.FC<{ waktu: WaktuScene; props: VideoProps }> = ({ waktu, props }) => {
  const tata = useTataLetak(props.rasio);
  const Template = TEMPLATE[waktu.scene.template];
  return <Template scene={waktu.scene} waktu={waktu} bible={props.bible} tema={TEMA[props.bible.tema]} kata={props.transkrip.kata} tata={tata} />;
};

/** Kanvas bersambung: tata letak perlu ukuran layar, jadi dibungkus di sini. */
const IsiKanvas: React.FC<{ blok: Extract<BlokScene, { jenis: "kanvas" }>; waktu: WaktuScene[]; props: VideoProps }> = ({ blok, waktu, props }) => {
  const tata = useTataLetak(props.rasio);
  return <KanvasScene blok={blok} waktu={waktu} props={props} tata={tata} />;
};

/**
 * Latar scene, ditumpuk dengan crossfade ke latar scene berikutnya. Latar ikut
 * kamera dengan porsi kecil (paralaks) supaya ada kedalaman.
 */
const LatarScene: React.FC<{ waktu: WaktuScene; props: VideoProps; pertama: boolean; transisi: TransisiAktif }> = ({ waktu, props, pertama, transisi }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const s = Math.min(width, height) / 1080;
  // Latar selalu disilang (minimal beberapa frame) supaya perpindahan warna/jenis latar tidak meloncat.
  const fade = Math.max(msKeFrame(transisi.ms, fps), 3);
  const tema = TEMA[props.bible.tema];
  const opacity = pertama ? 1 : interpolate(frame, [0, fade], [0, 1], { extrapolateRight: "clamp" });
  const kamera = kameraPada({
    gerak: GERAK[props.bible.tema],
    shot: waktu.scene.shot,
    efek: waktu.scene.efek,
    hook: false,
    frame,
    durasi: waktu.durasi_frame + fade,
    fps,
    s,
    seed: waktu.scene.id,
  });
  const PARALAKS = 0.35;
  return (
    <AbsoluteFill style={{ opacity }}>
      <AbsoluteFill
        style={{
          transform: `translate(${kamera.x * PARALAKS}px, ${kamera.y * PARALAKS}px) scale(${1.04 + (kamera.skala - 1) * PARALAKS})`,
        }}
      >
        <Latar latar={waktu.scene.latar ?? tema.latar} tema={tema} mulaiFrame={waktu.mulai_frame} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Video: React.FC<VideoProps> = (props) => {
  const { fps } = useVideoConfig();
  const tata = useTataLetak(props.rasio);
  const { transkrip, scenes, musik } = props;

  const waktu = useMemo(() => hitungWaktuScene(scenes, transkrip, fps), [scenes, transkrip, fps]);
  const awalScene = useMemo(() => new Set(waktu.map((w) => w.kata_mulai)), [waktu]);
  const durasiTotalMs = totalMs(transkrip);
  // Ducking hanya aktif jika ada audio narasi; tanpa narasi musik diputar rata.
  const jendelaMusik = useMemo(() => (musik && transkrip.audio.berkas ? jendelaNarasi(transkrip.kata) : []), [musik, transkrip.audio.berkas, transkrip.kata]);
  const transisi = transisiAktif(props.bible.transisi, props.bible.tema);
  const fade = msKeFrame(transisi.ms, fps);
  // Latar selalu punya silang minimal (lihat LatarScene).
  const fadeLatar = Math.max(fade, 3);
  // Gaya kanvas: diagram berturut-turut yang berbagi komponen jadi satu blok.
  const blok = useMemo(() => rangkaiKanvas(scenes, GERAK[props.bible.tema].kanvas), [scenes, props.bible.tema]);

  return (
    <GayaIkonContext.Provider value={TEMA[props.bible.tema].ikon}>
        {/* fontSynthesis none: font dengan sedikit ketebalan (Bangers, Patrick Hand) tidak ditebalkan palsu. */}
        <AbsoluteFill style={{ backgroundColor: TEMA[props.bible.tema].warna.latar[0], fontSynthesis: "none" }}>
          {waktu.map((w, i) => (
            <Sequence
              key={`latar-${w.scene.id}`}
              from={w.mulai_frame}
              durationInFrames={w.durasi_frame + (i < waktu.length - 1 ? fadeLatar : 0)}
              name={`Latar ${w.scene.id}`}
            >
              <LatarScene waktu={w} props={props} pertama={i === 0} transisi={transisi} />
            </Sequence>
          ))}

          {blok.map((bl, i) => {
            const terakhir = i === blok.length - 1;
            const w0 = waktu[bl.jenis === "tunggal" ? bl.indeks : bl.mulai];
            const w1 = waktu[bl.jenis === "tunggal" ? bl.indeks : bl.selesai];
            const durasi = w1.mulai_frame + w1.durasi_frame - w0.mulai_frame;
            const transisiMasuk = transisiAktif(props.bible.transisi, props.bible.tema, w0.scene.transisi);
            const blBerikut = !terakhir ? blok[i + 1] : null;
            const sceneBerikut = blBerikut ? waktu[blBerikut.jenis === "tunggal" ? blBerikut.indeks : blBerikut.mulai].scene : null;
            const transisiKeluar = sceneBerikut ? transisiAktif(props.bible.transisi, props.bible.tema, sceneBerikut.transisi) : transisi;
            const fadeKeluar = terakhir ? 0 : msKeFrame(transisiKeluar.ms, fps);
            return (
              <Sequence
                key={w0.scene.id}
                from={w0.mulai_frame}
                durationInFrames={durasi + fadeKeluar}
                premountFor={fps}
                name={bl.jenis === "tunggal" ? `${w0.scene.id} · ${w0.scene.template}` : `${w0.scene.id}–${w1.scene.id} · kanvas`}
              >
                <LapisanIsi
                  durasi={durasi}
                  seed={w0.scene.id}
                  shot={bl.jenis === "tunggal" ? w0.scene.shot : undefined}
                  efek={bl.jenis === "tunggal" ? w0.scene.efek : undefined}
                  hook={w0.scene.peran === "hook"}
                  kameraPenuh={bl.jenis === "tunggal"}
                  props={props}
                  pertama={i === 0}
                  terakhir={terakhir}
                  transisiMasuk={transisiMasuk}
                  transisiKeluar={transisiKeluar}
                >
                  {bl.jenis === "tunggal" ? (
                    <IsiScene waktu={w0} props={props} />
                  ) : (
                    <IsiKanvas blok={bl} waktu={waktu.slice(bl.mulai, bl.selesai + 1)} props={props} />
                  )}
                </LapisanIsi>
              </Sequence>
            );
          })}

          {adaCaption(props) && (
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
    </GayaIkonContext.Provider>
  );
};
