import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { jalankanPipeline, siapkanKonten } from "./pipeline-tiruan";

siapkanKonten({ lafal: { cache: "kesy" } });
const node = await import("../src/node");

const bacaJson = (f: string) => JSON.parse(readFileSync(f, "utf8"));

describe("bagian-bagian TTS", () => {
  it("lafal hanya mengganti kata utuh", () => {
    expect(node.terapkanLafal("Cek cache, lalu cache-aside dan cached.", { cache: "kesy" })).toBe("Cek kesy, lalu kesy-aside dan cached.");
    expect(node.terapkanLafal("SQL dan MySQL, sql", { SQL: "es-kyu-el" })).toBe("es-kyu-el dan MySQL, es-kyu-el");
  });

  it("hening di awal dan akhir dipotong, sisa napas dijaga", async () => {
    const a = await node.penyediaTtsTiruan().sintesis({ teks: "satu dua", suara: "alloy", kecepatan: 1 });
    const b = node.potongHening(a);
    const ms = (x: typeof a) => (x.pcm.length / 2 / x.sampleRate) * 1000;
    // 180 hening + 280 nada + 60 + 210 nada + 220 hening; sisa 550 ms + napas ±2×30 ms.
    expect(Math.round(ms(a))).toBe(950);
    expect(ms(b)).toBeGreaterThan(590);
    expect(ms(b)).toBeLessThan(612);
  });

  it("waktu kata berurutan dan berada di dalam kalimat", () => {
    const w = node.waktuKata(["Cek", "cache,", "lalu", "database."], 1000, 2000);
    expect(w[0].mulai_ms).toBe(1000);
    expect(w.at(-1)!.selesai_ms).toBeLessThanOrEqual(3000);
    for (let i = 1; i < w.length; i++) expect(w[i].mulai_ms).toBeGreaterThanOrEqual(w[i - 1].selesai_ms);
  });
});

describe("suara AI dari naskah terkunci", async () => {
  const { folder } = await jalankanPipeline(node);
  const folderData = mkdtempSync(path.join(tmpdir(), "ch-data-"));
  const panggilan: string[] = [];
  const penyedia = node.penyediaTtsTiruan({ panggilan });

  it("menulis narasi.wav, transkrip pasti, dan laporan; gerbang suara lolos", async () => {
    const { laporan, transkrip } = await node.prosesTts(folder, { penyedia, suara: "nova", folderData });
    const p = node.bacaProyek(folder);
    expect(panggilan).toHaveLength(p.naskah.kalimat.length);
    // Lafal dari pengaturan dipakai untuk teks yang dikirim, transkrip tetap memakai teks naskah.
    expect(panggilan[2]).toContain("kesy");
    expect(transkrip.kata.some((k) => k.teks.toLowerCase().startsWith("cache"))).toBe(true);
    expect(transkrip.perkiraan).toBe(false);
    expect(transkrip.kalimat).toHaveLength(p.naskah.kalimat.length);
    expect(transkrip.kata).toHaveLength(p.naskah.kalimat.flatMap((k) => k.teks.trim().split(/\s+/)).length);

    const wav = readFileSync(path.join(folder, "04-suara", "narasi.wav"));
    expect(wav.subarray(0, 4).toString()).toBe("RIFF");
    expect(wav.readUInt32LE(24)).toBe(24000);
    expect(Math.abs((wav.readUInt32LE(40) / 2 / 24000) * 1000 - transkrip.audio.durasi_ms)).toBeLessThan(2);

    expect(laporan).toMatchObject({ sumber: "tts", skor: 1, diterima: true, tts: { suara: "nova", dari_cache: 0 } });
    expect(bacaJson(path.join(folder, "04-suara", "laporan.json")).sumber).toBe("tts");
    expect(node.bacaVideo(folder).gerbang.suara?.status).toBe("lolos");
    // Props render memakai waktu TTS, bukan perkiraan.
    expect(node.buatProps(node.bacaProyek(folder)).transkrip.perkiraan).toBe(false);
  });

  it("jeda antar bagian lebih panjang dari jeda antar kalimat", () => {
    const t = bacaJson(path.join(folder, "04-suara", "transkrip.json"));
    const n = node.bacaProyek(folder).naskah.kalimat;
    const jeda = (i: number) => t.kata[t.kalimat[i + 1].kata_mulai].mulai_ms - t.kata[t.kalimat[i].kata_selesai].selesai_ms;
    const ganti = n.findIndex((k, i) => n[i + 1] && n[i + 1].bagian !== k.bagian);
    const sama = n.findIndex((k, i) => n[i + 1] && n[i + 1].bagian === k.bagian);
    expect(jeda(ganti)).toBeGreaterThan(jeda(sama) + 200);
  });

  it("kalimat yang tidak berubah diambil dari cache", async () => {
    panggilan.length = 0;
    const { laporan } = await node.prosesTts(folder, { penyedia, suara: "nova", folderData });
    expect(panggilan).toHaveLength(0);
    expect(laporan.tts.dari_cache).toBe(laporan.kalimat.length);
    expect(laporan.tts.karakter).toBe(0);
    // Suara lain = sintesis ulang.
    await node.prosesTts(folder, { penyedia, suara: "onyx", folderData });
    expect(panggilan.length).toBeGreaterThan(0);
  });

  it("naskah belum terkunci ditolak", async () => {
    node.aturKunci(folder, false);
    await expect(node.prosesTts(folder, { penyedia, folderData })).rejects.toThrow(/belum terkunci/);
  });
});
