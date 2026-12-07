import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { siapkanKonten } from "./pipeline-tiruan";

const ASLI = path.join(__dirname, "..", "..", "konten", "bank-ide", "ide.json");
const konten = siapkanKonten();
mkdirSync(path.join(konten, "bank-ide"), { recursive: true });
copyFileSync(ASLI, path.join(konten, "bank-ide", "ide.json"));
const node = await import("../src/node");
const { BankIdeSchema, teksDariIdeBank } = await import("../src");

describe("bank ide", () => {
  it("berkas bank ide di repo valid: id unik, jadwal dan terkait menunjuk ide yang ada", () => {
    const bank = node.bacaBankIde()!;
    expect(bank.ide.length).toBe(200);
    const ids = new Set(bank.ide.map((x) => x.id));
    for (const x of bank.ide) {
      for (const t of x.terkait) expect(ids, `${x.id} → ${t}`).toContain(t);
      expect(x.breakdown.poin.length).toBeGreaterThanOrEqual(3);
    }
    expect(BankIdeSchema.safeParse(JSON.parse(readFileSync(ASLI, "utf8"))).success).toBe(true);
  });

  it("ceklist: video tertaut = proses, render disetujui = selesai, centang manual = selesai", () => {
    const bank = node.bacaBankIde()!;
    let k = node.keadaanBankIde(bank);
    expect(k.total.selesai).toBe(0);

    const folder = node.buatVideo({ ide: "Kenapa website bisa down?", bank: "fn-01" });
    k = node.keadaanBankIde(bank);
    expect(k.per["fn-01"]).toMatchObject({ status: "proses", manual: false });
    expect(k.per["fn-01"].video[0].id).toBe(path.basename(folder));

    const v = node.bacaVideo(folder);
    node.tulisVideo(folder, { ...v, gerbang: { ...v.gerbang, render: { status: "disetujui" } } });
    expect(node.keadaanBankIde(bank).per["fn-01"].status).toBe("selesai");

    node.tandaiIdeBank("pj-02", true);
    k = node.keadaanBankIde(bank);
    expect(k.per["pj-02"]).toMatchObject({ status: "selesai", manual: true });
    expect(k.total.selesai).toBe(2);
    expect(k.pilar[bank.ide.find((x) => x.id === "pj-02")!.pilar].selesai).toBeGreaterThanOrEqual(1);
    node.tandaiIdeBank("pj-02", false);
    expect(node.keadaanBankIde(bank).per["pj-02"].status).toBe("belum");

    node.tautkanIdeBank(folder, null);
    expect(node.keadaanBankIde(bank).per["fn-01"].status).toBe("belum");
    expect(() => node.tautkanIdeBank(folder, "tidak-ada")).toThrow(/tidak ada/);
  });

  it("ide yang sudah dipakai bisa dipakai lagi: video kedua dapat folder sendiri", () => {
    const a = node.buatVideo({ ide: "Kenapa website bisa down?", bank: "fn-01" });
    const b = node.buatVideo({ ide: "Kenapa website bisa down?", bank: "fn-01" });
    expect(b).not.toBe(a);
    expect(path.basename(b)).toMatch(/-\d+$/);
    const v = node.keadaanBankIde(node.bacaBankIde()!).per["fn-01"].video.map((x) => x.id);
    expect(v).toEqual(expect.arrayContaining([path.basename(a), path.basename(b)]));
  });

  it("teks formulir dirangkai dari breakdown", () => {
    const x = node.cariIdeBank("hv-08");
    const { teks, catatan } = teksDariIdeBank(x);
    expect(teks).toContain(x.hook);
    for (const p of x.breakdown.poin) expect(teks).toContain(p);
    expect(catatan).toContain(x.breakdown.teknis);
  });
});
