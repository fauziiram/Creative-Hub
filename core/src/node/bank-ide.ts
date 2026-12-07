/**
 * Bank ide: stok ide konten yang sudah dipecah (breakdown) dan ceklist mana
 * yang sudah dibuat.
 *
 * Berkas:
 * - konten/bank-ide/ide.json    : pilar, kelompok, jadwal, dan ide beserta breakdown (boleh disunting)
 * - konten/bank-ide/status.json : centang manual per ide ({ "<id>": { selesai, pada } })
 *
 * Tautan ke video disimpan di video.json (`ide.bank`), jadi status "sudah"
 * mengikuti video: ditandai selesai kalau render disetujui, "proses" kalau
 * videonya masih dikerjakan. Centang manual menandai selesai tanpa video.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BankIdeSchema, type BankIde, type IdeBank } from "../schema/bank-ide";
import { KONTEN } from "./proyek";
import { bacaVideo, tulisVideo } from "./produksi";

export type StatusIde = "belum" | "proses" | "selesai";
export type VideoTertaut = { id: string; judul: string; selesai: boolean };
export type KeadaanIde = { status: StatusIde; manual: boolean; video: VideoTertaut[] };
type StatusJson = Record<string, { selesai: boolean; pada: string }>;

const folderBank = () => path.join(KONTEN, "bank-ide");
const berkasIde = () => path.join(folderBank(), "ide.json");
const berkasStatus = () => path.join(folderBank(), "status.json");

/** Membaca dan memvalidasi bank ide; null kalau belum ada. */
export const bacaBankIde = (): BankIde | null => {
  if (!existsSync(berkasIde())) return null;
  const bank = BankIdeSchema.parse(JSON.parse(readFileSync(berkasIde(), "utf8")));
  const ids = new Set<string>();
  for (const x of bank.ide) {
    if (ids.has(x.id)) throw new Error(`Bank ide: id "${x.id}" ganda`);
    ids.add(x.id);
    if (!bank.kelompok.some((k) => k.id === x.kelompok)) throw new Error(`Bank ide: kelompok "${x.kelompok}" (ide ${x.id}) tidak dikenal`);
  }
  for (const j of bank.jadwal) if (!ids.has(j.ide)) throw new Error(`Bank ide: jadwal "${j.judul}" menunjuk ide "${j.ide}" yang tidak ada`);
  return bank;
};

export const cariIdeBank = (id: string) => {
  const x = bacaBankIde()?.ide.find((i) => i.id === id);
  if (!x) throw new Error(`Ide bank "${id}" tidak ada`);
  return x;
};

const bacaStatus = (): StatusJson => (existsSync(berkasStatus()) ? (JSON.parse(readFileSync(berkasStatus(), "utf8")) as StatusJson) : {});

/** Video di konten/video yang tertaut ke ide bank, per id ide. */
const videoPerIde = () => {
  const hasil = new Map<string, VideoTertaut[]>();
  const dir = path.join(KONTEN, "video");
  if (!existsSync(dir)) return hasil;
  for (const id of readdirSync(dir)) {
    if (!existsSync(path.join(dir, id, "video.json"))) continue;
    const v = bacaVideo(path.join(dir, id));
    const bank = typeof v.ide.bank === "string" ? v.ide.bank : null;
    if (!bank) continue;
    const daftar = hasil.get(bank) ?? [];
    daftar.push({ id: v.id, judul: v.judul, selesai: v.gerbang.render?.status === "disetujui" });
    hasil.set(bank, daftar);
  }
  return hasil;
};

/** Ceklist: status tiap ide dari video tertaut dan centang manual. */
export const keadaanBankIde = (bank: BankIde) => {
  const status = bacaStatus();
  const video = videoPerIde();
  const per: Record<string, KeadaanIde> = {};
  for (const x of bank.ide) {
    const v = video.get(x.id) ?? [];
    const manual = Boolean(status[x.id]?.selesai);
    per[x.id] = { status: manual || v.some((y) => y.selesai) ? "selesai" : v.length ? "proses" : "belum", manual, video: v };
  }
  const hitung = (daftar: IdeBank[]) => ({
    total: daftar.length,
    selesai: daftar.filter((x) => per[x.id].status === "selesai").length,
    proses: daftar.filter((x) => per[x.id].status === "proses").length,
  });
  // Porsi pilar dihitung dari ide yang sudah dibuat (selesai atau proses) dibanding target porsi.
  const dibuat = bank.ide.filter((x) => per[x.id].status !== "belum");
  return {
    per,
    total: hitung(bank.ide),
    kelompok: Object.fromEntries(bank.kelompok.map((k) => [k.id, hitung(bank.ide.filter((x) => x.kelompok === k.id))])),
    pilar: Object.fromEntries(
      bank.pilar.map((p) => {
        const n = dibuat.filter((x) => x.pilar === p.id).length;
        return [p.id, { ...hitung(bank.ide.filter((x) => x.pilar === p.id)), porsi_kini: dibuat.length ? n / dibuat.length : 0, porsi_target: p.porsi }];
      }),
    ),
  };
};
export type KeadaanBankIde = ReturnType<typeof keadaanBankIde>;

/** Centang manual: tandai ide selesai (mis. dibuat di luar Creative Hub) atau batalkan. */
export const tandaiIdeBank = (id: string, selesai: boolean) => {
  cariIdeBank(id);
  const s = bacaStatus();
  if (selesai) s[id] = { selesai: true, pada: new Date().toISOString() };
  else delete s[id];
  tulisJsonBank(berkasStatus(), s);
};

/** Menautkan (atau melepas, `id` null) video ke ide bank. */
export const tautkanIdeBank = (folder: string, id: string | null) => {
  if (id) cariIdeBank(id);
  const v = bacaVideo(folder);
  const ide = { ...v.ide };
  if (id) ide.bank = id;
  else delete ide.bank;
  tulisVideo(folder, { ...v, ide });
};

const tulisJsonBank = (f: string, isi: unknown) => {
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(isi, null, 2) + "\n");
};
