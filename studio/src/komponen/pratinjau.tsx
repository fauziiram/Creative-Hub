/**
 * Pratinjau dengan Remotion Player (PRD F17): komponen Video yang sama
 * dengan renderer, data dari folder video. staticFile() diarahkan ke
 * /media/<video>/ supaya audio narasi ikut terputar.
 */
import { Player, Thumbnail, type PlayerRef } from "@remotion/player";
import { forwardRef, useMemo } from "react";
import { msKeFrame, RASIO, totalMs, type DesainThumbnail, type VideoProps } from "@creative-hub/core";
import "../../../remotion/src/fonts";
import { Video } from "../../../remotion/src/Video";
import { LembarTema } from "../../../remotion/src/LembarTema";
import { Sampul } from "../../../remotion/src/Sampul";

const ukuran = (p: VideoProps) => {
  const r = RASIO[p.rasio];
  return { fps: r.fps, compositionWidth: r.width, compositionHeight: r.height, durationInFrames: Math.max(1, msKeFrame(totalMs(p.transkrip), r.fps)) };
};

export const Pratinjau = forwardRef<PlayerRef, { video: string; props: VideoProps }>(({ video, props }, ref) => {
  window.remotion_staticBase = `/media/${encodeURIComponent(video)}`;
  const u = ukuran(props);
  return (
    <div className="pemutar">
      <Player
        ref={ref}
        component={Video}
        inputProps={props}
        {...u}
        controls
        acknowledgeRemotionLicense
        style={{ width: "100%", aspectRatio: `${u.compositionWidth} / ${u.compositionHeight}` }}
        errorFallback={({ error }) => <div style={{ color: "#fff", padding: 24, fontFamily: "var(--mono)", fontSize: 13 }}>Pratinjau gagal: {error.message}</div>}
      />
    </div>
  );
});

/** Satu frame sebuah scene (tanpa audio, supaya kartu storyboard ringan). */
export const GambarScene = ({ props, frame }: { props: VideoProps; frame: number }) => {
  const tanpaAudio = useMemo(() => ({ ...props, transkrip: { ...props.transkrip, audio: { ...props.transkrip.audio, berkas: null } } }), [props]);
  const u = ukuran(tanpaAudio);
  return (
    <Thumbnail
      component={Video}
      inputProps={tanpaAudio}
      {...u}
      frameToDisplay={Math.min(frame, u.durationInFrames - 1)}
      style={{ width: "100%", aspectRatio: `${u.compositionWidth} / ${u.compositionHeight}`, display: "block" }}
      errorFallback={() => <div style={{ color: "#999", padding: 16, fontSize: 12 }}>Gambar scene gagal dibuat</div>}
    />
  );
};

/** Thumbnail desain (komposisi Sampul) yang sama dengan hasil render, langsung dari data. */
export const GambarSampul = ({ props, desain }: { props: VideoProps; desain: DesainThumbnail }) => {
  const r = RASIO[props.rasio];
  const video = useMemo(() => ({ ...props, tanpa_caption: true, transkrip: { ...props.transkrip, audio: { ...props.transkrip.audio, berkas: null } } }), [props]);
  return (
    <Thumbnail
      component={Sampul}
      inputProps={{ video, desain }}
      compositionWidth={r.width}
      compositionHeight={r.height}
      fps={r.fps}
      durationInFrames={1}
      frameToDisplay={0}
      style={{ width: "100%", aspectRatio: `${r.width} / ${r.height}`, display: "block" }}
      errorFallback={({ error }) => <div style={{ color: "#999", padding: 16, fontSize: 12 }}>Sampul gagal dibuat: {error.message}</div>}
    />
  );
};

/** Lembar tema (warna, font, maskot) untuk halaman seri. */
export const PratinjauTema = ({ tema }: { tema: string }) => (
  <Thumbnail
    component={LembarTema as never}
    inputProps={{ tema }}
    compositionWidth={1920}
    compositionHeight={1080}
    fps={30}
    durationInFrames={90}
    frameToDisplay={60}
    style={{ width: "100%", aspectRatio: "16 / 9", display: "block", borderRadius: 6, overflow: "hidden" }}
  />
);
