// CLI Creative Hub. Jalankan dari root repo: npm run hub -- <perintah> ...
// Daftar perintah ada di BANTUAN di bawah. <video> boleh id folder lengkap
// atau potongan unik ("redis"). Setiap perintah yang mengubah video menulis
// ulang README.md video itu.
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
import { aturKunci, buatVideo, konteksBawaan, revisiNaskah, tahapAlur, tahapAset, tahapNaskah, tahapStoryboard, type Konteks } from "../node/produksi";
import type { CatatanPanggilan } from "../llm/skill";
import { readFileSync } from "node:fs";
import { ATURAN } from "../config/aturan";
import {
  bacaVideo,
  buatSeri,
  catatRender,
  catatSuara,
  daftarVideo,
  formatQc,
  GerbangDitolak,
  langkahBerikut,
  namaRender,
  periksaKualitas,
  setujui,
  TAHAP_GERBANG,
  tandaiDicek,
  tulisLaporanQc,
  tulisRingkasan,
  type TahapGerbang,
  type Tujuan,
} from "../node";

const BATAS_COCOK = ATURAN.suara.batas_cocok;
const EKSTENSI_AUDIO = /\.(wav|mp3|m4a|aac|flac|ogg|opus|webm)$/i;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    rasio: { type: "string" },
    model: { type: "string" },
    safezone: { type: "boolean", default: false },
    paksa: { type: "boolean", default: false },
    seri: { type: "string" },
    format: { type: "string" },
    durasi: { type: "string" },
    penonton: { type: "string" },
    judul: { type: "string" },
    scene: { type: "string" },
    ulang: { type: "boolean", default: false },
    draf: { type: "boolean", default: false },
    sensitif: { type: "boolean", default: false },
    untuk: { type: "string" },
    "terima-usang": { type: "boolean", default: false },
    nama: { type: "string" },
    tema: { type: "string" },
    kategori: { type: "string" },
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
  catatSuara(p.folder, laporan.skor);
  log(`\n✓ 04-suara/transkrip.json dan laporan.md ditulis.`);
};

/** Aturan data saja (periksaVideo): syarat minimal supaya renderer tidak rusak. */
const cekData = (p: Proyek) => {
  const props = buatProps(p, { rasio: rasioDari(p) });
  const hasil = periksaVideo(props, RASIO[props.rasio].fps);
  log(`${props.judul} · ${props.rasio} · ${props.scenes.length} scene · ${(props.transkrip.audio.durasi_ms / 1000).toFixed(1)} detik${props.transkrip.perkiraan ? " (waktu perkiraan, belum ada rekaman)" : ""}`);
  return { props, hasil, kaku: hasil.some((h) => h.jenis === "kaku") };
};

/** Pemeriksa kualitas lengkap untuk gerbang berikutnya (atau --untuk storyboard|render|draf). */
const cek = (p: Proyek) => {
  const { props } = cekData(p);
  const tujuan = (values.untuk ?? (bacaVideo(p.folder).gerbang.storyboard?.status === "disetujui" ? "render" : "storyboard")) as Tujuan;
  if (!["storyboard", "render", "draf"].includes(tujuan)) gagal(`--untuk harus storyboard, render, atau draf`);
  const l = periksaKualitas(p.folder, tujuan, { rasio: props.rasio });
  tulisLaporanQc(p.folder, l);
  log(formatQc(l));
  log(l.ringkasan.gagal ? `\n✗ ${l.ringkasan.gagal} aturan kaku gagal. Laporan: 05-render/laporan-qc.md` : "\n✓ Semua aturan kaku lolos.");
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
  const { props, hasil, kaku } = cekData(p);
  if (hasil.length) log(formatHasil(hasil));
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

/**
 * Render final hanya jika pemeriksa kualitas lolos (semua gerbang, suara,
 * aset dicek, logo, lisensi). --draf merender pratinjau: hanya data rusak
 * yang menghalangi, hasilnya tidak masuk gerbang render.
 */
const render = async (p: Proyek) => {
  const draf = values.draf;
  const rasio = rasioDari(p);
  const l = periksaKualitas(p.folder, draf ? "draf" : "render", { rasio });
  tulisLaporanQc(p.folder, l);
  log(formatQc(l));
  if (l.ringkasan.gagal) return gagal(`Render ditolak: ${l.ringkasan.gagal} aturan kaku gagal (05-render/laporan-qc.md).${draf ? "" : " Untuk pratinjau, pakai --draf."}`);
  const { props, berkasProps, folderRender } = tulisProps(p);
  const { nama, versi } = namaRender(p.folder, props.rasio, draf);
  const akhir = path.join(folderRender, nama);
  const mentah = akhir.replace(/\.mp4$/, "-mentah.mp4");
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
  if (!draf) catatRender(p.folder, { berkas: akhir, versi, rasio: props.rasio });
  log(`\n✓ ${path.relative(ROOT, akhir)}`);
  if (!draf) log(`Tonton, lalu: npm run hub -- setujui ${p.video.id} render`);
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

// ---------- Tahap AI ----------
const konteks = (): Konteks => ({
  ...konteksBawaan({ tanpaCache: values.ulang }),
  catat: (c: CatatanPanggilan) =>
    log(`   ${c.skill} · ${c.model} · ${c.dari_cache ? "dari cache" : `${c.percobaan} percobaan, ${c.token_masuk}+${c.token_keluar} token, ${(c.durasi_ms / 1000).toFixed(1)} s${c.biaya_usd !== undefined ? `, $${c.biaya_usd.toFixed(4)}` : ""}`}${c.berhasil ? "" : " · GAGAL"}`),
});

const alur = async (p: Proyek) => {
  log("Menyusun alur…");
  const { alur: a } = await tahapAlur(p.folder, konteks());
  log(`\n${a.judul}\n\nHook: ${a.hook}`);
  a.poin.forEach((x, i) => log(`${i + 1}. ${x.judul}: ${x.inti}`));
  log(`Penutup: ${a.penutup}`);
  if (a.perlu_dicek.length) log(`\nPerlu dicek:\n${a.perlu_dicek.map((x) => `- ${x}`).join("\n")}`);
  log(`\n✓ 02-naskah/alur.json. Edit kalau perlu, lalu: npm run hub -- naskah ${p.video.id}`);
};

const naskah = async (p: Proyek) => {
  log("Menulis naskah…");
  const { naskah: n, versi } = await tahapNaskah(p.folder, konteks());
  n.bagian.forEach((b, i) => log(`\n[${i}] ${b.judul}\n${b.teks}`));
  if (n.klaim_perlu_dicek.length) log(`\nKlaim yang perlu dicek:\n${n.klaim_perlu_dicek.map((x) => `- ${x}`).join("\n")}`);
  log(`\n✓ 02-naskah/naskah.md v${versi} (belum terkunci). Edit langsung, atau revisi satu bagian:`);
  log(`  npm run hub -- revisi ${p.video.id} <nomor-bagian> "instruksi"`);
  log(`Kalau sudah pas: npm run hub -- kunci ${p.video.id}`);
};

const revisi = async (p: Proyek) => {
  const [, , nomor, ...instruksi] = positionals;
  if (nomor === undefined || !instruksi.length) return gagal('Pemakaian: hub revisi <video> <nomor-bagian> "instruksi"');
  log(`Merevisi bagian ${nomor}…`);
  const { teks } = await revisiNaskah(p.folder, Number(nomor), instruksi.join(" "), konteks());
  log(`\n${teks}\n\n✓ naskah.md diperbarui (versi lama di 02-naskah/riwayat/).`);
};

const kunci_ = (buka: boolean) => (p: Proyek) => {
  if (buka) {
    aturKunci(p.folder, false);
    return log("! Naskah dibuka. Scene dan rekaman yang kalimatnya kamu ubah akan ditandai usang.");
  }
  setujui(p.folder, "naskah");
  const n = aturKunci(p.folder, true);
  log(`✓ Naskah v${n.versi} terkunci: ${n.kalimat.length} kalimat. Lanjut: npm run hub -- storyboard ${p.video.id}`);
};

// ---------- Gerbang dan status ----------
const status = (p: Proyek) => {
  const { keadaan: k, baru, berubah } = tulisRingkasan(p.folder);
  for (const b of baru) log(`+ aset baru terdaftar: aset/${b} (lengkapi lisensinya di aset/aset.json)`);
  for (const b of berubah) log(`! aset berubah: aset/${b}`);
  log(readFileSync(path.join(p.folder, "README.md"), "utf8").replace(/^> .*\n\n/m, ""));
  void k;
};

const setujui_ = (p: Proyek) => {
  const tahap = berkasArg as TahapGerbang;
  if (!TAHAP_GERBANG.includes(tahap)) return gagal(`Pemakaian: hub setujui <video> <${TAHAP_GERBANG.join("|")}>`);
  try {
    setujui(p.folder, tahap, { terimaUsang: values["terima-usang"] });
  } catch (e) {
    if (e instanceof GerbangDitolak) {
      for (const h of e.hasil) log(`  ✗ [${h.aturan}] ${h.artefak}: ${h.pesan}`);
      return gagal(e.message);
    }
    throw e;
  }
  log(`✓ Gerbang ${tahap} disetujui.`);
};

const cekAset = (p: Proyek) => {
  const ids = positionals.slice(2);
  const { keadaan: k } = tulisRingkasan(p.folder);
  if (!ids.length) {
    if (!k.perluCek.length) return log("✓ Tidak ada aset yang perlu dicek.");
    for (const c of k.perluCek) {
      const s = k.scenes?.find((x) => x.id === c.scene);
      log(`\n── ${c.scene} · ${c.aset} · ${c.alasan}`);
      if (s?.kode) s.kode.baris.forEach((b, i) => log(`${String(i + 1).padStart(3)} │ ${b}`));
      if (s?.terminal) s.terminal.baris.forEach((b) => log(b.tipe === "perintah" ? `${s.terminal!.prompt} ${b.teks}` : `    ${b.teks}`));
      if (s?.diagram) log(`node: ${s.diagram.node.map((n) => n.label).join(", ")}\nedge: ${s.diagram.edge.map((e) => `${e.dari}->${e.ke}${e.label ? ` (${e.label})` : ""}`).join(", ")}`);
      if (s?.compare) s.compare.sisi.forEach((x) => log(`${x.judul}${x.batang !== undefined ? ` [batang ${x.batang}]` : ""}: ${x.poin.join(" · ")}`));
    }
    log(`\nKalau sudah benar: npm run hub -- cek-aset ${p.video.id} ${[...new Set(k.perluCek.map((c) => c.scene))].join(" ")}`);
    return;
  }
  const ditandai = tandaiDicek(p.folder, ids);
  log(`✓ Ditandai sudah dicek: ${ditandai.join(", ")}`);
};

const storyboard = async (p: Proyek) => {
  log("Menyusun storyboard…");
  const { scenes } = await tahapStoryboard(p.folder, konteks());
  for (const s of scenes) log(`${s.id} ${s.template.padEnd(9)} k${s.kalimat_mulai}–${s.kalimat_selesai}  ${s.heading}${s.brief_aset ? `  · ${s.brief_aset}` : ""}`);
  log(`\n✓ 03-storyboard/storyboard.json. Lanjut: npm run hub -- aset ${p.video.id}`);
};

const aset = async (p: Proyek) => {
  log("Membuat aset per scene…");
  const { hasil, sisa } = await tahapAset(p.folder, konteks(), { scene: values.scene, onScene: (id, st) => st !== "mulai" && log(`${id}: ${st}`) });
  if (!hasil.length) log("Tidak ada scene yang butuh aset.");
  const perluCek = hasil.filter((h) => h.status === "perlu-cek");
  if (perluCek.length) log(`\n! Perlu kamu cek: ${perluCek.map((h) => h.id).join(", ")} (lihat 03-storyboard/aset/)`);
  log(sisa ? `\n${sisa} scene masih butuh aset.` : `\n✓ Storyboard lengkap. Tinjau: npm run hub -- still ${p.video.id}`);
};

/** Ringkasan biaya dan token dari data/llm-log.jsonl. */
const biaya = () => {
  const f = path.join(ROOT, "data", "llm-log.jsonl");
  if (!existsSync(f)) return log("Belum ada panggilan LLM.");
  const baris = readFileSync(f, "utf8").trim().split("\n").map((x) => JSON.parse(x) as CatatanPanggilan);
  const per = new Map<string, { n: number; masuk: number; keluar: number; usd: number; gagal: number }>();
  for (const c of baris) {
    const k = `${c.skill} · ${c.model}`;
    const x = per.get(k) ?? { n: 0, masuk: 0, keluar: 0, usd: 0, gagal: 0 };
    x.n++;
    x.masuk += c.token_masuk;
    x.keluar += c.token_keluar;
    x.usd += c.biaya_usd ?? 0;
    if (!c.berhasil) x.gagal++;
    per.set(k, x);
  }
  for (const [k, x] of per) log(`${k}: ${x.n} panggilan${x.gagal ? ` (${x.gagal} gagal)` : ""}, ${x.masuk}+${x.keluar} token${x.usd ? `, $${x.usd.toFixed(4)}` : ""}`);
};

const BANTUAN = `Pemakaian: npm run hub -- <perintah> <video> [opsi]

  baru "<ide>" --seri <id> [--format 9:16|16:9] --durasi <detik> [--penonton ..] [--judul ..] [--sensitif]
  alur       <video>        ide → 02-naskah/alur.json
  naskah     <video>        alur → 02-naskah/naskah.md (+ catatan-naskah.md)
  revisi     <video> <n> "instruksi"   tulis ulang satu bagian naskah
  kunci      <video>        kunci naskah (syarat storyboard dan rekaman)
  buka-kunci <video>        buka kunci; storyboard dan suara jadi usang
  storyboard <video>        naskah terkunci → 03-storyboard/storyboard.json
  aset       <video> [--scene s03]  data aset per scene (kode diperiksa parser)
  biaya                     ringkasan token dan biaya LLM
         --ulang            abaikan cache LLM

  daftar                    semua video dan langkah berikutnya
  status     <video>        gerbang, yang perlu dikerjakan, langkah berikutnya (tulis README.md)
  setujui    <video> <alur|naskah|storyboard|tinjauan|render>   setujui gerbang
         --terima-usang     terima scene usang apa adanya (storyboard)
  cek-aset   <video> [scene ...]   tanpa scene: tampilkan aset yang perlu dicek; dengan scene: tandai sudah dicek
  seri-baru  <id> [--nama ..] [--tema cetak-biru] [--format 9:16] [--kategori teknologi]

  suara  <video> [rekaman]  rekaman → 04-suara/transkrip.json (Whisper + penyelarasan)
         --model <nama>     model Whisper (bawaan ${WHISPER_BAWAAN.model}): small, medium, large-v3-turbo
         --paksa            simpan transkrip walau kecocokan di bawah 80%
  cek    <video>            pemeriksa kualitas untuk gerbang berikutnya → 05-render/laporan-qc.md
         --untuk storyboard|render|draf
  studio <video>            buka di Remotion Studio dengan audio dan data video ini
  still  <video>            satu gambar per scene ke 05-render/still/
  render <video>            render final (semua aturan kaku harus lolos) ke 05-render/
         --draf             render pratinjau walau gerbang belum lengkap

  Opsi umum: --rasio 9:16|16:9  --safezone`;

try {
  if (perintah === "biaya") {
    biaya();
    process.exit(0);
  }
  if (perintah === "daftar") {
    const xs = daftarVideo();
    if (!xs.length) log('Belum ada video. Mulai: npm run hub -- baru "<ide>" --seri <id>');
    for (const x of xs) log(`${x.id}\n  ${x.langkah.tahap} · ${x.langkah.keterangan}${x.usang ? ` · ${x.usang} usang` : ""}${x.langkah.perintah ? `\n  → ${x.langkah.perintah}` : ""}`);
    process.exit(0);
  }
  if (perintah === "seri-baru") {
    if (!kunci) gagal("Pemakaian: hub seri-baru <id> [--nama ..] [--tema ..] [--format 9:16] [--kategori teknologi]");
    const folder = buatSeri({ id: kunci, nama: values.nama, tema: values.tema, format: values.format as RasioId | undefined, kategori: values.kategori });
    log(`✓ ${path.relative(ROOT, folder)}/seri.json. Isi glosarium dan bahasa_aman di sana, lalu: npm run hub -- baru "<ide>" --seri ${kunci}`);
    process.exit(0);
  }
  if (perintah === "baru") {
    if (!kunci) gagal('Pemakaian: hub baru "<ide>" --seri <id> --format 9:16 --durasi 60');
    const folder = buatVideo({ ide: kunci, seri: values.seri, format: values.format as RasioId | undefined, durasi: values.durasi ? Number(values.durasi) : undefined, penonton: values.penonton, judul: values.judul, sensitif: values.sensitif });
    tulisRingkasan(folder);
    log(`✓ ${path.relative(ROOT, folder)}\nTambahkan catatan di 01-ide.md kalau perlu, lalu: npm run hub -- alur ${path.basename(folder)}`);
    process.exit(0);
  }
  if (!perintah || !kunci) {
    log(BANTUAN);
    process.exit(perintah ? 1 : 0);
  }
  const folderVideo = cariFolderVideo(kunci);
  const tahapAi: Record<string, (p: Proyek) => unknown> = { alur, naskah, revisi, kunci: kunci_(false), "buka-kunci": kunci_(true), storyboard, aset, status, setujui: setujui_, "cek-aset": cekAset };
  // Tahap awal belum punya naskah/storyboard lengkap, jadi tidak lewat bacaProyek penuh.
  const proyekRingan = (): Proyek => ({ folder: folderVideo, video: JSON.parse(readFileSync(path.join(folderVideo, "video.json"), "utf8")), seri: null, naskah: null as never, scenes: null, transkrip: null });
  /** README.md dan langkah berikutnya selalu mengikuti isi folder, juga saat perintah gagal. */
  const ringkas = (tampil: boolean) => {
    try {
      const { keadaan } = tulisRingkasan(folderVideo);
      const l = langkahBerikut(keadaan);
      if (tampil && perintah !== "status" && l.perintah) log(`\nBerikutnya: ${l.keterangan}\n  ${l.perintah}`);
    } catch {
      // Bahan belum lengkap: README ditulis lagi pada perintah berikutnya.
    }
  };
  if (tahapAi[perintah]) await tahapAi[perintah](proyekRingan());
  else {
    const aksi: Record<string, (p: Proyek) => unknown> = { suara, cek, studio, still, render };
    if (!aksi[perintah]) gagal(`Perintah "${perintah}" tidak dikenal.\n\n${BANTUAN}`);
    await aksi[perintah](bacaProyek(folderVideo));
  }
  ringkas(perintah !== "studio");
  process.exit(0);
} catch (e) {
  gagal(e instanceof Error ? e.message : String(e));
}
