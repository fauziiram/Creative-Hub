/**
 * Server Studio web: API JSON, berkas media per video (audio, MP4) dengan
 * dukungan Range, dan UI (Vite saat pengembangan, dist/ saat --produksi).
 * Hanya mendengar di 127.0.0.1: Studio dipakai pemilik di laptopnya sendiri.
 *
 *   npm run studio            pengembangan (Vite, muat ulang otomatis)
 *   npm run start -w studio   setelah npm run build -w studio
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { muatEnv } from "@creative-hub/core/node";
import { buatAntrean } from "./antrean";
import { folderVideo, GalatApi, RUTE } from "./api";
import { bukaIndeks } from "./indeks";

const STUDIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.CH_PORT ?? 4310);
const produksi = process.argv.includes("--produksi");

muatEnv();
// CH_INDEKS: berkas indeks lain, supaya server uji tidak berbagi SQLite dengan Studio yang sedang jalan.
const indeks = bukaIndeks(process.env.CH_INDEKS || undefined);
indeks.bangunUlang();
const antrean = buatAntrean(indeks);
void antrean.bangunkan();

const JENIS: Record<string, string> = {
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
  ".webm": "audio/webm",
  ".flac": "audio/flac",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
};

const kirimJson = (res: ServerResponse, status: number, isi: unknown) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(isi));
};

/** Melayani berkas dengan dukungan Range (audio dan video bisa digeser). */
const kirimBerkas = (req: IncomingMessage, res: ServerResponse, berkas: string, cache = "no-cache") => {
  const st = statSync(berkas);
  const jenis = JENIS[path.extname(berkas).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const awal = range[1] ? Number(range[1]) : 0;
    const akhir = range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
    if (awal > akhir || awal >= st.size) {
      res.writeHead(416, { "content-range": `bytes */${st.size}` });
      return res.end();
    }
    res.writeHead(206, { "content-type": jenis, "content-length": akhir - awal + 1, "content-range": `bytes ${awal}-${akhir}/${st.size}`, "accept-ranges": "bytes", "cache-control": cache });
    return createReadStream(berkas, { start: awal, end: akhir }).pipe(res);
  }
  res.writeHead(200, { "content-type": jenis, "content-length": st.size, "accept-ranges": "bytes", "cache-control": cache });
  createReadStream(berkas).pipe(res);
};

/** /media/<video>/<path di folder video>, dipakai Player (staticFile) dan pemutar. */
const media = (req: IncomingMessage, res: ServerResponse, url: URL) => {
  const [, , id, ...sisa] = url.pathname.split("/");
  const folder = folderVideo(decodeURIComponent(id));
  const relatif = decodeURIComponent(sisa.join("/"));
  const berkas = path.resolve(folder, relatif);
  if (!berkas.startsWith(folder + path.sep) || !existsSync(berkas) || !statSync(berkas).isFile()) throw new GalatApi(404, "Berkas tidak ditemukan");
  kirimBerkas(req, res, berkas);
};

const api = async (req: IncomingMessage, res: ServerResponse, url: URL) => {
  for (const [metode, pola, penangan] of RUTE) {
    if (metode !== req.method) continue;
    const m = url.pathname.match(pola);
    if (!m) continue;
    return kirimJson(res, 200, await penangan(m, req, { indeks, antrean }));
  }
  throw new GalatApi(404, `Tidak ada rute ${req.method} ${url.pathname}`);
};

const vite = produksi
  ? null
  : await (await import("vite")).createServer({ root: STUDIO, configFile: path.join(STUDIO, "vite.config.ts"), server: { middlewareMode: true }, appType: "spa" });

const dist = path.join(STUDIO, "dist");
if (produksi && !existsSync(path.join(dist, "index.html"))) {
  console.error("Belum ada studio/dist. Jalankan: npm run build -w @creative-hub/studio");
  process.exit(1);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  try {
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    if (url.pathname.startsWith("/media/")) return media(req, res, url);
    if (vite) return vite.middlewares(req, res);
    const berkas = path.resolve(dist, "." + decodeURIComponent(url.pathname));
    if (berkas.startsWith(dist + path.sep) && existsSync(berkas) && statSync(berkas).isFile()) return kirimBerkas(req, res, berkas, "max-age=31536000, immutable");
    return kirimBerkas(req, res, path.join(dist, "index.html"));
  } catch (e) {
    const status = e instanceof GalatApi ? e.status : 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) kirimJson(res, status, { pesan: e instanceof Error ? e.message : String(e), data: e instanceof GalatApi ? e.data : undefined });
    else res.end();
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Creative Hub Studio: http://localhost:${PORT}${produksi ? "" : " (pengembangan)"}`);
});
