/**
 * Indeks SQLite (PRD §11): hanya indeks dan antrean job. Folder di konten/
 * tetap sumber kebenaran; tabel seri dan video dibangun ulang dari folder
 * saat server mulai dan setiap kali sebuah video berubah.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { bacaKeadaan, bacaSeriId, KONTEN, langkahBerikut, ROOT } from "@creative-hub/core/node";

export type BarisVideo = {
  id: string;
  judul: string;
  seri: string | null;
  format: string;
  durasi: number;
  /** 1–5 = tahap aktif (Ide … Render), 6 = selesai. */
  tahap_no: number;
  tahap: string;
  keterangan: string;
  usang: number;
  perlu_cek: number;
  diperbarui: string;
};

export type BarisSeri = { id: string; nama: string; kategori: string | null; tema: string; format: string; jumlah_video: number };

export type StatusJob = "antre" | "jalan" | "selesai" | "gagal";
export type BarisJob = {
  id: number;
  video: string;
  jenis: string;
  masukan: string;
  status: StatusJob;
  progres: number;
  langkah: string | null;
  log: string;
  galat: string | null;
  hasil: string | null;
  dibuat: string;
  mulai: string | null;
  selesai: string | null;
};

const NOMOR_TAHAP: Record<string, number> = { "01 Ide": 1, "02 Naskah": 2, "03 Storyboard": 3, "04 Suara": 4, "05 Render": 5, Selesai: 6 };

export const bukaIndeks = (berkas = path.join(ROOT, "data", "indeks.sqlite")) => {
  if (berkas !== ":memory:") mkdirSync(path.dirname(berkas), { recursive: true });
  const db = new DatabaseSync(berkas);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS seri (id TEXT PRIMARY KEY, nama TEXT NOT NULL, kategori TEXT, tema TEXT NOT NULL, format TEXT NOT NULL, jumlah_video INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS video (
      id TEXT PRIMARY KEY, judul TEXT NOT NULL, seri TEXT, format TEXT NOT NULL, durasi INTEGER NOT NULL,
      tahap_no INTEGER NOT NULL, tahap TEXT NOT NULL, keterangan TEXT NOT NULL, usang INTEGER NOT NULL, perlu_cek INTEGER NOT NULL, diperbarui TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS job (
      id INTEGER PRIMARY KEY AUTOINCREMENT, video TEXT NOT NULL, jenis TEXT NOT NULL, masukan TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL, progres REAL NOT NULL DEFAULT 0, langkah TEXT, log TEXT NOT NULL DEFAULT '', galat TEXT, hasil TEXT,
      dibuat TEXT NOT NULL, mulai TEXT, selesai TEXT
    );
    CREATE INDEX IF NOT EXISTS job_video ON job(video, id);
  `);
  // Job yang sedang jalan saat server berhenti tidak akan selesai: tandai gagal supaya bisa diulang.
  db.prepare(`UPDATE job SET status = 'gagal', galat = 'Server berhenti saat job berjalan. Ulangi job ini.', selesai = ? WHERE status = 'jalan'`).run(new Date().toISOString());

  const sekarang = () => new Date().toISOString();

  const segarkanVideo = (id: string) => {
    const folder = path.join(KONTEN, "video", id);
    if (!existsSync(path.join(folder, "video.json"))) {
      db.prepare("DELETE FROM video WHERE id = ?").run(id);
      return;
    }
    try {
      const k = bacaKeadaan(folder);
      const l = langkahBerikut(k);
      db.prepare(
        `INSERT OR REPLACE INTO video (id, judul, seri, format, durasi, tahap_no, tahap, keterangan, usang, perlu_cek, diperbarui) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(id, k.video.judul, k.video.seri ?? null, k.video.ide.format, k.video.ide.durasi_detik, NOMOR_TAHAP[l.tahap] ?? 1, l.tahap, l.keterangan, k.usang.length, k.perluCek.length, sekarang());
    } catch (e) {
      const v = JSON.parse(readFileSync(path.join(folder, "video.json"), "utf8"));
      db.prepare(
        `INSERT OR REPLACE INTO video (id, judul, seri, format, durasi, tahap_no, tahap, keterangan, usang, perlu_cek, diperbarui) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(id, v.judul ?? id, v.seri ?? null, v.ide?.format ?? "9:16", v.ide?.durasi_detik ?? 0, 1, "?", `Tidak bisa dibaca: ${e instanceof Error ? e.message : e}`, 0, 0, sekarang());
    }
  };

  const segarkanSeri = () => {
    db.exec("DELETE FROM seri");
    const dir = path.join(KONTEN, "seri");
    if (!existsSync(dir)) return;
    for (const id of readdirSync(dir)) {
      const s = bacaSeriId(id);
      if (!s) continue;
      const n = db.prepare("SELECT COUNT(*) AS n FROM video WHERE seri = ?").get(id) as { n: number };
      db.prepare("INSERT INTO seri (id, nama, kategori, tema, format, jumlah_video) VALUES (?,?,?,?,?,?)").run(id, s.nama, s.kategori ?? null, s.bible.tema, s.bible.rasio_bawaan.join(" · "), n.n);
    }
  };

  /** Membangun ulang seluruh indeks dari folder konten/. */
  const bangunUlang = () => {
    db.exec("DELETE FROM video");
    const dir = path.join(KONTEN, "video");
    if (existsSync(dir)) for (const id of readdirSync(dir)) segarkanVideo(id);
    segarkanSeri();
  };

  const job = {
    tambah: (video: string, jenis: string, masukan: unknown = {}) =>
      Number(db.prepare("INSERT INTO job (video, jenis, masukan, status, dibuat) VALUES (?,?,?,'antre',?)").run(video, jenis, JSON.stringify(masukan), sekarang()).lastInsertRowid),
    ambil: (id: number) => db.prepare("SELECT * FROM job WHERE id = ?").get(id) as BarisJob | undefined,
    berikutnya: () => db.prepare("SELECT * FROM job WHERE status = 'antre' ORDER BY id LIMIT 1").get() as BarisJob | undefined,
    daftar: (video?: string, batas = 30) =>
      (video
        ? db.prepare("SELECT * FROM job WHERE video = ? ORDER BY id DESC LIMIT ?").all(video, batas)
        : db.prepare("SELECT * FROM job ORDER BY id DESC LIMIT ?").all(batas)) as BarisJob[],
    aktif: () => db.prepare("SELECT * FROM job WHERE status IN ('antre','jalan') ORDER BY id").all() as BarisJob[],
    mulai: (id: number) => db.prepare("UPDATE job SET status = 'jalan', mulai = ?, progres = 0 WHERE id = ?").run(sekarang(), id),
    progres: (id: number, progres: number, langkah?: string) => db.prepare("UPDATE job SET progres = ?, langkah = COALESCE(?, langkah) WHERE id = ?").run(progres, langkah ?? null, id),
    log: (id: number, baris: string) => db.prepare("UPDATE job SET log = substr(log || ? || char(10), -20000) WHERE id = ?").run(baris, id),
    selesai: (id: number, hasil: unknown) => db.prepare("UPDATE job SET status = 'selesai', progres = 1, hasil = ?, selesai = ? WHERE id = ?").run(JSON.stringify(hasil ?? null), sekarang(), id),
    gagal: (id: number, galat: string, hasil?: unknown) =>
      db.prepare("UPDATE job SET status = 'gagal', galat = ?, hasil = ?, selesai = ? WHERE id = ?").run(galat, hasil === undefined ? null : JSON.stringify(hasil), sekarang(), id),
  };

  return {
    db,
    bangunUlang,
    segarkanVideo: (id: string) => {
      segarkanVideo(id);
      segarkanSeri();
    },
    segarkanSeri,
    daftarVideo: () => db.prepare("SELECT * FROM video ORDER BY tahap_no = 6, diperbarui DESC").all() as BarisVideo[],
    daftarSeri: () => db.prepare("SELECT * FROM seri ORDER BY nama").all() as BarisSeri[],
    job,
  };
};

export type Indeks = ReturnType<typeof bukaIndeks>;
