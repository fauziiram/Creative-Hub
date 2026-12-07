import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { jalankanPipeline, siapkanKonten } from "./pipeline-tiruan";

siapkanKonten();
const node = await import("../src/node");
const { perkiraanTranskrip, bacaNaskah, teksKalimat } = await import("../src");

const baca = (f: string) => readFileSync(f, "utf8");
const bacaJson = (f: string) => JSON.parse(baca(f));
const kaku = (l: { hasil: { jenis: string; aturan: string; artefak: string }[] }) => l.hasil.filter((h) => h.jenis === "kaku");

/** Menyimpan transkrip seperti hub suara (waktu dari perkiraan, tanpa Whisper). */
const rekamTiruan = (folder: string, skor = 0.95) => {
  const naskah = bacaNaskah(baca(path.join(folder, "02-naskah", "naskah.md")));
  const t = perkiraanTranskrip(teksKalimat(naskah), 2.5);
  writeFileSync(path.join(folder, "04-suara", "transkrip.json"), JSON.stringify({ ...t, perkiraan: false, audio: { berkas: "04-suara/narasi.wav", durasi_ms: t.audio.durasi_ms } }));
  node.catatSuara(folder, skor);
};

const renderTiruan = (folder: string) => {
  const { nama, versi } = node.namaRender(folder, "9:16", false);
  const berkas = path.join(folder, "05-render", nama);
  writeFileSync(berkas, "mp4");
  node.catatRender(folder, { berkas, versi, rasio: "9:16" });
  return nama;
};

describe("gerbang, usang, dan pemeriksa kualitas (ide sampai render)", async () => {
  const { folder } = await jalankanPipeline(node);
  const fAsetKode = path.join(folder, "03-storyboard", "aset", "s03-code.json");

  it("aset perlu cek menghalangi gerbang storyboard sampai dicentang", () => {
    const k = node.bacaKeadaan(folder);
    expect(k.perluCek.map((c) => c.scene)).toEqual(["s03"]);
    expect(node.langkahBerikut(k).perintah).toContain("cek-aset");
    let galat: unknown;
    try {
      node.setujui(folder, "storyboard");
    } catch (e) {
      galat = e;
    }
    expect(galat).toBeInstanceOf(node.GerbangDitolak);
    expect((galat as InstanceType<typeof node.GerbangDitolak>).hasil.map((h) => h.aturan)).toContain("8.5-5");

    expect(node.tandaiDicek(folder, ["s03"])).toEqual(["s03"]);
    expect(bacaJson(fAsetKode).status_cek).toBe("dicek");
    node.setujui(folder, "storyboard");
    const v = bacaJson(path.join(folder, "video.json"));
    expect(v.gerbang.storyboard.status).toBe("disetujui");
    expect(v.tahap_aktif).toBe("suara");
    // Mencentang aset tidak membuat scene usang.
    expect(node.bacaKeadaan(folder).usang).toEqual([]);
  });

  it("render final tetap bisa tanpa rekaman (saran 8.7); jika ada rekaman wajib >= 80%", () => {
    const qcTanpaSuara = node.periksaKualitas(folder, "render");
    expect(kaku(qcTanpaSuara)).toEqual([]);
    expect(qcTanpaSuara.hasil.some((h) => h.jenis === "saran" && h.aturan === "8.7")).toBe(true);
    expect(kaku(node.periksaKualitas(folder, "draf"))).toEqual([]);
    rekamTiruan(folder, 0.5);
    expect(kaku(node.periksaKualitas(folder, "render")).map((h) => h.aturan)).toEqual(["8.7-6"]);
    rekamTiruan(folder);
    const l = node.periksaKualitas(folder, "render");
    expect(kaku(l)).toEqual([]);
    node.tulisLaporanQc(folder, l);
    expect(baca(path.join(folder, "05-render", "laporan-qc.md"))).toContain("Semua aturan kaku lolos");
  });

  it("aturGaya mengubah tema/latar setelah naskah & storyboard tanpa membuatnya usang", () => {
    node.aturGaya(folder, { tema: "papan-biru", latar: "papan-tulis" });
    const k = node.bacaKeadaan(folder);
    expect(k.usang.filter((u) => u.tahap !== "render")).toEqual([]);
    const props = node.buatProps(node.bacaProyek(folder));
    expect(props.bible.tema).toBe("papan-biru");
    expect(props.scenes[0].latar).toBe("papan-tulis");
    node.aturGaya(folder, { reset: true });
    expect(node.buatProps(node.bacaProyek(folder)).bible.tema).toBe("terminal-malam");
  });

  it("render diberi nama video-rasio-versi dan gerbangnya disetujui setelah ditonton", () => {
    const nama = renderTiruan(folder);
    expect(nama).toBe(`${path.basename(folder)}-9x16-v1.mp4`);
    expect(node.langkahBerikut(node.bacaKeadaan(folder)).perintah).toContain("setujui");
    node.setujui(folder, "render");
    const k = node.bacaKeadaan(folder);
    expect(k.video.tahap_aktif).toBe("selesai");
    expect(node.langkahBerikut(k).tahap).toBe("Selesai");
    expect(node.namaRender(folder, "9:16", false).nama).toMatch(/-v2\.mp4$/);
  });

  it("mengubah aset satu scene hanya membuat scene itu usang", () => {
    const a = bacaJson(fAsetKode);
    a.baris[5] = "  return d ?? null;";
    writeFileSync(fAsetKode, JSON.stringify(a));
    const k = node.bacaKeadaan(folder);
    expect(k.usang.filter((u) => u.tahap === "storyboard").map((u) => u.artefak)).toEqual(["s03"]);
    expect(k.usang.map((u) => u.tahap).sort()).toEqual(["render", "storyboard"]);
    expect(kaku(node.periksaKualitas(folder, "render")).map((h) => h.artefak)).toContain("storyboard/s03");
    // Menyetujui ulang storyboard menerima perubahan isi scene.
    node.setujui(folder, "storyboard");
    expect(node.bacaKeadaan(folder).usang.map((u) => u.tahap)).toEqual(["render"]);
  });

  it("mengubah kalimat naskah membuat scene pemakainya dan suara usang", () => {
    const f = path.join(folder, "02-naskah", "naskah.md");
    writeFileSync(f, baca(f).replace("Cache kecil, dampaknya besar.", "Cache kecil, efeknya besar."));
    const k = node.bacaKeadaan(folder);
    expect(k.usang.filter((u) => u.tahap === "storyboard").map((u) => u.artefak)).toEqual(["s04"]);
    expect(k.usang.some((u) => u.tahap === "suara")).toBe(true);
    expect(() => node.setujui(folder, "storyboard")).toThrow(node.GerbangDitolak);
    node.setujui(folder, "storyboard", { terimaUsang: true });
    expect(node.bacaKeadaan(folder).usang.filter((u) => u.tahap === "storyboard")).toEqual([]);
    expect(node.langkahBerikut(node.bacaKeadaan(folder)).tahap).toBe("04 Suara");

    const { keadaan } = node.tulisRingkasan(folder);
    expect(keadaan.usang.length).toBeGreaterThan(0);
    const readme = baca(path.join(folder, "README.md"));
    expect(readme).toContain("**usang**");
    expect(readme).toContain("hub -- suara");
  });

  it("berkas di folder aset terdaftar otomatis dan perlu lisensi", () => {
    writeFileSync(path.join(folder, "aset", "manual", "foto.png"), "png");
    const { baru } = node.tulisRingkasan(folder);
    expect(baru).toEqual(["manual/foto.png"]);
    const entri = bacaJson(path.join(folder, "aset", "aset.json")).aset[0];
    expect(entri).toMatchObject({ id: "foto", asal: "manual", status: "perlu dilengkapi" });
    expect(node.periksaKualitas(folder, "render").hasil.some((h) => h.aturan === "11-3" && h.jenis === "saran")).toBe(true);
    writeFileSync(path.join(folder, "aset", "manual", "foto.png"), "png baru");
    expect(node.tulisRingkasan(folder).berubah).toEqual(["manual/foto.png"]);
  });

  it("konten sensitif wajib tinjauan manual sebelum render", async () => {
    const { folder: f2 } = await jalankanPipeline(node, { sensitif: true, judul: "Video sensitif" });
    node.tandaiDicek(f2, ["s03"]);
    node.setujui(f2, "storyboard");
    rekamTiruan(f2);
    expect(kaku(node.periksaKualitas(f2, "render")).map((h) => h.aturan)).toEqual(["F15"]);
    node.setujui(f2, "tinjauan");
    expect(kaku(node.periksaKualitas(f2, "render"))).toEqual([]);
    expect(baca(path.join(node.tulisRingkasan(f2).keadaan.folder, "README.md"))).toContain("Tinjauan manual");
  });

  it("video baru mewarisi format dan tema dari pengaturan bawaan, lalu temanya tetap", () => {
    const lama = node.bacaPengaturan();
    node.ubahPengaturan({ format: "16:9", tema: "cabang" });
    const f = node.buatVideo({ ide: "Apa itu DNS" });
    const v = bacaJson(path.join(f, "video.json"));
    expect(v.ide.format).toBe("16:9");
    expect(v.gaya.tema).toBe("cabang");
    expect(v.seri).toBeUndefined();
    // Mengganti bawaan tidak mengubah tema video yang sudah dibuat.
    node.ubahPengaturan({ format: lama.format, tema: lama.tema });
    expect(bacaJson(path.join(f, "video.json")).gaya.tema).toBe("cabang");
    expect(node.buatVideo({ ide: "Apa itu CDN", gaya: { tema: "papan-biru" } })).toBeTruthy();
    expect(node.daftarVideo().length).toBe(4);
  });
});
