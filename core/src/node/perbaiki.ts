/**
 * Perbaikan otomatis isu pemeriksa kualitas (QC).
 *
 * Yang bisa dibereskan mesin dikerjakan langsung:
 * - aset scene yang belum ada, melanggar aturan template (kode/terminal/diagram/
 *   compare/chat/alur/list), punya ketukan tanpa target, atau usang karena
 *   kalimatnya berubah: dibuat ulang oleh AI (skill aset memeriksa ulang
 *   sampai lolos aturan);
 * - heading yang kepanjangan: dipotong ke batas kata.
 *
 * Yang butuh keputusan pemilik (cek aset, persetujuan gerbang, rekaman,
 * tinjauan konten sensitif, lisensi, durasi) tidak diubah diam-diam:
 * dikembalikan sebagai daftar langkah manual beserta arahannya.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ATURAN } from "../config/aturan";
import type { RasioId } from "../config/rasio";
import { TEMPLATE_BERASET } from "../llm/skills";
import type { TemplateId } from "../library";
import { bacaKeadaan, periksaKualitas, type HasilQc, type LaporanQc } from "./gerbang";
import { tahapAset, type Konteks } from "./produksi";

/** Aturan yang muncul dari isi aset scene: diperbaiki dengan membuat ulang asetnya. */
const ATURAN_ASET = /^(8\.5-(code|terminal|diagram|compare|grafik|dokumen|linimasa|antarmuka|media)|template-.+|ketukan)$/;

export type Perbaikan = { artefak: string; tindakan: string };
export type LangkahManual = HasilQc & { arahan: string; ke?: "storyboard" | "suara" | "naskah" | "render" };
export type HasilPerbaikan = {
  diperbaiki: Perbaikan[];
  gagal: Perbaikan[];
  manual: LangkahManual[];
  sebelum: LaporanQc["ringkasan"];
  sesudah: LaporanQc["ringkasan"];
  /** Storyboard sudah disetujui dan ada scene yang berubah: perlu disetujui ulang setelah dilihat. */
  setujuiUlangStoryboard: boolean;
};

/** Arahan untuk isu yang harus diputuskan pemilik. */
export const arahanManual = (h: HasilQc): Pick<LangkahManual, "arahan" | "ke"> => {
  if (h.aturan === "8.5-5" || h.aturan === "8.5-cek") return { arahan: "Lihat aset ini di Storyboard, lalu centang sudah dicek.", ke: "storyboard" };
  if (h.aturan === "8.1-3" && h.artefak.startsWith("storyboard/")) return { arahan: "Lihat scene yang berubah, lalu setujui ulang storyboard.", ke: "storyboard" };
  if (h.aturan === "8.1-3" && (h.artefak === "storyboard" || h.artefak === "alur")) return { arahan: `Setujui gerbang ${h.artefak} di tahapnya.`, ke: h.artefak === "alur" ? "naskah" : "storyboard" };
  if (h.aturan === "8.1-3" && h.artefak.startsWith("suara/")) return { arahan: "Rekam ulang atau buat ulang suara AI untuk naskah terbaru.", ke: "suara" };
  if (h.aturan === "8.1-3") return { arahan: "Selesaikan tahap sebelumnya dulu.", ke: "naskah" };
  if (h.aturan === "8.7-6") return { arahan: "Rekam ulang dengan membaca naskah persis, atau pakai suara AI.", ke: "suara" };
  if (h.aturan === "F15") return { arahan: "Baca ulang naskah, lalu klik Sudah kutinjau.", ke: "render" };
  if (h.aturan === "11-3" || h.aturan === "8.7-9") return { arahan: "Lengkapi lisensi/sumber aset di Storyboard/Suara atau aset.json, atau ganti dengan aset yang lisensinya jelas.", ke: h.aturan === "8.7-9" ? "suara" : "storyboard" };
  if (h.aturan === "8.9-3") return { arahan: "Pendekkan naskah atau pilih format lain.", ke: "naskah" };
  if (/^8\.4-[12]$|^scene-id$|^transkrip-/.test(h.aturan)) return { arahan: "Struktur storyboard tidak cocok dengan naskah. Susun ulang storyboard.", ke: "storyboard" };
  if (h.aturan === "F29") return { arahan: "Review scene di versi rasio ini.", ke: "render" };
  return { arahan: "Perlu dicek manual." };
};

const potongHeading = (teks: string) => teks.trim().split(/\s+/).slice(0, ATURAN.scene.heading_maks_kata).join(" ");

export const perbaikiOtomatis = async (folder: string, k: Konteks, o: { rasio?: RasioId; onLangkah?: (x: number, pesan: string) => void } = {}): Promise<HasilPerbaikan> => {
  const sebelum = periksaKualitas(folder, "render", { rasio: o.rasio });
  const keadaan = bacaKeadaan(folder);
  const diperbaiki: Perbaikan[] = [];
  const gagal: Perbaikan[] = [];
  const fSb = path.join(folder, "03-storyboard", "storyboard.json");
  const sb = keadaan.ada.storyboard ? (JSON.parse(readFileSync(fSb, "utf8")) as { scenes: { id: string; template: TemplateId; heading: string }[] }) : null;
  const scene = new Map(sb?.scenes.map((s) => [s.id, s]) ?? []);

  // 1. Heading kepanjangan: potong (deterministik, tanpa AI).
  if (sb) {
    let ubah = false;
    for (const h of sebelum.hasil.filter((x) => x.aturan === "8.4-6")) {
      const s = scene.get(h.artefak);
      if (!s) continue;
      const baru = potongHeading(s.heading);
      diperbaiki.push({ artefak: s.id, tindakan: `Heading dipendekkan: "${s.heading}" → "${baru}"` });
      s.heading = baru;
      ubah = true;
    }
    if (ubah) writeFileSync(fSb, JSON.stringify(sb, null, 2) + "\n");
  }

  // 2. Scene yang asetnya dibuat ulang oleh AI.
  const ulang = new Map<string, string>();
  for (const id of keadaan.butuhAset) ulang.set(id, "aset belum ada");
  for (const h of sebelum.hasil) {
    if (h.jenis !== "kaku") continue;
    if (ATURAN_ASET.test(h.aturan) && scene.has(h.artefak)) ulang.set(h.artefak, h.pesan);
    if (h.aturan === "8.1-3" && h.artefak.startsWith("storyboard/")) {
      const id = h.artefak.slice("storyboard/".length);
      const u = keadaan.usang.find((x) => x.tahap === "storyboard" && x.artefak === id);
      // Hanya usang karena naskahnya berubah; scene yang sengaja diubah pemilik cukup disetujui ulang.
      if (u?.jenis === "hulu" && scene.has(id)) ulang.set(id, u.alasan);
    }
  }
  const daftar = [...ulang].filter(([id]) => TEMPLATE_BERASET.includes(scene.get(id)!.template));
  for (const [i, [id, alasan]] of daftar.entries()) {
    o.onLangkah?.(0.1 + (0.8 * i) / Math.max(daftar.length, 1), `Membuat ulang aset ${id}`);
    try {
      await tahapAset(folder, k, { scene: id });
      diperbaiki.push({ artefak: id, tindakan: `Aset ${scene.get(id)!.template} dibuat ulang oleh AI (${alasan})` });
    } catch (e) {
      gagal.push({ artefak: id, tindakan: e instanceof Error ? e.message : String(e) });
    }
  }

  // 3. Periksa ulang; sisanya langkah manual.
  o.onLangkah?.(0.95, "Memeriksa ulang");
  const sesudah = periksaKualitas(folder, "render", { rasio: o.rasio });
  const manual = sesudah.hasil.filter((h) => h.jenis === "kaku").map((h) => ({ ...h, ...arahanManual(h) }));
  const v = bacaKeadaan(folder).video;
  return {
    diperbaiki,
    gagal,
    manual,
    sebelum: sebelum.ringkasan,
    sesudah: sesudah.ringkasan,
    setujuiUlangStoryboard: diperbaiki.length > 0 && v.gerbang.storyboard?.status === "disetujui",
  };
};
