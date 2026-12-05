import { ATURAN } from "../config/aturan";
import type { Scene, Transkrip } from "../schema";

export const msKeFrame = (ms: number, fps: number) => Math.round((ms / 1000) * fps);
export const frameKeMs = (frame: number, fps: number) => (frame / fps) * 1000;

export type WaktuScene = {
  scene: Scene;
  /** Rentang kata (inklusif) yang diucapkan di scene ini. */
  kata_mulai: number;
  kata_selesai: number;
  mulai_ms: number;
  selesai_ms: number;
  mulai_frame: number;
  durasi_frame: number;
};

/** Total durasi video: durasi audio ditambah ekor. */
export const totalMs = (transkrip: Transkrip) =>
  Math.max(transkrip.audio.durasi_ms, transkrip.kata[transkrip.kata.length - 1].selesai_ms) +
  ATURAN.video.ekor_ms;

/**
 * Waktu scene diturunkan dari kalimatnya, bukan ditulis tangan atau oleh LLM.
 * Scene pertama mulai di 0, setiap scene berlangsung sampai kata pertama scene
 * berikutnya, dan scene terakhir sampai akhir video. Tidak ada celah.
 */
export const hitungWaktuScene = (scenes: Scene[], transkrip: Transkrip, fps: number): WaktuScene[] => {
  const akhir = totalMs(transkrip);
  const awalKata = (s: Scene) => transkrip.kalimat[s.kalimat_mulai].kata_mulai;
  return scenes.map((scene, idx) => {
    const kata_mulai = awalKata(scene);
    const kata_selesai = transkrip.kalimat[scene.kalimat_selesai].kata_selesai;
    const mulai_ms = idx === 0 ? 0 : transkrip.kata[kata_mulai].mulai_ms;
    const berikut = scenes[idx + 1];
    const selesai_ms = berikut ? transkrip.kata[awalKata(berikut)].mulai_ms : akhir;
    const mulai_frame = msKeFrame(mulai_ms, fps);
    const selesai_frame = msKeFrame(selesai_ms, fps);
    return {
      scene,
      kata_mulai,
      kata_selesai,
      mulai_ms,
      selesai_ms,
      mulai_frame,
      durasi_frame: Math.max(1, selesai_frame - mulai_frame),
    };
  });
};

/**
 * Membuat waktu kata perkiraan dari teks naskah (sebelum ada rekaman), dengan
 * jeda lebih panjang di tanda baca. Dipakai untuk pratinjau storyboard.
 */
export const perkiraanTranskrip = (kalimatTeks: string[], kpd: number) => {
  const msPerKata = 1000 / kpd;
  const kata: { i: number; teks: string; mulai_ms: number; selesai_ms: number; interpolasi: boolean }[] = [];
  const kalimat: { i: number; kata_mulai: number; kata_selesai: number }[] = [];
  let t = 250;
  kalimatTeks.forEach((kal, ki) => {
    const token = kal.trim().split(/\s+/);
    const mulai = kata.length;
    token.forEach((teks, ti) => {
      const huruf = teks.replace(/[^\p{L}\p{N}]/gu, "").length;
      const dur = Math.min(msPerKata * 1.6, Math.max(msPerKata * 0.5, msPerKata * 0.35 + huruf * 42));
      kata.push({ i: kata.length, teks, mulai_ms: Math.round(t), selesai_ms: Math.round(t + dur), interpolasi: false });
      t += dur;
      if (ti === token.length - 1) t += 480;
      else if (/[?!]$/.test(teks)) t += 420;
      else if (/:$/.test(teks)) t += 380;
      else if (/,$/.test(teks)) t += 260;
      else t += 70;
    });
    kalimat.push({ i: ki, kata_mulai: mulai, kata_selesai: kata.length - 1 });
  });
  return {
    audio: { berkas: null, durasi_ms: Math.round(t) },
    perkiraan: true,
    kata,
    kalimat,
  };
};

export type BagianRender = { indeks: number; frame_mulai: number; frame_selesai: number; scene_ids: string[] };

/**
 * Membagi rentang frame video panjang menjadi beberapa bagian di batas scene
 * (atau dipecah lagi jika satu scene melampaui batas frame) untuk PRD F28.
 */
export const bagiRender = (waktu: WaktuScene[], totalFrame: number, maksFrameBagian: number): BagianRender[] => {
  if (totalFrame <= 0) return [];
  const maks = Math.max(1, Math.floor(maksFrameBagian));
  if (totalFrame <= maks || !waktu.length) {
    return [{ indeks: 0, frame_mulai: 0, frame_selesai: totalFrame - 1, scene_ids: waktu.map((w) => w.scene.id) }];
  }

  // Kelompokkan scene berurutan yang muat di dalam maksFrameBagian.
  const kelompok: { frame_mulai: number; frame_selesai: number; scene_ids: string[] }[] = [];
  for (let i = 0; i < waktu.length; i++) {
    const w = waktu[i];
    const mulai = i === 0 ? 0 : Math.min(totalFrame - 1, Math.max(0, w.mulai_frame));
    const selesai = i === waktu.length - 1 ? totalFrame - 1 : Math.min(totalFrame - 1, Math.max(mulai, waktu[i + 1].mulai_frame - 1));
    const akhirKelompok = kelompok[kelompok.length - 1];
    if (akhirKelompok && selesai - akhirKelompok.frame_mulai + 1 <= maks) {
      akhirKelompok.frame_selesai = selesai;
      akhirKelompok.scene_ids.push(w.scene.id);
    } else {
      kelompok.push({ frame_mulai: mulai, frame_selesai: selesai, scene_ids: [w.scene.id] });
    }
  }

  // Pecah kelompok yang lebih panjang dari maksFrameBagian (misalnya satu scene sangat panjang).
  const hasil: BagianRender[] = [];
  for (const k of kelompok) {
    for (let f = k.frame_mulai; f <= k.frame_selesai; f += maks) {
      hasil.push({
        indeks: hasil.length,
        frame_mulai: f,
        frame_selesai: Math.min(k.frame_selesai, f + maks - 1),
        scene_ids: k.scene_ids,
      });
    }
  }
  return hasil;
};
