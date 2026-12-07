import { describe, expect, it } from "vitest";
import { headingTampil, periksaVideo, SceneSchema, type Scene } from "../src";
import { skemaAset, skillAset } from "../src/llm/skills";
import { buatContoh } from "./contoh";

/** s2 mencakup kata 4–12 ("Datanya ada di RAM, bukan disk. Simpan videonya ya."). */
const ADEGAN = {
  judul: "RAM lebih cepat",
  aktor: [
    { id: "app", jenis: "server", slot: "kiri" },
    { id: "ram", jenis: "cache", slot: "kanan", label: "RAM" },
    { id: "disk", jenis: "database", slot: "kanan-bawah", keadaan: "sibuk", pada_kata: 8 },
  ],
  aksi: [
    { aksi: "alir", pada_kata: 5, dari: "app", ke: "ram", deras: "banyak" },
    { aksi: "sorot", pada_kata: 7, aktor: "ram" },
    { aksi: "getar", pada_kata: 9, aktor: "disk" },
  ],
};

const denganAdegan = (adegan: unknown) => {
  const v = buatContoh();
  v.scenes[1] = SceneSchema.parse({ ...v.scenes[1], template: "adegan", adegan });
  return v;
};
const masalah = (v: ReturnType<typeof buatContoh>) => periksaVideo(v, 30).filter((h) => h.artefak === "s2");

describe("template adegan", () => {
  it("adegan yang benar lolos QC, dan heading-nya tidak tampil secara bawaan", () => {
    const v = denganAdegan(ADEGAN);
    expect(masalah(v).filter((h) => h.jenis === "kaku")).toEqual([]);
    expect(headingTampil(v.scenes[1])).toBe(false);
    expect(headingTampil({ template: "diagram" })).toBe(true);
    expect(headingTampil({ template: "diagram", heading_tampil: false })).toBe(false);
  });

  it("menolak keadaan yang tidak dimiliki aktor, slot bentrok, dan aksi ke aktor yang tidak ada", () => {
    const v = denganAdegan({
      aktor: [
        { id: "app", jenis: "server", slot: "kiri", keadaan: "panik" },
        { id: "ram", jenis: "cache", slot: "kiri" },
      ],
      aksi: [{ aksi: "alir", pada_kata: 5, dari: "app", ke: "hantu" }],
    });
    const e = masalah(v).map((h) => h.pesan).join("\n");
    expect(e).toMatch(/panik/);
    expect(e).toMatch(/slot/);
    expect(e).toMatch(/hantu/);
  });

  it("menolak pada_kata di luar rentang scene dan label lebih dari 3 kata", () => {
    const v = denganAdegan({
      aktor: [{ id: "app", jenis: "server", slot: "tengah", label: "api web utama sekali" }],
      aksi: [{ aksi: "getar", pada_kata: 1, aktor: "app" }],
    });
    const e = masalah(v).map((h) => h.pesan).join("\n");
    expect(e).toMatch(/lebih dari 3 kata/);
    expect(e).toMatch(/kata 1/);
  });

  it("skill aset membuat data adegan dan memeriksanya dengan aturan QC", () => {
    expect(skemaAset("adegan").safeParse({ adegan: ADEGAN }).success).toBe(true);
    const v = buatContoh();
    const scene = { ...(v.scenes[1] as Scene), template: "adegan" as const };
    const m = { scene, props: v };
    expect(skillAset.sistem(m)).toMatch(/ILUSTRASI ANIMASI DENGAN TEKS MINIMAL/);
    expect(skillAset.periksa!({ adegan: ADEGAN }, m)).toEqual([]);
    const salah = skillAset.periksa!({ adegan: { ...ADEGAN, aksi: [{ aksi: "sorot", pada_kata: 7, aktor: "tidak-ada" }] } }, m);
    expect(salah.join("\n")).toMatch(/tidak-ada/);
    const { judul: _j, ...tanpaJudul } = ADEGAN;
    expect(skillAset.periksa!({ adegan: tanpaJudul }, m).join("\n")).toMatch(/\[teks\]/);
  });

  it("teks pop, gelembung, lompat, dan masuk/keluar meluncur lolos QC; teks panjang ditolak", () => {
    const v = denganAdegan({
      judul: "Server tumbang",
      aktor: [
        { id: "app", jenis: "server", slot: "kiri", masuk_dari: "kiri" },
        { id: "user", jenis: "orang", slot: "kanan", keadaan: "menunjuk", label: "User" },
      ],
      aksi: [
        { aksi: "teks", pada_kata: 5, teks: "RAM", dekat: "app", nada: "baik" },
        { aksi: "bicara", pada_kata: 6, aktor: "user", ikon: "seru", teks: "cepat!" },
        { aksi: "lompat", pada_kata: 8, aktor: "user" },
        { aksi: "keluar", pada_kata: 10, aktor: "app", ke: "kanan" },
      ],
    });
    expect(masalah(v).filter((h) => h.jenis === "kaku")).toEqual([]);
    const salah = denganAdegan({
      judul: "terlalu panjang untuk judul layar ini",
      aktor: [{ id: "app", jenis: "server", slot: "tengah" }],
      aksi: [
        { aksi: "teks", pada_kata: 5, teks: "ini narasi yg panjang ya" },
        { aksi: "bicara", pada_kata: 6, aktor: "app" },
      ],
    });
    const e = masalah(salah).map((h) => h.pesan).join("\n");
    expect(e).toMatch(/Judul adegan lebih dari/);
    expect(e).toMatch(/lebih dari 4 kata/);
    expect(e).toMatch(/Gelembung 2 kosong/);
  });
});
