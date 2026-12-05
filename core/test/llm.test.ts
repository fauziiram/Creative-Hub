import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ambilJson, AlurVideoSchema, jalankanSkill, penyediaOpenAiKompatibel, penyediaTiruan, skillAlur, skillNaskah, type Skill } from "../src/llm";
import { jalankanPipeline, siapkanKonten } from "./pipeline-tiruan";

const skillUji: Skill<{ n: number }, { angka: number[] }> = {
  id: "uji",
  versi: 1,
  sistem: () => "Buat angka.",
  pengguna: ({ n }) => `Buat ${n} angka.`,
  skema: () => z.object({ angka: z.array(z.number()) }),
  periksa: (h, { n }) => (h.angka.length === n ? [] : [`Harus ${n} angka`]),
};

describe("jalankanSkill", () => {
  it("mengambil JSON dari blok kode", () => {
    expect(ambilJson('Ini dia:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(ambilJson('oke {"a":2} selesai')).toEqual({ a: 2 });
  });

  it("mengirim balik kesalahan dan mencoba ulang sampai lolos", async () => {
    const p = penyediaTiruan(["bukan json", '{"angka":[1]}', '{"angka":[1,2,3]}']);
    const { hasil, catatan } = await jalankanSkill(skillUji, { n: 3 }, { penyedia: p, model: "m" });
    expect(hasil.angka).toHaveLength(3);
    expect(catatan.percobaan).toBe(3);
    expect(p.permintaan[2].pesan.at(-1)!.isi).toContain("Harus 3 angka");
    expect(p.permintaan[0].sistem).toContain('"angka"');
  });

  it("gagal setelah 3 percobaan", async () => {
    const p = penyediaTiruan(["{}", "{}", "{}"]);
    await expect(jalankanSkill(skillUji, { n: 1 }, { penyedia: p, model: "m" })).rejects.toThrow(/gagal setelah 3/);
  });

  it("memakai cache untuk masukan yang sama", async () => {
    const simpan = new Map<string, string>();
    const cache = { baca: (k: string) => simpan.get(k) ?? null, tulis: (k: string, v: string) => void simpan.set(k, v) };
    await jalankanSkill(skillUji, { n: 1 }, { penyedia: penyediaTiruan(['{"angka":[7]}']), model: "m", cache });
    const { hasil, catatan } = await jalankanSkill(skillUji, { n: 1 }, { penyedia: penyediaTiruan([]), model: "m", cache });
    expect(hasil.angka).toEqual([7]);
    expect(catatan.dari_cache).toBe(true);
  });
});

describe("pipeline ide → storyboard beraset (penyedia tiruan)", () => {
  it("menghasilkan video yang lolos aturan kaku", async () => {
    siapkanKonten();
    const node = await import("../src/node");
    const { periksaVideo, RASIO } = await import("../src");
    const { folder, aset } = await jalankanPipeline(node);
    expect(aset.sisa).toBe(0);
    expect(aset.hasil.find((h) => h.id === "s03")!.status).toBe("lolos-parser");

    const props = node.buatProps(node.bacaProyek(folder));
    expect(props.scenes[2].kode!.token!.length).toBe(7);
    const kaku = periksaVideo(props, RASIO[props.rasio].fps).filter((h) => h.jenis === "kaku");
    expect(kaku).toEqual([]);
    expect(readFileSync(path.join(folder, "02-naskah", "catatan-naskah.md"), "utf8")).toContain("Angka benchmark");
  }, 15_000);
});

describe("penyediaOpenAiKompatibel", () => {
  it("mengirim x-opencode-session stabil untuk endpoint opencode.ai", async () => {
    const headersDipanggil: Record<string, string>[] = [];
    const fetchAsli = globalThis.fetch;
    globalThis.fetch = vi.fn(async (_url, init) => {
      headersDipanggil.push(init?.headers as Record<string, string>);
      return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }], usage: { prompt_tokens: 1, completion_tokens: 1 } }), { status: 200 });
    }) as typeof fetch;
    try {
      const p = penyediaOpenAiKompatibel({ nama: "opencode-go", baseUrl: "https://opencode.ai/zen/go/v1", apiKey: "k" });
      await p.generate({ model: "m", sistem: "s", pesan: [{ peran: "user", isi: "a" }] });
      await p.generate({ model: "m", sistem: "s", pesan: [{ peran: "user", isi: "b" }] });
      expect(headersDipanggil[0]["x-opencode-session"]).toMatch(/^ses_/);
      expect(headersDipanggil[1]["x-opencode-session"]).toBe(headersDipanggil[0]["x-opencode-session"]);

      const pLain = penyediaOpenAiKompatibel({ nama: "lain", baseUrl: "https://api.openai.com/v1", apiKey: "k" });
      await pLain.generate({ model: "m", sistem: "s", pesan: [{ peran: "user", isi: "a" }] });
      expect(headersDipanggil[2]["x-opencode-session"]).toBeUndefined();
    } finally {
      globalThis.fetch = fetchAsli;
    }
  });
});

describe("aturan hook & struktur alur/naskah", () => {
  const ideDasar = { teks: "Website war ticket jutaan user", durasi_detik: 30, format: "9:16" as const, penonton: "pemula", jenis_hook: "curiosity" as const };

  it("tetap kompatibel dengan alur.json lama tanpa alternatif_hook", () => {
    const lama = AlurVideoSchema.parse({
      judul: "Kenapa Redis cepat?",
      hook: "Kenapa Redis cepat?",
      poin: [
        { judul: "RAM", inti: "disimpan di memori" },
        { judul: "Thread", inti: "satu thread" },
      ],
      penutup: "Simpan videonya",
    });
    expect(lama.alternatif_hook).toEqual([]);
  });

  it("menolak hook klise atau alternatif kurang dari 3 dan meneruskan preferensi hook ke prompt", async () => {
    const alurKlise = JSON.stringify({
      judul: "Website war ticket",
      hook: "Halo guys, kembali lagi di channel saya membahas war ticket!",
      jenis_hook_terpilih: "Direct Hook",
      alternatif_hook: [{ jenis: "Curiosity Hook", teks: "Alternatif satu." }],
      poin: [
        { judul: "Konteks", inti: "lonjakan trafik" },
        { judul: "Antrean", inti: "queue sistem" },
      ],
      penutup: "Komen di bawah",
      perlu_dicek: [],
    });
    const alurBagus = JSON.stringify({
      judul: "Rahasia website war ticket",
      hook: "Pernahkah kamu membayangkan website war ticket menampung jutaan user bersamaan? Sini aku bedah!",
      jenis_hook_terpilih: "Curiosity Hook (Formula A)",
      alternatif_hook: [
        { jenis: "Problem Hook", teks: "Jutaan orang berebut tiket bersamaan, kenapa website tidak down?", alasan: "Masalah nyata" },
        { jenis: "Contrarian Hook", teks: "Menampung jutaan user bukan sekadar menambah server.", alasan: "Melawan asumsi" },
        { jenis: "Storytelling Hook", teks: "Bayangkan kamu rilis website tiket konser lalu jutaan user masuk.", alasan: "Situasi konkret" },
      ],
      poin: [
        { judul: "Konteks trafik", inti: "kenapa server biasa tumbang" },
        { judul: "Sistem antrean", inti: "menahan lonjakan request" },
      ],
      penutup: "Menurutmu fitur apa lagi yang krusial? Tulis di komentar.",
      perlu_dicek: [],
    });
    const p = penyediaTiruan([alurKlise, alurBagus]);
    const { hasil, catatan } = await jalankanSkill(skillAlur, { ide: ideDasar, seri: null }, { penyedia: p, model: "m" });
    expect(catatan.percobaan).toBe(2);
    expect(hasil.alternatif_hook).toHaveLength(3);
    expect(p.permintaan[0].sistem).toContain("Formula A");
    expect(p.permintaan[0].pesan[0].isi).toContain("Curiosity Hook");
    expect(p.permintaan[1].pesan.at(-1)!.isi).toContain("sapaan klise");
    expect(p.permintaan[1].pesan.at(-1)!.isi).toContain("3 variasi hook");

    // Pastikan skillNaskah menolak hook pembuka klise dan lulus setelah diperbaiki.
    const naskahKlise = JSON.stringify({
      bagian: [
        { judul: "Hook", teks: "Halo guys, hari ini kita bahas war ticket." },
        { judul: "Konteks", teks: "Saat konser dibuka, jutaan orang menekan tombol beli di detik yang sama dan membuat database kewalahan menerima semua permintaan itu sekaligus." },
        { judul: "Solusi", teks: "Rahasianya ada di sistem antrean dan rate limiter di depan server utama agar trafik masuk secara bertahap dan terkendali tanpa membuat sistem tumbang." },
        { judul: "Penutup", teks: "Jadi kuncinya bukan server besar saja, tapi manajemen antrean. Menurutmu bagian mana yang paling menantang? Tulis di komentar dan ikuti seri ini." },
      ],
    });
    const naskahBagus = JSON.stringify({
      bagian: [
        { judul: "Hook", teks: "Pernahkah kamu membayangkan website war ticket menampung jutaan user bersamaan? Sini aku bedah!" },
        { judul: "Konteks", teks: "Saat konser dibuka, jutaan orang menekan tombol beli di detik yang sama sehingga server biasa langsung kewalahan dan tumbang." },
        { judul: "Solusi", teks: "Rahasianya ada di antrean dan rate limiter di depan database supaya request diproses bertahap, aman, dan tetap cepat." },
        { judul: "Penutup", teks: "Jadi kuncinya manajemen antrean, bukan cuma tambah server. Pernah gagal war ticket? Ceritakan di komentar ya." },
      ],
    });
    const pNaskah = penyediaTiruan([naskahKlise, naskahBagus]);
    const resN = await jalankanSkill(skillNaskah, { ide: ideDasar, seri: null, alur: hasil, kpd: 2.5 }, { penyedia: pNaskah, model: "m" });
    expect(resN.catatan.percobaan).toBe(2);
    expect(pNaskah.permintaan[1].pesan.at(-1)!.isi).toContain("sapaan klise");
  });
});
