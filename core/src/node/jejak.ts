/**
 * Jejak dan deteksi usang (PRD §8.1). Setiap tahap mencatat sidik (hash)
 * masukannya di video.json saat dibuat atau disetujui. Sidik masa kini
 * dihitung ulang dari isi folder, jadi perubahan oleh pemilik, agen lain,
 * atau generate ulang terdeteksi sama saja (PRD §11 aturan 4).
 *
 * Ketergantungan dilacak per scene: mengubah aset satu scene hanya membuat
 * scene itu usang, mengubah kalimat naskah membuat scene yang memakai kalimat
 * itu usang, ditambah suara.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { bacaNaskah } from "../naskah";

export const hash = (x: unknown) =>
  createHash("sha256")
    .update(typeof x === "string" ? x : JSON.stringify(x))
    .digest("hex")
    .slice(0, 12);

const baca = (f: string) => (existsSync(f) ? readFileSync(f, "utf8") : null);
const bacaJson = <T = Record<string, unknown>>(f: string): T | null => {
  const s = baca(f);
  return s === null ? null : (JSON.parse(s) as T);
};

/** Jejak yang disimpan di video.json. */
export type Jejak = {
  /** Sidik ide saat alur dibuat. */
  alur?: { ide: string };
  /** Sidik alur saat naskah ditulis. */
  naskah?: { alur: string | null };
  /** Per scene: sidik kalimatnya (saat storyboard dibuat) dan isinya (saat disetujui). */
  storyboard?: { disetujui: boolean; scene: Record<string, { kalimat: string; isi?: string }> };
  /** Sidik naskah saat rekaman diselaraskan. */
  suara?: { naskah: string | null };
  /** Sidik naskah saat tinjauan manual disetujui. */
  tinjauan?: { naskah: string | null };
  /** Sidik semua bahan render saat MP4 dibuat. */
  render?: { isi: string };
};

export type Sidik = {
  ide: string;
  alur: string | null;
  /** Sidik teks semua kalimat naskah. */
  naskah: string | null;
  scene: Record<string, { kalimat: string; isi: string }>;
  transkrip: string | null;
  musik: string | null;
  gaya: string | null;
  /** true jika video dirender tanpa caption. */
  tanpa_caption?: boolean;
};

type IdeVideo = { teks: string; durasi_detik: number; format: string; penonton?: string };

/** Status cek tidak ikut sidik: mencentang aset tidak membuat scene usang. */
const tanpaStatus = (x: unknown): unknown =>
  Array.isArray(x)
    ? x.map(tanpaStatus)
    : x && typeof x === "object"
      ? Object.fromEntries(
          Object.entries(x)
            .filter(([k]) => k !== "status_cek" && k !== "catatan_cek")
            .map(([k, v]) => [k, tanpaStatus(v)]),
        )
      : x;

export const sidikIde = (folder: string, ide: IdeVideo) =>
  hash({ teks: ide.teks, durasi: ide.durasi_detik, format: ide.format, penonton: ide.penonton, md: baca(path.join(folder, "01-ide.md")) });

/** Menghitung sidik semua artefak dari isi folder video. */
export const hitungSidik = (folder: string, ide: IdeVideo): Sidik => {
  const alur = bacaJson<Record<string, unknown>>(path.join(folder, "02-naskah", "alur.json"));
  const md = baca(path.join(folder, "02-naskah", "naskah.md"));
  const kalimat = md ? bacaNaskah(md).kalimat.map((k) => k.teks) : [];
  const sb = bacaJson<{ scenes?: ({ id: string; aset?: string; kalimat_mulai: number; kalimat_selesai: number } & Record<string, unknown>)[] }>(
    path.join(folder, "03-storyboard", "storyboard.json"),
  );
  const scene: Sidik["scene"] = {};
  for (const s of sb?.scenes ?? []) {
    const { aset, ...isi } = s;
    const dataAset = aset ? bacaJson(path.join(folder, "03-storyboard", "aset", `${aset}.json`)) : null;
    scene[s.id] = {
      kalimat: hash(kalimat.slice(s.kalimat_mulai, s.kalimat_selesai + 1)),
      isi: hash(tanpaStatus({ isi, dataAset })),
    };
  }
  const transkrip = baca(path.join(folder, "04-suara", "transkrip.json"));
  const vj = bacaJson<{ musik?: unknown; gaya?: unknown; tanpa_caption?: boolean }>(path.join(folder, "video.json"));
  return {
    ide: sidikIde(folder, ide),
    alur: alur ? hash((({ versi: _v, ...a }) => a)(alur)) : null,
    naskah: md ? hash(kalimat) : null,
    scene,
    transkrip: transkrip ? hash(transkrip) : null,
    musik: vj?.musik ? hash(vj.musik) : null,
    gaya: vj?.gaya ? hash(vj.gaya) : null,
    ...(vj?.tanpa_caption ? { tanpa_caption: true } : {}),
  };
};

/** Sidik bahan render: isi scene, naskah, gaya, musik, dan waktu rekaman. */
export const sidikRender = (s: Sidik) =>
  hash({ scene: Object.fromEntries(Object.entries(s.scene).map(([id, x]) => [id, x.isi])), naskah: s.naskah, transkrip: s.transkrip, musik: s.musik, gaya: s.gaya, ...(s.tanpa_caption ? { tanpa_caption: true } : {}) });

export type Usang = {
  tahap: "alur" | "naskah" | "storyboard" | "suara" | "tinjauan" | "render";
  artefak: string;
  alasan: string;
  /** "diubah" = isi scene berubah setelah storyboard disetujui (selesai dengan menyetujui ulang). */
  jenis: "hulu" | "diubah";
};

/** Membandingkan jejak dengan sidik sekarang. Jejak yang belum ada dianggap tidak usang. */
export const cariUsang = (j: Jejak | undefined, s: Sidik): Usang[] => {
  const hasil: Usang[] = [];
  if (!j) return hasil;
  if (j.alur && s.alur && j.alur.ide !== s.ide) hasil.push({ tahap: "alur", artefak: "02-naskah/alur.json", alasan: "Ide berubah setelah alur dibuat", jenis: "hulu" });
  if (j.naskah && s.naskah && s.alur && j.naskah.alur !== s.alur)
    hasil.push({ tahap: "naskah", artefak: "02-naskah/naskah.md", alasan: "Alur berubah setelah naskah ditulis", jenis: "hulu" });

  const sb = j.storyboard;
  if (sb) {
    for (const [id, x] of Object.entries(s.scene)) {
      const lama = sb.scene[id];
      if (lama && lama.kalimat !== x.kalimat) hasil.push({ tahap: "storyboard", artefak: id, alasan: "Kalimat naskahnya berubah", jenis: "hulu" });
      else if (sb.disetujui && !lama) hasil.push({ tahap: "storyboard", artefak: id, alasan: "Scene baru setelah storyboard disetujui", jenis: "diubah" });
      else if (sb.disetujui && lama?.isi && lama.isi !== x.isi) hasil.push({ tahap: "storyboard", artefak: id, alasan: "Diubah setelah storyboard disetujui", jenis: "diubah" });
    }
    if (sb.disetujui)
      for (const id of Object.keys(sb.scene))
        if (!s.scene[id] && Object.keys(s.scene).length) hasil.push({ tahap: "storyboard", artefak: id, alasan: "Scene dihapus setelah storyboard disetujui", jenis: "diubah" });
  }

  if (j.suara && s.transkrip && j.suara.naskah !== s.naskah)
    hasil.push({ tahap: "suara", artefak: "04-suara/transkrip.json", alasan: "Naskah berubah setelah rekaman diselaraskan. Rekam ulang atau jalankan hub suara lagi", jenis: "hulu" });
  if (j.tinjauan && j.tinjauan.naskah !== s.naskah) hasil.push({ tahap: "tinjauan", artefak: "naskah", alasan: "Naskah berubah setelah tinjauan manual", jenis: "hulu" });
  if (j.render && j.render.isi !== sidikRender(s)) hasil.push({ tahap: "render", artefak: "05-render", alasan: "Bahan berubah setelah render terakhir", jenis: "hulu" });
  return hasil;
};
