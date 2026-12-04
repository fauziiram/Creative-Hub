import { describe, expect, it } from "vitest";
import { bacaNaskah, pecahKalimat, potongan, selaraskan, terbilang, type KataWhisper } from "../src";

describe("naskah", () => {
  it("memecah kalimat tanpa memotong angka, path, dan singkatan", () => {
    expect(pecahKalimat("Versi 3.5 sudah rilis. Pakai node.js, dll. lalu cek! Selesai?")).toEqual([
      "Versi 3.5 sudah rilis.",
      "Pakai node.js, dll. lalu cek!",
      "Selesai?",
    ]);
  });

  it("membaca naskah.md: frontmatter, bagian, nomor kalimat global", () => {
    const n = bacaNaskah(`---\nversi: 3\nterkunci: true\n---\n\n## Hook\nSatu dua. Tiga?\n\n## Isi\n<!-- catatan -->\nEmpat lima.\n`);
    expect(n.versi).toBe(3);
    expect(n.terkunci).toBe(true);
    expect(n.kalimat.map((k) => k.teks)).toEqual(["Satu dua.", "Tiga?", "Empat lima."]);
    expect(n.bagian).toEqual([
      { judul: "Hook", kalimat_mulai: 0, kalimat_selesai: 1 },
      { judul: "Isi", kalimat_mulai: 2, kalimat_selesai: 2 },
    ]);
  });
});

describe("normalisasi", () => {
  it("mengeja angka dan memecah simbol", () => {
    expect(terbilang(2026)).toBe("dua ribu dua puluh enam");
    expect(terbilang(115)).toBe("seratus lima belas");
    expect(potongan("redis-cli")).toEqual(["redis", "cli"]);
    expect(potongan("3")).toEqual(["tiga"]);
    expect(potongan("90%")).toEqual(["sembilan", "puluh", "persen"]);
    expect(potongan("—")).toEqual([]);
  });
});

/** Whisper tiruan: setiap kata 300 ms + jeda 100 ms. */
const tiruan = (teks: string[]): KataWhisper[] => teks.map((t, i) => ({ teks: t, mulai_ms: 500 + i * 400, selesai_ms: 800 + i * 400 }));
const kalimat = ["Kenapa Redis bisa secepat itu?", "Ada 3 alasan.", "Redis memakai event loop di satu thread."];

describe("selaraskan", () => {
  it("rekaman sama persis: semua kata cocok, waktu dari Whisper", () => {
    const w = tiruan("Kenapa Redis bisa secepat itu? Ada tiga alasan. Redis memakai event loop di satu thread.".split(" "));
    const { transkrip, laporan } = selaraskan({ kalimat, whisper: w, audio: { berkas: null, durasi_ms: 8000 } });
    expect(laporan.skor).toBe(1);
    expect(transkrip.kata[6]).toMatchObject({ teks: "3", mulai_ms: 2900, interpolasi: false });
    expect(transkrip.kalimat[2]).toEqual({ i: 2, kata_mulai: 8, kata_selesai: 14 });
  });

  it("menangani kata hilang, kata tambahan, salah dengar, dan istilah dipecah", () => {
    const w = tiruan("eh kenapa redis bisa secepat itu ada tiga alasan redis memakai iven lup di satu tred".split(" "));
    // "Ada 3 alasan." → kata "Ada" ada; hapus "bisa" agar ada kata hilang.
    w.splice(3, 1);
    const { transkrip, laporan } = selaraskan({ kalimat, whisper: w, audio: { berkas: null, durasi_ms: 8000 } });
    expect(laporan.tambahan.map((t) => t.teks)).toEqual(["eh"]);
    expect(laporan.interpolasi.map((k) => k.naskah)).toEqual(["bisa"]);
    const bisa = transkrip.kata[2];
    expect(bisa.mulai_ms).toBeGreaterThanOrEqual(transkrip.kata[1].selesai_ms);
    expect(bisa.selesai_ms).toBeLessThanOrEqual(transkrip.kata[3].mulai_ms);
    // "event loop" terdengar "iven lup", "thread" terdengar "tred": tetap dapat waktu.
    const ev = transkrip.kata.find((k) => k.teks === "event")!;
    expect(ev.interpolasi).toBe(false);
    expect(transkrip.kata.find((k) => k.teks === "thread.")!.interpolasi).toBe(false);
    expect(laporan.skor).toBeGreaterThanOrEqual(0.8);
    // Waktu tidak pernah mundur.
    for (let i = 1; i < transkrip.kata.length; i++) expect(transkrip.kata[i].mulai_ms).toBeGreaterThanOrEqual(transkrip.kata[i - 1].mulai_ms);
  });

  it("istilah disambung Whisper dibagi ke dua kata naskah", () => {
    const w = tiruan("Redis memakai eventloop di satu thread".split(" "));
    const { transkrip } = selaraskan({ kalimat: [kalimat[2]], whisper: w, audio: { berkas: null, durasi_ms: 4000 } });
    const [ev, loop] = [transkrip.kata[2], transkrip.kata[3]];
    expect(ev.interpolasi || loop.interpolasi).toBe(false);
    expect(ev.mulai_ms).toBe(1300);
    expect(loop.selesai_ms).toBe(1600);
    expect(loop.mulai_ms).toBe(ev.selesai_ms);
  });

  it("rekaman yang tidak sesuai naskah mendapat skor rendah", () => {
    const w = tiruan("hari ini kita bahas resep nasi goreng yang enak sekali".split(" "));
    const { laporan } = selaraskan({ kalimat, whisper: w, audio: { berkas: null, durasi_ms: 6000 } });
    expect(laporan.skor).toBeLessThan(0.3);
  });
});
