import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { penyediaTiruan } from "../src/llm";
import { jalankanPipeline, siapkanKonten } from "./pipeline-tiruan";

siapkanKonten();
const node = await import("../src/node");

const bacaJson = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const status = (k: ReturnType<typeof node.keadaanTurunan>, id: string) => k.scenes.find((s) => s.id === id)!;

describe("versi turunan 9:16 dari video 16:9", async () => {
  const { folder } = await jalankanPipeline(node, { format: "16:9" });
  const sb = path.join(folder, "03-storyboard", "storyboard.json");
  // Aset utama s03 dibuat untuk 16:9 (batas 60 karakter); satu barisnya terlalu lebar untuk 9:16 (batas 32).
  const fAset = path.join(folder, "03-storyboard", "aset", "s03-code.json");
  const aset = bacaJson(fAset);
  aset.baris[4] = "  await cache.set(id, d, { ttl: 60 });";
  aset.token = undefined;
  writeFileSync(fAset, JSON.stringify(aset));

  it("format utama bukan turunan", () => {
    expect(() => node.keadaanTurunan(folder, "16:9")).toThrow(/format utama/);
  });

  it("kode yang muat di 16:9 ditandai belum muat di 9:16 dan tidak bisa disetujui", () => {
    const k = node.keadaanTurunan(folder, "9:16");
    expect(k.scenes.every((s) => s.status === "perlu review")).toBe(true);
    expect(status(k, "s03").masalah.filter((m) => m.jenis === "kaku")[0].pesan).toMatch(/Baris kode 5 38 karakter, batas 32/);
    expect(k.siap).toBe(false);
    expect(() => node.setujuiSceneTurunan(folder, "9:16", ["s03"])).toThrow(/belum muat di 9:16/);
    const k2 = node.setujuiSceneTurunan(folder, "9:16", ["s01", "s02", "s04"]);
    expect(k2.disetujui).toBe(3);
  });

  it("render final 9:16 ditolak pemeriksa kualitas sampai semua scene direview", () => {
    const l = node.periksaKualitas(folder, "render", { rasio: "9:16" });
    const f29 = l.hasil.filter((h) => h.aturan === "F29");
    expect(f29.map((h) => h.artefak)).toEqual(["turunan-9:16/s03"]);
    expect(f29[0].jenis).toBe("kaku");
    // Format utama tidak terpengaruh review turunan.
    expect(node.periksaKualitas(folder, "render").hasil.some((h) => h.aturan === "F29")).toBe(false);
  });

  it("aset disusun ulang khusus 9:16 tanpa mengubah scene utama", async () => {
    const penyedia = penyediaTiruan([
      (p) => {
        expect(p.sistem).toContain("Batas untuk rasio 9:16");
        return JSON.stringify({ kode: { bahasa: "js", baris: ["async function ambil(id) {", "  const c =", "    await cache.get(id);", "  if (c) return c;", "  return db.find(id);", "}"] } });
      },
    ]);
    await node.asetTurunan(folder, "9:16", "s03", { penyedia, model: () => "tiruan", tanpaCache: true });
    const k = node.keadaanTurunan(folder, "9:16");
    expect(status(k, "s03").masalah.filter((m) => m.jenis === "kaku")).toEqual([]);
    expect(status(k, "s03").ditimpa).toEqual(["kode"]);
    const p = node.bacaProyek(folder);
    expect(node.buatProps(p, { rasio: "9:16" }).scenes[2].kode!.baris).toHaveLength(6);
    expect(node.buatProps(p).scenes[2].kode!.baris).toHaveLength(7);
    node.setujuiSceneTurunan(folder, "9:16", ["s03"]);
  });

  it("heading khusus rasio dan perubahan scene utama membuat review usang", () => {
    expect(() => node.ubahTimpaTurunan(folder, "9:16", "s04", { template: "title" })).toThrow(/Tidak bisa diganti/);
    node.ubahTimpaTurunan(folder, "9:16", "s04", { heading: "Coba!" });
    expect(status(node.keadaanTurunan(folder, "9:16"), "s04").status).toBe("usang");
    expect(node.buatProps(node.bacaProyek(folder), { rasio: "9:16" }).scenes[3].heading).toBe("Coba!");

    const isi = bacaJson(sb);
    isi.scenes[1].heading = "Manfaat cache";
    writeFileSync(sb, JSON.stringify(isi));
    const k = node.keadaanTurunan(folder, "9:16");
    expect(status(k, "s02").status).toBe("usang");
    expect(status(k, "s01").status).toBe("disetujui");
    node.setujuiSceneTurunan(folder, "9:16", ["s02", "s04"]);
    expect(node.keadaanTurunan(folder, "9:16").siap).toBe(true);
    expect(node.periksaKualitas(folder, "render", { rasio: "9:16" }).hasil.some((h) => h.aturan === "F29")).toBe(false);
  });

  it("render 9:16 dicatat di berkas turunan, gerbang render utama tidak tersentuh", () => {
    const gerbangUtama = node.bacaVideo(folder).gerbang.render;
    const { nama, versi } = node.namaRender(folder, "9:16", false);
    expect(nama).toMatch(/-9x16-v1\.mp4$/);
    const berkas = path.join(folder, "05-render", nama);
    writeFileSync(berkas, "mp4");
    node.catatRender(folder, { berkas, versi, rasio: "9:16" });
    expect(node.bacaVideo(folder).gerbang.render).toEqual(gerbangUtama);
    expect(node.keadaanTurunan(folder, "9:16").render).toMatchObject({ status: "menunggu review", versi: 1 });
    expect(node.namaRender(folder, "9:16", false).nama).toMatch(/-v2\.mp4$/);
    node.setujuiRenderTurunan(folder, "9:16");
    expect(node.keadaanTurunan(folder, "9:16").render?.status).toBe("disetujui");
  });
});
