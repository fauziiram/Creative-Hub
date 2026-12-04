import { describe, expect, it } from "vitest";
import { tokenKode } from "../src/node";

describe("tokenKode", () => {
  it("memetakan token JavaScript ke jenis warna tema", async () => {
    const [baris] = await tokenKode(["const diskon = input.diskon ?? 10; // tetap 0"], "javascript");
    const jenis = Object.fromEntries(baris.map(([t, j]) => [t.trim(), j]));
    expect(jenis["const"]).toBe("kunci");
    expect(jenis["10"]).toBe("angka");
    expect(baris.some(([t, j]) => t.includes("tetap 0") && j === "komentar")).toBe(true);
    expect(baris.map(([t]) => t).join("")).toBe("const diskon = input.diskon ?? 10; // tetap 0");
  });
});
