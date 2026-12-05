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
import { buatSrt } from "../lib/caption";
import { bagiRender, hitungWaktuScene, msKeFrame, totalMs } from "../lib/waktu";
import { bacaNaskah, teksKalimat, type Naskah } from "../naskah";
import { periksaVideo, type HasilAturan } from "../schema/validasi";
import { adaCaption } from "../schema";
import { drafNaskahDariKata, selaraskan, type KataWhisper, type LaporanSelaras } from "../suara/selaras";
import { catatRender, catatSuara, namaRender, periksaKualitas, tulisLaporanQc, type LaporanQc } from "./gerbang";
import { hash, hitungSidik } from "./jejak";
import { segarkanWaktuMetadata } from "./metadata";
import { aturKunci, bacaSeri, bacaVideo, tulisVideo } from "./produksi";
import { bacaProyek, buatProps, ROOT } from "./proyek";
import { jalankan, normalisasiKenyaringan, pathFfmpeg, praprosesAudio, transkripsi, WHISPER_BAWAAN } from "./suara";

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

const simpanHasilSelaras = (
  folder: string,
  o: {
    naskah: Naskah;
    kpdSeri: number;
    whisper: KataWhisper[];
    rekaman: string;
    model: string;
    durasi_ms: number;
    potong: { awal_ms: number; akhir_ms: number };
    audioSumber: string;
    paksa?: boolean;
    log?: (s: string) => void;
  },
) => {
  const folderSuara = path.join(folder, "04-suara");
  mkdirSync(folderSuara, { recursive: true });
  const { transkrip, laporan } = selaraskan({ kalimat: teksKalimat(o.naskah), whisper: o.whisper, audio: { berkas: "04-suara/narasi.wav", durasi_ms: o.durasi_ms }, kpd: o.kpdSeri });
  const k = transkrip.kata;
  const kpd = k.length / Math.max((k[k.length - 1].selesai_ms - k[0].mulai_ms) / 1000, 1);
  const info: InfoSuara = { rekaman: o.rekaman, model: o.model, kpd, kpd_seri: o.kpdSeri, durasi_ms: o.durasi_ms, potong: o.potong };
  const batas = ATURAN.suara.batas_cocok;
  const diterima = laporan.skor >= batas || Boolean(o.paksa);

  writeFileSync(path.join(folderSuara, "laporan.md"), laporanSuaraMd(laporan, info));
  const lengkap: LaporanSuara = { ...laporan, ...info, batas, diterima, dibuat: new Date().toISOString() };
  writeFileSync(path.join(folderSuara, "laporan.json"), JSON.stringify(lengkap, null, 1) + "\n");
  if (!diterima) {
    if (o.audioSumber.endsWith("narasi-baru.wav")) rmSync(o.audioSumber, { force: true });
  } else {
    const tujuanNarasi = path.join(folderSuara, "narasi.wav");
    if (path.resolve(o.audioSumber) !== path.resolve(tujuanNarasi)) copyFileSync(o.audioSumber, tujuanNarasi);
    writeFileSync(path.join(folderSuara, "transkrip.json"), JSON.stringify(transkrip, null, 1) + "\n");
    catatSuara(folder, laporan.skor);
    try {
      if (segarkanWaktuMetadata(folder)) o.log?.("Waktu chapter metadata disegarkan dari rekaman");
    } catch {
      // Metadata belum bisa dihitung ulang (misalnya storyboard belum ada); tandanya muncul sebagai usang.
    }
  }
  return { laporan: lengkap, tersimpan: diterima, transkrip };
};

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
  const hasil = simpanHasilSelaras(folder, {
    naskah: p.naskah,
    kpdSeri,
    whisper,
    rekaman: path.basename(rekaman),
    model,
    durasi_ms: pra.durasi_ms,
    potong: pra.potong,
    audioSumber: pra.narasi,
    paksa: o.paksa,
    log: o.log,
  });
  if (hasil.tersimpan && existsSync(pra.narasi)) rmSync(pra.narasi, { force: true });
  o.progres?.(1, hasil.tersimpan ? "Selesai" : "Ditolak");
  return { laporan: hasil.laporan, tersimpan: hasil.tersimpan };
};

export type TranskripMentah = {
  rekaman: string;
  model: string;
  durasi_ms: number;
  potong: { awal_ms: number; akhir_ms: number };
  kata: KataWhisper[];
  draf_md: string;
  dibuat: string;
};

/**
 * Jalur rekaman tanpa naskah (PRD §5-4, F26): unggah rekaman → praproses + Whisper
 * → susun draf 02-naskah/naskah.md (belum terkunci) dan simpan 04-suara/transkrip-mentah.json
 * untuk dikoreksi pemilik sebelum dikunci dan diselaraskan.
 */
export const transkripsiTanpaNaskah = async (folder: string, o: Pelapor & { rekaman?: string; model?: typeof WHISPER_BAWAAN.model } = {}) => {
  const v = bacaVideo(folder);
  const seri = bacaSeri(v);
  const rekaman = o.rekaman ? path.resolve(o.rekaman) : cariRekaman(folder);
  if (!rekaman || !existsSync(rekaman)) throw new Error(`Rekaman tidak ditemukan. Taruh berkas audio di ${path.join(folder, "04-suara")}.`);
  const folderSuara = path.join(folder, "04-suara");

  o.log?.(`Rekaman tanpa naskah: ${path.basename(rekaman)}`);
  o.progres?.(0.02, "Praproses audio");
  const pra = await praprosesAudio(rekaman, folderSuara, { namaNarasi: "narasi-mentah.wav" });

  const model = o.model ?? WHISPER_BAWAAN.model;
  o.progres?.(0.1, `Transkripsi Whisper (${model})`);
  const { kata, dariCache } = await transkripsi(pra.whisper, {
    folder: path.join(ROOT, "data", "whisper"),
    model,
    glosarium: seri?.glosarium,
    cache: path.join(folderSuara, "whisper"),
    onProgress: (x) => o.progres?.(0.1 + x * 0.85, `Transkripsi Whisper (${model})`),
  });
  o.log?.(`${kata.length} kata${dariCache ? " (dari cache)" : ""}`);

  const fNaskah = path.join(folder, "02-naskah", "naskah.md");
  const versi = existsSync(fNaskah) ? bacaNaskah(readFileSync(fNaskah, "utf8")).versi + 1 : 1;
  const { md, kalimat } = drafNaskahDariKata(kata, { versi });
  const mentah: TranskripMentah = {
    rekaman: path.basename(rekaman),
    model,
    durasi_ms: pra.durasi_ms,
    potong: pra.potong,
    kata,
    draf_md: md,
    dibuat: new Date().toISOString(),
  };
  writeFileSync(path.join(folderSuara, "transkrip-mentah.json"), JSON.stringify(mentah, null, 1) + "\n");

  if (existsSync(fNaskah) && bacaNaskah(readFileSync(fNaskah, "utf8")).terkunci) {
    throw new Error("Naskah sudah terkunci. Buka kunci dulu sebelum menimpa dari rekaman.");
  }
  mkdirSync(path.dirname(fNaskah), { recursive: true });
  writeFileSync(fNaskah, md);
  v.tahap_aktif = "naskah";
  v.gerbang.naskah = { status: "menunggu review", versi };
  tulisVideo(folder, v);
  o.progres?.(1, "Selesai");
  return { mentah, kalimat: kalimat.length, versi };
};

/**
 * Mengunci naskah hasil koreksi transkrip rekaman tanpa naskah dan langsung
 * menyelaraskannya dengan 04-suara/transkrip-mentah.json → siap ke storyboard (PRD F26).
 */
export const terimaTranskripTanpaNaskah = (folder: string, o: { md?: string; paksa?: boolean; log?: (s: string) => void } = {}) => {
  const fMentah = path.join(folder, "04-suara", "transkrip-mentah.json");
  if (!existsSync(fMentah)) throw new Error("Belum ada 04-suara/transkrip-mentah.json. Jalankan transkripsi rekaman dulu.");
  const mentah = JSON.parse(readFileSync(fMentah, "utf8")) as TranskripMentah;
  const fNaskah = path.join(folder, "02-naskah", "naskah.md");
  if (o.md !== undefined) {
    if (existsSync(fNaskah) && bacaNaskah(readFileSync(fNaskah, "utf8")).terkunci) throw new Error("Naskah sudah terkunci. Buka kunci dulu.");
    const dicek = bacaNaskah(o.md);
    if (dicek.terkunci) throw new Error("Kunci naskah lewat tombol/perintah terima transkrip, bukan frontmatter.");
    mkdirSync(path.dirname(fNaskah), { recursive: true });
    writeFileSync(fNaskah, o.md);
  }
  if (!existsSync(fNaskah)) throw new Error("Belum ada 02-naskah/naskah.md.");
  const naskahDraft = bacaNaskah(readFileSync(fNaskah, "utf8"));
  if (!naskahDraft.kalimat.length) throw new Error("Naskah tidak boleh kosong.");

  const v = bacaVideo(folder);
  const kpdSeri = bacaSeri(v)?.bible.kecepatan_bicara_kpd ?? 2.5;
  const sumberAudio = path.join(folder, "04-suara", "narasi-mentah.wav");
  const audioNarasi = existsSync(sumberAudio) ? sumberAudio : path.join(folder, "04-suara", "narasi.wav");
  if (!existsSync(audioNarasi)) throw new Error("Audio narasi-mentah.wav tidak ditemukan.");

  const hasil = simpanHasilSelaras(folder, {
    naskah: naskahDraft,
    kpdSeri,
    whisper: mentah.kata,
    rekaman: mentah.rekaman,
    model: mentah.model,
    durasi_ms: mentah.durasi_ms,
    potong: mentah.potong,
    audioSumber: audioNarasi,
    paksa: o.paksa,
    log: o.log,
  });
  if (!hasil.tersimpan) return { ...hasil, terkunci: false };

  const naskahTerkunci = aturKunci(folder, true);
  const v2 = bacaVideo(folder);
  const pada = new Date().toISOString();
  if (v2.gerbang.alur?.status !== "disetujui") v2.gerbang.alur = { ...v2.gerbang.alur, status: "disetujui", pada, versi: v2.gerbang.alur?.versi ?? 1 };
  const sidik = hitungSidik(folder, v2.ide);
  v2.jejak = { ...v2.jejak, alur: { ide: sidik.ide }, naskah: { alur: sidik.alur }, suara: { naskah: sidik.naskah } };
  v2.tahap_aktif = "storyboard";
  tulisVideo(folder, v2);
  return { ...hasil, naskah: naskahTerkunci, terkunci: true };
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

/** Menggabungkan segmen MP4 hasil render per bagian tanpa encode ulang video (PRD F28). */
export const gabungBagianMp4 = async (bagian: string[], keluar: string, adaAudio: boolean) => {
  if (!bagian.length) throw new Error("Tidak ada bagian MP4 untuk digabung.");
  if (bagian.length === 1) {
    copyFileSync(bagian[0], keluar);
    return;
  }
  const ff = pathFfmpeg();
  const dir = path.dirname(keluar);
  const id = `${process.pid}-${Date.now()}`;
  const daftar = path.join(dir, `.concat-${id}.txt`);
  const videoGabung = path.join(dir, `.video-${id}.mp4`);
  const audioGabung = path.join(dir, `.audio-${id}.wav`);
  writeFileSync(daftar, bagian.map((f) => `file '${path.resolve(f).replace(/'/g, "'\\''")}'`).join("\n") + "\n");
  try {
    await jalankan(ff, ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", daftar, "-c:v", "copy", "-an", videoGabung]);
    if (!adaAudio) {
      renameSync(videoGabung, keluar);
      return;
    }
    const inputs = bagian.flatMap((f) => ["-i", path.resolve(f)]);
    const filter = `${bagian.map((_, i) => `[${i}:a]`).join("")}concat=n=${bagian.length}:v=0:a=1[a]`;
    await jalankan(ff, ["-y", "-hide_banner", "-loglevel", "error", ...inputs, "-filter_complex", filter, "-map", "[a]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", audioGabung]);
    await jalankan(ff, ["-y", "-hide_banner", "-loglevel", "error", "-i", videoGabung, "-i", audioGabung, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", keluar]);
  } finally {
    rmSync(daftar, { force: true });
    rmSync(videoGabung, { force: true });
    rmSync(audioGabung, { force: true });
  }
};

/**
 * Render final hanya jika pemeriksa kualitas lolos (semua gerbang, suara,
 * aset dicek, logo, lisensi). `draf` merender pratinjau: hanya data rusak
 * yang menghalangi, hasilnya tidak masuk gerbang render.
 * Video panjang otomatis dirender per bagian lalu digabung (PRD F28).
 */
export const renderVideo = async (
  folder: string,
  o: Pelapor & { rasio?: RasioId; draf?: boolean; safezone?: boolean; perBagian?: boolean; bagianDetik?: number; ulang?: boolean } = {},
) => {
  const draf = Boolean(o.draf);
  const laporan = periksaKualitas(folder, draf ? "draf" : "render", { rasio: o.rasio });
  tulisLaporanQc(folder, laporan);
  if (laporan.ringkasan.gagal) throw new RenderDitolak(laporan);
  const { props, berkasProps, folderRender } = tulisProps(folder, o);
  const { nama, versi } = namaRender(folder, props.rasio, draf);
  const akhir = path.join(folderRender, nama);
  const mentah = akhir.replace(/\.mp4$/, "-mentah.mp4");
  const fps = RASIO[props.rasio].fps;
  const durasiMs = totalMs(props.transkrip);
  const totalFrame = msKeFrame(durasiMs, fps);
  const pakaiBagian = o.perBagian === true || (o.perBagian !== false && durasiMs / 1000 > ATURAN.render.panjang_detik);
  const maksFrame = Math.max(1, Math.round((o.bagianDetik ?? ATURAN.render.bagian_detik) * fps));
  const bagian = pakaiBagian ? bagiRender(hitungWaktuScene(props.scenes, props.transkrip, fps), totalFrame, maksFrame) : [];

  o.progres?.(0, "Render");
  let folderBagian: string | null = null;
  if (bagian.length > 1) {
    const sidikProps = hash(readFileSync(berkasProps, "utf8"));
    folderBagian = path.join(folderRender, `.bagian-${props.rasio.replace(":", "x")}-${sidikProps}`);
    mkdirSync(folderBagian, { recursive: true });
    const bundel = path.join(ROOT, "data", "bundel");
    o.log?.(`Video ${(durasiMs / 1000).toFixed(1)} dtk dirender dalam ${bagian.length} bagian`);
    o.progres?.(0.02, "Membuat bundel");
    await jalankanRemotion(["bundle", `--out-dir=${bundel}`, `--public-dir=${folder}`], { log: o.log });
    const berkasBagian: string[] = [];
    for (const b of bagian) {
      const f = path.join(folderBagian, `bagian-${String(b.indeks + 1).padStart(3, "0")}.mp4`);
      berkasBagian.push(f);
      if (!o.ulang && existsSync(f) && statSync(f).size > 0) {
        o.log?.(`Bagian ${b.indeks + 1}/${bagian.length} (frame ${b.frame_mulai}–${b.frame_selesai}): sudah ada, dilewati`);
        continue;
      }
      o.log?.(`Bagian ${b.indeks + 1}/${bagian.length} (frame ${b.frame_mulai}–${b.frame_selesai})`);
      await jalankanRemotion(
        ["render", bundel, idKomposisi(props.rasio), f, `--frames=${b.frame_mulai}-${b.frame_selesai}`, `--props=${berkasProps}`],
        {
          log: o.log,
          progres: (x) => o.progres?.(0.05 + ((b.indeks + x) / bagian.length) * 0.85, `Bagian ${b.indeks + 1}/${bagian.length}`),
        },
      );
    }
    o.progres?.(0.92, "Menggabungkan bagian");
    await gabungBagianMp4(berkasBagian, mentah, Boolean(props.transkrip.audio.berkas || props.musik));
  } else {
    await jalankanRemotion(["render", idKomposisi(props.rasio), mentah, `--props=${berkasProps}`, `--public-dir=${folder}`], o);
  }

  if (props.transkrip.audio.berkas || props.musik) {
    o.progres?.(0.97, "Normalisasi kenyaringan -14 LUFS");
    const { sebelum_lufs } = await normalisasiKenyaringan(mentah, akhir);
    rmSync(mentah);
    o.log?.(`Kenyaringan ${sebelum_lufs.toFixed(1)} → -14 LUFS`);
  } else {
    copyFileSync(mentah, akhir);
    rmSync(mentah);
  }
  if (folderBagian) rmSync(folderBagian, { recursive: true, force: true });
  if (!draf) catatRender(folder, { berkas: akhir, versi, rasio: props.rasio });
  eksporSrt(folder, { rasio: props.rasio });
  o.progres?.(1, "Selesai");
  return { berkas: akhir, laporan, draf, jumlahBagian: bagian.length || 1 };
};

/** Mengekspor caption video ke berkas SubRip (.srt) di 05-render/ (PRD F21). */
export const eksporSrt = (folder: string, o: { rasio?: RasioId } = {}) => {
  const props = buatProps(bacaProyek(folder), { rasio: o.rasio });
  if (!adaCaption({ transkrip: props.transkrip })) throw new Error("Video ini belum punya suara, jadi tidak memakai caption. Tambahkan rekaman atau suara AI dulu untuk mengekspor SRT.");
  const rasio = RASIO[props.rasio];
  const waktu = hitungWaktuScene(props.scenes, props.transkrip, rasio.fps);
  const { srt, jumlah } = buatSrt({
    kata: props.transkrip.kata,
    awalScene: new Set(waktu.map((w) => w.kata_mulai)),
    maksKarakter: rasio.caption_maks_karakter,
    maksBaris: ATURAN.caption.maks_baris,
    jedaMs: ATURAN.caption.jeda_halaman_ms,
    akhirMs: totalMs(props.transkrip),
  });
  const folderRender = path.join(folder, "05-render");
  mkdirSync(folderRender, { recursive: true });
  const nama = `caption-${props.rasio.replace(":", "x")}.srt`;
  const berkas = path.join(folderRender, nama);
  writeFileSync(berkas, srt);
  return { berkas, nama, jumlah, rasio: props.rasio, perkiraan: props.transkrip.perkiraan };
};

/** Thumbnail tersimpan: cuplikan frame scene, atau desain sampul (lihat thumbnail.ts). */
export type ThumbnailJson = { jenis?: "scene" | "desain"; scene?: string; posisi?: number; varian?: number; rasio: RasioId; berkas: string; dibuat: string };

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
  const t: ThumbnailJson = { jenis: "scene", scene: o.scene, posisi, rasio: props.rasio, berkas: `05-render/${nama}`, dibuat: new Date().toISOString() };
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
