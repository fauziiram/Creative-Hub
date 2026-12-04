// CLI Creative Hub. Jalankan dari root repo: npm run hub -- <perintah> ...
//
//   hub suara  <video> [rekaman]   praproses, transkripsi Whisper, selaraskan ke naskah
//   hub cek    <video> [--rasio]   periksa storyboard dengan aturan PRD
//   hub studio <video> [--rasio]   buka video ini di Remotion Studio
//   hub still  <video> [--rasio]   satu gambar per scene untuk ditinjau
//   hub render <video> [--rasio]   render MP4 ke 05-render/ (+ normalisasi -14 LUFS)
//
// <video> boleh id folder lengkap atau potongan unik ("redis").
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { RASIO, RASIO_IDS, idKomposisi, type RasioId } from "../config/rasio";
import { hitungWaktuScene } from "../lib/waktu";
import { teksKalimat } from "../naskah";
import { formatHasil, periksaVideo } from "../schema/validasi";
import { formatLaporanSelaras, selaraskan, type LaporanSelaras } from "../suara/selaras";
import { ROOT, bacaProyek, buatProps, cariFolderVideo, type Proyek } from "../node/proyek";
import { normalisasiKenyaringan, praprosesAudio, transkripsi, WHISPER_BAWAAN } from "../node/suara";

const BATAS_COCOK = 0.8;
const EKSTENSI_AUDIO = /\.(wav|mp3|m4a|aac|flac|ogg|opus|webm)$/i;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    rasio: { type: "string" },
    model: { type: "string" },
    safezone: { type: "boolean", default: false },
    paksa: { type: "boolean", default: false },
  },
});
const [perintah, kunci, berkasArg] = positionals;

const log = (s = "") => console.log(s);
const gagal = (pesan: string): never => {
  console.error(`\n✗ ${pesan}`);
  process.exit(1);
};

const rasioDari = (p: Proyek): RasioId => {
  const r = values.rasio ?? p.video.ide.format;
  if (!(RASIO_IDS as readonly string[]).includes(r)) gagal(`Rasio "${r}" tidak dikenal. Pilihan: ${RASIO_IDS.join(", ")}`);
  return r as RasioId;
};

/** Rekaman terbaru di 04-suara/ (selain hasil praproses). */
const cariRekaman = (folder: string) => {
  const dir = path.join(folder, "04-suara");
  const kandidat = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => EKSTENSI_AUDIO.test(f) && !f.startsWith("narasi"))
        .map((f) => path.join(dir, f))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
    : [];
  return kandidat[0] ?? null;
};

const laporanMd = (l: LaporanSelaras, info: { rekaman: string; model: string; kpd: number; durasi_ms: number; potong: { awal_ms: number; akhir_ms: number } }) =>
  [
    "# Laporan suara",
    "",
    `- Rekaman: \`${info.rekaman}\``,
    `- Model Whisper: ${info.model}`,
    `- Durasi setelah hening dipotong: ${(info.durasi_ms / 1000).toFixed(1)} detik (dipotong ${info.potong.awal_ms} ms di awal, ${info.potong.akhir_ms} ms di akhir)`,
    `- Kecepatan bicara: ${info.kpd.toFixed(2)} kata per detik`,
    `- Kecocokan dengan naskah: **${(l.skor * 100).toFixed(1)}%** (${l.skor >= BATAS_COCOK ? "diterima" : "ditolak, di bawah 80%"})`,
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

const suara = async (p: Proyek) => {
  const rekaman = berkasArg ? path.resolve(berkasArg) : cariRekaman(p.folder);
  if (!rekaman || !existsSync(rekaman)) return gagal(`Rekaman tidak ditemukan. Taruh berkas audio di ${path.join(p.folder, "04-suara")} atau sebutkan path-nya.`);
  if (!p.naskah.terkunci) log("! Naskah belum terkunci. Rekaman sebaiknya dibuat dari naskah yang sudah dikunci.");
  const folderSuara = path.join(p.folder, "04-suara");

  log(`Rekaman: ${path.relative(ROOT, rekaman)}`);
  log("1/3 Praproses audio (potong hening, 48 kHz dan 16 kHz)…");
  const pra = await praprosesAudio(rekaman, folderSuara);

  const model = (values.model ?? WHISPER_BAWAAN.model) as typeof WHISPER_BAWAAN.model;
  log(`2/3 Transkripsi Whisper (${model})…`);
  let terakhir = -1;
  const { kata: whisper, dariCache } = await transkripsi(pra.whisper, {
    folder: path.join(ROOT, "data", "whisper"),
    model,
    glosarium: p.seri?.glosarium,
    cache: path.join(folderSuara, "whisper"),
    onProgress: (x) => {
      const persen = Math.floor(x * 10) * 10;
      if (persen !== terakhir) process.stdout.write(`   ${persen}%\r`);
      terakhir = persen;
    },
  });
  log(`   ${whisper.length} kata${dariCache ? " (dari cache)" : ""}`);

  log("3/3 Menyelaraskan dengan naskah…");
  const kpdSeri = p.seri?.bible.kecepatan_bicara_kpd ?? 2.5;
  const { transkrip, laporan } = selaraskan({
    kalimat: teksKalimat(p.naskah),
    whisper,
    audio: { berkas: "04-suara/narasi.wav", durasi_ms: pra.durasi_ms },
    kpd: kpdSeri,
  });
  const k = transkrip.kata;
  const kpd = k.length / Math.max((k[k.length - 1].selesai_ms - k[0].mulai_ms) / 1000, 1);

  writeFileSync(path.join(folderSuara, "laporan.md"), laporanMd(laporan, { rekaman: path.basename(rekaman), model, kpd, durasi_ms: pra.durasi_ms, potong: pra.potong }));
  log("");
  log(formatLaporanSelaras(laporan, BATAS_COCOK));
  log(`Kecepatan bicara ${kpd.toFixed(2)} kata/detik (seri: ${kpdSeri})`);
  if (laporan.skor < BATAS_COCOK && !values.paksa) {
    return gagal(`Transkrip tidak disimpan. Rekaman terlalu berbeda dari naskah. Lihat 04-suara/laporan.md, atau pakai --paksa.`);
  }
  writeFileSync(path.join(folderSuara, "transkrip.json"), JSON.stringify(transkrip, null, 1) + "\n");
  log(`\n✓ 04-suara/transkrip.json dan laporan.md ditulis.`);
};

const cek = (p: Proyek) => {
  const props = buatProps(p, { rasio: rasioDari(p) });
  const hasil = periksaVideo(props, RASIO[props.rasio].fps);
  log(`${props.judul} · ${props.rasio} · ${props.scenes.length} scene · ${(props.transkrip.audio.durasi_ms / 1000).toFixed(1)} detik${props.transkrip.perkiraan ? " (waktu perkiraan, belum ada rekaman)" : ""}`);
  log(hasil.length ? formatHasil(hasil) : "✓ Semua aturan lolos.");
  return { props, kaku: hasil.some((h) => h.jenis === "kaku") };
};

/** Menjalankan Remotion CLI dari workspace remotion/ dengan props dan public dir video ini. */
const remotion = (args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const cli = [path.join(ROOT, "remotion", "node_modules"), path.join(ROOT, "node_modules")]
      .map((d) => path.join(d, "@remotion", "cli", "remotion-cli.js"))
      .find((f) => existsSync(f));
    if (!cli) return reject(new Error("Remotion CLI tidak ditemukan. Jalankan npm i di root repo."));
    const browser = process.env.CH_BROWSER ? [`--browser-executable=${process.env.CH_BROWSER}`] : [];
    const p = spawn(process.execPath, [cli, ...args, ...(["render", "still"].includes(args[0]) ? browser : [])], { cwd: path.join(ROOT, "remotion"), stdio: "inherit" });
    p.on("error", reject);
    p.on("close", (kode) => (kode === 0 ? resolve() : reject(new Error(`remotion keluar dengan kode ${kode}`))));
  });

const tulisProps = (p: Proyek) => {
  const { props, kaku } = cek(p);
  const folderRender = path.join(p.folder, "05-render");
  mkdirSync(folderRender, { recursive: true });
  const berkasProps = path.join(folderRender, `props-${props.rasio.replace(":", "x")}.json`);
  writeFileSync(berkasProps, JSON.stringify({ ...props, debug_safezone: values.safezone }, null, 1));
  return { props, kaku, berkasProps, folderRender };
};

const studio = async (p: Proyek) => {
  const { props, berkasProps } = tulisProps(p);
  log(`\nMembuka Studio: komposisi ${idKomposisi(props.rasio)} dengan data video ini.`);
  await remotion(["studio", `--props=${berkasProps}`, `--public-dir=${p.folder}`]);
};

const render = async (p: Proyek) => {
  const { props, kaku, berkasProps, folderRender } = tulisProps(p);
  if (kaku) return gagal("Ada aturan kaku yang dilanggar. Perbaiki storyboard dulu.");
  const nama = `${p.video.id}-${props.rasio.replace(":", "x")}`;
  const mentah = path.join(folderRender, `${nama}-mentah.mp4`);
  const akhir = path.join(folderRender, `${nama}.mp4`);
  await remotion(["render", idKomposisi(props.rasio), mentah, `--props=${berkasProps}`, `--public-dir=${p.folder}`]);
  if (props.transkrip.audio.berkas) {
    log("Normalisasi kenyaringan ke -14 LUFS…");
    const { sebelum_lufs } = await normalisasiKenyaringan(mentah, akhir);
    rmSync(mentah);
    log(`   ${sebelum_lufs.toFixed(1)} → -14 LUFS`);
  } else {
    copyFileSync(mentah, akhir);
    rmSync(mentah);
  }
  log(`\n✓ ${path.relative(ROOT, akhir)}`);
};

/** Satu gambar per scene (di 60% durasinya) untuk ditinjau cepat tanpa render penuh. */
const still = async (p: Proyek) => {
  const { props, berkasProps, folderRender } = tulisProps(p);
  const fps = RASIO[props.rasio].fps;
  const waktu = hitungWaktuScene(props.scenes, props.transkrip, fps);
  const bundel = path.join(ROOT, "data", "bundel");
  const keluar = path.join(folderRender, "still");
  mkdirSync(keluar, { recursive: true });
  log("Membuat bundel…");
  await remotion(["bundle", `--out-dir=${bundel}`, `--public-dir=${p.folder}`]);
  for (const w of waktu) {
    const frame = w.mulai_frame + Math.floor(w.durasi_frame * 0.6);
    const berkas = path.join(keluar, `${w.scene.id}-${w.scene.template}.png`);
    await remotion(["still", bundel, idKomposisi(props.rasio), berkas, `--frame=${frame}`, `--props=${berkasProps}`, "--log=error"]);
    log(`   ${path.relative(p.folder, berkas)}`);
  }
  log(`\n✓ ${waktu.length} gambar di ${path.relative(ROOT, keluar)}`);
};

const BANTUAN = `Pemakaian: npm run hub -- <perintah> <video> [opsi]

  suara  <video> [rekaman]  rekaman → 04-suara/transkrip.json (Whisper + penyelarasan)
         --model <nama>     model Whisper (bawaan ${WHISPER_BAWAAN.model}): small, medium, large-v3-turbo
         --paksa            simpan transkrip walau kecocokan di bawah 80%
  cek    <video>            periksa storyboard dengan aturan PRD
  studio <video>            buka di Remotion Studio dengan audio dan data video ini
  still  <video>            satu gambar per scene ke 05-render/still/
  render <video>            render MP4 ke 05-render/

  Opsi umum: --rasio 9:16|16:9  --safezone`;

try {
  if (!perintah || !kunci) {
    log(BANTUAN);
    process.exit(perintah ? 1 : 0);
  }
  const proyek = bacaProyek(cariFolderVideo(kunci));
  const aksi: Record<string, (p: Proyek) => unknown> = { suara, cek, studio, still, render };
  if (!aksi[perintah]) gagal(`Perintah "${perintah}" tidak dikenal.\n\n${BANTUAN}`);
  await aksi[perintah](proyek);
} catch (e) {
  gagal(e instanceof Error ? e.message : String(e));
}
