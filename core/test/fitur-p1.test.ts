import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { jalankanPipeline, siapkanKonten } from "./pipeline-tiruan";

siapkanKonten();
const node = await import("../src/node");
const core = await import("../src");

const wavTiruan = (durasiDetik = 2, rate = 16000) => {
  const sampel = Math.round(durasiDetik * rate);
  const h = Buffer.alloc(44 + sampel * 2);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + sampel * 2, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(sampel * 2, 40);
  return h;
};

describe("F21: ekspor caption SRT", async () => {
  const { folder } = await jalankanPipeline(node, { judul: "Uji ekspor caption SRT" });

  it("formatWaktuSrt memformat HH:MM:SS,mmm", () => {
    expect(core.formatWaktuSrt(0)).toBe("00:00:00,000");
    expect(core.formatWaktuSrt(62340)).toBe("00:01:02,340");
    expect(core.formatWaktuSrt(3661005)).toBe("01:01:01,005");
  });

  it("tanpa suara tidak ada caption, jadi eksporSrt ditolak", () => {
    expect(() => node.eksporSrt(folder)).toThrow(/belum punya suara/);
    const props = node.buatProps(node.bacaProyek(folder));
    expect(core.adaCaption(props)).toBe(false);
    expect(core.adaCaption({ ...props, transkrip: { ...props.transkrip, audio: { ...props.transkrip.audio, berkas: "04-suara/narasi.wav" } } })).toBe(true);
  });

  it("eksporSrt menulis berkas .srt sesuai caption video", () => {
    const n = core.bacaNaskah(readFileSync(path.join(folder, "02-naskah", "naskah.md"), "utf8"));
    const tr = core.perkiraanTranskrip(core.teksKalimat(n), 2.5);
    writeFileSync(path.join(folder, "04-suara", "transkrip.json"), JSON.stringify({ ...tr, perkiraan: false, audio: { berkas: "04-suara/narasi.wav", durasi_ms: tr.audio.durasi_ms } }));
    const res = node.eksporSrt(folder);
    expect(res.nama).toBe("caption-9x16.srt");
    expect(res.jumlah).toBeGreaterThan(0);
    const isi = readFileSync(res.berkas, "utf8");
    expect(isi).toMatch(/^1\n\d{2}:\d{2}:\d{2},\d{3} --> \d{2}:\d{2}:\d{2},\d{3}\n/);
  });
});

describe("F27: musik latar dengan ducking dan validasi lisensi", async () => {
  const { folder } = await jalankanPipeline(node, { judul: "Uji musik latar ducking" });
  node.tandaiDicek(folder, ["s03"]);
  node.setujui(folder, "storyboard");
  // Siapkan transkrip agar QC render tidak gagal di suara.
  const n = core.bacaNaskah(readFileSync(path.join(folder, "02-naskah", "naskah.md"), "utf8"));
  const tr = core.perkiraanTranskrip(core.teksKalimat(n), 2.5);
  writeFileSync(path.join(folder, "04-suara", "transkrip.json"), JSON.stringify({ ...tr, perkiraan: false, audio: { berkas: "04-suara/narasi.wav", durasi_ms: tr.audio.durasi_ms } }));
  node.catatSuara(folder, 0.96);

  it("volumeMusikPadaMs menurunkan gain 18 dB saat narasi aktif", () => {
    const jendela = core.jendelaNarasi([{ mulai_ms: 1000, selesai_ms: 2000 }]);
    const saatBicara = core.volumeMusikPadaMs(1500, { jendela, durasi_ms: 6000, volume_db: -16, ducking_db: 18 });
    const saatHening = core.volumeMusikPadaMs(4000, { jendela, durasi_ms: 6000, volume_db: -16, ducking_db: 18 });
    const saatAkhir = core.volumeMusikPadaMs(5950, { jendela, durasi_ms: 6000, volume_db: -16, ducking_db: 18 });
    expect(saatBicara).toBeCloseTo(core.dbKeGain(-34), 4);
    expect(saatHening).toBeCloseTo(core.dbKeGain(-16), 4);
    expect(saatAkhir).toBeLessThan(saatHening);
  });

  it("musik tanpa lisensi lolos draf tapi ditolak render final, lalu lolos setelah lisensi diisi", () => {
    const musikPath = path.join(folder, "aset", "manual", "lofi.wav");
    mkdirSync(path.dirname(musikPath), { recursive: true });
    writeFileSync(musikPath, wavTiruan(1));

    node.aturMusik(folder, { berkas: "aset/manual/lofi.wav", volume_db: -16, ducking_db: 18 });
    expect(node.periksaKualitas(folder, "draf").ringkasan.gagal).toBe(0);
    const qcTanpaLisensi = node.periksaKualitas(folder, "render");
    expect(qcTanpaLisensi.hasil.some((h) => h.jenis === "kaku" && (h.aturan === "11-3" || h.aturan === "8.7-9"))).toBe(true);

    node.aturMusik(folder, { berkas: "aset/manual/lofi.wav", lisensi: "CC BY 4.0", sumber: "https://example.com/lofi" });
    const qcSiap = node.periksaKualitas(folder, "render");
    expect(qcSiap.hasil.filter((h) => h.jenis === "kaku")).toEqual([]);
  });
});

describe("F26: jalur rekaman tanpa naskah", () => {
  it("drafNaskahDariKata menyusun naskah Markdown valid dari kata berwaktu", () => {
    const kata = [
      { teks: "halo", mulai_ms: 100, selesai_ms: 400 },
      { teks: "semua", mulai_ms: 450, selesai_ms: 750 },
      { teks: "ini", mulai_ms: 1450, selesai_ms: 1700 },
      { teks: "redis", mulai_ms: 1750, selesai_ms: 2100 },
    ];
    const { md, kalimat } = core.drafNaskahDariKata(kata);
    expect(kalimat).toEqual(["Halo semua.", "Ini redis."]);
    const parsed = core.bacaNaskah(md);
    expect(parsed.terkunci).toBe(false);
    expect(parsed.kalimat.map((k) => k.teks)).toEqual(["Halo semua.", "Ini redis."]);
  });

  it("terimaTranskripTanpaNaskah mengunci naskah hasil koreksi dan menyelaraskan ke storyboard", () => {
    const folder = node.buatVideo({ ide: "Video spontan dari rekaman", seri: "uji" });
    const fSuara = path.join(folder, "04-suara");
    writeFileSync(path.join(fSuara, "narasi-mentah.wav"), wavTiruan(3));
    const kata = [
      { teks: "Halo", mulai_ms: 200, selesai_ms: 450 },
      { teks: "hari", mulai_ms: 500, selesai_ms: 750 },
      { teks: "ini", mulai_ms: 800, selesai_ms: 1000 },
      { teks: "kita", mulai_ms: 1050, selesai_ms: 1300 },
      { teks: "bahas", mulai_ms: 1350, selesai_ms: 1650 },
      { teks: "radis", mulai_ms: 1700, selesai_ms: 2100 },
    ];
    const { md } = core.drafNaskahDariKata(kata);
    writeFileSync(
      path.join(fSuara, "transkrip-mentah.json"),
      JSON.stringify({ rekaman: "rekam.wav", model: "medium", durasi_ms: 3000, potong: { awal_ms: 0, akhir_ms: 0 }, kata, draf_md: md, dibuat: new Date().toISOString() }),
    );
    writeFileSync(path.join(folder, "02-naskah", "naskah.md"), md);
    expect(node.langkahBerikut(node.bacaKeadaan(folder)).perintah).toContain("terima-transkrip");

    const koreksi = md.replace("radis", "Redis");
    const res = node.terimaTranskripTanpaNaskah(folder, { md: koreksi });
    expect(res.tersimpan).toBe(true);
    expect(res.terkunci).toBe(true);
    expect(existsSync(path.join(fSuara, "transkrip.json"))).toBe(true);
    expect(existsSync(path.join(fSuara, "narasi.wav"))).toBe(true);

    const k = node.bacaKeadaan(folder);
    expect(k.terkunci).toBe(true);
    expect(k.video.gerbang.alur?.status).toBe("disetujui");
    expect(k.video.gerbang.suara?.status).toBe("lolos");
    expect(node.langkahBerikut(k).perintah).toContain("storyboard");
  });
});

describe("F28: render video panjang per bagian", () => {
  it("bagiRender membagi frame di batas scene tanpa celah atau tumpang tindih", () => {
    const tr = core.perkiraanTranskrip(["Kalimat satu.", "Kalimat dua.", "Kalimat tiga.", "Kalimat empat."], 2.5);
    const sceneDasar = { peran: "isi" as const, template: "title" as const, heading: "Judul", ketukan: [] };
    const scenes = [
      { ...sceneDasar, id: "s1", kalimat_mulai: 0, kalimat_selesai: 0 },
      { ...sceneDasar, id: "s2", kalimat_mulai: 1, kalimat_selesai: 1 },
      { ...sceneDasar, id: "s3", kalimat_mulai: 2, kalimat_selesai: 2 },
      { ...sceneDasar, id: "s4", kalimat_mulai: 3, kalimat_selesai: 3 },
    ];
    const waktu = core.hitungWaktuScene(scenes, tr, 30);
    const totalFrame = core.msKeFrame(core.totalMs(tr), 30);
    const bagian = core.bagiRender(waktu, totalFrame, Math.max(40, Math.floor(totalFrame / 2)));
    expect(bagian.length).toBeGreaterThan(1);
    expect(bagian[0].frame_mulai).toBe(0);
    expect(bagian.at(-1)!.frame_selesai).toBe(totalFrame - 1);
    for (let i = 1; i < bagian.length; i++) {
      expect(bagian[i].frame_mulai).toBe(bagian[i - 1].frame_selesai + 1);
    }
  });

  it("gabungBagianMp4 menggabungkan dua segmen MP4 beraudio dengan ffmpeg bawaan", async () => {
    const dir = path.join(process.env.CH_KONTEN!, "uji-gabung");
    mkdirSync(dir, { recursive: true });
    const ff = node.pathFfmpeg();
    const p1 = path.join(dir, "p1.mp4");
    const p2 = path.join(dir, "p2.mp4");
    const out = path.join(dir, "gabung.mp4");
    // Buat dua MP4 pendek dari gambar PNG + wav tiruan (tanpa filter lavfi karena ffmpeg Remotion minimal).
    const crc32 = (b: Buffer) => {
      let c = 0xffffffff;
      for (const byte of b) {
        c ^= byte;
        for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
      }
      return (c ^ 0xffffffff) >>> 0;
    };
    const chunk = (tipe: string, data: Buffer) => {
      const t = Buffer.from(tipe, "ascii");
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length);
      const crc = Buffer.alloc(4);
      crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
      return Buffer.concat([len, t, data, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(64, 0);
    ihdr.writeUInt32BE(36, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 2; // RGB
    const baris = Buffer.alloc(1 + 64 * 3, 0x33);
    baris[0] = 0; // filter none
    const raw = Buffer.concat(Array.from({ length: 36 }, () => baris));
    const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
    for (let i = 1; i <= 15; i++) writeFileSync(path.join(dir, `f-${String(i).padStart(3, "0")}.png`), png);
    const wav = path.join(dir, "audio.wav");
    writeFileSync(wav, wavTiruan(0.5, 48000));
    await node.jalankan(ff, ["-y", "-framerate", "30", "-i", path.join(dir, "f-%03d.png"), "-i", wav, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", p1]);
    await node.jalankan(ff, ["-y", "-framerate", "30", "-i", path.join(dir, "f-%03d.png"), "-i", wav, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", p2]);
    await node.gabungBagianMp4([p1, p2], out, true);
    expect(existsSync(out)).toBe(true);
    expect(readFileSync(out).length).toBeGreaterThan(1000);
  });
});

