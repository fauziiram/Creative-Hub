import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect } from "vitest";
import { penyediaTiruan } from "../src/llm";

/** Folder konten sementara dengan pengaturan bawaan uji. Set CH_KONTEN sebelum modul node diimpor. */
export const siapkanKonten = (pengaturan: Record<string, unknown> = {}) => {
  const konten = mkdtempSync(path.join(tmpdir(), "ch-konten-"));
  process.env.CH_KONTEN = konten;
  writeFileSync(path.join(konten, "pengaturan.json"), JSON.stringify({ tema: "terminal-malam", format: "9:16", kecepatan_bicara_kpd: 2.5, glosarium: ["cache"], ...pengaturan }));
  return konten;
};

const nomorKata = (isi: string) => {
  const nomor = [...isi.matchAll(/\[(\d+)\](\S+)/g)].map((m) => [Number(m[1]), m[2]] as const);
  return (t: string) => nomor.find(([, w]) => w.toLowerCase().startsWith(t))![0];
};

/** Jawaban LLM tiruan untuk ide → alur → naskah → storyboard (4 scene) → aset list, code, dan adegan. */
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
          { id: "s01", peran: "hook", ide_visual: "Judul besar aplikasi lambat muncul di atas server yang berdenyut pelan", shot: "dekat", template: "title", heading: "Aplikasi lambat?", kalimat_mulai: 0, kalimat_selesai: 0 },
          { id: "s02", peran: "isi", ide_visual: "Dua manfaat cache ditulis satu per satu, yang kedua disorot", shot: "sedang", template: "list", heading: "Fungsi cache", kalimat_mulai: 1, kalimat_selesai: 3, brief_aset: "dua poin manfaat cache" },
          { id: "s03", peran: "isi", ide_visual: "Fungsi ambil ditampilkan, baris cek cache lalu database disorot bergantian", shot: "dekat", template: "code", heading: "Pola cache-aside", kalimat_mulai: 4, kalimat_selesai: 6, brief_aset: "fungsi JS cek cache lalu database" },
          { id: "s04", peran: "penutup", ide_visual: "Server sibuk mengirim paket ke cache kecil, server berubah tenang dan sukses", shot: "lebar", template: "adegan", heading: "Coba sekarang", kalimat_mulai: 7, kalimat_selesai: 9, brief_aset: "server mengalirkan request ke cache, lalu server sukses" },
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
    (p) => {
      const cari = nomorKata(p.pesan[0].isi);
      return JSON.stringify({
        adegan: {
          judul: "Cache bikin cepat",
          aktor: [
            { id: "app", jenis: "server", slot: "kiri", keadaan: "sibuk" },
            { id: "c", jenis: "cache", slot: "kanan", label: "cache" },
          ],
          aksi: [
            { aksi: "alir", pada_kata: cari("pasang"), dari: "app", ke: "c", deras: "banyak" },
            { aksi: "ubah", pada_kata: cari("rasakan"), aktor: "app", keadaan: "sukses" },
            { aksi: "sorot", pada_kata: cari("rasakan"), aktor: "c" },
          ],
        },
      });
    },
  ]);

type Node = typeof import("../src/node");

/** Menjalankan pipeline AI sampai storyboard beraset. */
export const jalankanPipeline = async (node: Node, o: { sensitif?: boolean; judul?: string; format?: "9:16" | "16:9" } = {}) => {
  const k = { penyedia: penyediaPipeline(), model: () => "tiruan", tanpaCache: true };
  const folder = node.buatVideo({ ide: "Kenapa aplikasi lambat dan bagaimana cache membantu", durasi: 30, sensitif: o.sensitif, judul: o.judul, format: o.format });
  await node.tahapAlur(folder, k);
  await node.tahapNaskah(folder, k);
  await expect(node.tahapStoryboard(folder, k)).rejects.toThrow(/belum terkunci/);
  node.aturKunci(folder, true);
  await node.tahapStoryboard(folder, k);
  const aset = await node.tahapAset(folder, k);
  return { folder, aset };
};
