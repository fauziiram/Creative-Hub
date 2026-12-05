import { describe, expect, it } from "vitest";
import { gabungBible, karakterUtama, modeSketsa, periksaVideo, TEMA, TEMA_IDS, VideoPropsSchema } from "../src";
import { buatContoh } from "./contoh";

const kaku = (h: ReturnType<typeof periksaVideo>) => h.filter((x) => x.jenis === "kaku").map((x) => x.aturan);

describe("periksaVideo", () => {
  it("data contoh lolos skema dan semua aturan kaku", () => {
    const data = VideoPropsSchema.parse(buatContoh());
    expect(kaku(periksaVideo(data))).toEqual([]);
  });

  it("menolak scene yang tidak menutup semua kalimat", () => {
    const data = buatContoh();
    data.scenes[1].kalimat_selesai = 1;
    expect(kaku(periksaVideo(data))).toContain("8.4-2");
  });

  it("menolak scene yang tumpang tindih", () => {
    const data = buatContoh();
    data.scenes[1].kalimat_mulai = 0;
    expect(kaku(periksaVideo(data))).toContain("8.4-2");
  });

  it("menolak heading lebih dari 6 kata", () => {
    const data = buatContoh();
    data.scenes[1].heading = "satu dua tiga empat lima enam tujuh";
    expect(kaku(periksaVideo(data))).toContain("8.4-6");
  });

  it("menolak ekspresi yang tidak ada di library", () => {
    const data = buatContoh();
    // @ts-expect-error sengaja memakai ekspresi yang tidak terdaftar
    data.scenes[0].karakter = { id: "kursor", ekspresi: "marah" };
    expect(() => VideoPropsSchema.parse(data)).toThrow();
  });

  it("menolak kode yang terlalu lebar untuk 9:16", () => {
    const data = buatContoh();
    data.scenes[1] = { ...data.scenes[1], template: "code", kode: { bahasa: "js", baris: ["const sangatPanjangSekali = ambilDataDariServerYangJauh();"], status_cek: "lolos-parser" } };
    expect(kaku(periksaVideo(data))).toContain("8.5-code");
  });

  it("menolak perintah terminal berbahaya", () => {
    const data = buatContoh();
    data.scenes[1] = { ...data.scenes[1], template: "terminal", terminal: { prompt: "$", baris: [{ tipe: "perintah", teks: "sudo rm -rf /" }], status_cek: "perlu-cek" } };
    expect(kaku(periksaVideo(data))).toContain("8.5-terminal");
  });

  it("menolak edge diagram ke node yang tidak ada", () => {
    const data = buatContoh();
    data.scenes[1] = {
      ...data.scenes[1],
      template: "diagram",
      diagram: { tata: "otomatis", node: [{ id: "a", label: "A" }, { id: "b", label: "B" }], edge: [{ dari: "a", ke: "x" }], status_cek: "lolos-otomatis" },
    };
    expect(kaku(periksaVideo(data))).toContain("8.5-diagram");
  });

  it("menolak angka di compare yang tidak ada di naskah", () => {
    const data = buatContoh();
    data.scenes[1] = {
      ...data.scenes[1],
      template: "compare",
      compare: {
        sisi: [
          { id: "ram", judul: "RAM", nada: "baik", poin: ["100x lebih cepat"] },
          { id: "disk", judul: "Disk", nada: "netral", poin: [] },
        ],
        status_cek: "lolos-otomatis",
      },
    };
    expect(kaku(periksaVideo(data))).toContain("8.5-compare");
  });

  it("menolak ketukan ke target yang tidak ada", () => {
    const data = buatContoh();
    data.scenes[1] = { ...data.scenes[1], template: "code", kode: { bahasa: "js", baris: ["a ?? b"], status_cek: "lolos-parser" }, ketukan: [{ aksi: "sorot", target: "5", pada_kata: 5 }] };
    expect(kaku(periksaVideo(data))).toContain("ketukan");
  });

  it("semua tema baru, latar baru, dan karakter stickman valid", () => {
    for (const id of ["papan-tulis", "papan-biru", "doodle-sketsa", "ui-animasi", "stickman"] as const) {
      expect(TEMA_IDS).toContain(id);
      const data = buatContoh();
      data.bible.tema = id;
      const k = karakterUtama(data.bible);
      expect(k).not.toBeNull();
      data.scenes[0].karakter = { id: k!, ekspresi: "senang" };
      data.scenes[0].latar = TEMA[id].latar;
      const parsed = VideoPropsSchema.parse(data);
      expect(kaku(periksaVideo(parsed))).toEqual([]);
    }
  });

  it("mendukung mode tanpa_maskot dan ketukan coret/lingkari pada papan tulis", () => {
    const data = buatContoh();
    const bible = gabungBible(data.bible, "9:16", { tema: "papan-tulis", tanpa_maskot: true });
    expect(karakterUtama(bible)).toBeNull();
    expect(modeSketsa(TEMA[bible.tema])).toBe(true);
    data.bible = bible;
    data.scenes[0] = { ...data.scenes[0], template: "title", ketukan: [] };
    delete data.scenes[0].karakter;
    data.scenes[1] = {
      ...data.scenes[1],
      template: "list",
      poin: [
        { teks: "Poin pertama", pada_kata: 5 },
        { teks: "Poin kedua", pada_kata: 7 },
      ],
      ketukan: [
        { aksi: "lingkari", target: "1", pada_kata: 5 },
        { aksi: "coret", target: "2", pada_kata: 7 },
      ],
    };
    const parsed = VideoPropsSchema.parse(data);
    expect(kaku(periksaVideo(parsed))).toEqual([]);
  });
});
