import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import path from "node:path";
import { downloadWhisperModel, installWhisperCpp, transcribe, type WhisperModel } from "@remotion/install-whisper-cpp";
import type { KataWhisper } from "../suara/selaras";

const require = createRequire(import.meta.url);

/** Folder biner ffmpeg/ffprobe bawaan Remotion, supaya tidak perlu memasang ffmpeg sendiri. */
const folderBinerRemotion = (): string | null => {
  const paket: Record<string, string> = {
    "win32-x64": "@remotion/compositor-win32-x64-msvc",
    "darwin-x64": "@remotion/compositor-darwin-x64",
    "darwin-arm64": "@remotion/compositor-darwin-arm64",
    "linux-x64": "@remotion/compositor-linux-x64-gnu",
    "linux-arm64": "@remotion/compositor-linux-arm64-gnu",
  };
  const nama = paket[`${process.platform}-${process.arch}`];
  if (!nama) return null;
  try {
    return (require(nama) as { dir: string }).dir;
  } catch {
    return null;
  }
};

/** Path ffmpeg: CH_FFMPEG, lalu bawaan Remotion, lalu `ffmpeg` di PATH. */
export const pathFfmpeg = () => {
  if (process.env.CH_FFMPEG) return process.env.CH_FFMPEG;
  const dir = folderBinerRemotion();
  if (dir) return path.join(dir, process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
  return "ffmpeg";
};

/** Menjalankan program dan mengumpulkan stdout/stderr. Gagal jika kode keluar bukan 0. */
export const jalankan = (perintah: string, args: string[], opsi: { cwd?: string; shell?: boolean } = {}) =>
  new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
    const dir = path.dirname(perintah);
    const env = { ...process.env };
    // Pustaka ffmpeg Remotion di Linux ada di folder yang sama dengan binernya.
    if (process.platform === "linux" && path.isAbsolute(perintah)) env.LD_LIBRARY_PATH = [dir, env.LD_LIBRARY_PATH].filter(Boolean).join(":");
    const p = spawn(perintah, args, { cwd: opsi.cwd, env, shell: opsi.shell ?? false });
    let stdout = "";
    let stderr = "";
    p.stdout.on("data", (d) => (stdout += d));
    p.stderr.on("data", (d) => (stderr += d));
    p.on("error", reject);
    p.on("close", (kode) => (kode === 0 ? resolve({ stdout, stderr }) : reject(new Error(`${path.basename(perintah)} keluar dengan kode ${kode}\n${stderr.slice(-2000)}`))));
  });

/** SHA-256 isi berkas (untuk cache transkripsi). */
export const hashBerkas = (berkas: string) =>
  new Promise<string>((resolve, reject) => {
    const h = createHash("sha256");
    createReadStream(berkas)
      .on("data", (d) => h.update(d))
      .on("end", () => resolve(h.digest("hex")))
      .on("error", reject);
  });

/**
 * Awal dan akhir bagian bersuara dari WAV PCM 16-bit mono: jendela 20 ms
 * pertama dan terakhir yang lebih keras dari ambang (dBFS).
 */
export const cariBagianBersuara = (wav: Buffer, sampleRate: number, ambangDb = -40) => {
  let p = 12;
  let data = wav.subarray(44);
  while (p + 8 <= wav.length) {
    const id = wav.toString("ascii", p, p + 4);
    const ukuran = wav.readUInt32LE(p + 4);
    if (id === "data") {
      data = wav.subarray(p + 8, Math.min(wav.length, p + 8 + ukuran));
      break;
    }
    p += 8 + ukuran + (ukuran % 2);
  }
  const n = Math.floor(data.length / 2);
  const durasi = n / sampleRate;
  const jendela = Math.round(sampleRate * 0.02);
  const ambang = 32768 * Math.pow(10, ambangDb / 20);
  let pertama = -1;
  let terakhir = -1;
  for (let w = 0; w * jendela < n; w++) {
    let jumlah = 0;
    const akhirW = Math.min(n, (w + 1) * jendela);
    for (let i = w * jendela; i < akhirW; i++) {
      const v = data.readInt16LE(i * 2);
      jumlah += v * v;
    }
    const rms = Math.sqrt(jumlah / Math.max(1, akhirW - w * jendela));
    if (rms > ambang) {
      if (pertama < 0) pertama = w;
      terakhir = w;
    }
  }
  if (pertama < 0) return { awal: 0, akhir: durasi, durasi };
  return { awal: (pertama * jendela) / sampleRate, akhir: Math.min(durasi, ((terakhir + 1) * jendela) / sampleRate), durasi };
};

export type HasilPraproses = {
  /** WAV 48 kHz untuk render. */
  narasi: string;
  /** WAV 16 kHz mono untuk Whisper. */
  whisper: string;
  durasi_ms: number;
  /** Hening yang dipotong di awal dan akhir (ms). */
  potong: { awal_ms: number; akhir_ms: number };
};

/**
 * Praproses rekaman: potong hening di awal dan akhir (menyisakan 250 ms),
 * lalu buat dua salinan: 48 kHz stereo untuk render dan 16 kHz mono untuk Whisper.
 * Kedua salinan dipotong sama, jadi waktu kata dari Whisper langsung cocok dengan audio render.
 */
export const praprosesAudio = async (masuk: string, folder: string, o: { namaNarasi?: string } = {}): Promise<HasilPraproses> => {
  mkdirSync(folder, { recursive: true });
  const ff = pathFfmpeg();
  // Deteksi hening sendiri dari PCM 16 kHz (tidak bergantung pada filter ffmpeg tertentu).
  const penuh = path.join(folder, "narasi-penuh-16k.wav");
  await jalankan(ff, ["-y", "-hide_banner", "-loglevel", "error", "-i", masuk, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", penuh]);
  const { awal: awalSuara, akhir: akhirSuara, durasi: durationInSeconds } = cariBagianBersuara(readFileSync(penuh), 16000);
  rmSync(penuh, { force: true });
  const sisa = 0.25;
  const awal = Math.max(0, awalSuara - sisa);
  const akhir = Math.min(durationInSeconds, akhirSuara + sisa);
  const narasi = path.join(folder, o.namaNarasi ?? "narasi.wav");
  const whisper = path.join(folder, "narasi-16k.wav");
  const potong = ["-ss", awal.toFixed(3), "-to", akhir.toFixed(3)];
  await jalankan(ff, ["-y", "-hide_banner", "-loglevel", "error", "-i", masuk, ...potong, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", narasi]);
  await jalankan(ff, ["-y", "-hide_banner", "-loglevel", "error", "-i", masuk, ...potong, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", whisper]);
  return {
    narasi,
    whisper,
    durasi_ms: Math.round((akhir - awal) * 1000),
    potong: { awal_ms: Math.round(awal * 1000), akhir_ms: Math.round((durationInSeconds - akhir) * 1000) },
  };
};

export type OpsiWhisper = {
  /** Folder tempat whisper.cpp dan model dipasang (sekali saja). */
  folder: string;
  model?: WhisperModel;
  versi?: string;
  /** Istilah seri (glosarium) sebagai prompt awal supaya ejaan teknisnya benar. */
  glosarium?: string[];
  /** Folder cache hasil transkripsi, dikunci hash audio + model + prompt. */
  cache?: string;
  onProgress?: (p: number) => void;
};

/** Model dan versi bawaan. Bisa diganti lewat CH_WHISPER_MODEL dan CH_WHISPER_VERSI. */
export const WHISPER_BAWAAN = {
  model: (process.env.CH_WHISPER_MODEL ?? "medium") as WhisperModel,
  versi: process.env.CH_WHISPER_VERSI ?? "1.7.6",
};

/** Mengunduh berkas dengan pesan galat yang menyebut URL-nya. */
const unduh = async (url: string, tujuan: string, label: string) => {
  let res: Response;
  try {
    res = await fetch(url, { redirect: "follow" });
  } catch (e) {
    throw new Error(`Gagal mengunduh ${label} dari ${url}: ${(e as Error & { cause?: Error }).cause?.message ?? (e as Error).message}. Periksa koneksi internet, proxy, atau antivirus.`);
  }
  if (!res.ok || !res.body) throw new Error(`Gagal mengunduh ${label} dari ${url}: HTTP ${res.status}`);
  const total = Number(res.headers.get("content-length") ?? 0);
  const bagian: Uint8Array[] = [];
  let diterima = 0;
  let terakhir = -1;
  for await (const potong of res.body as unknown as AsyncIterable<Uint8Array>) {
    bagian.push(potong);
    diterima += potong.length;
    const persen = total ? Math.floor((diterima / total) * 20) * 5 : -1;
    if (persen !== terakhir && persen >= 0) process.stdout.write(`   ${label}: ${persen}%\r`);
    terakhir = persen;
  }
  writeFileSync(tujuan, Buffer.concat(bagian));
  process.stdout.write("\n");
};

/** Lokasi whisper-cli yang dicari @remotion/install-whisper-cpp untuk versi ≥ 1.7.4. */
const pathWhisperCli = (folder: string) => path.join(path.resolve(folder), "build", "bin", process.platform === "win32" ? "whisper-cli.exe" : "whisper-cli");

/**
 * Windows: pakai biner rilis resmi whisper.cpp dari GitHub. Isi zip-nya ada di
 * folder Release/, jadi dipindah ke build/bin/ tempat transcribe() mencarinya.
 */
const pasangWhisperWindows = async (folder: string, versi: string) => {
  mkdirSync(folder, { recursive: true });
  const zip = path.join(folder, "whisper-bin-x64.zip");
  const sementara = path.join(folder, "_ekstrak");
  await unduh(`https://github.com/ggml-org/whisper.cpp/releases/download/v${versi}/whisper-bin-x64.zip`, zip, `whisper.cpp ${versi}`);
  rmSync(sementara, { recursive: true, force: true });
  await jalankan("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Expand-Archive -Force -LiteralPath '${zip}' -DestinationPath '${sementara}'`]);
  const sumber = existsSync(path.join(sementara, "Release")) ? path.join(sementara, "Release") : sementara;
  const bin = path.dirname(pathWhisperCli(folder));
  mkdirSync(bin, { recursive: true });
  for (const f of readdirSync(sumber)) renameSync(path.join(sumber, f), path.join(bin, f));
  rmSync(sementara, { recursive: true, force: true });
  rmSync(zip, { force: true });
  if (!existsSync(pathWhisperCli(folder))) throw new Error(`whisper-cli.exe tidak ada di ${bin} setelah ekstrak.`);
};

/** Memasang whisper.cpp dan mengunduh model jika belum ada. */
export const siapkanWhisper = async (o: Pick<OpsiWhisper, "folder" | "model" | "versi">) => {
  const versi = o.versi ?? WHISPER_BAWAAN.versi;
  const model = o.model ?? WHISPER_BAWAAN.model;
  if (!existsSync(pathWhisperCli(o.folder))) {
    console.log(`   Memasang whisper.cpp ${versi} ke ${o.folder} (sekali saja)…`);
    if (process.platform === "win32") await pasangWhisperWindows(o.folder, versi);
    else await installWhisperCpp({ to: o.folder, version: versi, printOutput: true });
  }
  const berkasModel = path.join(path.resolve(o.folder), `ggml-${model}.bin`);
  if (!existsSync(berkasModel)) {
    console.log(`   Mengunduh model ${model} (sekali saja)…`);
    const url = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-${model}.bin`;
    try {
      await downloadWhisperModel({ model, folder: o.folder, printOutput: true });
    } catch (e) {
      rmSync(berkasModel, { force: true });
      throw new Error(`Gagal mengunduh model dari ${url}: ${(e as Error & { cause?: Error }).cause?.message ?? (e as Error).message}. Bisa juga diunduh manual lewat browser lalu disimpan sebagai ${berkasModel}.`);
    }
  }
  return { versi, model };
};

/** Kunci cache transkripsi. */
export const kunciTranskripsi = async (wav16k: string, model: string, versi: string, prompt: string) =>
  createHash("sha256").update(`${await hashBerkas(wav16k)}|${model}|${versi}|${prompt}`).digest("hex").slice(0, 16);

export const transkripsi = async (wav16k: string, o: OpsiWhisper): Promise<{ kata: KataWhisper[]; dariCache: boolean }> => {
  const versi = o.versi ?? WHISPER_BAWAAN.versi;
  const model = o.model ?? WHISPER_BAWAAN.model;
  const prompt = o.glosarium?.length ? o.glosarium.join(", ") : "";
  const kunci = await kunciTranskripsi(wav16k, model, versi, prompt);
  const berkasCache = o.cache ? path.join(o.cache, `${kunci}.json`) : null;
  if (berkasCache && existsSync(berkasCache)) return { kata: JSON.parse(readFileSync(berkasCache, "utf8")), dariCache: true };
  await siapkanWhisper({ folder: o.folder, model, versi });

  const hasil = await transcribe({
    inputPath: path.resolve(wav16k),
    whisperPath: o.folder,
    whisperCppVersion: versi,
    model,
    language: "id",
    tokenLevelTimestamps: true,
    splitOnWord: true,
    printOutput: false,
    onProgress: o.onProgress,
    additionalArgs: prompt ? [["--prompt", prompt]] : [],
  });

  const kata = keKataWhisper(hasil.transcription);
  if (berkasCache) {
    mkdirSync(path.dirname(berkasCache), { recursive: true });
    writeFileSync(berkasCache, JSON.stringify(kata, null, 1));
  }
  return { kata, dariCache: false };
};

type ItemWhisper = { text: string; offsets: { from: number; to: number }; tokens: { text: string; offsets: { from: number; to: number }; t_dtw: number }[] };

/**
 * Item whisper.cpp (dengan split-on-word, satu item ≈ satu kata) menjadi kata.
 * Token khusus seperti [_BEG_] dan [BLANK_AUDIO] dibuang; item tanpa spasi
 * di depannya disambung ke kata sebelumnya.
 */
export const keKataWhisper = (items: ItemWhisper[]): KataWhisper[] => {
  const kata: KataWhisper[] = [];
  for (const it of items) {
    const teks = it.text.replace(/\[[^\]]*\]/g, "");
    if (!teks.trim()) continue;
    const mulai = it.offsets.from;
    const selesai = Math.max(it.offsets.to, mulai + 1);
    const sambung = kata.length > 0 && !/^\s/.test(teks);
    if (sambung) {
      const k = kata[kata.length - 1];
      k.teks += teks.trim();
      k.selesai_ms = Math.max(k.selesai_ms, selesai);
    } else {
      kata.push({ teks: teks.trim(), mulai_ms: mulai, selesai_ms: selesai });
    }
  }
  return kata;
};

/**
 * Normalisasi kenyaringan dua kali proses (EBU R128) ke -14 LUFS, untuk MP4
 * hasil render. Video disalin tanpa encode ulang.
 */
export const normalisasiKenyaringan = async (masuk: string, keluar: string, target = -14) => {
  const ff = pathFfmpeg();
  const filter = `loudnorm=I=${target}:TP=-1.5:LRA=11`;
  // ffmpeg bawaan Remotion tidak punya muxer "null": ukur ke WAV sementara.
  const sementara = path.join(tmpdir(), `ch-loudnorm-${process.pid}.wav`);
  const { stderr } = await jalankan(ff, ["-y", "-hide_banner", "-i", masuk, "-vn", "-af", `${filter}:print_format=json`, "-c:a", "pcm_s16le", sementara]);
  rmSync(sementara, { force: true });
  const json = stderr.slice(stderr.lastIndexOf("{"), stderr.lastIndexOf("}") + 1);
  const u = JSON.parse(json) as Record<string, string>;
  const kedua = `${filter}:measured_I=${u.input_i}:measured_TP=${u.input_tp}:measured_LRA=${u.input_lra}:measured_thresh=${u.input_thresh}:offset=${u.target_offset}:linear=true`;
  await jalankan(ff, ["-y", "-hide_banner", "-loglevel", "error", "-i", masuk, "-c:v", "copy", "-af", kedua, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", keluar]);
  return { sebelum_lufs: Number(u.input_i), target };
};
