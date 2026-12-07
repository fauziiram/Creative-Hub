import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ATURAN } from "../src/config/aturan";
import { penyediaTiruan } from "../src/llm";
import { jalankanPipeline, siapkanKonten } from "./pipeline-tiruan";

siapkanKonten();
const node = await import("../src/node");

const nomorKata = (isi: string) => {
  const nomor = [...isi.matchAll(/\[(\d+)\](\S+)/g)].map((m) => [Number(m[1]), m[2]] as const);
  return (t: string) => nomor.find(([, w]) => w.toLowerCase().startsWith(t))![0];
};

describe("perbaikan otomatis dan opsi caption", async () => {
  const { folder } = await jalankanPipeline(node);

  it("tanpa caption tersimpan di video.json, ikut props, dan membuat render usang", () => {
    expect(node.buatProps(node.bacaProyek(folder)).tanpa_caption).toBeUndefined();
    const sebelum = node.sidikRender(node.bacaKeadaan(folder).sidik);
    node.aturCaption(folder, false);
    expect(node.bacaVideo(folder).tanpa_caption).toBe(true);
    expect(node.buatProps(node.bacaProyek(folder)).tanpa_caption).toBe(true);
    expect(node.sidikRender(node.bacaKeadaan(folder).sidik)).not.toBe(sebelum);
    node.aturCaption(folder, true);
    expect(node.bacaVideo(folder).tanpa_caption).toBeUndefined();
    expect(node.sidikRender(node.bacaKeadaan(folder).sidik)).toBe(sebelum);
  });

  it("aset melanggar aturan dibuat ulang AI, heading dipotong, sisanya jadi langkah manual", async () => {
    // Rusak: kode kepanjangan di s03, heading kepanjangan di s04.
    const fAset = path.join(folder, "03-storyboard", "aset", "s03-code.json");
    const aset = JSON.parse(readFileSync(fAset, "utf8"));
    writeFileSync(fAset, JSON.stringify({ ...aset, baris: Array.from({ length: 40 }, (_, i) => `const x${i} = ${i};`), token: undefined }));
    const fSb = path.join(folder, "03-storyboard", "storyboard.json");
    const sb = JSON.parse(readFileSync(fSb, "utf8"));
    sb.scenes[3].heading = "Coba sekarang juga di endpoint paling sibuk kamu ya";
    writeFileSync(fSb, JSON.stringify(sb));

    const awal = node.periksaKualitas(folder, "render");
    expect(awal.hasil.some((h) => h.aturan === "8.5-code")).toBe(true);
    expect(awal.hasil.some((h) => h.aturan === "8.4-6")).toBe(true);

    const penyedia = penyediaTiruan([
      (p) => {
        const cari = nomorKata(p.pesan[0].isi);
        return JSON.stringify({
          kode: { bahasa: "js", baris: ["async function ambil(id) {", "  const c = await cache.get(id);", "  if (c) return c;", "  return db.find(id);", "}"] },
          ketukan: [{ aksi: "sorot", target: "2", pada_kata: cari("cek") }],
        });
      },
    ]);
    const h = await node.perbaikiOtomatis(folder, { penyedia, model: () => "tiruan", tanpaCache: true });
    expect(h.diperbaiki.map((x) => x.artefak).sort()).toEqual(["s03", "s04"]);
    expect(h.gagal).toEqual([]);
    const akhir = node.periksaKualitas(folder, "render");
    expect(akhir.hasil.some((x) => x.aturan === "8.5-code" || x.aturan === "8.4-6")).toBe(false);
    expect(JSON.parse(readFileSync(fSb, "utf8")).scenes[3].heading.split(" ").length).toBe(ATURAN.scene.heading_maks_kata);
    // Gerbang yang belum disetujui tidak disetujui diam-diam: jadi langkah manual dengan arahan.
    const gerbang = h.manual.find((x) => x.aturan === "8.1-3" && x.artefak === "storyboard");
    expect(gerbang?.ke).toBe("storyboard");
    expect(h.sesudah.gagal).toBeLessThan(h.sebelum.gagal);
  });

  it("perbaikiOtomatis juga menangani pelanggaran template visual baru seperti 8.5-linimasa", async () => {
    const fSb = path.join(folder, "03-storyboard", "storyboard.json");
    const sbLama = readFileSync(fSb, "utf8");
    const sb = JSON.parse(sbLama);
    const s2 = sb.scenes[1];
    sb.scenes[1] = {
      ...s2,
      template: "linimasa",
      aset: undefined,
      poin: undefined,
      linimasa: {
        pola: "kronologi",
        titik: [
          { id: "t1", penanda: "1", judul: "Simpan", nada: "netral", pada_kata: 999 },
          { id: "t2", penanda: "2", judul: "Cepat", nada: "baik", pada_kata: 999 },
        ],
        status_cek: "lolos-otomatis",
      },
    };
    writeFileSync(fSb, JSON.stringify(sb));

    const penyedia = penyediaTiruan([
      (p) => {
        const cari = nomorKata(p.pesan[0].isi);
        return JSON.stringify({
          linimasa: {
            pola: "kronologi",
            titik: [
              { id: "t1", penanda: "1", judul: "Simpan hasil", nada: "netral", pada_kata: cari("menyimpan") },
              { id: "t2", penanda: "2", judul: "Hemat hitung", nada: "baik", pada_kata: cari("server") },
            ],
          },
          ketukan: [{ aksi: "sorot", target: "t2", pada_kata: cari("server") }],
        });
      },
    ]);
    try {
      const h = await node.perbaikiOtomatis(folder, { penyedia, model: () => "tiruan", tanpaCache: true });
      expect(h.diperbaiki.some((x) => x.artefak === s2.id)).toBe(true);
      expect(h.gagal).toEqual([]);
    } finally {
      writeFileSync(fSb, sbLama);
    }
  });
});
