// CLI Creative Hub. Jalankan dari root repo: npm run hub -- <perintah> ...
// Daftar perintah ada di BANTUAN di bawah. <video> boleh id folder lengkap
// atau potongan unik ("redis"). Setiap perintah yang mengubah video menulis
// ulang README.md video itu.
import path from "node:path";
import { parseArgs } from "node:util";
import { readFileSync, existsSync } from "node:fs";
import { RASIO, RASIO_IDS, idKomposisi, type RasioId } from "../config/rasio";
import { formatHasil, periksaVideo } from "../schema/validasi";
import { formatLaporanSelaras } from "../suara/selaras";
import { ROOT, bacaProyek, buatProps, cariFolderVideo, type Proyek } from "../node/proyek";
import { WHISPER_BAWAAN } from "../node/suara";
import { aturKunci, buatVideo, konteksBawaan, revisiNaskah, tahapAlur, tahapAset, tahapNaskah, tahapStoryboard, type Konteks } from "../node/produksi";
import { buatStill, buatThumbnail, jalankanRemotion, prosesSuara, renderVideo, RenderDitolak, tulisProps, type Pelapor } from "../node/pipeline";
import type { CatatanPanggilan } from "../llm/skill";
import type { JenisHookId } from "../llm/skills";
import { ATURAN } from "../config/aturan";
import type { KarakterId, LatarId } from "../library";
import type { TemaId } from "../tema";
import {
  aturGaya,
  aturMusik,
  bacaVideo,
  buatSeri,
  cekChapter,
  eksporSrt,
  formatWaktu,
  keadaanMetadata,
  tahapMetadata,
  tahapDesainThumbnail,
  renderVarianThumbnail,
  pakaiDesainThumbnail,
  asetTurunan,
  bacaTurunan,
  keadaanTurunan,
  setujuiRenderTurunan,
  setujuiSceneTurunan,
  ubahTimpaTurunan,
  daftarVideo,
  formatQc,
  GerbangDitolak,
  langkahBerikut,
  periksaKualitas,
  setujui,
  TAHAP_GERBANG,
  tandaiDicek,
  terimaTranskripTanpaNaskah,
  transkripsiTanpaNaskah,
  tulisLaporanQc,
  tulisRingkasan,
  type TahapGerbang,
  type Tujuan,
  prosesTts,
  SUARA_TTS,
} from "../node";

const BATAS_COCOK = ATURAN.suara.batas_cocok;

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
    posisi: { type: "string" },
    desain: { type: "boolean", default: false },
    varian: { type: "string" },
    suara: { type: "string" },
    kecepatan: { type: "string" },
    "per-bagian": { type: "boolean" },
    "bagian-detik": { type: "string" },
    lisensi: { type: "string" },
    sumber: { type: "string" },
    volume: { type: "string" },
    ducking: { type: "string" },
    hapus: { type: "boolean", default: false },
    hook: { type: "string" },
    tujuan: { type: "string" },
    gaya: { type: "string" },
    karakter: { type: "string" },
    latar: { type: "string" },
    reset: { type: "boolean", default: false },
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

/** Progres sebaris di terminal (persen naik per 10). */
const pelaporTerminal = (): Pelapor => {
  let terakhir = "";
  return {
    log: (s) => log(`   ${s}`),
    progres: (x, langkah) => {
      const kini = `${langkah ?? ""} ${Math.floor(x * 10) * 10}%`;
      if (kini !== terakhir) process.stdout.write(`   ${kini}      \r`);
      terakhir = kini;
    },
  };
};

const suara = async (p: Proyek) => {
  const { laporan, tersimpan } = await prosesSuara(p.folder, {
    ...pelaporTerminal(),
    rekaman: berkasArg,
    model: values.model as typeof WHISPER_BAWAAN.model | undefined,
    paksa: values.paksa,
  });
  log("");
  log(formatLaporanSelaras(laporan, BATAS_COCOK));
  log(`Kecepatan bicara ${laporan.kpd.toFixed(2)} kata/detik (seri: ${laporan.kpd_seri})`);
  if (!tersimpan) return gagal(`Transkrip tidak disimpan. Rekaman terlalu berbeda dari naskah. Lihat 04-suara/laporan.md, atau pakai --paksa.`);
  log(`\n✓ 04-suara/transkrip.json dan laporan.md ditulis.`);
};

const tts = async (p: Proyek) => {
  await prosesTts(p.folder, { ...pelaporTerminal(), suara: values.suara, kecepatan: values.kecepatan ? Number(values.kecepatan) : undefined });
  log(`\n✓ 04-suara/narasi.wav, transkrip.json, dan laporan.md ditulis (suara AI). Dengarkan sekali sebelum render.`);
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

const studio = async (p: Proyek) => {
  const { props, hasil, berkasProps } = tulisProps(p.folder, { rasio: rasioDari(p), safezone: values.safezone });
  if (hasil.length) log(formatHasil(hasil));
  log(`\nMembuka Studio: komposisi ${idKomposisi(props.rasio)} dengan data video ini.`);
  await jalankanRemotion(["studio", `--props=${berkasProps}`, `--public-dir=${p.folder}`]);
};

const render = async (p: Proyek) => {
  const draf = values.draf;
  try {
    const { berkas, laporan, jumlahBagian } = await renderVideo(p.folder, {
      ...pelaporTerminal(),
      rasio: rasioDari(p),
      draf,
      safezone: values.safezone,
      perBagian: values["per-bagian"],
      bagianDetik: values["bagian-detik"] ? Number(values["bagian-detik"]) : undefined,
      ulang: values.ulang,
    });
    log(formatQc(laporan));
    log(`\n✓ ${path.relative(ROOT, berkas)}${jumlahBagian > 1 ? ` (${jumlahBagian} bagian)` : ""}`);
    if (!draf) log(`Tonton, lalu: npm run hub -- setujui ${p.video.id} render`);
  } catch (e) {
    if (e instanceof RenderDitolak) {
      log(formatQc(e.laporan));
      return gagal(`${e.message}${draf ? "" : " Untuk pratinjau, pakai --draf."}`);
    }
    throw e;
  }
};

const srt = (p: Proyek) => {
  const r = eksporSrt(p.folder, { rasio: rasioDari(p) });
  log(`✓ ${path.relative(ROOT, r.berkas)} (${r.jumlah} baris${r.perkiraan ? ", waktu perkiraan" : ""})`);
};

const musik = (p: Proyek) => {
  if (values.hapus) {
    aturMusik(p.folder, null);
    return log("✓ Musik latar dihapus.");
  }
  const v = bacaVideo(p.folder);
  const berkas = berkasArg ?? v.musik?.berkas;
  if (!berkas) return gagal(`Pemakaian: hub musik ${p.video.id} aset/manual/lagu.mp3 --lisensi "CC BY 4.0" [--sumber "..."] [--volume -16] [--ducking 18]`);
  const m = aturMusik(p.folder, {
    berkas,
    volume_db: values.volume !== undefined ? Number(values.volume) : undefined,
    ducking_db: values.ducking !== undefined ? Number(values.ducking) : undefined,
    lisensi: values.lisensi,
    sumber: values.sumber,
  });
  log(`✓ Musik latar: ${m!.berkas} (volume ${m!.volume_db} dB, ducking ${m!.ducking_db} dB).`);
};

const transkripsiMentah = async (p: Proyek) => {
  const { kalimat, versi } = await transkripsiTanpaNaskah(p.folder, {
    ...pelaporTerminal(),
    rekaman: berkasArg,
    model: values.model as typeof WHISPER_BAWAAN.model | undefined,
  });
  log(`\n✓ 02-naskah/naskah.md v${versi} dibuat dari rekaman (${kalimat} kalimat).`);
  log(`Koreksi teks di 02-naskah/naskah.md, lalu: npm run hub -- terima-transkrip ${p.video.id}`);
};

const terimaTranskrip = (p: Proyek) => {
  const { laporan, tersimpan } = terimaTranskripTanpaNaskah(p.folder, { paksa: values.paksa, log });
  log("");
  log(formatLaporanSelaras(laporan, BATAS_COCOK));
  if (!tersimpan) return gagal(`Kecocokan ${(laporan.skor * 100).toFixed(0)}% di bawah ${BATAS_COCOK * 100}%. Rapikan koreksi atau pakai --paksa.`);
  log(`\n✓ Naskah dikunci dan transkrip diselaraskan. Lanjut: npm run hub -- storyboard ${p.video.id}`);
};

/** Satu gambar per scene (di 60% durasinya) untuk ditinjau cepat tanpa render penuh. */
const still = async (p: Proyek) => {
  const berkas = await buatStill(p.folder, { ...pelaporTerminal(), rasio: rasioDari(p), safezone: values.safezone });
  log(`\n✓ ${berkas.length} gambar di ${path.relative(ROOT, path.join(p.folder, "05-render", "still"))}`);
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
  log(`\n${a.judul}\n\nHook${a.jenis_hook_terpilih ? ` (${a.jenis_hook_terpilih})` : ""}: ${a.hook}`);
  if (a.alternatif_hook?.length) {
    log("\nAlternatif hook:");
    a.alternatif_hook.forEach((x, i) => log(`  ${i + 1}. [${x.jenis}] ${x.teks}${x.alasan ? ` — ${x.alasan}` : ""}`));
  }
  log("");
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

/** Versi turunan: hub turunan <video> [setujui s1 s2 | aset s6 | heading s9 "teks" | render] --rasio 9:16 */
const turunan = async (p: Proyek) => {
  const format = p.video.ide.format as RasioId;
  const rasio = (values.rasio ?? (format === "16:9" ? "9:16" : "16:9")) as RasioId;
  if (!(RASIO_IDS as readonly string[]).includes(rasio)) gagal(`Rasio "${rasio}" tidak dikenal. Pilihan: ${RASIO_IDS.join(", ")}`);
  const [aksi, ...arg] = positionals.slice(2);
  if (aksi === "setujui") {
    if (!arg.length) gagal(`Pemakaian: hub turunan ${p.video.id} setujui s1 s2 ... --rasio ${rasio}`);
    setujuiSceneTurunan(p.folder, rasio, arg);
  } else if (aksi === "aset") {
    if (!arg[0]) gagal(`Pemakaian: hub turunan ${p.video.id} aset <scene> --rasio ${rasio}`);
    log(`Menyusun ulang aset ${arg[0]} untuk ${rasio}…`);
    await asetTurunan(p.folder, rasio, arg[0], konteks());
  } else if (aksi === "heading") {
    if (!arg[0]) gagal(`Pemakaian: hub turunan ${p.video.id} heading <scene> "heading pendek" --rasio ${rasio} (tanpa teks: kembali ke heading utama)`);
    const { heading: _h, ...sisa } = bacaTurunan(p.folder, rasio).scene[arg[0]]?.timpa ?? {};
    ubahTimpaTurunan(p.folder, rasio, arg[0], arg[1] ? { ...sisa, heading: arg[1] } : sisa);
  } else if (aksi === "render") {
    setujuiRenderTurunan(p.folder, rasio);
    return log(`✓ Render ${rasio} disetujui.`);
  } else if (aksi) gagal(`Aksi "${aksi}" tidak dikenal: setujui, aset, heading, render`);

  const k = keadaanTurunan(p.folder, rasio);
  log(`Versi ${rasio} dari video ${format} · ${k.disetujui}/${k.scenes.length} scene disetujui${k.kaku ? ` · ${k.kaku} aturan kaku gagal` : ""}\n`);
  for (const s of k.scenes) {
    const tanda = s.status === "disetujui" ? "✓" : s.status === "usang" ? "!" : "·";
    log(`${tanda} ${s.id.padEnd(4)} ${s.template.padEnd(9)} ${s.status.padEnd(12)} ${s.heading}${s.ditimpa.length ? `  [khusus ${rasio}: ${s.ditimpa.join(", ")}]` : ""}`);
    for (const m of s.masalah) log(`       ${m.jenis === "kaku" ? "✗" : "~"} ${m.pesan}`);
  }
  const kaku = k.scenes.filter((s) => s.masalah.some((m) => m.jenis === "kaku")).map((s) => s.id);
  const siapSetuju = k.scenes.filter((s) => s.status !== "disetujui" && !kaku.includes(s.id)).map((s) => s.id);
  log("");
  if (kaku.length) log(`Belum muat: ${kaku.join(", ")}. Susun ulang asetnya: hub turunan ${p.video.id} aset ${kaku[0]} --rasio ${rasio}`);
  if (siapSetuju.length) log(`Tinjau dulu (hub still ${p.video.id} --rasio ${rasio}), lalu: hub turunan ${p.video.id} setujui ${siapSetuju.join(" ")} --rasio ${rasio}`);
  if (k.siap) log(`✓ Siap render: hub render ${p.video.id} --rasio ${rasio}${k.render ? `\nRender terakhir: ${k.render.berkas} (${k.render.status})` : ""}`);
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
  for (const s of scenes) log(`${s.id} ${s.template.padEnd(9)} ${s.shot.padEnd(6)} k${s.kalimat_mulai}–${s.kalimat_selesai}  ${s.heading}\n      ${s.ide_visual}${s.brief_aset ? `\n      aset: ${s.brief_aset}` : ""}`);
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

const metadata = async (p: Proyek) => {
  log("Menulis metadata unggah…");
  const { metadata: m } = await tahapMetadata(p.folder, konteks());
  const k = keadaanMetadata(p.folder);
  log(`\nJudul (${m.judul.length} karakter): ${m.judul}\n\n${m.deskripsi}\n`);
  for (const c of m.chapter) log(`${formatWaktu(c.mulai_ms).padStart(5)} ${c.judul}`);
  const alasan = k ? cekChapter(m.chapter, k.total_ms) : [];
  if (alasan.length) log(`! Chapter tidak masuk deskripsi: ${alasan.join("; ")}`);
  if (m.waktu === "perkiraan") log("! Waktu chapter masih perkiraan; otomatis disegarkan setelah hub suara.");
  log(`\nTag: ${m.tag.join(", ")}${m.tagar.length ? `\nTagar: ${m.tagar.join(" ")}` : ""}`);
  log(`\n✓ 05-render/metadata.md (siap tempel) dan metadata.json`);
};

const thumbnail = async (p: Proyek) => {
  // Desain AI: buat varian (dan pratinjaunya), lalu pilih satu dengan --varian.
  if (values.varian) {
    const t = await pakaiDesainThumbnail(p.folder, { ...pelaporTerminal(), varian: Number(values.varian) - 1, rasio: rasioDari(p) });
    log(`\n✓ ${t.berkas} (desain varian ${values.varian})`);
    return;
  }
  if (values.desain) {
    log("Mendesain thumbnail…");
    const { desain } = await tahapDesainThumbnail(p.folder, konteks());
    desain.varian.forEach((v, i) => log(`\n[${i + 1}] "${v.teks}"${v.sorot ? ` · sorot "${v.sorot}"` : ""} · ${v.visual.jenis}${v.label ? ` · label "${v.label}"` : ""}\n    ${v.ide ?? ""}`));
    const berkas = await renderVarianThumbnail(p.folder, { ...pelaporTerminal(), rasio: rasioDari(p) });
    log(`\n✓ Pratinjau: ${berkas.map((f) => path.relative(p.folder, f)).join(", ")}\nPakai salah satu: hub thumbnail ${path.basename(p.folder)} --varian 2`);
    return;
  }
  if (!values.scene) gagal("Pilih scene (hub thumbnail <video> --scene s01 [--posisi 0.6]) atau desain AI (hub thumbnail <video> --desain)");
  const t = await buatThumbnail(p.folder, { ...pelaporTerminal(), scene: values.scene!, posisi: values.posisi ? Number(values.posisi) : undefined, rasio: rasioDari(p) });
  log(`\n✓ ${t.berkas}`);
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

const gaya = (p: Proyek) => {
  const g = aturGaya(p.folder, {
    seri: values.seri,
    tema: values.tema as TemaId | undefined,
    karakter_utama: values.karakter as KarakterId | "tanpa" | undefined,
    latar: values.latar as LatarId | undefined,
    reset: values.reset,
  });
  log(g ? `✓ Gaya video diperbarui: ${JSON.stringify(g)}` : "✓ Gaya video dikembalikan ke bawaan seri.");
};

const BANTUAN = `Pemakaian: npm run hub -- <perintah> <video> [opsi]

  baru "<ide>" --seri <id> [--format 9:16|16:9] --durasi <detik> [--penonton ..] [--hook auto|curiosity|...] [--judul ..] [--sensitif]
  gaya       <video>        ubah tema/maskot/latar/seri kapan saja [--tema ..] [--karakter ..|tanpa] [--latar ..] [--seri ..] [--reset]
  alur       <video>        ide → 02-naskah/alur.json
  naskah     <video>        alur → 02-naskah/naskah.md (+ catatan-naskah.md)
  revisi     <video> <n> "instruksi"   tulis ulang satu bagian naskah
  kunci      <video>        kunci naskah (syarat storyboard dan rekaman)
  buka-kunci <video>        buka kunci; storyboard dan suara jadi usang
  storyboard <video>        naskah terkunci → 03-storyboard/storyboard.json
  aset       <video> [--scene s03]  data aset per scene (kode diperiksa parser)
  metadata   <video>        judul, deskripsi, chapter, tag → 05-render/metadata.md
  turunan    <video> [--rasio 9:16]   review versi rasio lain, per scene
             setujui s1 s2 | aset s6 | heading s9 "teks pendek" | render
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
  transkripsi <video> [rekaman]     mulai tanpa naskah: rekaman → draf naskah.md (F26)
  terima-transkrip <video>          kunci naskah hasil koreksi & selaraskan ke transkrip
  tts    <video>            suara AI dari naskah terkunci → 04-suara/narasi.wav + transkrip (pengganti rekaman)
         --suara <nama>     ${SUARA_TTS.join(", ")} (bawaan TTS_SUARA di .env)
         --kecepatan 0.9    0.5–2, bawaan 1
  musik  <video> [berkas]   atur musik latar + ducking saat narasi (F27)
         --lisensi "..." --sumber "..." --volume -16 --ducking 18 | --hapus
  cek    <video>            pemeriksa kualitas untuk gerbang berikutnya → 05-render/laporan-qc.md
         --untuk storyboard|render|draf
  studio <video>            buka di Remotion Studio dengan audio dan data video ini
  still  <video>            satu gambar per scene ke 05-render/still/
  srt    <video>            ekspor caption SubRip (.srt) ke 05-render/ (F21)
  thumbnail <video> --scene s03 [--posisi 0.6]   thumbnail JPEG tanpa caption ke 05-render/
  thumbnail <video> --desain                    AI mendesain 3 varian sampul bergaya tema (pratinjau di 05-render/sampul/)
  thumbnail <video> --varian 2                  pakai varian desain sebagai thumbnail final
  render <video>            render final (semua aturan kaku harus lolos) ke 05-render/
         --draf             render pratinjau walau gerbang belum lengkap
         --per-bagian [--bagian-detik 45]   render per bagian lalu gabung (F28)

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
    const folder = buatSeri({
      id: kunci,
      nama: values.nama,
      tema: values.tema,
      format: values.format as RasioId | undefined,
      kategori: values.kategori,
      ...(values.karakter === "tanpa" ? { tanpa_maskot: true } : values.karakter ? { karakter_utama: values.karakter as KarakterId } : {}),
    });
    log(`✓ ${path.relative(ROOT, folder)}/seri.json. Isi glosarium dan bahasa_aman di sana, lalu: npm run hub -- baru "<ide>" --seri ${kunci}`);
    process.exit(0);
  }
  if (perintah === "baru") {
    if (!kunci) gagal('Pemakaian: hub baru "<ide>" --seri <id> --format 9:16 --durasi 60');
    const folder = buatVideo({
      ide: kunci,
      seri: values.seri,
      format: values.format as RasioId | undefined,
      durasi: values.durasi ? Number(values.durasi) : undefined,
      penonton: values.penonton,
      judul: values.judul,
      sensitif: values.sensitif,
      jenis_hook: values.hook as JenisHookId | undefined,
      tujuan_konten: values.tujuan,
      gaya_komunikasi: values.gaya,
    });
    tulisRingkasan(folder);
    log(`✓ ${path.relative(ROOT, folder)}\nTambahkan catatan di 01-ide.md kalau perlu, lalu: npm run hub -- alur ${path.basename(folder)}`);
    process.exit(0);
  }
  if (!perintah || !kunci) {
    log(BANTUAN);
    process.exit(perintah ? 1 : 0);
  }
  const folderVideo = cariFolderVideo(kunci);
  const tahapAi: Record<string, (p: Proyek) => unknown> = {
    alur,
    naskah,
    revisi,
    kunci: kunci_(false),
    "buka-kunci": kunci_(true),
    storyboard,
    aset,
    metadata,
    turunan,
    status,
    setujui: setujui_,
    "cek-aset": cekAset,
    musik,
    gaya,
    transkripsi: transkripsiMentah,
    "terima-transkrip": terimaTranskrip,
  };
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
    const aksi: Record<string, (p: Proyek) => unknown> = { suara, tts, cek, studio, still, srt, thumbnail, render };
    if (!aksi[perintah]) gagal(`Perintah "${perintah}" tidak dikenal.\n\n${BANTUAN}`);
    await aksi[perintah](bacaProyek(folderVideo));
  }
  ringkas(perintah !== "studio");
  process.exit(0);
} catch (e) {
  gagal(e instanceof Error ? e.message : String(e));
}
