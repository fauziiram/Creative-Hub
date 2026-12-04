/**
 * Langkah panjang yang dipakai CLI dan Studio web: suara (praproses,
 * Whisper, penyelarasan), still per scene, dan render MP4. Setiap langkah
 * melapor lewat `log` dan `progres` (0..1) supaya antrean job bisa
 * menampilkan langkah yang sedang berjalan.
 */
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ATURAN } from "../config/aturan";
import { RASIO, idKomposisi, type RasioId } from "../config/rasio";
import { hitungWaktuScene } from "../lib/waktu";
import { teksKalimat } from "../naskah";
import { periksaVideo, type HasilAturan } from "../schema/validasi";
import { selaraskan, type LaporanSelaras } from "../suara/selaras";
import { catatRender, catatSuara, namaRender, periksaKualitas, tulisLaporanQc, type LaporanQc } from "./gerbang";
import { segarkanWaktuMetadata } from "./metadata";
import { bacaProyek, buatProps, ROOT } from "./proyek";
import { normalisasiKenyaringan, praprosesAudio, transkripsi, WHISPER_BAWAAN } from "./suara";

export type Pelapor = { log?: (s: string) => void; progres?: (x: number, langkah?: string) => void };

export const EKSTENSI_AUDIO = /\.(wav|mp3|m4a|aac|flac|ogg|opus|webm)$/i;

/** Rekaman terbaru di 04-suara/ (selain hasil praproses). */
export const cariRekaman = (folder: string) => {
  const dir = path.join(folder, "04-suara");
  const kandidat = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => EKSTENSI_AUDIO.test(f) && !f.startsWith("narasi"))
        .map((f) => path.join(dir, f))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
    : [];
  return kandidat[0] ?? null;
};

// ---------- Suara ----------
export type InfoSuara = { rekaman: string; model: string; kpd: number; kpd_seri: number; durasi_ms: number; potong: { awal_ms: number; akhir_ms: number } };
/** 04-suara/laporan.json: laporan penyelarasan beserta info rekaman (dibaca Studio). */
export type LaporanSuara = LaporanSelaras & InfoSuara & {
  batas: number;
  diterima: boolean;
  dibuat: string;
  /** "tts" kalau narasi dibuat suara AI (PRD F30); kosong = rekaman sendiri. */
  sumber?: "rekaman" | "tts";
  tts?: { penyedia: string; model: string; suara: string; kecepatan: number; karakter: number; dari_cache: number };
};

export const laporanSuaraMd = (l: LaporanSelaras, info: InfoSuara) =>
  [
    "# Laporan suara",
    "",
    `- Rekaman: \`${info.rekaman}\``,
    `- Model Whisper: ${info.model}`,
    `- Durasi setelah hening dipotong: ${(info.durasi_ms / 1000).toFixed(1)} detik (dipotong ${info.potong.awal_ms} ms di awal, ${info.potong.akhir_ms} ms di akhir)`,
    `- Kecepatan bicara: ${info.kpd.toFixed(2)} kata per detik`,
    `- Kecocokan dengan naskah: **${(l.skor * 100).toFixed(1)}%** (${l.skor >= ATURAN.suara.batas_cocok ? "diterima" : "ditolak, di bawah 80%"})`,
    "",
    "## Per kalimat",
    "",
    "| # | Cocok | Mulai | Selesai |",
    "| --- | --- | --- | --- |",
    ...l.kalimat.map((k) => `| ${k.i} | ${Math.round(k.skor * 100)}% | ${(k.mulai_ms / 1000).toFixed(2)} | ${(k.selesai_ms / 1000).toFixed(2)} |`),
    "",
    "## Terdengar mirip (periksa ejaan atau ucapan)",
    "",
    ...(l.mirip.length ? l.mirip.map((m) => `- #${m.i} **${m.naskah}** terdengar "${m.terdengar}" (${Math.round(m.cocok * 100)}%)`) : ["Tidak ada."]),
    "",
    "## Tidak terdengar (waktu diinterpolasi)",
    "",
    ...(l.interpolasi.length ? l.interpolasi.map((m) => `- #${m.i} ${m.naskah}`) : ["Tidak ada."]),
    "",
    "## Ada di rekaman, tidak ada di naskah",
    "",
    ...(l.tambahan.length ? l.tambahan.map((m) => `- ${(m.mulai_ms / 1000).toFixed(2)} s: ${m.teks}`) : ["Tidak ada."]),
    "",
  ].join("\n");

/**
 * Rekaman → 04-suara/transkrip.json. Kecocokan di bawah batas tidak disimpan
 * kecuali `paksa`; laporan tetap ditulis supaya bisa dibaca.
 */
export const prosesSuara = async (folder: string, o: Pelapor & { rekaman?: string; model?: typeof WHISPER_BAWAAN.model; paksa?: boolean } = {}) => {
  const p = bacaProyek(folder);
  const rekaman = o.rekaman ? path.resolve(o.rekaman) : cariRekaman(folder);
  if (!rekaman || !existsSync(rekaman)) throw new Error(`Rekaman tidak ditemukan. Taruh berkas audio di ${path.join(folder, "04-suara")}.`);
  if (!p.naskah.terkunci) o.log?.("! Naskah belum terkunci. Rekaman sebaiknya dibuat dari naskah yang sudah dikunci.");
  const folderSuara = path.join(folder, "04-suara");

  o.log?.(`Rekaman: ${path.basename(rekaman)}`);
  o.progres?.(0.02, "Praproses audio");
  // Audio baru menggantikan narasi.wav hanya setelah transkripnya diterima, supaya rekaman yang ditolak
  // tidak memisahkan audio dari transkrip yang masih dipakai (rekaman lama atau suara AI).
  const pra = await praprosesAudio(rekaman, folderSuara, { namaNarasi: "narasi-baru.wav" });

  const model = o.model ?? WHISPER_BAWAAN.model;
  o.progres?.(0.1, `Transkripsi Whisper (${model})`);
  const { kata: whisper, dariCache } = await transkripsi(pra.whisper, {
    folder: path.join(ROOT, "data", "whisper"),
    model,
    glosarium: p.seri?.glosarium,
    cache: path.join(folderSuara, "whisper"),
    onProgress: (x) => o.progres?.(0.1 + x * 0.8, `Transkripsi Whisper (${model})`),
  });
  o.log?.(`${whisper.length} kata${dariCache ? " (dari cache)" : ""}`);

  o.progres?.(0.92, "Menyelaraskan dengan naskah");
  const kpdSeri = p.seri?.bible.kecepatan_bicara_kpd ?? 2.5;
  const { transkrip, laporan } = selaraskan({ kalimat: teksKalimat(p.naskah), whisper, audio: { berkas: "04-suara/narasi.wav", durasi_ms: pra.durasi_ms }, kpd: kpdSeri });
  const k = transkrip.kata;
  const kpd = k.length / Math.max((k[k.length - 1].selesai_ms - k[0].mulai_ms) / 1000, 1);
  const info: InfoSuara = { rekaman: path.basename(rekaman), model, kpd, kpd_seri: kpdSeri, durasi_ms: pra.durasi_ms, potong: pra.potong };
  const batas = ATURAN.suara.batas_cocok;
  const diterima = laporan.skor >= batas || Boolean(o.paksa);

  writeFileSync(path.join(folderSuara, "laporan.md"), laporanSuaraMd(laporan, info));
  const lengkap: LaporanSuara = { ...laporan, ...info, batas, diterima, dibuat: new Date().toISOString() };
  writeFileSync(path.join(folderSuara, "laporan.json"), JSON.stringify(lengkap, null, 1) + "\n");
  if (!diterima) rmSync(pra.narasi, { force: true });
  else {
    renameSync(pra.narasi, path.join(folderSuara, "narasi.wav"));
    writeFileSync(path.join(folderSuara, "transkrip.json"), JSON.stringify(transkrip, null, 1) + "\n");
    catatSuara(folder, laporan.skor);
    try {
      if (segarkanWaktuMetadata(folder)) o.log?.("Waktu chapter metadata disegarkan dari rekaman");
    } catch {
      // Metadata belum bisa dihitung ulang (misalnya storyboard belum ada); tandanya muncul sebagai usang.
    }
  }
  o.progres?.(1, diterima ? "Selesai" : "Ditolak");
  return { laporan: lengkap, tersimpan: diterima };
};

// ---------- Remotion ----------
/**
 * Menjalankan Remotion CLI dari workspace remotion/. Tanpa `log`, keluarannya
 * langsung ke terminal; dengan `log`, setiap baris diteruskan dan "x/y" dibaca
 * sebagai progres.
 */
export const jalankanRemotion = (args: string[], o: Pelapor = {}) =>
  new Promise<void>((resolve, reject) => {
    const cli = [path.join(ROOT, "remotion", "node_modules"), path.join(ROOT, "node_modules")]
      .map((d) => path.join(d, "@remotion", "cli", "remotion-cli.js"))
      .find((f) => existsSync(f));
    if (!cli) return reject(new Error("Remotion CLI tidak ditemukan. Jalankan npm i di root repo."));
    const browser = process.env.CH_BROWSER ? [`--browser-executable=${process.env.CH_BROWSER}`] : [];
    const tangkap = Boolean(o.log || o.progres);
    const p = spawn(process.execPath, [cli, ...args, ...(["render", "still"].includes(args[0]) ? browser : [])], {
      cwd: path.join(ROOT, "remotion"),
      stdio: tangkap ? ["ignore", "pipe", "pipe"] : "inherit",
    });
    let ekor = "";
    const baca = (b: Buffer) => {
      const teks = b.toString().replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
      ekor = (ekor + teks).slice(-4000);
      for (const baris of teks.split(/[\r\n]+/).map((x) => x.trim()).filter(Boolean)) {
        const m = baris.match(/(Rendered|Encoded|Rendering)\D*(\d+)\/(\d+)/i);
        if (m && o.progres) o.progres(Number(m[2]) / Math.max(Number(m[3]), 1), m[1]);
        else o.log?.(baris);
      }
    };
    p.stdout?.on("data", baca);
    p.stderr?.on("data", baca);
    p.on("error", reject);
    p.on("close", (kode) => (kode === 0 ? resolve() : reject(new Error(`remotion keluar dengan kode ${kode}${tangkap ? `:\n${ekor.slice(-1500)}` : ""}`))));
  });

/** Menulis props renderer ke 05-render/props-<rasio>.json. */
export const tulisProps = (folder: string, o: { rasio?: RasioId; safezone?: boolean } = {}) => {
  const props = buatProps(bacaProyek(folder), { rasio: o.rasio });
  const hasil: HasilAturan[] = periksaVideo(props, RASIO[props.rasio].fps);
  const folderRender = path.join(folder, "05-render");
  mkdirSync(folderRender, { recursive: true });
  const berkasProps = path.join(folderRender, `props-${props.rasio.replace(":", "x")}.json`);
  writeFileSync(berkasProps, JSON.stringify({ ...props, debug_safezone: Boolean(o.safezone) }, null, 1));
  return { props, hasil, kaku: hasil.some((h) => h.jenis === "kaku"), berkasProps, folderRender };
};

export class RenderDitolak extends Error {
  constructor(public laporan: LaporanQc) {
    super(`Render ditolak: ${laporan.ringkasan.gagal} aturan kaku gagal (05-render/laporan-qc.md)`);
  }
}

/**
 * Render final hanya jika pemeriksa kualitas lolos (semua gerbang, suara,
 * aset dicek, logo, lisensi). `draf` merender pratinjau: hanya data rusak
 * yang menghalangi, hasilnya tidak masuk gerbang render.
 */
export const renderVideo = async (folder: string, o: Pelapor & { rasio?: RasioId; draf?: boolean; safezone?: boolean } = {}) => {
  const draf = Boolean(o.draf);
  const laporan = periksaKualitas(folder, draf ? "draf" : "render", { rasio: o.rasio });
  tulisLaporanQc(folder, laporan);
  if (laporan.ringkasan.gagal) throw new RenderDitolak(laporan);
  const { props, berkasProps, folderRender } = tulisProps(folder, o);
  const { nama, versi } = namaRender(folder, props.rasio, draf);
  const akhir = path.join(folderRender, nama);
  const mentah = akhir.replace(/\.mp4$/, "-mentah.mp4");
  o.progres?.(0, "Render");
  await jalankanRemotion(["render", idKomposisi(props.rasio), mentah, `--props=${berkasProps}`, `--public-dir=${folder}`], o);
  if (props.transkrip.audio.berkas) {
    o.progres?.(0.97, "Normalisasi kenyaringan -14 LUFS");
    const { sebelum_lufs } = await normalisasiKenyaringan(mentah, akhir);
    rmSync(mentah);
    o.log?.(`Kenyaringan ${sebelum_lufs.toFixed(1)} → -14 LUFS`);
  } else {
    copyFileSync(mentah, akhir);
    rmSync(mentah);
  }
  if (!draf) catatRender(folder, { berkas: akhir, versi, rasio: props.rasio });
  o.progres?.(1, "Selesai");
  return { berkas: akhir, laporan, draf };
};

export type ThumbnailJson = { scene: string; posisi: number; rasio: RasioId; berkas: string; dibuat: string };

export const bacaThumbnail = (folder: string): ThumbnailJson | null => {
  const f = path.join(folder, "05-render", "thumbnail.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as ThumbnailJson) : null;
};

/**
 * Thumbnail dari scene pilihan (PRD F23): satu frame tanpa caption, JPEG.
 * 16:9 diperkecil ke 1280×720 (ukuran anjuran YouTube); rasio lain ukuran penuh.
 * `posisi` 0..1 di dalam durasi scene.
 */
export const buatThumbnail = async (folder: string, o: Pelapor & { scene: string; posisi?: number; rasio?: RasioId }) => {
  const { props, folderRender } = tulisProps(folder, { rasio: o.rasio });
  const fps = RASIO[props.rasio].fps;
  const w = hitungWaktuScene(props.scenes, props.transkrip, fps).find((x) => x.scene.id === o.scene);
  if (!w) throw new Error(`Scene "${o.scene}" tidak ada di storyboard`);
  const posisi = Math.max(0, Math.min(1, o.posisi ?? 0.6));
  const frame = w.mulai_frame + Math.min(w.durasi_frame - 1, Math.floor(w.durasi_frame * posisi));
  const berkasProps = path.join(folderRender, "props-thumbnail.json");
  writeFileSync(berkasProps, JSON.stringify({ ...props, tanpa_caption: true, debug_safezone: false }, null, 1));
  const r = RASIO[props.rasio];
  const skala = r.width > r.height ? 1280 / r.width : 1;
  const nama = `thumbnail-${props.rasio.replace(":", "x")}.jpg`;
  const bundel = path.join(ROOT, "data", "bundel");
  o.progres?.(0.05, "Membuat bundel");
  await jalankanRemotion(["bundle", `--out-dir=${bundel}`, `--public-dir=${folder}`], { log: o.log });
  o.progres?.(0.6, `Frame ${frame} dari ${o.scene}`);
  await jalankanRemotion(
    ["still", bundel, idKomposisi(props.rasio), path.join(folderRender, nama), `--frame=${frame}`, `--props=${berkasProps}`, "--image-format=jpeg", "--jpeg-quality=90", `--scale=${skala}`, "--log=error"],
    { log: o.log },
  );
  rmSync(berkasProps, { force: true });
  const t: ThumbnailJson = { scene: o.scene, posisi, rasio: props.rasio, berkas: `05-render/${nama}`, dibuat: new Date().toISOString() };
  writeFileSync(path.join(folderRender, "thumbnail.json"), JSON.stringify(t, null, 2) + "\n");
  o.progres?.(1, "Selesai");
  return t;
};

/** Satu gambar per scene (di 60% durasinya) ke 05-render/still/. */
export const buatStill = async (folder: string, o: Pelapor & { rasio?: RasioId; safezone?: boolean } = {}) => {
  const { props, berkasProps, folderRender } = tulisProps(folder, o);
  const fps = RASIO[props.rasio].fps;
  const waktu = hitungWaktuScene(props.scenes, props.transkrip, fps);
  const bundel = path.join(ROOT, "data", "bundel");
  const keluar = path.join(folderRender, "still");
  mkdirSync(keluar, { recursive: true });
  o.progres?.(0, "Membuat bundel");
  await jalankanRemotion(["bundle", `--out-dir=${bundel}`, `--public-dir=${folder}`], { log: o.log });
  const berkas: string[] = [];
  for (const [i, w] of waktu.entries()) {
    o.progres?.(0.1 + (0.9 * i) / waktu.length, `Still ${w.scene.id}`);
    const frame = w.mulai_frame + Math.floor(w.durasi_frame * 0.6);
    const f = path.join(keluar, `${w.scene.id}-${w.scene.template}.png`);
    await jalankanRemotion(["still", bundel, idKomposisi(props.rasio), f, `--frame=${frame}`, `--props=${berkasProps}`, "--log=error"], { log: o.log });
    berkas.push(f);
    o.log?.(path.relative(folder, f));
  }
  o.progres?.(1, "Selesai");
  return berkas;
};
