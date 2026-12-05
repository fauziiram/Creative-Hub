/**
 * Gerbang, cek aset, dan pemeriksa kualitas (PRD §8.1, §8.5, §12.6, F14, F15).
 *
 * - Gerbang hanya bisa disetujui jika artefak tahapnya siap dan tidak usang.
 * - Aset "perlu cek" menghalangi gerbang storyboard sampai pemilik mencentangnya.
 * - Pemeriksa kualitas menggabungkan aturan data (periksaVideo), gerbang,
 *   suara, tinjauan manual, logo, lisensi aset, dan batas durasi platform.
 *   Aturan kaku menghalangi gerbang storyboard dan render.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ATURAN } from "../config/aturan";
import { RASIO, type RasioId } from "../config/rasio";
import { LOGO, logoSiapTerbit } from "../logo";
import type { LogoId } from "../library";
import { AlurVideoSchema } from "../llm/skills";
import type { Scene } from "../schema";
import { periksaVideo } from "../schema/validasi";
import { cariUsang, hitungSidik, sidikRender, type Sidik, type Usang } from "./jejak";
import { aturKunci, bacaSeri, bacaVideo, butuhAset, tulisVideo, type Seri, type VideoJson } from "./produksi";
import { bacaProyek, buatProps, KONTEN, ROOT } from "./proyek";
import { catatRenderTurunan, keadaanTurunan, versiRenderTurunan } from "./turunan";

const bacaJson = <T>(f: string): T | null => (existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as T) : null);
const tulisJson = (f: string, isi: unknown) => {
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(isi, null, 2) + "\n");
};

// ---------- Keadaan ----------
export type AsetPerluCek = { scene: string; aset: string; alasan: string };

export type EntriAset = {
  id: string;
  jenis?: string;
  asal: string;
  berkas: string | null;
  status: string;
  lisensi?: string | null;
  sumber?: string | null;
  hash?: string;
  catatan?: string;
};

export type Keadaan = {
  folder: string;
  video: VideoJson;
  seri: Seri | null;
  sidik: Sidik;
  usang: Usang[];
  ada: { alur: boolean; naskah: boolean; storyboard: boolean; transkrip: boolean };
  terkunci: boolean;
  /** Scene beraset yang datanya belum dibuat. */
  butuhAset: string[];
  perluCek: AsetPerluCek[];
  /** Scene lengkap (aset terpisah sudah digabung). Null jika belum ada storyboard atau gagal dibaca. */
  scenes: Scene[] | null;
  /** Pesan jika bahan video tidak bisa dibaca. */
  galat: string | null;
  sensitif: boolean;
  aset: EntriAset[];
};

/** Alasan sebuah scene masih perlu dicek pemilik (PRD §8.5). */
export const alasanPerluCek = (s: Scene, bahasaAman: string[] = []): { aset: string; alasan: string }[] => {
  const hasil: { aset: string; alasan: string }[] = [];
  if (s.kode && s.kode.status_cek !== "dicek") {
    const bahasa = s.kode.bahasa.toLowerCase();
    if (s.kode.status_cek === "perlu-cek") hasil.push({ aset: "kode", alasan: `Kode ${s.kode.bahasa} belum lolos parser` });
    else if (!bahasaAman.includes(bahasa)) hasil.push({ aset: "kode", alasan: `Kode ${s.kode.bahasa} lolos parser; cek isinya atau tandai bahasa ini aman di seri.json` });
  }
  if (s.terminal && s.terminal.status_cek !== "dicek") hasil.push({ aset: "terminal", alasan: "Perintah dan output terminal ditulis AI" });
  if (s.diagram && s.diagram.status_cek === "perlu-cek") hasil.push({ aset: "diagram", alasan: "Diagram ditandai perlu cek" });
  if (s.compare && s.compare.status_cek !== "dicek" && s.compare.sisi.some((x) => x.batang !== undefined))
    hasil.push({ aset: "compare", alasan: "Perbandingan memakai batang relatif" });
  return hasil;
};

export const bacaAsetVideo = (folder: string) => bacaJson<{ aset: EntriAset[] }>(path.join(folder, "aset", "aset.json"))?.aset ?? [];

export const bacaKeadaan = (folder: string): Keadaan => {
  const video = bacaVideo(folder);
  const seri = bacaSeri(video);
  const sidik = hitungSidik(folder, video.ide);
  const ada = {
    alur: existsSync(path.join(folder, "02-naskah", "alur.json")),
    naskah: existsSync(path.join(folder, "02-naskah", "naskah.md")),
    storyboard: existsSync(path.join(folder, "03-storyboard", "storyboard.json")),
    transkrip: existsSync(path.join(folder, "04-suara", "transkrip.json")),
  };
  let terkunci = false;
  let scenes: Scene[] | null = null;
  let galat: string | null = null;
  let kurang: string[] = [];
  if (ada.naskah) {
    try {
      const p = bacaProyek(folder);
      terkunci = p.naskah.terkunci;
      scenes = p.scenes;
    } catch (e) {
      galat = e instanceof Error ? e.message : String(e);
    }
  }
  if (ada.storyboard) {
    const sb = bacaJson<{ scenes: Parameters<typeof butuhAset>[0][] }>(path.join(folder, "03-storyboard", "storyboard.json"));
    kurang = (sb?.scenes ?? []).filter(butuhAset).map((s) => s.id);
  }
  const perluCek = (scenes ?? []).flatMap((s) => alasanPerluCek(s, seri?.bahasa_aman).map((x) => ({ scene: s.id, ...x })));
  const sensitif = Boolean(video.ide.sensitif) || (seri?.kategori !== undefined && (ATURAN.kategori_sensitif as readonly string[]).includes(seri.kategori));
  return { folder, video, seri, sidik, usang: cariUsang(video.jejak, sidik), ada, terkunci, butuhAset: kurang, perluCek, scenes, galat, sensitif, aset: bacaAsetVideo(folder) };
};

// ---------- Pemeriksa kualitas ----------
/** storyboard: syarat gerbang storyboard. render: syarat render final. draf: render pratinjau (hanya data yang rusak yang menghalangi). */
export type Tujuan = "storyboard" | "render" | "draf";

export type HasilQc = { aturan: string; jenis: "kaku" | "saran"; artefak: string; pesan: string };
export type LaporanQc = {
  video_id: string;
  tujuan: Tujuan;
  rasio: RasioId;
  dibuat: string;
  ringkasan: { lolos: number; gagal: number; saran: number };
  hasil: HasilQc[];
};

/** Semua logo yang dipakai scene (gambar node, sisi, header chat). */
const logoDipakai = (scenes: Scene[]) => {
  const hasil = new Map<LogoId, string[]>();
  const jelajah = (x: unknown, scene: string) => {
    if (Array.isArray(x)) x.forEach((y) => jelajah(y, scene));
    else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (typeof o.logo === "string" && o.logo in LOGO) hasil.set(o.logo as LogoId, [...new Set([...(hasil.get(o.logo as LogoId) ?? []), scene])]);
      Object.values(o).forEach((y) => jelajah(y, scene));
    }
  };
  scenes.forEach((s) => jelajah(s, s.id));
  return hasil;
};

/** Kecocokan rekaman: tercatat saat hub suara, atau dihitung dari kata yang tidak diinterpolasi. */
const kecocokan = (k: Keadaan, kata: { interpolasi: boolean }[]) => {
  const tercatat = k.video.gerbang.suara?.kecocokan;
  if (typeof tercatat === "number") return tercatat;
  return kata.filter((x) => !x.interpolasi).length / Math.max(kata.length, 1);
};

export const periksaKualitas = (folder: string, tujuan: Tujuan, o: { rasio?: RasioId; terimaUsang?: boolean } = {}): LaporanQc => {
  const k = bacaKeadaan(folder);
  const rasio = o.rasio ?? k.video.ide.format;
  const hasil: HasilQc[] = [];
  let lolos = 0;
  /** Aturan yang menghalangi render final dan gerbang, tapi hanya saran untuk draf. */
  const tegas = tujuan === "draf" ? "saran" : "kaku";
  const grup = (fn: (tambah: (jenis: HasilQc["jenis"], aturan: string, artefak: string, pesan: string) => void) => void) => {
    const n = hasil.length;
    fn((jenis, aturan, artefak, pesan) => hasil.push({ jenis, aturan, artefak, pesan }));
    if (hasil.length === n) lolos++;
  };

  // Struktur data dan aturan scene (PRD §8.4, §8.5).
  let durasiMs = 0;
  grup((t) => {
    if (k.galat) return t("kaku", "data", "video", k.galat);
    if (!k.scenes) return t("kaku", "data", "03-storyboard", "Belum ada storyboard");
    try {
      const props = buatProps(bacaProyek(folder), { rasio });
      durasiMs = props.transkrip.audio.durasi_ms;
      for (const h of periksaVideo(props, RASIO[rasio].fps)) {
        if (h.aturan === "8.5-cek") continue; // ditangani grup cek aset di bawah
        // Durasi minimal scene baru pasti setelah ada rekaman (PRD §8.4-4).
        const jenis = h.jenis === "kaku" && h.aturan === "8.4-4" && props.transkrip.perkiraan ? "saran" : h.jenis;
        t(jenis, h.aturan, h.artefak, h.pesan + (jenis !== h.jenis ? " (waktu perkiraan)" : ""));
      }
    } catch (e) {
      t("kaku", "data", "video", e instanceof Error ? e.message : String(e));
    }
  });

  grup((t) => {
    for (const id of k.butuhAset) t("kaku", "8.5", id, "Scene belum punya data aset. Jalankan hub aset");
  });

  // Aset perlu cek (PRD §8.5-5).
  grup((t) => {
    for (const c of k.perluCek) t(tegas, "8.5-5", `${c.scene}/${c.aset}`, `${c.alasan}. Tandai setelah dicek: hub cek-aset ${k.video.id} ${c.scene}`);
  });

  // Naskah terkunci dan artefak tidak usang (PRD §8.1-3).
  grup((t) => {
    if (!k.terkunci) t(tegas, "8.1-3", "02-naskah/naskah.md", "Naskah belum terkunci");
    for (const u of k.usang) {
      if (u.tahap === "render") continue;
      if (tujuan === "storyboard" && (u.jenis === "diubah" || u.tahap === "suara" || u.tahap === "tinjauan")) continue;
      if (o.terimaUsang && u.tahap === "storyboard") continue;
      const saranUlang = u.tahap === "storyboard" && tujuan === "storyboard" ? `. Tinjau scene ini (hub aset ${k.video.id} --scene ${u.artefak} untuk membuat ulang asetnya), atau terima apa adanya dengan --terima-usang` : "";
      t(tegas, "8.1-3", `${u.tahap}/${u.artefak}`, u.alasan + saranUlang);
    }
  });

  if (tujuan !== "storyboard") {
    // Gerbang sebelumnya.
    grup((t) => {
      for (const g of ["alur", "storyboard"] as const)
        if (k.video.gerbang[g]?.status !== "disetujui") t(tegas, "8.1-3", g, `Gerbang ${g} belum disetujui. Jalankan hub setujui ${k.video.id} ${g}`);
    });

    // Versi turunan: setiap scene direview di rasio itu (PRD F29, §8.9-2).
    if (rasio !== k.video.ide.format)
      grup((t) => {
        try {
          for (const s of keadaanTurunan(folder, rasio).scenes)
            if (s.status !== "disetujui")
              t(tegas, "F29", `turunan-${rasio}/${s.id}`, s.status === "usang" ? "Scene berubah setelah direview di rasio ini; review ulang" : `Belum direview di ${rasio}. Lihat: hub turunan ${k.video.id} --rasio ${rasio}`);
        } catch (e) {
          t("kaku", "F29", `turunan-${rasio}`, e instanceof Error ? e.message : String(e));
        }
      });

    // Suara (opsional saat belum ada rekaman; kalau sudah ada, kecocokan minimal 80%).
    grup((t) => {
      const tr = bacaJson<{ kata: { interpolasi: boolean }[] }>(path.join(folder, "04-suara", "transkrip.json"));
      if (!tr) return t("saran", "8.7", "04-suara", "Belum ada suara; render memakai waktu perkiraan tanpa narasi (jalankan hub suara kalau ingin menambahkan rekaman)");
      const skor = kecocokan(k, tr.kata);
      if (skor < ATURAN.suara.batas_cocok)
        t(tegas, "8.7-6", "04-suara/transkrip.json", `Kecocokan rekaman ${(skor * 100).toFixed(0)}%, minimal ${ATURAN.suara.batas_cocok * 100}%`);
    });
  }

  // Tinjauan manual untuk konten sensitif (PRD §8.3-8, F15).
  grup((t) => {
    if (!k.sensitif) return;
    const ok = k.video.gerbang.tinjauan?.status === "disetujui" && !k.usang.some((u) => u.tahap === "tinjauan");
    if (!ok) t(tujuan === "render" ? "kaku" : "saran", "F15", "naskah", `Konten sensitif wajib ditinjau manual. Setelah dibaca: hub setujui ${k.video.id} tinjauan`);
  });

  // Logo produk (PRD §8.5-2).
  grup((t) => {
    for (const [logo, sc] of logoDipakai(k.scenes ?? []))
      if (!logoSiapTerbit(logo))
        t(tujuan === "render" ? "kaku" : "saran", "8.5-2", sc.join(","), `Logo ${LOGO[logo].nama} belum punya berkas dan sumber brand kit di core/src/logo`);
  });

  // Lisensi aset (PRD §11). Kaku hanya jika berkasnya dipakai scene atau musik latar.
  if (tujuan !== "storyboard")
    grup((t) => {
      const teksScene = JSON.stringify(k.scenes ?? []);
      const norm = (s: string) => s.replace(/\\/g, "/").replace(/^\.\//, "");
      const musikRel = k.video.musik ? norm(k.video.musik.berkas) : null;
      const seriAset = k.seri ? (bacaJson<{ aset: EntriAset[] }>(path.join(KONTEN, "seri", k.seri.id, "aset", "aset.json"))?.aset ?? []) : [];
      const semuaAset = [...k.aset, ...seriAset];
      let musikTerlaporkan = false;
      for (const a of semuaAset) {
        const tanpaLisensi = (a.asal === "unduhan" || a.asal === "manual") && !a.lisensi;
        if (a.status === "siap" && !tanpaLisensi) continue;
        const dipakaiScene = a.berkas ? teksScene.includes(path.basename(a.berkas)) : false;
        const dipakaiMusik = Boolean(musikRel && a.berkas && (norm(`aset/${a.berkas}`) === musikRel || norm(a.berkas) === musikRel));
        const dipakai = dipakaiScene || dipakaiMusik;
        if (dipakaiMusik) musikTerlaporkan = true;
        const masalah = tanpaLisensi ? "belum ada lisensinya" : `status "${a.status}"`;
        t(dipakai && tujuan === "render" ? "kaku" : "saran", "11-3", `aset/${a.id}`, `${masalah}${dipakai ? "" : " (belum dipakai scene mana pun)"}`);
      }
      if (k.video.musik && musikRel) {
        const fMusik = path.join(folder, k.video.musik.berkas);
        if (!existsSync(fMusik)) {
          t("kaku", "8.7-9", musikRel, `Berkas musik latar tidak ditemukan: ${musikRel}`);
        } else if (!musikTerlaporkan) {
          const entri = semuaAset.find((a) => a.berkas && (norm(`aset/${a.berkas}`) === musikRel || norm(a.berkas) === musikRel));
          if (!entri || (entri.asal !== "ai" && !entri.lisensi) || entri.status !== "siap") {
            t(tujuan === "render" ? "kaku" : "saran", "8.7-9", musikRel, "Musik latar wajib dari sumber bebas royalti dengan lisensi tercatat di aset/aset.json");
          }
        }
        if (k.video.musik.ducking_db < ATURAN.musik.ducking_min_db || k.video.musik.ducking_db > ATURAN.musik.ducking_maks_db) {
          t("saran", "8.7-9", musikRel, `Ducking musik ${k.video.musik.ducking_db} dB; anjuran PRD 15–20 dB saat narasi`);
        }
      }
    });

  // Batas durasi platform (PRD §8.9-3).
  grup((t) => {
    const batas = RASIO[rasio].batas_durasi_detik;
    if (durasiMs / 1000 > batas) t(tegas, "8.9-3", "video", `Durasi ${(durasiMs / 1000).toFixed(0)} detik melebihi batas platform ${rasio} (${batas} detik)`);
  });

  return {
    video_id: k.video.id,
    tujuan,
    rasio,
    dibuat: new Date().toISOString(),
    ringkasan: { lolos, gagal: hasil.filter((h) => h.jenis === "kaku").length, saran: hasil.filter((h) => h.jenis === "saran").length },
    hasil,
  };
};

export const formatQc = (l: LaporanQc) =>
  [
    `Pemeriksa kualitas (${l.tujuan}, ${l.rasio}): ${l.ringkasan.lolos} kelompok lolos, ${l.ringkasan.gagal} kaku, ${l.ringkasan.saran} saran`,
    ...l.hasil.map((h) => `  ${h.jenis === "kaku" ? "✗" : "·"} [${h.aturan}] ${h.artefak}: ${h.pesan}`),
  ].join("\n");

/** Menulis 05-render/laporan-qc.json dan laporan-qc.md. */
export const tulisLaporanQc = (folder: string, l: LaporanQc) => {
  tulisJson(path.join(folder, "05-render", "laporan-qc.json"), l);
  const baris = (jenis: HasilQc["jenis"]) => l.hasil.filter((h) => h.jenis === jenis).map((h) => `| ${h.aturan} | ${h.artefak} | ${h.pesan.replace(/\|/g, "\\|")} |`);
  const tabel = (judul: string, xs: string[]) => [`## ${judul}`, "", ...(xs.length ? ["| Aturan | Artefak | Pesan |", "| --- | --- | --- |", ...xs] : ["Tidak ada."]), ""];
  writeFileSync(
    path.join(folder, "05-render", "laporan-qc.md"),
    [
      `# Laporan pemeriksa kualitas`,
      "",
      `- Tujuan: ${l.tujuan} · rasio ${l.rasio}`,
      `- Waktu: ${l.dibuat}`,
      `- ${l.ringkasan.gagal ? `**${l.ringkasan.gagal} aturan kaku gagal**` : "Semua aturan kaku lolos"}, ${l.ringkasan.saran} saran`,
      "",
      ...tabel("Kaku", baris("kaku")),
      ...tabel("Saran", baris("saran")),
    ].join("\n"),
  );
};

// ---------- Gerbang ----------
export const TAHAP_GERBANG = ["alur", "naskah", "storyboard", "tinjauan", "render"] as const;
export type TahapGerbang = (typeof TAHAP_GERBANG)[number];

export class GerbangDitolak extends Error {
  constructor(
    pesan: string,
    public hasil: HasilQc[] = [],
  ) {
    super(pesan);
  }
}

/** Menyetujui gerbang sebuah tahap (PRD §8.1-3). Melempar GerbangDitolak beserta alasannya. */
export const setujui = (folder: string, tahap: TahapGerbang, o: { terimaUsang?: boolean } = {}) => {
  const k = bacaKeadaan(folder);
  const v = k.video;
  const pada = new Date().toISOString();
  const usangTahap = (t: Usang["tahap"]) => k.usang.filter((u) => u.tahap === t);
  const tolakUsang = (t: Usang["tahap"]) => {
    const u = usangTahap(t);
    if (u.length) throw new GerbangDitolak(`${t} usang: ${u.map((x) => x.alasan).join("; ")}`);
  };

  switch (tahap) {
    case "alur": {
      if (!k.ada.alur) throw new GerbangDitolak("Belum ada 02-naskah/alur.json. Jalankan hub alur");
      tolakUsang("alur");
      const r = AlurVideoSchema.safeParse(bacaJson(path.join(folder, "02-naskah", "alur.json")));
      if (!r.success) throw new GerbangDitolak(`alur.json tidak valid: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
      v.gerbang.alur = { ...v.gerbang.alur, status: "disetujui", pada };
      if (v.tahap_aktif === "alur" || v.tahap_aktif === "ide") v.tahap_aktif = "naskah";
      break;
    }
    case "naskah": {
      if (!k.ada.naskah) throw new GerbangDitolak("Belum ada 02-naskah/naskah.md. Jalankan hub naskah");
      if (k.galat && !k.ada.storyboard) throw new GerbangDitolak(k.galat);
      tolakUsang("alur");
      tolakUsang("naskah");
      aturKunci(folder, true);
      // Naskah tulisan tangan atau dari rekaman tanpa alur: setujui gerbang alur agar pipeline lanjut ke storyboard.
      if (!k.ada.alur) {
        const v2 = bacaVideo(folder);
        if (v2.gerbang.alur?.status !== "disetujui") {
          v2.gerbang.alur = { ...v2.gerbang.alur, status: "disetujui", pada };
          tulisVideo(folder, v2);
        }
      }
      return;
    }
    case "storyboard": {
      const l = periksaKualitas(folder, "storyboard", { terimaUsang: o.terimaUsang });
      const kaku = l.hasil.filter((h) => h.jenis === "kaku");
      if (kaku.length) throw new GerbangDitolak(`Storyboard belum bisa disetujui: ${kaku.length} aturan kaku gagal`, kaku);
      v.gerbang.storyboard = { ...v.gerbang.storyboard, status: "disetujui", pada };
      v.jejak = { ...v.jejak, storyboard: { disetujui: true, scene: k.sidik.scene } };
      if (["storyboard", "naskah", "alur", "ide"].includes(v.tahap_aktif)) v.tahap_aktif = "suara";
      break;
    }
    case "tinjauan": {
      if (!k.terkunci) throw new GerbangDitolak("Kunci naskah dulu; tinjauan berlaku untuk naskah terkunci");
      v.gerbang.tinjauan = { status: "disetujui", pada };
      v.jejak = { ...v.jejak, tinjauan: { naskah: k.sidik.naskah } };
      break;
    }
    case "render": {
      const berkas = v.gerbang.render?.berkas;
      if (typeof berkas !== "string" || !existsSync(path.join(folder, berkas))) throw new GerbangDitolak("Belum ada hasil render final. Jalankan hub render");
      tolakUsang("render");
      v.gerbang.render = { ...v.gerbang.render, status: "disetujui", pada };
      v.tahap_aktif = "selesai";
      break;
    }
  }
  tulisVideo(folder, v);
};

/** Menandai aset scene sudah dicek pemilik (status_cek "dicek"). `id` boleh id scene atau nama berkas aset. */
export const tandaiDicek = (folder: string, ids: string[]) => {
  const fSb = path.join(folder, "03-storyboard", "storyboard.json");
  const sb = bacaJson<{ scenes: (Record<string, unknown> & { id: string; aset?: string })[] }>(fSb);
  if (!sb) throw new Error("Belum ada storyboard");
  const ditandai: string[] = [];
  for (const id of ids) {
    const s = sb.scenes.find((x) => x.id === id || x.aset === id);
    if (!s) throw new Error(`Scene atau aset "${id}" tidak ada di storyboard`);
    if (s.aset) {
      const f = path.join(folder, "03-storyboard", "aset", `${s.aset}.json`);
      const isi = bacaJson<Record<string, unknown>>(f);
      if (!isi) throw new Error(`Berkas aset ${s.aset}.json tidak ada`);
      tulisJson(f, { ...isi, status_cek: "dicek" });
    } else {
      for (const kunci of ["kode", "terminal", "diagram", "compare"]) {
        const x = s[kunci] as Record<string, unknown> | undefined;
        if (x) s[kunci] = { ...x, status_cek: "dicek" };
      }
    }
    ditandai.push(s.id);
  }
  tulisJson(fSb, sb);
  return ditandai;
};

/** Dipanggil setelah transkrip disimpan (hub suara). */
export const catatSuara = (folder: string, skor: number) => {
  const v = bacaVideo(folder);
  const sidik = hitungSidik(folder, v.ide);
  v.gerbang.suara = { status: skor >= ATURAN.suara.batas_cocok ? "lolos" : "di bawah batas", kecocokan: Math.round(skor * 1000) / 1000, pada: new Date().toISOString() };
  v.jejak = { ...v.jejak, suara: { naskah: sidik.naskah } };
  if (["suara", "storyboard"].includes(v.tahap_aktif)) v.tahap_aktif = "render";
  tulisVideo(folder, v);
};

/** Nama hasil render: seri, video, rasio, versi (PRD §8.9-4). */
export const namaRender = (folder: string, rasio: RasioId, draf: boolean) => {
  const v = bacaVideo(folder);
  const versi = rasio === v.ide.format ? (v.gerbang.render?.versi ?? 0) + 1 : versiRenderTurunan(folder, rasio);
  return { nama: `${v.seri ?? "lepas"}-${v.id}-${rasio.replace(":", "x")}${draf ? "-draf" : `-v${versi}`}.mp4`, versi };
};

/** Dipanggil setelah render final selesai: gerbang render menunggu review. */
export const catatRender = (folder: string, o: { berkas: string; versi: number; rasio: RasioId }) => {
  const v = bacaVideo(folder);
  // Render rasio turunan dicatat di berkas turunannya; gerbang render milik format utama.
  if (o.rasio !== v.ide.format) return catatRenderTurunan(folder, o.rasio, o);
  const sidik = hitungSidik(folder, v.ide);
  v.gerbang.render = { status: "menunggu review", versi: o.versi, rasio: o.rasio, berkas: path.relative(folder, o.berkas).replace(/\\/g, "/"), pada: new Date().toISOString() };
  v.jejak = { ...v.jejak, render: { isi: sidikRender(sidik) } };
  v.tahap_aktif = "render";
  tulisVideo(folder, v);
};

export const relatifRoot = (f: string) => path.relative(ROOT, f);
