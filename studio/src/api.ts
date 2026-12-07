/**
 * Klien API Studio. Tipe jawaban diambil langsung dari penangan server
 * (impor tipe saja), jadi UI dan server tidak bisa berbeda bentuk.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { dataVideo } from "../server/api";
import type { BarisJob, BarisVideo } from "../server/indeks";

export type DataVideo = ReturnType<typeof dataVideo>;
export type Job = BarisJob;
export type Tema = DataVideo["tema"];
export type Pengaturan = DataVideo["pengaturan"];
export type Beranda = { video: BarisVideo[]; pengaturan: Pengaturan; antrean: BarisJob[] };
export type Pustaka = {
  tema: Tema[];
  rasio: string[];
  template: string[];
  latar: { id: string; nama: string }[];
  hook: { id: string; nama: string; keterangan: string }[];
  shot?: string[];
  efek?: string[];
  transisi?: string[];
};
export type HasilQc = { aturan: string; jenis: "kaku" | "saran"; artefak: string; pesan: string };

export class GalatPermintaan extends Error {
  constructor(
    pesan: string,
    public status: number,
    public data?: { hasil?: HasilQc[] },
  ) {
    super(pesan);
  }
}

export const minta = async <T>(url: string, o: { metode?: string; body?: unknown } = {}): Promise<T> => {
  const r = await fetch(url, {
    method: o.metode ?? (o.body === undefined ? "GET" : "POST"),
    headers: o.body === undefined ? undefined : { "content-type": "application/json" },
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
  });
  const teks = await r.text();
  const isi = teks ? JSON.parse(teks) : null;
  if (!r.ok) throw new GalatPermintaan(isi?.pesan ?? `Permintaan gagal (${r.status})`, r.status, isi?.data);
  return isi as T;
};

/** Mengambil data dari url; kalau `selama` bernilai true, diambil ulang berkala. */
export const useData = <T>(url: string | null, o: { selama?: (d: T) => boolean; jeda?: number } = {}) => {
  const [data, setData] = useState<T | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const selama = useRef(o.selama);
  selama.current = o.selama;

  const muat = useCallback(async () => {
    if (!url) return;
    try {
      const d = await minta<T>(url);
      setData(d);
      setGalat(null);
      return d;
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    } finally {
      setMemuat(false);
    }
  }, [url]);

  useEffect(() => {
    setMemuat(true);
    setData(null);
    void muat();
  }, [muat]);

  useEffect(() => {
    if (!data || !selama.current?.(data)) return;
    const t = setTimeout(() => void muat(), o.jeda ?? 1200);
    return () => clearTimeout(t);
  }, [data, muat, o.jeda]);

  return { data, setData, galat, memuat, muat };
};

export const jobAktif = (jobs: Job[]) => jobs.filter((j) => j.status === "antre" || j.status === "jalan");

/** Mengunggah rekaman atau musik sebagai body mentah, dengan progres. */
const unggahBerkas = (url: string, berkas: File, progres: (x: number) => void) =>
  new Promise<{ berkas: string }>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", url);
    x.upload.onprogress = (e) => e.lengthComputable && progres(e.loaded / e.total);
    x.onload = () => {
      const isi = x.responseText ? JSON.parse(x.responseText) : null;
      if (x.status >= 200 && x.status < 300) resolve(isi);
      else reject(new Error(isi?.pesan ?? `Unggah gagal (${x.status})`));
    };
    x.onerror = () => reject(new Error("Unggah gagal: koneksi terputus"));
    x.send(berkas);
  });

export const unggahRekaman = (video: string, berkas: File, progres: (x: number) => void) =>
  unggahBerkas(`/api/video/${video}/rekaman?nama=${encodeURIComponent(berkas.name)}`, berkas, progres);

export const unggahMusik = (video: string, berkas: File, progres: (x: number) => void) =>
  unggahBerkas(`/api/video/${video}/musik-unggah?nama=${encodeURIComponent(berkas.name)}`, berkas, progres);

export const unggahGambar = (video: string, berkas: File, scene?: string, progres: (x: number) => void = () => {}) =>
  unggahBerkas(`/api/video/${video}/gambar-unggah?nama=${encodeURIComponent(berkas.name)}${scene ? `&scene=${encodeURIComponent(scene)}` : ""}`, berkas, progres);

export const NAMA_JOB: Record<string, string> = {
  alur: "Menyusun alur",
  naskah: "Menulis naskah",
  revisi: "Merevisi bagian naskah",
  storyboard: "Menyusun storyboard",
  aset: "Membuat aset",
  suara: "Memproses rekaman",
  "transkripsi-mentah": "Mentranskripsi rekaman",
  render: "Render",
  metadata: "Menulis metadata",
  thumbnail: "Membuat thumbnail",
  "thumbnail-desain": "Mendesain thumbnail",
  "aset-turunan": "Menyusun aset untuk rasio turunan",
  tts: "Membuat suara AI",
  perbaiki: "AI memperbaiki isu",
};

export const formatDurasi = (ms: number) => {
  const d = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}`;
};
export const formatDetik = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} dtk`;
export const formatUkuran = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.ceil(b / 1e3)} KB`);

export type DataBankIde = {
  bank: import("@creative-hub/core").BankIde | null;
  keadaan: import("@creative-hub/core/node").KeadaanBankIde | null;
};
