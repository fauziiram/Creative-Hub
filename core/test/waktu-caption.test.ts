import { describe, expect, it } from "vitest";
import { ATURAN, buatHalamanCaption, hitungWaktuScene, perkiraanTranskrip, totalMs } from "../src";
import { buatContoh } from "./contoh";

describe("hitungWaktuScene", () => {
  it("scene pertama mulai di 0, tanpa celah, scene terakhir sampai akhir", () => {
    const data = buatContoh();
    const w = hitungWaktuScene(data.scenes, data.transkrip, 30);
    expect(w[0].mulai_ms).toBe(0);
    expect(w[0].selesai_ms).toBe(w[1].mulai_ms);
    expect(w[1].selesai_ms).toBe(totalMs(data.transkrip));
    expect(w[1].kata_mulai).toBe(data.transkrip.kalimat[1].kata_mulai);
  });

  it("total durasi menambahkan ekor setelah kata terakhir", () => {
    const data = buatContoh();
    expect(totalMs(data.transkrip)).toBe(data.transkrip.audio.durasi_ms + ATURAN.video.ekor_ms);
  });
});

describe("perkiraanTranskrip", () => {
  it("kecepatan bicara mendekati yang diminta", () => {
    const kalimat = Array.from({ length: 10 }, () => "Redis menyimpan data di memori supaya cepat sekali diakses.");
    const t = perkiraanTranskrip(kalimat, 2.5);
    const kpd = t.kata.length / (t.audio.durasi_ms / 1000);
    expect(kpd).toBeGreaterThan(2);
    expect(kpd).toBeLessThan(3);
    expect(t.kalimat).toHaveLength(10);
  });
});

describe("buatHalamanCaption", () => {
  const halaman = (teks: string[], maks = 24) => {
    const t = perkiraanTranskrip(teks, 2.5);
    return buatHalamanCaption({ kata: t.kata, awalScene: new Set([0]), maksKarakter: maks, maksBaris: 2, jedaMs: 300, akhirMs: totalMs(t) });
  };

  it("tidak melewati batas baris", () => {
    for (const h of halaman(["Kalau kamu punya faktor risiko tinggi, yuk segera cek ke dokter terdekat sekarang."]))
      expect(h.baris.length).toBeLessThanOrEqual(2);
  });

  it("menghindari halaman berisi satu kata karena tidak muat", () => {
    const hs = halaman(["Kalau kamu punya faktor risiko tinggi, yuk segera cek ke dokter."], 20);
    const satuKata = hs.filter((h) => h.baris.flat().length === 1);
    expect(satuKata).toHaveLength(0);
  });
});
