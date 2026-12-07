import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { penyediaTiruan } from "../src/llm";
import { jalankanPipeline, siapkanKonten } from "./pipeline-tiruan";

siapkanKonten();
const node = await import("../src/node");
const { SampulPropsSchema } = await import("../src");

const varianBaik = [
  { teks: "Server kuat, app lambat?", sorot: "lambat", visual: { jenis: "scene", scene: "s04" }, tata: "teks-kiri", ide: "Kontras yang dirasakan penonton.", nilai: { terbaca: 5, penasaran: 4, pelengkap: 4 } },
  { teks: "Satu baris, 10x cepat", sorot: "10x", label: "cache-aside", visual: { jenis: "scene", scene: "s03" }, tata: "teks-kanan", nilai: { terbaca: 3, penasaran: 4, pelengkap: 3 } },
  { teks: "Jangan ke database terus", sorot: "database", visual: { jenis: "ikon", ikon: ["cache", "database"], relasi: "lawan" }, nilai: { terbaca: 4, penasaran: 3, pelengkap: 3 } },
];

describe("thumbnail desain", async () => {
  const { folder } = await jalankanPipeline(node);
  const konteks = (penyedia: ReturnType<typeof penyediaTiruan>) => ({ penyedia, model: () => "tiruan", tanpaCache: true });

  it("AI menulis varian; teks kepanjangan, scene teks, dan visual seragam ditolak lalu diperbaiki", async () => {
    const penyedia = penyediaTiruan([
      (p) => {
        expect(p.sistem).toMatch(/maksimal 5 kata/);
        expect(p.pesan.at(-1)!.isi).toMatch(/s03 · code/);
        // s02 (list) bukan visual; tidak ditawarkan.
        expect(p.pesan.at(-1)!.isi).not.toMatch(/s02 · list/);
        return JSON.stringify({
          varian: [
            { ...varianBaik[0], teks: "Kenapa aplikasi kamu terasa lambat sekali padahal servernya kuat" },
            { ...varianBaik[1], visual: { jenis: "scene", scene: "s02" } },
            { ...varianBaik[2], visual: { jenis: "ikon", ikon: ["server"] }, sorot: "redis" },
          ],
        });
      },
      (p) => {
        const umpan = p.pesan.at(-1)!.isi;
        expect(umpan).toMatch(/Varian 1: teks \d+ kata/);
        expect(umpan).toMatch(/s02 berbasis teks/);
        expect(umpan).toMatch(/sorot "redis" harus bagian dari teks/);
        // Percobaan kedua: teks operator saja, angka karangan, fokus tanpa node.
        return JSON.stringify({
          varian: [
            { ...varianBaik[0], teks: "?? bukan ||", sorot: undefined },
            { ...varianBaik[1], visual: { jenis: "scene", scene: "s03", fokus: ["cache"] } },
            { ...varianBaik[2], visual: { jenis: "angka", sebelum: "3 detik", sesudah: "50ms" } },
          ],
        });
      },
      (p) => {
        const umpan = p.pesan.at(-1)!.isi;
        expect(umpan).toMatch(/Varian 1: teks "\?\? bukan \|\|" hanya punya 1 kata berhuruf/);
        expect(umpan).toMatch(/fokus "cache" bukan id node scene s03/);
        expect(umpan).toMatch(/angka 3 detik tidak ada di naskah/);
        return JSON.stringify({ varian: varianBaik });
      },
    ]);
    const { desain } = await node.tahapDesainThumbnail(folder, konteks(penyedia));
    expect(desain.varian.map((v) => v.teks)).toEqual(varianBaik.map((v) => v.teks));
    expect(node.bacaDesainThumbnail(folder)?.varian[2].tata).toBe("teks-kiri");
  });

  it("props sampul sah, tanpa audio dan tanpa caption", () => {
    const d = node.bacaDesainThumbnail(folder)!;
    const p = node.propsSampul(folder, d.varian[1]);
    expect(SampulPropsSchema.safeParse(p).success).toBe(true);
    expect(p.video.transkrip.audio.berkas).toBeNull();
    expect(p.video.tanpa_caption).toBe(true);
  });

  // Render sungguhan butuh bundel Remotion (lama); jalankan dengan UJI_RENDER=1.
  it.runIf(process.env.UJI_RENDER)(
    "merender varian pilihan (dengan suntingan pemilik) sebagai thumbnail final",
    async () => {
      const d = node.bacaDesainThumbnail(folder)!;
      const t = await node.pakaiDesainThumbnail(folder, { varian: 1, desain: { ...d.varian[1], teks: "App lambat? Cek ini" } });
      expect(t).toMatchObject({ jenis: "desain", varian: 1, berkas: "05-render/thumbnail-9x16.jpg" });
      expect(existsSync(path.join(folder, t.berkas))).toBe(true);
      expect(node.bacaDesainThumbnail(folder)!.varian[1].teks).toBe("App lambat? Cek ini");
      expect(JSON.parse(readFileSync(path.join(folder, "05-render", "thumbnail.json"), "utf8")).jenis).toBe("desain");
      console.log("THUMBNAIL", path.join(folder, t.berkas));
    },
    600_000,
  );
});
