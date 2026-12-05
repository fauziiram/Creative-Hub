/**
 * Ringkasan video (PRD §11): README.md otomatis per video, langkah berikutnya,
 * daftar video, dan pendaftaran otomatis berkas yang ditaruh di folder aset.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ATURAN } from "../config/aturan";
import { MusikLatarSchema } from "../schema";
import { TEMA } from "../tema";
import { bacaKeadaan, type EntriAset, type Keadaan } from "./gerbang";
import { bacaVideo, tulisVideo } from "./produksi";
import { KONTEN } from "./proyek";

// ---------- Aset di folder ----------
const ASAL = ["ai", "unduhan", "manual"] as const;
const JENIS_EKSTENSI: [RegExp, string][] = [
  [/\.svg$/i, "ilustrasi"],
  [/\.(png|jpe?g|webp|gif)$/i, "gambar"],
  [/\.(wav|mp3|m4a|ogg|flac)$/i, "audio"],
  [/\.(mp4|mov|webm)$/i, "video"],
  [/\.(json|lottie|riv)$/i, "animasi"],
];

const hashBerkas = (f: string) => createHash("sha256").update(readFileSync(f)).digest("hex").slice(0, 12);

/**
 * Berkas baru di aset/ai, aset/unduhan, aset/manual didaftarkan ke aset.json
 * dengan status "perlu dilengkapi". Berkas terdaftar yang isinya berubah
 * ditandai "perlu cek" (PRD §11 aturan 1 dan 4).
 */
export const daftarkanAset = (folderAset: string) => {
  const fDaftar = path.join(folderAset, "aset.json");
  if (!existsSync(folderAset)) return { baru: [] as string[], berubah: [] as string[] };
  const daftar: EntriAset[] = existsSync(fDaftar) ? (JSON.parse(readFileSync(fDaftar, "utf8")).aset ?? []) : [];
  const baru: string[] = [];
  const berubah: string[] = [];
  for (const asal of ASAL) {
    const dir = path.join(folderAset, asal);
    if (!existsSync(dir)) continue;
    for (const nama of readdirSync(dir)) {
      const f = path.join(dir, nama);
      if (nama === "BACA.md" || nama.startsWith(".") || !statSync(f).isFile()) continue;
      const berkas = `${asal}/${nama}`;
      const h = hashBerkas(f);
      const ada = daftar.find((a) => a.berkas === berkas);
      if (!ada) {
        let id = path.parse(nama).name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        while (daftar.some((a) => a.id === id)) id += "-2";
        daftar.push({ id, jenis: JENIS_EKSTENSI.find(([r]) => r.test(nama))?.[1] ?? "berkas", asal, berkas, status: "perlu dilengkapi", hash: h, catatan: "Terdeteksi otomatis. Isi lisensi (atau \"milik sendiri\") dan sumbernya." });
        baru.push(berkas);
      } else if (ada.hash && ada.hash !== h) {
        ada.hash = h;
        ada.status = "perlu cek";
        ada.catatan = "Berkas berubah sejak terakhir dicatat";
        berubah.push(berkas);
      } else if (!ada.hash) ada.hash = h;
    }
  }
  if (baru.length || berubah.length || existsSync(fDaftar)) writeFileSync(fDaftar, JSON.stringify({ aset: daftar }, null, 2) + "\n");
  return { baru, berubah };
};

/** Melengkapi lisensi/sumber aset di aset/aset.json dan menandainya siap bila lisensi terisi. */
export const lengkapiAset = (folderAset: string, kunci: string, o: { lisensi?: string; sumber?: string; catatan?: string }) => {
  daftarkanAset(folderAset);
  const fDaftar = path.join(folderAset, "aset.json");
  const daftar: EntriAset[] = existsSync(fDaftar) ? (JSON.parse(readFileSync(fDaftar, "utf8")).aset ?? []) : [];
  const norm = (s: string) => s.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^aset\//, "");
  const target = daftar.find((a) => a.id === kunci || (a.berkas && norm(a.berkas) === norm(kunci)));
  if (!target) throw new Error(`Aset "${kunci}" tidak ditemukan di aset/aset.json`);
  if (o.lisensi !== undefined) target.lisensi = o.lisensi.trim() || null;
  if (o.sumber !== undefined) target.sumber = o.sumber.trim() || null;
  if (o.catatan !== undefined) target.catatan = o.catatan.trim() || undefined;
  target.status = target.lisensi || target.asal === "ai" ? "siap" : "perlu dilengkapi";
  writeFileSync(fDaftar, JSON.stringify({ aset: daftar }, null, 2) + "\n");
  return target;
};

/** Mengatur atau menghapus musik latar video beserta ducking dan lisensinya (PRD F27, §8.7-9). */
export const aturMusik = (
  folder: string,
  o: { berkas: string; volume_db?: number; ducking_db?: number; lisensi?: string; sumber?: string } | null,
) => {
  const v = bacaVideo(folder);
  if (!o) {
    delete v.musik;
    tulisVideo(folder, v);
    return null;
  }
  const abs = path.isAbsolute(o.berkas) ? path.resolve(o.berkas) : path.resolve(folder, o.berkas);
  const rel = path.relative(folder, abs).replace(/\\/g, "/");
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Error("Berkas musik harus berada di dalam folder video");
  if (!existsSync(abs) || !statSync(abs).isFile()) throw new Error(`Berkas musik tidak ditemukan: ${rel}`);
  if (!/\.(wav|mp3|m4a|aac|flac|ogg|opus|webm)$/i.test(abs)) throw new Error("Format musik harus WAV, MP3, M4A, AAC, FLAC, OGG, OPUS, atau WEBM");
  daftarkanAset(path.join(folder, "aset"));
  if (rel.startsWith("aset/") && (o.lisensi !== undefined || o.sumber !== undefined)) {
    lengkapiAset(path.join(folder, "aset"), rel, { lisensi: o.lisensi, sumber: o.sumber });
  }
  const musik = MusikLatarSchema.parse({
    berkas: rel,
    volume_db: o.volume_db ?? v.musik?.volume_db ?? ATURAN.musik.volume_db,
    ducking_db: o.ducking_db ?? v.musik?.ducking_db ?? ATURAN.musik.ducking_db,
  });
  v.musik = musik;
  tulisVideo(folder, v);
  return musik;
};

// ---------- Langkah berikutnya ----------
export type Langkah = { tahap: string; keterangan: string; perintah?: string };

const hub = (k: Keadaan, perintah: string, ...arg: string[]) => `npm run hub -- ${perintah} ${[k.video.id, ...arg].join(" ")}`;

export const langkahBerikut = (k: Keadaan): Langkah => {
  const g = k.video.gerbang;
  const usang = (t: string) => k.usang.filter((u) => u.tahap === t);
  const adaMentah = existsSync(path.join(k.folder, "04-suara", "transkrip-mentah.json"));
  if (!k.ada.alur && !k.ada.naskah) return { tahap: "01 Ide", keterangan: "Susun alur dari ide (atau mulai dari rekaman)", perintah: hub(k, "alur") };
  if (k.ada.alur && usang("alur").length) return { tahap: "02 Naskah", keterangan: "Ide berubah. Susun ulang alur", perintah: hub(k, "alur") };
  if (!k.ada.naskah) return { tahap: "02 Naskah", keterangan: "Tinjau 02-naskah/alur.json, lalu tulis naskah", perintah: hub(k, "naskah") };
  if (k.ada.alur && usang("naskah").length) return { tahap: "02 Naskah", keterangan: "Alur berubah setelah naskah ditulis. Tulis ulang naskah", perintah: hub(k, "naskah") };
  if (!k.terkunci)
    return adaMentah
      ? { tahap: "02 Naskah", keterangan: "Koreksi naskah dari rekaman, lalu kunci & selaraskan", perintah: hub(k, "terima-transkrip") }
      : { tahap: "02 Naskah", keterangan: "Tinjau naskah.md dan catatan-naskah.md, revisi kalau perlu, lalu kunci", perintah: hub(k, "kunci") };
  if (!k.ada.storyboard) return { tahap: "03 Storyboard", keterangan: "Pecah naskah menjadi scene", perintah: hub(k, "storyboard") };
  if (k.butuhAset.length) return { tahap: "03 Storyboard", keterangan: `${k.butuhAset.length} scene butuh data aset`, perintah: hub(k, "aset") };
  if (k.perluCek.length) return { tahap: "03 Storyboard", keterangan: `${k.perluCek.length} aset perlu kamu cek`, perintah: hub(k, "cek-aset") };
  if (g.storyboard?.status !== "disetujui" || usang("storyboard").length)
    return { tahap: "03 Storyboard", keterangan: "Tinjau gambar per scene (hub still), lalu setujui storyboard", perintah: hub(k, "setujui", "storyboard") };
  if (usang("suara").length)
    return { tahap: "04 Suara", keterangan: "Naskah berubah. Rekam ulang atau selaraskan suara lagi", perintah: hub(k, "suara") };
  if (k.sensitif && (g.tinjauan?.status !== "disetujui" || usang("tinjauan").length))
    return { tahap: "05 Render", keterangan: "Konten sensitif: baca ulang naskah, lalu setujui tinjauan manual", perintah: hub(k, "setujui", "tinjauan") };
  if (!g.render?.berkas || usang("render").length)
    return !k.ada.transkrip
      ? { tahap: "04 Suara", keterangan: "Rekam suara (opsional), atau langsung render tanpa suara", perintah: hub(k, "render") }
      : { tahap: "05 Render", keterangan: `${usang("render").length ? "Bahan berubah sejak render terakhir. " : ""}Render MP4`, perintah: hub(k, "render") };
  if (g.render.status !== "disetujui") return { tahap: "05 Render", keterangan: `Tonton ${g.render.berkas}, lalu setujui`, perintah: hub(k, "setujui", "render") };
  return { tahap: "Selesai", keterangan: `${g.render.berkas} siap diunggah` };
};

// ---------- README ----------
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tanggal = (iso: unknown) => {
  if (typeof iso !== "string") return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : ` ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};
const menitDetik = (detik: number) => `${Math.floor(detik / 60)}:${String(Math.round(detik % 60)).padStart(2, "0")}`;
const kapital = (s: string) => s[0].toUpperCase() + s.slice(1);

const baris = (k: Keadaan, tahap: string, label: string) => {
  const g = k.video.gerbang[tahap];
  const usang = k.usang.filter((u) => u.tahap === tahap);
  let status = g ? kapital(g.status) + (g.status === "disetujui" ? tanggal(g.pada) : "") : "Belum";
  if (tahap === "naskah" && g?.terkunci) status = `Disetujui dan dikunci${tanggal(g.pada)}`;
  if (tahap === "suara" && typeof g?.kecocokan === "number") status += ` · cocok ${Math.round(g.kecocokan * 100)}%`;
  if (usang.length) status += ` · **usang** (${usang.length > 1 ? `${usang.length} scene` : usang[0].alasan.toLowerCase()})`;
  const versi = g?.versi ? `v${g.versi}` : "—";
  return `| ${label} | ${status} | ${versi} |`;
};

export const buatReadme = (k: Keadaan) => {
  const v = k.video;
  const l = langkahBerikut(k);
  const tindakan: string[] = [];
  if (l.perintah) tindakan.push(`${l.keterangan}: \`${l.perintah}\``);
  for (const u of k.usang) tindakan.push(`${kapital(u.tahap)} usang (${u.artefak}): ${u.alasan}`);
  for (const c of k.perluCek) tindakan.push(`Cek ${c.aset} scene ${c.scene}: ${c.alasan}`);
  for (const a of k.aset) if (a.status !== "siap") tindakan.push(`Lengkapi aset \`${a.berkas ?? a.id}\` (${a.status})`);
  if (k.galat) tindakan.push(`Perbaiki bahan video: ${k.galat}`);

  const tema = k.seri ? TEMA[k.seri.bible.tema]?.nama ?? k.seri.bible.tema : null;
  return [
    `# ${v.judul}`,
    "",
    "> Dibuat otomatis dari isi folder oleh `hub`. Jangan diedit; catatan bebas taruh di `catatan/`.",
    "",
    "| | |",
    "| --- | --- |",
    `| Seri | ${k.seri ? `${k.seri.nama} (tema ${tema})` : "tanpa seri"} |`,
    `| Format | ${v.ide.format} · target ${menitDetik(v.ide.durasi_detik)}${k.sensitif ? " · sensitif (wajib tinjauan manual)" : ""} |`,
    `| Tahap | ${l.tahap} · ${l.keterangan.toLowerCase()} |`,
    "",
    "## Gerbang",
    "",
    "| Tahap | Status | Versi |",
    "| --- | --- | --- |",
    baris(k, "alur", "Alur"),
    baris(k, "naskah", "Naskah"),
    baris(k, "storyboard", "Storyboard"),
    baris(k, "suara", "Suara"),
    ...(k.sensitif ? [baris(k, "tinjauan", "Tinjauan manual")] : []),
    baris(k, "render", "Render"),
    "",
    "## Perlu tindakan",
    "",
    ...(tindakan.length ? tindakan.map((t) => `- [ ] ${t}`) : ["Tidak ada."]),
    "",
    "## Aset",
    "",
    ...(k.aset.length
      ? ["| Aset | Asal | Status |", "| --- | --- | --- |", ...k.aset.map((a) => `| ${a.id} | ${a.asal === "ai" ? "AI" : a.asal} | ${a.status} |`)]
      : ["Belum ada. Taruh berkas di `aset/manual/`, `aset/unduhan/`, atau `aset/ai/`; hub mendaftarkannya otomatis."]),
    "",
  ].join("\n");
};

/** Mendaftarkan aset baru lalu menulis ulang README.md video. */
export const tulisRingkasan = (folder: string) => {
  const hasil = daftarkanAset(path.join(folder, "aset"));
  const k = bacaKeadaan(folder);
  writeFileSync(path.join(folder, "README.md"), buatReadme(k));
  return { keadaan: k, ...hasil };
};

/** Semua video di konten/video beserta langkah berikutnya. */
export const daftarVideo = () => {
  const dir = path.join(KONTEN, "video");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((d) => existsSync(path.join(dir, d, "video.json")))
    .sort()
    .reverse()
    .map((d) => {
      try {
        const k = bacaKeadaan(path.join(dir, d));
        return { id: d, judul: k.video.judul, langkah: langkahBerikut(k), usang: k.usang.length };
      } catch (e) {
        return { id: d, judul: d, langkah: { tahap: "?", keterangan: `Tidak bisa dibaca: ${e instanceof Error ? e.message : e}` } as Langkah, usang: 0 };
      }
    });
};

