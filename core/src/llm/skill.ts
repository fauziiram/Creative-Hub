import { createHash } from "node:crypto";
import { z } from "zod";
import type { Penyedia, PesanLlm } from "./penyedia";

/**
 * Definisi skill: prompt berversi, skema keluaran zod, dan pemeriksa tambahan
 * (aturan domain yang tidak bisa diungkapkan skema). Skill tidak tahu penyedia.
 */
export type Skill<M, K> = {
  id: string;
  versi: number;
  /** Prompt sistem. Skema JSON keluaran ditambahkan otomatis di bawahnya. */
  sistem: (masukan: M) => string;
  /** Pesan pengguna berisi data masukan. */
  pengguna: (masukan: M) => string;
  /** Skema keluaran; boleh dibangun dari masukan (enum dinamis dari bible). */
  skema: (masukan: M) => z.ZodType<K>;
  /** Aturan tambahan. Kembalikan daftar kesalahan; kosong = lolos. */
  periksa?: (hasil: K, masukan: M) => string[];
  suhu?: number;
};

export type CatatanPanggilan = {
  waktu: string;
  skill: string;
  versi: number;
  penyedia: string;
  model: string;
  percobaan: number;
  token_masuk: number;
  token_keluar: number;
  durasi_ms: number;
  biaya_usd?: number;
  berhasil: boolean;
  dari_cache: boolean;
  galat?: string;
};

export type Cache = { baca(kunci: string): string | null; tulis(kunci: string, isi: string): void };

export type OpsiJalankan = {
  penyedia: Penyedia;
  model: string;
  /** Maksimal percobaan termasuk yang pertama. */
  maksPercobaan?: number;
  cache?: Cache;
  catat?: (c: CatatanPanggilan) => void;
  /** Harga per sejuta token (masuk, keluar) untuk perkiraan biaya. */
  harga?: { masuk: number; keluar: number };
};

/** Mengambil objek JSON dari jawaban (boleh dibungkus ``` atau ada teks di sekitarnya). */
export const ambilJson = (teks: string): unknown => {
  const pagar = teks.match(/```(?:json)?\s*([\s\S]*?)```/);
  const isi = (pagar ? pagar[1] : teks).trim();
  try {
    return JSON.parse(isi);
  } catch {
    const a = isi.indexOf("{");
    const b = isi.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(isi.slice(a, b + 1));
    throw new Error("Jawaban bukan JSON yang valid");
  }
};

const ringkasGalatZod = (e: z.ZodError) =>
  e.issues.slice(0, 15).map((i) => `- ${i.path.length ? i.path.join(".") : "(akar)"}: ${i.message}`);

/**
 * Menjalankan skill: panggil LLM, ambil JSON, validasi skema dan aturan,
 * kirim balik kesalahannya, ulangi sampai lolos atau percobaan habis.
 */
export const jalankanSkill = async <M, K>(skill: Skill<M, K>, masukan: M, o: OpsiJalankan): Promise<{ hasil: K; catatan: CatatanPanggilan }> => {
  const skema = skill.skema(masukan);
  const jsonSkema = JSON.stringify(z.toJSONSchema(skema, { unrepresentable: "any" }));
  const sistem = `${skill.sistem(masukan)}\n\nJawab HANYA dengan satu objek JSON yang sesuai skema berikut, tanpa teks lain:\n${jsonSkema}`;
  const pesan: PesanLlm[] = [{ peran: "user", isi: skill.pengguna(masukan) }];
  const kunci = createHash("sha256").update(JSON.stringify([skill.id, skill.versi, o.model, sistem, pesan])).digest("hex");
  const maks = o.maksPercobaan ?? 3;
  const mulai = Date.now();
  const total = { masuk: 0, keluar: 0 };
  let model = o.model;

  const selesai = (berhasil: boolean, percobaan: number, dariCache: boolean, galat?: string): CatatanPanggilan => {
    const c: CatatanPanggilan = {
      waktu: new Date().toISOString(),
      skill: skill.id,
      versi: skill.versi,
      penyedia: o.penyedia.nama,
      model,
      percobaan,
      token_masuk: total.masuk,
      token_keluar: total.keluar,
      durasi_ms: Date.now() - mulai,
      biaya_usd: o.harga ? (total.masuk * o.harga.masuk + total.keluar * o.harga.keluar) / 1e6 : undefined,
      berhasil,
      dari_cache: dariCache,
      galat,
    };
    o.catat?.(c);
    return c;
  };

  const tersimpan = o.cache?.baca(kunci);
  if (tersimpan) {
    const lolos = skema.safeParse(JSON.parse(tersimpan));
    // Aturan bisa berubah sejak jawaban disimpan: jawaban cache yang kini melanggar diabaikan.
    if (lolos.success && !(skill.periksa?.(lolos.data, masukan) ?? []).length) return { hasil: lolos.data, catatan: selesai(true, 0, true) };
  }

  let galatTerakhir = "";
  for (let percobaan = 1; percobaan <= maks; percobaan++) {
    const j = await o.penyedia.generate({ model: o.model, sistem, pesan: [...pesan], suhu: skill.suhu, json: true });
    total.masuk += j.token_masuk;
    total.keluar += j.token_keluar;
    model = j.model;
    pesan.push({ peran: "assistant", isi: j.teks });

    let kesalahan: string[];
    let hasil: K | null = null;
    try {
      const r = skema.safeParse(ambilJson(j.teks));
      if (r.success) {
        hasil = r.data;
        kesalahan = skill.periksa?.(r.data, masukan) ?? [];
      } else {
        kesalahan = ringkasGalatZod(r.error);
      }
    } catch (e) {
      kesalahan = [(e as Error).message];
    }

    if (hasil !== null && kesalahan.length === 0) {
      o.cache?.tulis(kunci, JSON.stringify(hasil));
      return { hasil, catatan: selesai(true, percobaan, false) };
    }
    galatTerakhir = kesalahan.join("\n");
    if (process.env.CH_DEBUG) console.error(`[${skill.id}] percobaan ${percobaan}:\n${galatTerakhir}`);
    pesan.push({ peran: "user", isi: `Jawabanmu belum memenuhi aturan:\n${galatTerakhir}\n\nPerbaiki dan kirim ulang objek JSON lengkap.` });
  }
  selesai(false, maks, false, galatTerakhir);
  throw new Error(`Skill ${skill.id} gagal setelah ${maks} percobaan:\n${galatTerakhir}`);
};
