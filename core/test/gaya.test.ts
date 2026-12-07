import { describe, expect, it } from "vitest";
import { ARAHAN, bingkaiFokus, bingkaiKe, FONT, lintasKamera, rangkaiKanvas, SceneSchema, tataKanvas, type BlokScene, type Ketukan, type Scene, FONT_IDS, GAYA_CAPTION, GAYA_IKON, TEMA, BibleSchema, GERAK, gayaTransisi, kameraPada, SKALA_KAMERA_MAKS, TEMA_IDS, TEMPLATE_IDS, TRANSISI_IDS, transisiAktif, type TemaId, type TemplateId } from "../src";
import { buatContoh } from "./contoh";
import { skillAset, skillStoryboard, type MasukanStoryboard, type SceneStoryboard } from "../src/llm/skills";

/** Bawaan tanpa adegan: aturan gaya lama diuji terpisah dari aturan porsi adegan. */
const masukan = (tema: TemaId, n: number, template_aktif: TemplateId[] = TEMPLATE_IDS.filter((t) => t !== "adegan")): MasukanStoryboard => ({
  kalimat: Array.from({ length: n }, (_, i) => ({ i, teks: "Kalimat pendek untuk uji ritme scene.", bagian: "Isi" })),
  bible: BibleSchema.parse({ tema, kecepatan_bicara_kpd: 2.5, rasio_bawaan: ["16:9"] }),
  rasio: "16:9",
  template_aktif,
});

type Spek = Pick<SceneStoryboard, "template" | "shot"> & Partial<SceneStoryboard>;
const susun = (spek: Spek[]): SceneStoryboard[] =>
  spek.map((x, i) => ({
    id: `s${String(i + 1).padStart(2, "0")}`,
    peran: i === 0 ? "hook" : i === spek.length - 1 ? "penutup" : "isi",
    ide_visual: `Komponen ${i} muncul mengikuti ritme scene lalu jalurnya disorot`,
    heading: `label ${i}`,
    kalimat_mulai: i,
    kalimat_selesai: i,
    brief_aset: "aset uji",
    ...x,
  }));

describe("arahan gaya", () => {
  it("setiap tema punya arahan dengan template utama", () => {
    for (const id of TEMA_IDS) {
      const a = ARAHAN[id];
      expect(a.sutradara.length).toBeGreaterThan(10);
      expect(Object.values(a.template)).toContain("utama");
    }
  });

  it("prompt storyboard berbeda per gaya dan memuat arahan sutradara", () => {
    const biru = skillStoryboard.sistem(masukan("cetak-biru", 8));
    const terminal = skillStoryboard.sistem(masukan("terminal-malam", 8));
    expect(biru).toContain(ARAHAN["cetak-biru"].sutradara);
    expect(terminal).toContain(ARAHAN["terminal-malam"].sutradara);
    expect(biru).toMatch(/diagram \[utama\]/);
    expect(terminal).toMatch(/terminal \[utama\]/);
    expect(biru).not.toContain("Ganti template minimal setiap dua scene");
  });
});

describe("validator storyboard anti-slop", () => {
  const m = masukan("cetak-biru", 8);

  it("menolak rotasi template generik berbasis teks", () => {
    const sc = susun([
      { template: "title", shot: "dekat" },
      { template: "list", shot: "sedang" },
      { template: "terminal", shot: "dekat" },
      { template: "compare", shot: "sedang" },
      { template: "chat", shot: "dekat" },
      { template: "compare", shot: "sedang" },
      { template: "list", shot: "lebar" },
      { template: "compare", shot: "sedang" },
    ]);
    const e = skillStoryboard.periksa!({ scenes: sc }, m).join("\n");
    expect(e).toMatch(/Template list jarang/);
    expect(e).toMatch(/template utama gaya ini/);
  });

  it("menerima diagram yang tumbuh bersambung dengan ritme shot bervariasi", () => {
    const sc = susun([
      { template: "diagram", shot: "dekat" },
      { template: "diagram", shot: "lebar" },
      { template: "diagram", shot: "dekat" },
      { template: "alur", shot: "sedang" },
      { template: "alur", shot: "dekat" },
      { template: "code", shot: "dekat", },
      { template: "diagram", shot: "lebar" },
      { template: "title", shot: "sedang" },
    ]);
    expect(skillStoryboard.periksa!({ scenes: sc }, m)).toEqual([]);
  });

  it("menolak shot sama tiga kali, heading kembar, heading slide, dan ide visual kosong", () => {
    const sc = susun([
      { template: "diagram", shot: "lebar" },
      { template: "diagram", shot: "lebar", heading: "label 0" },
      { template: "alur", shot: "lebar", heading: "Kesimpulan" },
      { template: "alur", shot: "dekat", ide_visual: "alur data" },
    ]);
    const e = skillStoryboard.periksa!({ scenes: sc }, masukan("cetak-biru", 4)).join("\n");
    expect(e).toMatch(/shot "lebar"/);
    expect(e).toMatch(/sudah dipakai scene lain/);
    expect(e).toMatch(/terlalu generik/);
    expect(e).toMatch(/ide_visual terlalu singkat/);
  });
});

describe("bahasa gerak", () => {
  const dasar = { hook: false, durasi: 120, fps: 30, s: 1, seed: "s02" };

  it("setiap tema punya profil gerak, dan gaya-gaya tidak memakai transisi yang sama semua", () => {
    for (const id of TEMA_IDS) expect(GERAK[id]).toBeDefined();
    expect(new Set(TEMA_IDS.map((id) => GERAK[id].transisi)).size).toBeGreaterThanOrEqual(6);
  });

  it("nilai lama transisi \"fade\" dibaca sebagai transisi bawaan gaya", () => {
    const b = BibleSchema.parse({ tema: "papan-tulis", kecepatan_bicara_kpd: 2.5, rasio_bawaan: ["9:16"], transisi: "fade" });
    expect(b.transisi).toBe("gaya");
    expect(transisiAktif(b.transisi, b.tema)).toEqual({ jenis: "hapus", ms: GERAK["papan-tulis"].transisi_ms });
    expect(transisiAktif("potong", "cetak-biru").ms).toBe(0);
  });

  it("shot dekat mendorong masuk, shot lebar menarik keluar, dan skala tidak melewati batas", () => {
    const g = GERAK["cetak-biru"];
    const dekat = [0, 60, 120].map((frame) => kameraPada({ ...dasar, gerak: g, shot: "dekat", frame }).skala);
    const lebar = [0, 60, 120].map((frame) => kameraPada({ ...dasar, gerak: g, shot: "lebar", frame }).skala);
    expect(dekat[0]).toBeLessThan(dekat[2]);
    expect(lebar[0]).toBeGreaterThan(lebar[2]);
    for (const id of TEMA_IDS)
      for (let frame = 0; frame <= 120; frame += 5)
        expect(kameraPada({ ...dasar, hook: true, gerak: GERAK[id], shot: "dekat", frame }).skala).toBeLessThanOrEqual(SKALA_KAMERA_MAKS);
  });

  it("kamera deterministik dan getar hanya di gaya yang memintanya", () => {
    const a = kameraPada({ ...dasar, gerak: GERAK["log-debug"], frame: 33 });
    expect(kameraPada({ ...dasar, gerak: GERAK["log-debug"], frame: 33 })).toEqual(a);
    expect(Math.abs(a.x) + Math.abs(a.y)).toBeGreaterThan(0);
    const diam = kameraPada({ ...dasar, gerak: GERAK["ui-animasi"], frame: 33 });
    expect([diam.x, diam.y, diam.rotasi]).toEqual([0, 0, 0]);
  });

  it("transisi selesai di keadaan normal untuk scene masuk", () => {
    const o = { width: 1080, height: 1920, s: 1, frame: 10 };
    for (const j of TRANSISI_IDS) {
      const akhir = gayaTransisi(j, "masuk", 1, o);
      expect(akhir.opacity ?? 1).toBe(1);
      expect(akhir.transform ?? "translateX(0px)").toMatch(/^(translateX\(0px\)|translateY\(0px\)|scale\(1\)|translateX\(0px\))$/);
    }
  });
});

describe("identitas visual", () => {
  it("setiap gaya punya font, caption, dan ikon yang terdaftar", () => {
    for (const id of TEMA_IDS) {
      const t = TEMA[id];
      for (const f of [t.font.judul, t.font.teks, t.font.kode]) expect(FONT_IDS).toContain(f);
      expect(GAYA_CAPTION).toContain(t.caption.gaya);
      expect(GAYA_IKON).toContain(t.ikon);
      // Berat caption harus tersedia di font teks (font-synthesis dimatikan di renderer).
      expect(FONT[t.font.teks].berat as readonly number[]).toContain(t.beratCaption);
    }
  });

  it("gaya-gaya tidak lagi berbagi font dan caption yang sama", () => {
    const pasangan = new Set(TEMA_IDS.map((id) => `${TEMA[id].font.judul}+${TEMA[id].font.teks}`));
    expect(pasangan.size).toBeGreaterThanOrEqual(10);
    expect(new Set(TEMA_IDS.map((id) => TEMA[id].caption.gaya)).size).toBeGreaterThanOrEqual(7);
    expect(new Set(TEMA_IDS.map((id) => TEMA[id].ikon)).size).toBe(GAYA_IKON.length);
  });
});

describe("storyboard ilustratif sesuai naskah", () => {
  it("menolak ide visual yang tidak menyebut isi naskah", () => {
    const m: MasukanStoryboard = {
      ...masukan("cetak-biru", 2),
      kalimat: [
        { i: 0, teks: "Database kamu kewalahan saat ribuan request datang.", bagian: "Hook" },
        { i: 1, teks: "Pasang cache di depan database.", bagian: "Isi" },
      ],
    };
    const sc = susun([
      { template: "diagram", shot: "dekat", ide_visual: "Kotak-kotak muncul satu per satu dengan animasi halus" },
      { template: "alur", shot: "lebar", ide_visual: "Kotak cache muncul di antara aplikasi dan database" },
    ]);
    const e = skillStoryboard.periksa!({ scenes: sc }, m);
    expect(e.join("\n")).toMatch(/s01: ide_visual tidak menggambarkan isi naskahnya/);
    expect(e.join("\n")).not.toMatch(/s02: ide_visual tidak/);
  });

  it("membatasi template berbasis teks (title dan list)", () => {
    const sc = susun([
      { template: "title", shot: "dekat" },
      { template: "list", shot: "lebar" },
      { template: "diagram", shot: "dekat" },
      { template: "list", shot: "sedang" },
      { template: "diagram", shot: "lebar" },
      { template: "list", shot: "dekat" },
      { template: "alur", shot: "sedang" },
      { template: "title", shot: "lebar" },
    ]);
    const e = skillStoryboard.periksa!({ scenes: sc }, masukan("cetak-biru", 8)).join("\n");
    expect(e).toMatch(/Template title dipakai 2 kali; maksimal 1/);
    expect(e).toMatch(/Template list dipakai 3 kali; maksimal 2/);
  });

  it("prompt menegaskan teks minimal (bukan tanpa teks) dan heading tidak digambar", () => {
    const p = skillStoryboard.sistem(masukan("stickman", 6));
    expect(p).toMatch(/TEKS MINIMAL, BUKAN TANPA TEKS/);
    expect(p).toMatch(/TIDAK digambar di layar/);
  });
});

describe("adegan: ilustrasi animasi sebagai bentuk utama", () => {
  const m = masukan("cetak-biru", 8, [...TEMPLATE_IDS]);
  const adegan = (shot: SceneStoryboard["shot"]): Spek => ({ template: "adegan", shot });

  it("prompt menjadikan adegan bentuk utama di semua gaya", () => {
    for (const tema of ["cetak-biru", "terminal-malam", "stickman"] as TemaId[]) {
      const p = skillStoryboard.sistem(masukan(tema, 8, [...TEMPLATE_IDS]));
      expect(p).toMatch(/adegan \[utama\]/);
      expect(p).toMatch(/BENTUK UTAMA video/);
    }
  });

  it("menerima storyboard yang didominasi adegan dengan selingan diagram", () => {
    const sc = susun([adegan("lebar"), adegan("sedang"), adegan("dekat"), { template: "diagram", shot: "lebar" }, adegan("sedang"), adegan("dekat"), { template: "compare", shot: "sedang" }, adegan("lebar")]);
    expect(skillStoryboard.periksa!({ scenes: sc }, m)).toEqual([]);
  });

  it("menolak scene isi yang kebanyakan bukan adegan", () => {
    const sc = susun([adegan("lebar"), { template: "diagram", shot: "sedang" }, { template: "alur", shot: "dekat" }, { template: "diagram", shot: "lebar" }, { template: "compare", shot: "sedang" }, adegan("dekat"), { template: "alur", shot: "sedang" }, adegan("lebar")]);
    expect(skillStoryboard.periksa!({ scenes: sc }, m).join("\n")).toMatch(/scene isi memakai adegan; minimal 50%/);
  });

  it("membatasi template berbasis teks dan heading yang tampil", () => {
    const sc = susun([
      { ...adegan("lebar"), heading_tampil: true },
      { template: "code", shot: "dekat", heading_tampil: true },
      adegan("sedang"),
      { template: "terminal", shot: "lebar", heading_tampil: true },
      adegan("dekat"),
      { template: "chat", shot: "sedang" },
      adegan("lebar"),
      adegan("dekat"),
    ]);
    const e = skillStoryboard.periksa!({ scenes: sc }, m).join("\n");
    expect(e).toMatch(/Template berbasis teks .* dipakai 3 kali; maksimal 2/);
    expect(e).toMatch(/heading_tampil true di 3 scene; maksimal 2/);
  });
});

describe("kanvas bersambung dan kamera fokus", () => {
  const diag = (node: [string, string][], edge: [string, string][] = []) => ({
    tata: "otomatis" as const,
    node: node.map(([id, label]) => ({ id, label })),
    edge: edge.map(([dari, ke]) => ({ dari, ke })),
    status_cek: "lolos-otomatis" as const,
  });
  const sc = (id: string, template: SceneStoryboard["template"], diagram?: ReturnType<typeof diag>, ketukan: Ketukan[] = []): Scene =>
    SceneSchema.parse({ id, peran: "isi", template, heading: id, kalimat_mulai: 0, kalimat_selesai: 0, diagram, ketukan });

  it("menggabung diagram berturut-turut yang berbagi komponen, termasuk lewat label yang sama", () => {
    const scenes = [
      sc("s1", "diagram", diag([["app", "App"], ["db", "Database"]], [["app", "db"]])),
      // id berbeda tapi label sama: diselaraskan ke "db".
      sc("s2", "diagram", diag([["database", "database"], ["redis", "Redis"]], [["redis", "database"]]), [{ aksi: "sorot", target: "database", pada_kata: 0 }]),
      sc("s3", "diagram", diag([["x", "Lain"], ["y", "Sendiri"]], [["x", "y"]])),
      sc("s4", "code"),
    ];
    const blok = rangkaiKanvas(scenes, true);
    expect(blok.map((b) => b.jenis)).toEqual(["kanvas", "tunggal", "tunggal"]);
    const k = blok[0] as Extract<BlokScene, { jenis: "kanvas" }>;
    expect(k.gabungan.node.map((n) => n.id)).toEqual(["app", "db", "redis"]);
    expect(k.scene[1].nodeBaru).toEqual(["redis"]);
    expect(k.scene[1].edgeBaru).toEqual(["redis->db"]);
    expect(k.scene[1].ketukan[0]).toMatchObject({ target: "db" });
    // Gaya tanpa kanvas: semua scene berdiri sendiri.
    expect(rangkaiKanvas(scenes, false).every((b) => b.jenis === "tunggal")).toBe(true);
  });

  it("posisi node kanvas dihitung dari gabungan akhir, jadi tidak berpindah", () => {
    const t = tataKanvas(diag([["a", "A"], ["b", "B"], ["c", "C"]], [["a", "b"], ["b", "c"]]), { lanskap: true, s: 1 });
    expect(t.posisi.get("a")!.x).toBeLessThan(t.posisi.get("b")!.x);
    expect(t.posisi.get("b")!.x).toBeLessThan(t.posisi.get("c")!.x);
    const b = t.batas(["a", "c"])!;
    expect(b.lebar).toBeGreaterThan(t.kotak.lebar * 2);
  });

  it("bingkai menaruh target di tengah area, dan fokus tidak melewati batas gaya", () => {
    const area = { x: 0, y: 0, lebar: 1000, tinggi: 500 };
    const rect = { x: 700, y: 100, lebar: 100, tinggi: 100 };
    const b = bingkaiKe(rect, area, { maks: 10 });
    // Pusat rect (750, 150) dipetakan ke pusat area (500, 250).
    expect(500 + b.x + b.skala * (750 - 500)).toBeCloseTo(500);
    expect(250 + b.y + b.skala * (150 - 250)).toBeCloseTo(250);
    expect(bingkaiFokus(rect, area, GERAK["cetak-biru"].fokus).skala).toBeCloseTo(GERAK["cetak-biru"].fokus);
    expect(bingkaiFokus({ ...rect, lebar: 2000 }, area, 1.4).skala).toBe(1);
  });

  it("lintasan kamera bergerak halus antar titik tanpa meloncat", () => {
    const a = { skala: 1, x: 0, y: 0 };
    const b = { skala: 2, x: 100, y: 0 };
    const titik = [{ frame: 0, bingkai: a }, { frame: 30, bingkai: b }];
    expect(lintasKamera(titik, 29, 20)).toEqual(a);
    expect(lintasKamera(titik, 50, 20)).toEqual(b);
    const tengah = lintasKamera(titik, 40, 20);
    expect(tengah.skala).toBeGreaterThan(1);
    expect(tengah.skala).toBeLessThan(2);
    for (let f = 30; f < 50; f++) expect(lintasKamera(titik, f + 1, 20).x - lintasKamera(titik, f, 20).x).toBeLessThan(20);
  });

  it("gaya kanvas: storyboard boleh diagram bersambung, aset wajib melanjutkan kanvas", () => {
    expect(skillStoryboard.sistem(masukan("papan-tulis", 8))).toMatch(/KANVAS BERSAMBUNG/);
    expect(skillStoryboard.sistem(masukan("terminal-malam", 8))).not.toMatch(/KANVAS BERSAMBUNG/);
    const lima = susun(["dekat", "lebar", "dekat", "sedang", "dekat", "lebar", "dekat", "sedang"].map((shot, i) => ({ template: i < 5 ? "diagram" : "alur", shot }) as Spek));
    expect(skillStoryboard.periksa!({ scenes: lima }, masukan("cetak-biru", 8)).join("\n")).not.toMatch(/berturut-turut memakai template diagram/);
    expect(skillStoryboard.periksa!({ scenes: lima }, masukan("langit-pagi", 8)).join("\n")).toMatch(/4 scene berturut-turut memakai template diagram/);
  });
});

describe("aset melanjutkan kanvas", () => {
  it("prompt aset memuat kanvas lama dan menolak diagram yang tidak menyambung", () => {
    const props = buatContoh();
    const scene = { ...props.scenes[1], template: "diagram" as const };
    const kanvas = { node: [{ id: "app", label: "App" }, { id: "db", label: "Database" }], edge: [{ dari: "app", ke: "db" }] };
    const m = { scene, props, kanvas };
    expect(skillAset.pengguna(m)).toMatch(/KANVAS YANG SUDAH TERGAMBAR[\s\S]*db "Database"/);
    const lepas = { diagram: { tata: "otomatis", node: [{ id: "x", label: "X", gambar: { ikon: "server" } }, { id: "y", label: "Y", gambar: { ikon: "cache" } }], edge: [{ dari: "x", ke: "y" }] }, ketukan: [] };
    expect(skillAset.periksa!(lepas, m).join("\n")).toMatch(/\[kanvas\]/);
    const sambung = { ...lepas, diagram: { ...lepas.diagram, node: [...lepas.diagram.node, { id: "db", label: "Database", gambar: { ikon: "database" } }], edge: [{ dari: "x", ke: "y" }, { dari: "y", ke: "db" }] } };
    expect(skillAset.periksa!(sambung, m).join("\n")).not.toMatch(/\[kanvas\]/);
  });
});
