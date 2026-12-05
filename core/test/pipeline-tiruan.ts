import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect } from "vitest";
import { penyediaTiruan } from "../src/llm";

/** Folder konten sementara dengan satu seri "uji". Set CH_KONTEN sebelum modul node diimpor. */
export const siapkanKonten = (seri: Record<string, unknown> = {}) => {
  const konten = mkdtempSync(path.join(tmpdir(), "ch-konten-"));
  process.env.CH_KONTEN = konten;
  mkdirSync(path.join(konten, "seri", "uji"), { recursive: true });
  writeFileSync(
    path.join(konten, "seri", "uji", "seri.json"),
    JSON.stringify({ id: "uji", nama: "Uji", bible: { bahasa: "id", tema: "terminal-malam", kecepatan_bicara_kpd: 2.5, rasio_bawaan: ["9:16"], transisi: "fade" }, glosarium: ["cache"], ...seri }),
  );
  return konten;
};

const nomorKata = (isi: string) => {
  const nomor = [...isi.matchAll(/\[(\d+)\](\S+)/g)].map((m) => [Number(m[1]), m[2]] as const);
  return (t: string) => nomor.find(([, w]) => w.toLowerCase().startsWith(t))![0];
};

/** Jawaban LLM tiruan untuk ide → alur → naskah → storyboard (4 scene) → aset list dan code. */
export const penyediaPipeline = () =>
  penyediaTiruan([
    JSON.stringify({
      judul: "Kenapa aplikasi lambat",
      hook: "Kenapa aplikasimu lambat padahal servernya kuat?",
      jenis_hook_terpilih: "Question Hook (Formula E)",
      alternatif_hook: [
        { jenis: "Curiosity Hook", teks: "Ada trik sederhana yang bikin aplikasi lambat jadi instan.", alasan: "Memancing penasaran" },
        { jenis: "Problem Hook", teks: "Server kuat tapi respon masih lemot? Ini penyebabnya.", alasan: "Menyentuh masalah nyata" },
        { jenis: "Contrarian Hook", teks: "Mengatasi aplikasi lambat bukan soal menambah CPU.", alasan: "Mematahkan asumsi umum" },
      ],
      poin: [
        { judul: "Cache", inti: "simpan hasil" },
        { judul: "Kode", inti: "pola cache-aside" },
      ],
      penutup: "Ajak coba",
      perlu_dicek: [],
    }),
    JSON.stringify({
      bagian: [
        { judul: "Hook", teks: "Kenapa aplikasimu lambat padahal servernya kuat?" },
        { judul: "Cache", teks: "Jawabannya sering ada di cache. Cache menyimpan hasil yang sering diminta. Jadi server tidak menghitung ulang setiap kali ada permintaan." },
        { judul: "Kode", teks: "Di kode, polanya sederhana. Cek cache dulu, kalau kosong ambil dari database. Lalu simpan hasilnya ke cache untuk berikutnya." },
        { judul: "Penutup", teks: "Coba pasang cache di endpoint paling sibuk. Cache kecil, dampaknya besar. Rasakan bedanya, lalu simpan video ini." },
      ],
      asumsi: ["Penonton tahu apa itu database"],
      dihindari: ["Angka benchmark"],
      klaim_perlu_dicek: [],
    }),
    (p) => {
      // Kalimat: 0 hook, 1–3 cache, 4–6 kode, 7–9 penutup.
      expect(p.pesan[0].isi).toContain("[9]");
      return JSON.stringify({
        scenes: [
          { id: "s01", peran: "hook", ide_visual: "Maskot menatap server yang lambat seperti jam pasir tak kunjung habis, wajah kaget", shot: "dekat", template: "character", heading: "Aplikasi lambat?", kalimat_mulai: 0, kalimat_selesai: 0, karakter: { id: "kursor", ekspresi: "kaget" } },
          { id: "s02", peran: "isi", ide_visual: "Dua manfaat cache ditulis satu per satu, yang kedua disorot", shot: "sedang", template: "list", heading: "Fungsi cache", kalimat_mulai: 1, kalimat_selesai: 3, brief_aset: "dua poin manfaat cache" },
          { id: "s03", peran: "isi", ide_visual: "Fungsi ambil ditampilkan, baris cek cache lalu database disorot bergantian", shot: "dekat", template: "code", heading: "Pola cache-aside", kalimat_mulai: 4, kalimat_selesai: 6, brief_aset: "fungsi JS cek cache lalu database" },
          { id: "s04", peran: "penutup", ide_visual: "Maskot menunjuk endpoint paling sibuk sambil tersenyum lega", shot: "lebar", template: "character", heading: "Coba sekarang", kalimat_mulai: 7, kalimat_selesai: 9, karakter: { id: "kursor", ekspresi: "senang" } },
        ],
      });
    },
    (p) => {
      const cari = nomorKata(p.pesan[0].isi);
      return JSON.stringify({ poin: [{ teks: "Simpan hasil sering diminta", pada_kata: cari("menyimpan") }, { teks: "Server tidak hitung ulang", pada_kata: cari("server") }] });
    },
    // Jawaban pertama melanggar (sorot baris yang tidak ada), kedua benar.
    () => JSON.stringify({ kode: { bahasa: "js", baris: ["const x = 1;"] }, ketukan: [{ aksi: "sorot", target: "9", pada_kata: 40 }] }),
    (p) => {
      expect(p.pesan.at(-1)!.isi).toContain("ketukan");
      const cari = nomorKata(p.pesan[0].isi);
      return JSON.stringify({
        kode: { bahasa: "js", baris: ["async function ambil(id) {", "  const c = await cache.get(id);", "  if (c) return c;", "  const d = await db.find(id);", "  await cache.set(id, d);", "  return d;", "}"] },
        ketukan: [
          { aksi: "sorot", target: "2", pada_kata: cari("cek") },
          { aksi: "sorot", target: "4", pada_kata: cari("ambil") },
          { aksi: "sorot", target: "5", pada_kata: cari("simpan") },
        ],
      });
    },
  ]);

type Node = typeof import("../src/node");

/** Menjalankan pipeline AI sampai storyboard beraset. */
export const jalankanPipeline = async (node: Node, o: { sensitif?: boolean; judul?: string; format?: "9:16" | "16:9" } = {}) => {
  const k = { penyedia: penyediaPipeline(), model: () => "tiruan", tanpaCache: true };
  const folder = node.buatVideo({ ide: "Kenapa aplikasi lambat dan bagaimana cache membantu", seri: "uji", durasi: 30, sensitif: o.sensitif, judul: o.judul, format: o.format });
  await node.tahapAlur(folder, k);
  await node.tahapNaskah(folder, k);
  await expect(node.tahapStoryboard(folder, k)).rejects.toThrow(/belum terkunci/);
  node.aturKunci(folder, true);
  await node.tahapStoryboard(folder, k);
  const aset = await node.tahapAset(folder, k);
  return { folder, aset };
};
