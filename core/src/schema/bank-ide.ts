/**
 * Kontrak data bank ide (konten/bank-ide/ide.json). Aman untuk browser:
 * Studio memakai skema dan perangkai teks yang sama dengan server.
 */
import { z } from "zod";
import { RASIO_IDS } from "../config/rasio";
import { JENIS_HOOK_IDS } from "../llm/skills";

export const PILAR_IDS = ["umum", "deep-dive", "building", "ai-karier"] as const;
export type PilarId = (typeof PILAR_IDS)[number];

export const BreakdownIdeSchema = z.object({
  sudut: z.string(),
  masalah: z.string(),
  pertanyaan: z.string(),
  penjelasan: z.string(),
  teknis: z.string(),
  eksperimen: z.string().nullish(),
  poin: z.array(z.string()).min(1),
  visual: z.string(),
  penutup: z.string().nullish(),
  catatan: z.string().nullish(),
});

export const IdeBankSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kelompok: z.string(),
  judul: z.string().min(1),
  hook: z.string(),
  pilar: z.enum(PILAR_IDS),
  urutan: z.number().optional(),
  potensi: z.enum(["sangat-tinggi", "tinggi", "sedang"]).optional(),
  level: z.number().optional(),
  breakdown: BreakdownIdeSchema,
  saran: z.object({
    format: z.enum(RASIO_IDS),
    durasi_detik: z.number().int().positive(),
    penonton: z.string(),
    jenis_hook: z.enum(JENIS_HOOK_IDS),
  }),
  terkait: z.array(z.string()).default([]),
});
export type IdeBank = z.infer<typeof IdeBankSchema>;

export const BankIdeSchema = z.object({
  formula: z.string(),
  pilar: z.array(z.object({ id: z.enum(PILAR_IDS), nama: z.string(), porsi: z.number(), tujuan: z.string() })),
  kelompok: z.array(z.object({ id: z.string(), nama: z.string(), keterangan: z.string().optional(), seri: z.boolean().optional() })),
  jadwal: z.array(z.object({ hari: z.string(), judul: z.string(), ide: z.string() })).default([]),
  ide: z.array(IdeBankSchema),
});
export type BankIde = z.infer<typeof BankIdeSchema>;

/** Teks ide video dan catatan yang dirangkai dari breakdown, untuk mengisi formulir video baru. */
export const teksDariIdeBank = (x: IdeBank) => {
  const b = x.breakdown;
  const teks = [
    x.judul.replace(/\.$/, "") + ".",
    `Hook: ${x.hook}`,
    `Sudut: ${b.sudut}`,
    `Masalah: ${b.masalah}`,
    `Pertanyaan: ${b.pertanyaan}`,
    `Alur:\n${b.poin.map((p) => `- ${p}`).join("\n")}`,
    b.penutup ? `Penutup: ${b.penutup}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const catatan = [
    `Penjelasan sederhana: ${b.penjelasan}`,
    `Teknis: ${b.teknis}`,
    b.eksperimen ? `Eksperimen/bukti: ${b.eksperimen}` : "",
    `Visual: ${b.visual}`,
    b.catatan ? `Perhatian: ${b.catatan}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return { teks, catatan };
};

