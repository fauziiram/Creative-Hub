import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gabungBible, modeSketsa, periksaVideo, TEMA, TEMA_IDS, VideoPropsSchema } from "../src";
import { aturGambarScene, aturScene } from "../src/node";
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

  it("menolak template character yang sudah dihapus", () => {
    const data = buatContoh();
    // @ts-expect-error template maskot tidak ada lagi
    data.scenes[0].template = "character";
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

  it("ketukan terminal menyorot nomor baris, bukan teks barisnya", () => {
    const data = buatContoh();
    const terminal = { prompt: "$", baris: [{ tipe: "perintah" as const, teks: "git commit -m x" }, { tipe: "output" as const, teks: "[main 9f3c2a1] x" }], status_cek: "perlu-cek" as const };
    const dengan = (target: string) => {
      data.scenes[1] = { ...data.scenes[1], template: "terminal", terminal, ketukan: [{ pada_kata: 6, aksi: "sorot", target }] };
      return periksaVideo(data).filter((h) => h.aturan === "ketukan");
    };
    expect(dengan("2")).toEqual([]);
    expect(dengan("9f3c2a1")[0].pesan).toMatch(/pilihan: "1", "2"/);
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

  it("semua tema baru dan latar barunya valid", () => {
    for (const id of ["papan-tulis", "papan-biru", "doodle-sketsa", "ui-animasi", "stickman", "editorial"] as const) {
      expect(TEMA_IDS).toContain(id);
      const data = buatContoh();
      data.bible.tema = id;
      data.scenes[0].latar = TEMA[id].latar;
      const parsed = VideoPropsSchema.parse(data);
      expect(kaku(periksaVideo(parsed))).toEqual([]);
    }
  });

  it("gaya per video hanya tema dan latar; ketukan coret/lingkari pada papan tulis", () => {
    const data = buatContoh();
    const bible = gabungBible(data.bible, "9:16", { tema: "papan-tulis" });
    expect(bible).not.toHaveProperty("tanpa_maskot");
    expect(modeSketsa(TEMA[bible.tema])).toBe(true);
    data.bible = bible;
    data.scenes[0] = { ...data.scenes[0], template: "title", ketukan: [] };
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

  it("memvalidasi grafik dan dokumen terhadap naskah dan catatan referensi", () => {
    const data = buatContoh();
    data.referensi = "Riset internal: 90% pengguna mengalami lag, 10% lancar.";
    data.scenes[0] = {
      ...data.scenes[0],
      template: "grafik",
      efek: "dorong-masuk",
      grafik: {
        jenis: "donut",
        satuan: "%",
        sumber: "Riset internal",
        data: [
          { id: "lag", label: "Mengalami lag", nilai: 90, nada: "buruk", pada_kata: 0 },
          { id: "lancar", label: "Lancar", nilai: 10, nada: "baik", pada_kata: 1 },
        ],
        status_cek: "lolos-otomatis",
      },
      ketukan: [{ aksi: "lingkari", target: "lag", pada_kata: 0 }],
    };
    data.scenes[1] = {
      ...data.scenes[1],
      template: "dokumen",
      dokumen: {
        bentuk: "riset",
        judul_dokumen: "Studi Latensi",
        sumber: "Riset internal",
        paragraf: "Sebanyak 90% pengguna mengalami lag pada koneksi lambat.",
        sorotan: [{ teks: "90% pengguna mengalami lag", gaya: "stabilo", pada_kata: 5 }],
        status_cek: "lolos-otomatis",
      },
    };
    expect(kaku(periksaVideo(VideoPropsSchema.parse(data)))).toEqual([]);

    // Angka palsu di grafik ditolak
    data.scenes[0].grafik!.data[0].nilai = 77;
    expect(kaku(periksaVideo(data))).toContain("8.5-grafik");
    data.scenes[0].grafik!.data[0].nilai = 90;

    // Sorotan dokumen yang tidak ada di paragraf ditolak
    data.scenes[1].dokumen!.sorotan[0].teks = "teks yang dikarang";
    expect(kaku(periksaVideo(data))).toContain("8.5-dokumen");
  });

  it("memvalidasi linimasa, antarmuka, dan aturScene", () => {
    const data = buatContoh();
    data.scenes[0] = {
      ...data.scenes[0],
      template: "linimasa",
      transisi: "potong",
      linimasa: {
        pola: "kronologi",
        titik: [
          { id: "t1", penanda: "1", judul: "Mulai", nada: "netral", pada_kata: 0 },
          { id: "t2", penanda: "2", judul: "Cepat", nada: "baik", pada_kata: 2 },
        ],
        status_cek: "lolos-otomatis",
      },
      ketukan: [{ aksi: "lingkari", target: "t2", pada_kata: 2 }],
    };
    data.scenes[1] = {
      ...data.scenes[1],
      template: "antarmuka",
      antarmuka: {
        wadah: "browser",
        judul_jendela: "app.test/cache — Panel Cache",
        komponen: [
          { id: "btn_ok", jenis: "tombol", label: "Aktifkan", nada: "baik" },
          { id: "stat_ram", jenis: "metrik", label: "RAM", nilai: "99%", nada: "netral" },
        ],
        aksi_kursor: [{ target: "btn_ok", gerakan: "klik", pada_kata: 6, catatan: "Klik aktifkan" }],
        status_cek: "lolos-otomatis",
      },
    };
    expect(kaku(periksaVideo(VideoPropsSchema.parse(data)))).toEqual([]);

    // Urutan titik linimasa mundur ditolak
    data.scenes[0].linimasa!.titik[1].pada_kata = 0;
    data.scenes[0].linimasa!.titik[0].pada_kata = 2;
    expect(kaku(periksaVideo(data))).toContain("8.5-linimasa");
    data.scenes[0].linimasa!.titik[0].pada_kata = 0;
    data.scenes[0].linimasa!.titik[1].pada_kata = 2;

    // Target aksi kursor yang tidak ada di komponen ditolak
    data.scenes[1].antarmuka!.aksi_kursor[0].target = "tidak_ada";
    expect(kaku(periksaVideo(data))).toContain("8.5-antarmuka");

    // aturScene menyimpan dan menghapus override kamera/transisi di storyboard.json
    const dir = mkdtempSync(path.join(tmpdir(), "ch-scene-"));
    try {
      mkdirSync(path.join(dir, "03-storyboard"), { recursive: true });
      writeFileSync(
        path.join(dir, "03-storyboard", "storyboard.json"),
        JSON.stringify({ versi: 1, scenes: [{ id: "s1", peran: "hook", template: "title", heading: "Uji", kalimat_mulai: 0, kalimat_selesai: 0 }] }),
      );
      const diubah = aturScene(dir, "s1", { shot: "dekat", efek: "dorong-masuk", transisi: "potong" });
      expect(diubah.shot).toBe("dekat");
      expect(diubah.efek).toBe("dorong-masuk");
      expect(diubah.transisi).toBe("potong");

      const direset = aturScene(dir, "s1", { shot: null, efek: "bawaan", transisi: null });
      expect(direset.shot).toBeUndefined();
      expect(direset.efek).toBeUndefined();
      expect(direset.transisi).toBeUndefined();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("memvalidasi media dan aturGambarScene", () => {
    const data = buatContoh();
    data.bible.tema = "editorial";
    data.scenes[0] = {
      ...data.scenes[0],
      template: "media",
      media: {
        deskripsi: "Foto kabel bawah laut dan kapal perbaikan",
        sumber: "Arsip Kabel",
        gerak: "zoom-masuk",
        anotasi: [
          { id: "a1", bentuk: "lingkari", x: 45, y: 50, lebar: 25, label: "Titik putus", pada_kata: 1 },
          { id: "a2", bentuk: "panah", x: 70, y: 65, pada_kata: 3 },
        ],
        status_cek: "lolos-otomatis",
      },
      ketukan: [{ aksi: "sorot", target: "a1", pada_kata: 1 }],
    };
    expect(kaku(periksaVideo(VideoPropsSchema.parse(data)))).toEqual([]);

    // Urutan anotasi mundur ditolak
    data.scenes[0].media!.anotasi[0].pada_kata = 3;
    data.scenes[0].media!.anotasi[1].pada_kata = 1;
    expect(kaku(periksaVideo(data))).toContain("8.5-media");

    // aturGambarScene menulis berkas ke media dan gambar_latar ke antarmuka
    const dir = mkdtempSync(path.join(tmpdir(), "ch-media-"));
    try {
      mkdirSync(path.join(dir, "03-storyboard", "aset"), { recursive: true });
      writeFileSync(
        path.join(dir, "03-storyboard", "aset", "s2-antarmuka.json"),
        JSON.stringify({ id: "s2-antarmuka", jenis: "antarmuka", wadah: "browser", judul_jendela: "Uji", komponen: [{ id: "k1", jenis: "tombol", label: "Ok", nada: "netral" }], aksi_kursor: [{ target: "k1", gerakan: "klik", pada_kata: 5 }] }),
      );
      writeFileSync(
        path.join(dir, "03-storyboard", "storyboard.json"),
        JSON.stringify({
          versi: 1,
          scenes: [
            { id: "s1", peran: "hook", template: "media", heading: "B-Roll", kalimat_mulai: 0, kalimat_selesai: 0 },
            { id: "s2", peran: "isi", template: "antarmuka", heading: "UI", kalimat_mulai: 1, kalimat_selesai: 2, aset: "s2-antarmuka" },
          ],
        }),
      );
      const s1 = aturGambarScene(dir, "s1", "aset/manual/foto.png");
      expect((s1.media as { berkas?: string }).berkas).toBe("aset/manual/foto.png");
      aturGambarScene(dir, "s2", "aset/manual/ui.png");
      const aset2 = JSON.parse(readFileSync(path.join(dir, "03-storyboard", "aset", "s2-antarmuka.json"), "utf8"));
      expect(aset2.gambar_latar).toBe("aset/manual/ui.png");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
