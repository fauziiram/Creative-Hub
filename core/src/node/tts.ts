/**
 * Suara AI (PRD F30): jalur suara kedua selain rekaman sendiri. Naskah
 * terkunci disintesis per kalimat, jadi batas kalimat (dan scene) di audio
 * diketahui pasti tanpa Whisper. Waktu kata di dalam kalimat dibagi menurut
 * panjang kata. Hanya teks naskah yang dikirim ke penyedia (PRD §8.10-5).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ATURAN } from "../config/aturan";
import { TranskripSchema, type Transkrip } from "../schema";
import { catatSuara } from "./gerbang";
import { hash } from "./jejak";
import { segarkanWaktuMetadata } from "./metadata";
import type { InfoSuara, LaporanSuara, Pelapor } from "./pipeline";
import { muatEnv } from "./produksi";
import { bacaPengaturan } from "./proyek";
import { bacaProyek, ROOT } from "./proyek";

/** Audio mentah: PCM 16-bit little-endian, mono. */
export type AudioPcm = { pcm: Buffer; sampleRate: number };

export type PenyediaTts = {
  nama: string;
  model: string;
  sintesis(o: { teks: string; suara: string; kecepatan: number }): Promise<AudioPcm>;
};

export const SUARA_TTS = ["alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer"] as const;

/** Penyedia gaya OpenAI: POST <base>/audio/speech dengan response_format pcm (24 kHz, 16-bit, mono). */
export const penyediaTtsOpenAi = (o: { nama?: string; baseUrl: string; apiKey: string; model: string }): PenyediaTts => ({
  nama: o.nama ?? "openai-kompatibel",
  model: o.model,
  async sintesis({ teks, suara, kecepatan }) {
    const url = `${o.baseUrl.replace(/\/+$/, "")}/audio/speech`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${o.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ model: o.model, input: teks, voice: suara, response_format: "pcm", speed: kecepatan }),
      });
    } catch (e) {
      throw new Error(`TTS gagal menghubungi ${url}: ${(e as Error & { cause?: Error }).cause?.message ?? (e as Error).message}`);
    }
    if (!res.ok) throw new Error(`TTS ${url} menjawab HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return { pcm: Buffer.from(await res.arrayBuffer()), sampleRate: 24000 };
  },
});

/** Penyedia tiruan untuk uji: setiap kata = nada pendek sepanjang hurufnya, dengan hening di awal dan akhir. */
export const penyediaTtsTiruan = (o: { sampleRate?: number; panggilan?: string[] } = {}): PenyediaTts => ({
  nama: "tiruan",
  model: "tiruan",
  async sintesis({ teks, kecepatan }) {
    o.panggilan?.push(teks);
    const rate = o.sampleRate ?? 24000;
    const sampel: number[] = [];
    const hening = (ms: number) => sampel.push(...new Array(Math.round((ms / 1000) * rate)).fill(0));
    hening(180);
    for (const [i, kata] of teks.split(/\s+/).entries()) {
      if (i) hening(60 / kecepatan);
      const n = Math.round(((70 * kata.length) / kecepatan / 1000) * rate);
      for (let j = 0; j < n; j++) sampel.push(Math.round(8000 * Math.sin((2 * Math.PI * 220 * j) / rate)));
    }
    hening(220);
    const pcm = Buffer.alloc(sampel.length * 2);
    sampel.forEach((s, j) => pcm.writeInt16LE(s, j * 2));
    return { pcm, sampleRate: rate };
  },
});

/** Penyedia dari .env: TTS_BASE_URL, TTS_API_KEY, TTS_MODEL (cadangan: OPENCODE_*). */
export const infoTtsEnv = () => {
  muatEnv();
  const baseUrl = process.env.TTS_BASE_URL || process.env.OPENCODE_BASE_URL || "";
  const apiKey = process.env.TTS_API_KEY || process.env.OPENCODE_API_KEY || "";
  return { siap: Boolean(baseUrl && apiKey), baseUrl, apiKey, model: process.env.TTS_MODEL || "gpt-4o-mini-tts", suara: process.env.TTS_SUARA || "alloy" };
};

export const penyediaTtsDariEnv = (): PenyediaTts => {
  const e = infoTtsEnv();
  if (!e.siap) throw new Error("Isi TTS_BASE_URL dan TTS_API_KEY di .env (lihat env.contoh).");
  return penyediaTtsOpenAi({ baseUrl: e.baseUrl, apiKey: e.apiKey, model: e.model });
};

// ---------- PCM ----------
const durasiMs = (a: AudioPcm) => (a.pcm.length / 2 / a.sampleRate) * 1000;

/** Memotong hening di awal dan akhir, menyisakan sedikit napas. */
export const potongHening = (a: AudioPcm, o: { ambang?: number; sisaMs?: number } = {}): AudioPcm => {
  const ambang = o.ambang ?? 400;
  const n = a.pcm.length / 2;
  let awal = 0;
  let akhir = n - 1;
  while (awal < n && Math.abs(a.pcm.readInt16LE(awal * 2)) < ambang) awal++;
  while (akhir > awal && Math.abs(a.pcm.readInt16LE(akhir * 2)) < ambang) akhir--;
  if (awal >= n) return { ...a, pcm: Buffer.alloc(0) };
  const sisa = Math.round(((o.sisaMs ?? 30) / 1000) * a.sampleRate);
  return { ...a, pcm: a.pcm.subarray(Math.max(0, awal - sisa) * 2, Math.min(n, akhir + 1 + sisa) * 2) };
};

const hening = (ms: number, rate: number) => Buffer.alloc(Math.round((ms / 1000) * rate) * 2);

export const wav = (a: AudioPcm) => {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + a.pcm.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(a.sampleRate, 24);
  h.writeUInt32LE(a.sampleRate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(a.pcm.length, 40);
  return Buffer.concat([h, a.pcm]);
};

// ---------- Lafal dan waktu ----------
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Ganti istilah (tanpa beda huruf besar/kecil) dengan cara bacanya (konten/pengaturan.json "lafal": {"SQL": "es-kyu-el"}); hanya untuk teks yang dikirim ke TTS. */
export const terapkanLafal = (teks: string, lafal: Record<string, string> = {}) =>
  Object.entries(lafal)
    .sort((a, b) => b[0].length - a[0].length)
    .reduce((t, [istilah, baca]) => t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(istilah)}(?![\\p{L}\\p{N}])`, "giu"), baca), teks);

/** Bobot waktu kata: panjang huruf, ditambah jeda untuk tanda baca. */
const bobot = (kata: string) => {
  const huruf = kata.replace(/[^\p{L}\p{N}]/gu, "").length;
  return Math.max(2, huruf) + 1.5 + (/[,;:]$/.test(kata) ? 3 : 0);
};

/** Membagi durasi satu kalimat ke kata-katanya, sebanding bobotnya. */
export const waktuKata = (token: string[], mulai: number, durasi: number) => {
  const b = token.map(bobot);
  const total = b.reduce((x, y) => x + y, 0);
  let t = mulai;
  return token.map((teks, i) => {
    const d = (b[i] / total) * durasi;
    const k = { teks, mulai_ms: Math.round(t), selesai_ms: Math.round(t + d * 0.92) };
    t += d;
    return k;
  });
};

export type LaporanTts = LaporanSuara & { sumber: "tts"; tts: NonNullable<LaporanSuara["tts"]> };

export const JEDA_TTS = { awal_ms: 250, kalimat_ms: 320, bagian_ms: 650, akhir_ms: 400 };

/**
 * Naskah terkunci → 04-suara/narasi.wav dan transkrip.json lewat TTS.
 * Audio tiap kalimat di-cache (data/tts-cache) menurut penyedia, model, suara,
 * kecepatan, dan teks, jadi mengubah satu kalimat hanya menyintesis kalimat itu.
 */
export const prosesTts = async (folder: string, o: Pelapor & { penyedia?: PenyediaTts; suara?: string; kecepatan?: number; /** Bawaan <repo>/data (cache dan log). */ folderData?: string } = {}) => {
  const p = bacaProyek(folder);
  if (!p.naskah.terkunci) throw new Error("Naskah belum terkunci. Suara AI dibuat dari naskah yang sudah dikunci.");
  const penyedia = o.penyedia ?? penyediaTtsDariEnv();
  const env = infoTtsEnv();
  const suara = o.suara ?? env.suara;
  const kecepatan = Math.max(0.5, Math.min(2, o.kecepatan ?? 1));
  const bawaan = bacaPengaturan();
  const lafal = bawaan.lafal;
  const folderData = o.folderData ?? path.join(ROOT, "data");
  const folderCache = path.join(folderData, "tts-cache");
  mkdirSync(folderCache, { recursive: true });

  const potongan: AudioPcm[] = [];
  let karakter = 0;
  let dariCache = 0;
  for (const [i, k] of p.naskah.kalimat.entries()) {
    o.progres?.(0.02 + (0.85 * i) / p.naskah.kalimat.length, `Kalimat ${i + 1}/${p.naskah.kalimat.length}`);
    const teks = terapkanLafal(k.teks, lafal);
    const kunci = hash({ p: penyedia.nama, m: penyedia.model, suara, kecepatan, teks }).slice(0, 24);
    const fPcm = path.join(folderCache, `${kunci}.pcm`);
    const fInfo = path.join(folderCache, `${kunci}.json`);
    let a: AudioPcm;
    if (existsSync(fPcm) && existsSync(fInfo)) {
      a = { pcm: readFileSync(fPcm), sampleRate: (JSON.parse(readFileSync(fInfo, "utf8")) as { sampleRate: number }).sampleRate };
      dariCache++;
    } else {
      a = await penyedia.sintesis({ teks, suara, kecepatan });
      writeFileSync(fPcm, a.pcm);
      writeFileSync(fInfo, JSON.stringify({ sampleRate: a.sampleRate, teks }));
      karakter += teks.length;
    }
    const bersih = potongHening(a);
    if (!bersih.pcm.length) throw new Error(`TTS menghasilkan audio kosong untuk kalimat ${i + 1}: "${k.teks.slice(0, 60)}"`);
    potongan.push(bersih);
  }
  const rate = potongan[0].sampleRate;
  if (potongan.some((x) => x.sampleRate !== rate)) throw new Error("Sample rate TTS berbeda antar kalimat; hapus data/tts-cache lalu ulangi");

  // Susun narasi: hening di awal, jeda antar kalimat (lebih panjang antar bagian), ekor.
  o.progres?.(0.9, "Menyusun narasi");
  const blok: Buffer[] = [hening(JEDA_TTS.awal_ms, rate)];
  const kata: Transkrip["kata"] = [];
  const kalimat: Transkrip["kalimat"] = [];
  let t = JEDA_TTS.awal_ms;
  p.naskah.kalimat.forEach((k, i) => {
    const d = durasiMs(potongan[i]);
    const token = k.teks.trim().split(/\s+/);
    const mulai = kata.length;
    for (const w of waktuKata(token, t, d)) kata.push({ i: kata.length, ...w, interpolasi: false, cocok: 1 });
    kalimat.push({ i, kata_mulai: mulai, kata_selesai: kata.length - 1 });
    blok.push(potongan[i].pcm);
    t += d;
    const berikut = p.naskah.kalimat[i + 1];
    const jeda = !berikut ? JEDA_TTS.akhir_ms : berikut.bagian !== k.bagian ? JEDA_TTS.bagian_ms : JEDA_TTS.kalimat_ms;
    blok.push(hening(jeda, rate));
    t += jeda;
  });
  const narasi: AudioPcm = { pcm: Buffer.concat(blok), sampleRate: rate };
  const durasi = Math.round(durasiMs(narasi));
  const transkrip = TranskripSchema.parse({ audio: { berkas: "04-suara/narasi.wav", durasi_ms: durasi }, perkiraan: false, kata, kalimat });

  const folderSuara = path.join(folder, "04-suara");
  mkdirSync(folderSuara, { recursive: true });
  writeFileSync(path.join(folderSuara, "narasi.wav"), wav(narasi));
  writeFileSync(path.join(folderSuara, "transkrip.json"), JSON.stringify(transkrip, null, 1) + "\n");

  const bicara = kata.length / Math.max((kata[kata.length - 1].selesai_ms - kata[0].mulai_ms) / 1000, 1);
  const info: InfoSuara = { rekaman: `Suara AI · ${suara}`, model: `${penyedia.nama}/${penyedia.model}`, kpd: bicara, kpd_seri: bawaan.kecepatan_bicara_kpd, durasi_ms: durasi, potong: { awal_ms: 0, akhir_ms: 0 } };
  const laporan: LaporanTts = {
    skor: 1,
    jumlah_kata: kata.length,
    mirip: [],
    interpolasi: [],
    tambahan: [],
    kalimat: kalimat.map((k) => ({ i: k.i, skor: 1, mulai_ms: kata[k.kata_mulai].mulai_ms, selesai_ms: kata[k.kata_selesai].selesai_ms })),
    ...info,
    batas: ATURAN.suara.batas_cocok,
    diterima: true,
    dibuat: new Date().toISOString(),
    sumber: "tts",
    tts: { penyedia: penyedia.nama, model: penyedia.model, suara, kecepatan, karakter, dari_cache: dariCache },
  };
  writeFileSync(path.join(folderSuara, "laporan.json"), JSON.stringify(laporan, null, 1) + "\n");
  writeFileSync(
    path.join(folderSuara, "laporan.md"),
    [
      "# Laporan suara",
      "",
      `- Sumber: suara AI (${penyedia.nama}/${penyedia.model}, suara ${suara}, kecepatan ${kecepatan})`,
      `- Durasi: ${(durasi / 1000).toFixed(1)} detik · ${bicara.toFixed(2)} kata per detik (bawaan ${info.kpd_seri})`,
      `- Kalimat: ${kalimat.length} (${dariCache} dari cache, ${karakter} karakter disintesis)`,
      Object.keys(lafal).length ? `- Lafal: ${Object.entries(lafal).map(([a, b]) => `${a} → ${b}`).join(", ")}` : "",
      "",
      "Waktu kalimat pasti (satu potong audio per kalimat); waktu kata di dalam kalimat dibagi menurut panjang kata.",
      "Dengarkan sekali: istilah teknis yang salah ucap bisa diberi cara baca di konten/pengaturan.json (\"lafal\").",
      "",
    ]
      .filter((x) => x !== "")
      .join("\n") + "\n",
  );
  appendFileSync(
    path.join(folderData, "tts-log.jsonl"),
    JSON.stringify({ waktu: laporan.dibuat, video: path.basename(folder), penyedia: penyedia.nama, model: penyedia.model, suara, karakter, dari_cache: dariCache, kalimat: kalimat.length }) + "\n",
  );
  catatSuara(folder, 1);
  try {
    if (segarkanWaktuMetadata(folder)) o.log?.("Waktu chapter metadata disegarkan");
  } catch {
    // Metadata belum bisa dihitung ulang; tampil sebagai usang.
  }
  o.log?.(`${kalimat.length} kalimat · ${(durasi / 1000).toFixed(1)} detik · ${karakter} karakter disintesis, ${dariCache} kalimat dari cache`);
  o.progres?.(1, "Selesai");
  return { laporan, transkrip };
};
