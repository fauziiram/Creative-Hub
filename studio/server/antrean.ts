/**
 * Antrean job (PRD §10.2): langkah panjang (skill LLM, Whisper, render)
 * dijalankan satu per satu di belakang. Job gagal tidak menghapus artefak
 * lain dan bisa diulang dari artefak terakhir yang siap.
 */
import path from "node:path";
import {
  prosesTts,
  SUARA_TTS,
  buatThumbnail,
  pakaiDesainThumbnail,
  tahapDesainThumbnail,
  asetTurunan,
  perbaikiOtomatis,
  KONTEN,
  konteksBawaan,
  prosesSuara,
  renderVideo,
  RenderDitolak,
  revisiNaskah,
  tahapAlur,
  tahapAset,
  tahapMetadata,
  tahapNaskah,
  tahapStoryboard,
  transkripsiTanpaNaskah,
  tulisRingkasan,
  type Konteks,
  type Pelapor,
} from "@creative-hub/core/node";
import type { RasioId } from "@creative-hub/core";
import type { Indeks } from "./indeks";

export const JENIS_JOB = ["alur", "naskah", "revisi", "storyboard", "aset", "suara", "transkripsi-mentah", "render", "metadata", "thumbnail", "thumbnail-desain", "aset-turunan", "tts", "perbaiki"] as const;
export type JenisJob = (typeof JENIS_JOB)[number];

type Masukan = { indeks?: number; instruksi?: string; scene?: string; ulang?: boolean; model?: string; paksa?: boolean; rekaman?: string; rasio?: RasioId; draf?: boolean; perBagian?: boolean; bagianDetik?: number; posisi?: number; suara?: string; kecepatan?: number; varian?: number; desain?: unknown };
type Pelaksana = (folder: string, m: Masukan, lapor: Required<Pelapor>, konteks: () => Konteks) => Promise<unknown>;

const PELAKSANA: Record<JenisJob, Pelaksana> = {
  alur: async (f, _m, l, k) => {
    l.progres(0.1, "Menyusun alur");
    const { alur } = await tahapAlur(f, k());
    return { judul: alur.judul };
  },
  naskah: async (f, _m, l, k) => {
    l.progres(0.1, "Menulis naskah");
    const { versi } = await tahapNaskah(f, k());
    return { versi };
  },
  revisi: async (f, m, l, k) => {
    if (m.indeks === undefined || !m.instruksi) throw new Error("Revisi butuh nomor bagian dan instruksi");
    l.progres(0.1, `Merevisi bagian ${m.indeks + 1}`);
    return revisiNaskah(f, m.indeks, m.instruksi, k());
  },
  storyboard: async (f, _m, l, k) => {
    l.progres(0.1, "Menyusun storyboard");
    const { scenes } = await tahapStoryboard(f, k());
    return { scene: scenes.length };
  },
  aset: async (f, m, l, k) => {
    l.progres(0.05, "Membuat aset");
    let n = 0;
    return tahapAset(f, k(), {
      scene: m.scene,
      onScene: (id, st) => {
        if (st === "mulai") l.progres(Math.min(0.05 + n++ * 0.12, 0.95), `Aset ${id}`);
        else l.log(`${id}: ${st}`);
      },
    });
  },
  suara: async (f, m, l) => {
    const { laporan, tersimpan } = await prosesSuara(f, {
      ...l,
      model: m.model as never,
      paksa: m.paksa,
      // Hanya nama berkas di 04-suara, supaya job tidak bisa menunjuk berkas di luar folder video.
      rekaman: typeof m.rekaman === "string" ? path.join(f, "04-suara", path.basename(m.rekaman)) : undefined,
    });
    if (!tersimpan) throw Object.assign(new Error(`Kecocokan rekaman ${(laporan.skor * 100).toFixed(0)}%, di bawah ${laporan.batas * 100}%. Transkrip tidak disimpan.`), { hasil: { skor: laporan.skor } });
    return { skor: laporan.skor };
  },
  "transkripsi-mentah": async (f, m, l) => {
    const { kalimat, versi } = await transkripsiTanpaNaskah(f, {
      ...l,
      model: m.model as never,
      rekaman: typeof m.rekaman === "string" ? path.join(f, "04-suara", path.basename(m.rekaman)) : undefined,
    });
    return { kalimat, versi };
  },
  tts: async (f, m, l) => {
    const { laporan } = await prosesTts(f, { ...l, suara: typeof m.suara === "string" && SUARA_TTS.includes(m.suara as never) ? m.suara : undefined, kecepatan: typeof m.kecepatan === "number" ? m.kecepatan : undefined });
    return { durasi_ms: laporan.durasi_ms, karakter: laporan.tts.karakter };
  },
  metadata: async (f, _m, l, k) => {
    l.progres(0.1, "Menulis metadata");
    const { metadata } = await tahapMetadata(f, k());
    return { judul: metadata.judul };
  },
  "thumbnail-desain": async (f, _m, l, k) => {
    l.progres(0.1, "Mendesain thumbnail");
    const { desain } = await tahapDesainThumbnail(f, k());
    return { varian: desain.varian.length };
  },
  thumbnail: async (f, m, l) => {
    // Desain pilihan (boleh sudah disunting) dirender lewat komposisi Sampul.
    if (typeof m.varian === "number") return pakaiDesainThumbnail(f, { ...l, varian: m.varian, desain: m.desain as never, rasio: m.rasio });
    if (!m.scene) throw new Error("Pilih scene untuk thumbnail");
    return buatThumbnail(f, { ...l, scene: m.scene, posisi: m.posisi, rasio: m.rasio });
  },
  "aset-turunan": async (f, m, l, k) => {
    if (!m.scene || !m.rasio) throw new Error("Butuh scene dan rasio");
    l.progres(0.1, `Aset ${m.scene} untuk ${m.rasio}`);
    await asetTurunan(f, m.rasio, m.scene, k());
    return { scene: m.scene, rasio: m.rasio };
  },
  perbaiki: async (f, m, l, k) => {
    l.progres(0.05, "Memeriksa isu");
    const hasil = await perbaikiOtomatis(f, k(), { rasio: m.rasio, onLangkah: l.progres });
    for (const x of hasil.diperbaiki) l.log(`✓ ${x.artefak}: ${x.tindakan}`);
    for (const x of hasil.gagal) l.log(`✗ ${x.artefak}: ${x.tindakan}`);
    return hasil;
  },
  render: async (f, m, l) => {
    try {
      const { berkas, draf, jumlahBagian } = await renderVideo(f, { ...l, rasio: m.rasio, draf: m.draf, perBagian: m.perBagian, bagianDetik: m.bagianDetik, ulang: m.ulang });
      return { berkas: path.relative(f, berkas).replace(/\\/g, "/"), draf, jumlahBagian };
    } catch (e) {
      if (e instanceof RenderDitolak) throw Object.assign(new Error(e.message), { hasil: { qc: e.laporan } });
      throw e;
    }
  },
};

export const buatAntrean = (indeks: Indeks, o: { konteks?: () => Konteks; padaSelesai?: (video: string) => void } = {}) => {
  let berjalan: Promise<void> | null = null;
  const konteks = o.konteks ?? (() => konteksBawaan());

  const jalankanSatu = async () => {
    const j = indeks.job.berikutnya();
    if (!j) return false;
    indeks.job.mulai(j.id);
    const folder = path.join(KONTEN, "video", j.video);
    let terakhir = 0;
    const lapor: Required<Pelapor> = {
      log: (s) => indeks.job.log(j.id, s),
      progres: (x, langkah) => {
        // Batasi tulisan ke SQLite: progres render datang per frame.
        const kini = Date.now();
        if (kini - terakhir < 250 && x < 1) return;
        terakhir = kini;
        indeks.job.progres(j.id, Math.max(0, Math.min(1, x)), langkah);
      },
    };
    const k = (): Konteks => ({
      ...konteks(),
      catat: (c) => lapor.log(`${c.skill} · ${c.model} · ${c.dari_cache ? "dari cache" : `${c.percobaan} percobaan, ${c.token_masuk}+${c.token_keluar} token`}${c.berhasil ? "" : " · GAGAL"}`),
    });
    try {
      const pelaksana = PELAKSANA[j.jenis as JenisJob];
      if (!pelaksana) throw new Error(`Jenis job "${j.jenis}" tidak dikenal`);
      const hasil = await pelaksana(folder, JSON.parse(j.masukan) as Masukan, lapor, k);
      indeks.job.selesai(j.id, hasil);
    } catch (e) {
      indeks.job.gagal(j.id, e instanceof Error ? e.message : String(e), (e as { hasil?: unknown }).hasil);
    }
    try {
      tulisRingkasan(folder);
    } catch {
      // Bahan belum lengkap; README ditulis lagi nanti.
    }
    indeks.segarkanVideo(j.video);
    o.padaSelesai?.(j.video);
    return true;
  };

  /** Membangunkan pekerja; aman dipanggil berkali-kali. Selesai saat antrean kosong. */
  const bangunkan = (): Promise<void> =>
    (berjalan ??= (async () => {
      try {
        while (await jalankanSatu());
      } finally {
        berjalan = null;
      }
    })());

  return {
    tambah: (video: string, jenis: JenisJob, masukan: Masukan = {}) => {
      if (!JENIS_JOB.includes(jenis)) throw new Error(`Jenis job "${jenis}" tidak dikenal`);
      const id = indeks.job.tambah(video, jenis, masukan);
      void bangunkan();
      return id;
    },
    bangunkan,
    sibuk: () => berjalan !== null,
  };
};

export type Antrean = ReturnType<typeof buatAntrean>;
