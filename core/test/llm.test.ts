import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ambilJson, jalankanSkill, penyediaTiruan, type Skill } from "../src/llm";

const skillUji: Skill<{ n: number }, { angka: number[] }> = {
  id: "uji",
  versi: 1,
  sistem: () => "Buat angka.",
  pengguna: ({ n }) => `Buat ${n} angka.`,
  skema: () => z.object({ angka: z.array(z.number()) }),
  periksa: (h, { n }) => (h.angka.length === n ? [] : [`Harus ${n} angka`]),
};

describe("jalankanSkill", () => {
  it("mengambil JSON dari blok kode", () => {
    expect(ambilJson('Ini dia:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(ambilJson('oke {"a":2} selesai')).toEqual({ a: 2 });
  });

  it("mengirim balik kesalahan dan mencoba ulang sampai lolos", async () => {
    const p = penyediaTiruan(["bukan json", '{"angka":[1]}', '{"angka":[1,2,3]}']);
    const { hasil, catatan } = await jalankanSkill(skillUji, { n: 3 }, { penyedia: p, model: "m" });
    expect(hasil.angka).toHaveLength(3);
    expect(catatan.percobaan).toBe(3);
    expect(p.permintaan[2].pesan.at(-1)!.isi).toContain("Harus 3 angka");
    expect(p.permintaan[0].sistem).toContain('"angka"');
  });

  it("gagal setelah 3 percobaan", async () => {
    const p = penyediaTiruan(["{}", "{}", "{}"]);
    await expect(jalankanSkill(skillUji, { n: 1 }, { penyedia: p, model: "m" })).rejects.toThrow(/gagal setelah 3/);
  });

  it("memakai cache untuk masukan yang sama", async () => {
    const simpan = new Map<string, string>();
    const cache = { baca: (k: string) => simpan.get(k) ?? null, tulis: (k: string, v: string) => void simpan.set(k, v) };
    await jalankanSkill(skillUji, { n: 1 }, { penyedia: penyediaTiruan(['{"angka":[7]}']), model: "m", cache });
    const { hasil, catatan } = await jalankanSkill(skillUji, { n: 1 }, { penyedia: penyediaTiruan([]), model: "m", cache });
    expect(hasil.angka).toEqual([7]);
    expect(catatan.dari_cache).toBe(true);
  });
});

describe("pipeline ide → storyboard beraset (penyedia tiruan)", () => {
  it("menghasilkan video yang lolos aturan kaku", async () => {
    const konten = mkdtempSync(path.join(tmpdir(), "ch-konten-"));
    process.env.CH_KONTEN = konten;
    mkdirSync(path.join(konten, "seri", "uji"), { recursive: true });
    writeFileSync(
      path.join(konten, "seri", "uji", "seri.json"),
      JSON.stringify({ id: "uji", nama: "Uji", bible: { bahasa: "id", tema: "terminal-malam", kecepatan_bicara_kpd: 2.5, rasio_bawaan: ["9:16"], transisi: "fade" }, glosarium: ["cache"] }),
    );
    const node = await import("../src/node");
    const { periksaVideo, RASIO } = await import("../src");

    const naskah = {
      bagian: [
        { judul: "Hook", teks: "Kenapa aplikasimu lambat padahal servernya kuat?" },
        { judul: "Cache", teks: "Jawabannya sering ada di cache. Cache menyimpan hasil yang sering diminta. Jadi server tidak menghitung ulang setiap kali ada permintaan." },
        { judul: "Kode", teks: "Di kode, polanya sederhana. Cek cache dulu, kalau kosong ambil dari database. Lalu simpan hasilnya ke cache untuk berikutnya." },
        { judul: "Penutup", teks: "Coba pasang cache di endpoint paling sibuk. Cache kecil, dampaknya besar. Rasakan bedanya, lalu simpan video ini." },
      ],
      asumsi: ["Penonton tahu apa itu database"],
      dihindari: ["Angka benchmark"],
      klaim_perlu_dicek: [],
    };
    const penyedia = penyediaTiruan([
      JSON.stringify({ judul: "Kenapa aplikasi lambat", hook: "Kenapa aplikasimu lambat?", poin: [{ judul: "Cache", inti: "simpan hasil" }, { judul: "Kode", inti: "pola cache-aside" }], penutup: "Ajak coba", perlu_dicek: [] }),
      JSON.stringify(naskah),
      (p) => {
        // Kalimat: 0 hook, 1–3 cache, 4–6 kode, 7–9 penutup.
        expect(p.pesan[0].isi).toContain("[9]");
        return JSON.stringify({
          scenes: [
            { id: "s01", peran: "hook", template: "character", heading: "Aplikasi lambat?", kalimat_mulai: 0, kalimat_selesai: 0, karakter: { id: "kursor", ekspresi: "kaget" } },
            { id: "s02", peran: "isi", template: "list", heading: "Fungsi cache", kalimat_mulai: 1, kalimat_selesai: 3, brief_aset: "dua poin manfaat cache" },
            { id: "s03", peran: "isi", template: "code", heading: "Pola cache-aside", kalimat_mulai: 4, kalimat_selesai: 6, brief_aset: "fungsi JS cek cache lalu database" },
            { id: "s04", peran: "penutup", template: "character", heading: "Coba sekarang", kalimat_mulai: 7, kalimat_selesai: 9, karakter: { id: "kursor", ekspresi: "senang" } },
          ],
        });
      },
      (p) => {
        const nomor = [...p.pesan[0].isi.matchAll(/\[(\d+)\](\S+)/g)].map((m) => [Number(m[1]), m[2]] as const);
        const cari = (t: string) => nomor.find(([, w]) => w.toLowerCase().startsWith(t))![0];
        return JSON.stringify({ poin: [{ teks: "Simpan hasil sering diminta", pada_kata: cari("menyimpan") }, { teks: "Server tidak hitung ulang", pada_kata: cari("server") }] });
      },
      // Jawaban pertama melanggar (sorot baris yang tidak ada), kedua benar.
      () => JSON.stringify({ kode: { bahasa: "js", baris: ["const x = 1;"] }, ketukan: [{ aksi: "sorot", target: "9", pada_kata: 40 }] }),
      (p) => {
        expect(p.pesan.at(-1)!.isi).toContain("ketukan");
        const nomor = [...p.pesan[0].isi.matchAll(/\[(\d+)\](\S+)/g)].map((m) => [Number(m[1]), m[2]] as const);
        const cari = (t: string) => nomor.find(([, w]) => w.toLowerCase().startsWith(t))![0];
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
    const k = { penyedia, model: () => "tiruan", tanpaCache: true };

    const folder = node.buatVideo({ ide: "Kenapa aplikasi lambat dan bagaimana cache membantu", seri: "uji", format: "9:16", durasi: 30 });
    await node.tahapAlur(folder, k);
    await node.tahapNaskah(folder, k);
    await expect(node.tahapStoryboard(folder, k)).rejects.toThrow(/belum terkunci/);
    node.aturKunci(folder, true);
    await node.tahapStoryboard(folder, k);
    const { hasil, sisa } = await node.tahapAset(folder, k);
    expect(sisa).toBe(0);
    expect(hasil.find((h) => h.id === "s03")!.status).toBe("lolos-parser");

    const props = node.buatProps(node.bacaProyek(folder));
    expect(props.scenes[2].kode!.token!.length).toBe(7);
    const kaku = periksaVideo(props, RASIO[props.rasio].fps).filter((h) => h.jenis === "kaku");
    expect(kaku).toEqual([]);
    expect(readFileSync(path.join(folder, "02-naskah", "catatan-naskah.md"), "utf8")).toContain("Angka benchmark");
  });
});
