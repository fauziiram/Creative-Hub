import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { buatAntrean } from "../server/antrean";
import { bukaIndeks } from "../server/indeks";

const tmp = mkdtempSync(path.join(tmpdir(), "ch-indeks-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("antrean job SQLite", () => {
  it("menjalani siklus antre → jalan → selesai", () => {
    const ix = bukaIndeks(":memory:");
    const id = ix.job.tambah("v1", "render", { draf: true });
    expect(ix.job.aktif().map((j) => j.id)).toEqual([id]);
    expect(ix.job.berikutnya()?.id).toBe(id);
    ix.job.mulai(id);
    ix.job.progres(id, 0.5, "Rendered 10/20");
    ix.job.log(id, "baris satu");
    expect(ix.job.ambil(id)).toMatchObject({ status: "jalan", progres: 0.5, langkah: "Rendered 10/20", log: "baris satu\n" });
    expect(ix.job.berikutnya()).toBeUndefined();
    ix.job.selesai(id, { berkas: "x.mp4" });
    expect(ix.job.ambil(id)).toMatchObject({ status: "selesai", progres: 1, hasil: JSON.stringify({ berkas: "x.mp4" }) });
    expect(ix.job.aktif()).toEqual([]);
  });

  it("job yang masih jalan saat server mati ditandai gagal ketika dibuka lagi", () => {
    const berkas = path.join(tmp, "indeks.sqlite");
    const a = bukaIndeks(berkas);
    const id = a.job.tambah("v1", "suara");
    a.job.mulai(id);
    a.db.close();
    const b = bukaIndeks(berkas);
    expect(b.job.ambil(id)).toMatchObject({ status: "gagal" });
    expect(b.job.ambil(id)?.galat).toMatch(/Server berhenti/);
    b.db.close();
  });

  it("pekerja mencatat galat job dan lanjut ke job berikutnya", async () => {
    const ix = bukaIndeks(":memory:");
    const q = buatAntrean(ix);
    const a = ix.job.tambah("video-yang-tidak-ada", "tidak-dikenal");
    const b = q.tambah("video-yang-tidak-ada", "storyboard");
    await q.bangunkan();
    expect(q.sibuk()).toBe(false);
    expect(ix.job.ambil(a)).toMatchObject({ status: "gagal", galat: 'Jenis job "tidak-dikenal" tidak dikenal' });
    expect(ix.job.ambil(b)?.status).toBe("gagal");
    expect(() => q.tambah("v", "hapus" as never)).toThrow(/tidak dikenal/);
  });
});
