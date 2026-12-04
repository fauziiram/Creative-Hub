import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { penyediaTiruan } from "../src/llm";
import { jalankanPipeline, siapkanKonten } from "./pipeline-tiruan";

siapkanKonten();
const node = await import("../src/node");
const { perkiraanTranskrip, bacaNaskah, teksKalimat, hitungWaktuScene, RASIO } = await import("../src");

const baca = (f: string) => readFileSync(f, "utf8");

const jawabanBaik = {
  judul: "Kenapa aplikasimu lambat? Jawabannya cache",
  deskripsi: "Aplikasi lambat padahal servernya kuat? Video ini menjelaskan bagaimana cache menyimpan hasil yang sering diminta.\n\nKita lihat pola cache-aside di kode, lalu cara mulai memasangnya di endpoint paling sibuk.",
  chapter: ["Aplikasi lambat", "Apa itu cache", "Pola cache-aside", "Coba sekarang"],
  tag: ["cache", "cache aside", "performa aplikasi", "backend", "database"],
  tagar: ["#backend", "#cache"],
};

describe("metadata unggah", async () => {
  const { folder } = await jalankanPipeline(node);

  it("chapter mengikuti scene pertama tiap bagian; deskripsi bertimestamp ditolak lalu diperbaiki", async () => {
    const penyedia = penyediaTiruan([
      // Percobaan pertama melanggar: timestamp di deskripsi dan tag ganda.
      (p) => {
        expect(p.pesan[0].isi).toContain("Buat tepat 4 judul chapter");
        return JSON.stringify({ ...jawabanBaik, deskripsi: `${jawabanBaik.deskripsi}\n0:00 Hook`, tag: ["cache", "Cache", "backend", "db", "api"] });
      },
      (p) => {
        const umpan = p.pesan.at(-1)!.isi;
        expect(umpan).toMatch(/timestamp/);
        expect(umpan).toMatch(/tag ganda/);
        return JSON.stringify(jawabanBaik);
      },
    ]);
    const { metadata: m } = await node.tahapMetadata(folder, { penyedia, model: () => "tiruan", tanpaCache: true });
    expect(m.judul).toBe(jawabanBaik.judul);
    expect(m.waktu).toBe("perkiraan");

    // Waktu chapter = awal scene s01..s04 (satu scene per bagian di pipeline tiruan).
    const p = node.bacaProyek(folder);
    const props = node.buatProps(p);
    const w = hitungWaktuScene(props.scenes, props.transkrip, RASIO["9:16"].fps);
    expect(m.chapter.map((c) => c.mulai_ms)).toEqual([0, w[1].mulai_ms, w[2].mulai_ms, w[3].mulai_ms]);
    expect(m.chapter.map((c) => c.judul)).toEqual(jawabanBaik.chapter);

    // Video 30 detik: chapter hook terlalu pendek, jadi tidak masuk deskripsi.
    const k = node.keadaanMetadata(folder)!;
    expect(k.chapter_alasan.join(" ")).toMatch(/minimal 10/);
    expect(k.deskripsi_lengkap).not.toMatch(/0:00/);
    expect(k.deskripsi_lengkap).toContain("#backend #cache");
    expect(k.usang).toEqual([]);
    const md = baca(path.join(folder, "05-render", "metadata.md"));
    expect(md).toContain(jawabanBaik.judul);
    expect(md).toContain("cache, cache aside");
  });

  it("rekaman baru menyegarkan waktu chapter tanpa LLM", () => {
    const naskah = bacaNaskah(baca(path.join(folder, "02-naskah", "naskah.md")));
    const t = perkiraanTranskrip(teksKalimat(naskah), 1.8);
    writeFileSync(path.join(folder, "04-suara", "transkrip.json"), JSON.stringify({ ...t, perkiraan: false, audio: { berkas: "04-suara/narasi.wav", durasi_ms: t.audio.durasi_ms } }));
    const sebelum = node.bacaMetadata(folder)!;
    expect(node.keadaanMetadata(folder)!.usang.join(" ")).toMatch(/Rekaman berubah/);
    expect(node.segarkanWaktuMetadata(folder)).toBe(true);
    const sesudah = node.bacaMetadata(folder)!;
    expect(sesudah.waktu).toBe("rekaman");
    expect(sesudah.chapter[1].mulai_ms).toBeGreaterThan(sebelum.chapter[1].mulai_ms);
    expect(sesudah.judul).toBe(sebelum.judul);
    expect(node.keadaanMetadata(folder)!.usang).toEqual([]);
  });

  it("suntingan pemilik diperiksa, waktu chapter tetap", () => {
    expect(() => node.ubahMetadata(folder, { tagar: ["backend"] })).toThrow(/diawali #/);
    expect(() => node.ubahMetadata(folder, { chapter: ["satu"] })).toThrow(/4 judul chapter/);
    const waktu = node.bacaMetadata(folder)!.chapter.map((c) => c.mulai_ms);
    const m = node.ubahMetadata(folder, { judul: "  Cache bikin aplikasi ngebut  ", chapter: ["Lambat", "Cache", "Kode", "Penutup"] });
    expect(m.judul).toBe("Cache bikin aplikasi ngebut");
    expect(m.chapter.map((c) => c.mulai_ms)).toEqual(waktu);
    expect(baca(path.join(folder, "05-render", "metadata.md"))).toContain("Cache bikin aplikasi ngebut");
  });

  it("naskah berubah membuat metadata usang", () => {
    const f = path.join(folder, "02-naskah", "naskah.md");
    writeFileSync(f, baca(f).replace("Cache kecil, dampaknya besar.", "Cache kecil, dampaknya terasa."));
    expect(node.keadaanMetadata(folder)!.usang.join(" ")).toMatch(/Naskah berubah/);
    expect(node.segarkanWaktuMetadata(folder)).toBe(false);
  });

  it("syarat chapter YouTube", () => {
    expect(node.cekChapter([{ mulai_ms: 0 }, { mulai_ms: 12000 }, { mulai_ms: 30000 }], 45000)).toEqual([]);
    expect(node.cekChapter([{ mulai_ms: 0 }, { mulai_ms: 12000 }], 45000)[0]).toMatch(/minimal 3/);
    expect(node.cekChapter([{ mulai_ms: 0 }, { mulai_ms: 12000 }, { mulai_ms: 40000 }], 45000)[0]).toMatch(/Chapter 3/);
  });
});
