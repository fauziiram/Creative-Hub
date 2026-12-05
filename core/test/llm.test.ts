import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ambilJson, jalankanSkill, penyediaTiruan, type Skill } from "../src/llm";
import { jalankanPipeline, siapkanKonten } from "./pipeline-tiruan";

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
    siapkanKonten();
    const node = await import("../src/node");
    const { periksaVideo, RASIO } = await import("../src");
    const { folder, aset } = await jalankanPipeline(node);
    expect(aset.sisa).toBe(0);
    expect(aset.hasil.find((h) => h.id === "s03")!.status).toBe("lolos-parser");

    const props = node.buatProps(node.bacaProyek(folder));
    expect(props.scenes[2].kode!.token!.length).toBe(7);
    const kaku = periksaVideo(props, RASIO[props.rasio].fps).filter((h) => h.jenis === "kaku");
    expect(kaku).toEqual([]);
    expect(readFileSync(path.join(folder, "02-naskah", "catatan-naskah.md"), "utf8")).toContain("Angka benchmark");
  }, 15_000);
});
