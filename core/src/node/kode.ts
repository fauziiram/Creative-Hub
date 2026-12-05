/**
 * Penyiapan aset kode: mengubah baris kode menjadi token berwarna dengan Shiki,
 * lalu memetakan setiap token ke jenis warna tema (kunci, string, angka, ...).
 * Hanya untuk Node (CLI dan pipeline), tidak dipakai saat render, supaya
 * renderer tidak membawa Shiki dan hasilnya selalu sama.
 */
import { codeToTokens, type BundledLanguage } from "shiki";
import type { JENIS_TOKEN } from "../schema";

type JenisToken = (typeof JENIS_TOKEN)[number];

const jenisDariScope = (scopes: string[]): JenisToken => {
  // Scope paling spesifik ada di akhir.
  for (const scope of [...scopes].reverse()) {
    if (scope.startsWith("comment")) return "komentar";
    if (scope.startsWith("string") || scope.startsWith("punctuation.definition.string")) return "string";
    if (scope.startsWith("constant.numeric") || scope.startsWith("constant.language")) return "angka";
    if (scope.startsWith("entity.name.function") || scope.startsWith("support.function") || scope.startsWith("meta.function-call")) return "fungsi";
    if (scope.startsWith("keyword") || scope.startsWith("storage")) return "kunci";
  }
  return "teks";
};

/** Hasil: satu array token per baris, token = [teks, jenis]. Token berurutan dengan jenis sama digabung. */
export const tokenKode = async (baris: string[], bahasa: string): Promise<[string, JenisToken][][]> => {
  const { tokens } = await codeToTokens(baris.join("\n"), {
    lang: bahasa as BundledLanguage,
    theme: "github-dark",
    includeExplanation: "scopeName",
    tokenizeTimeLimit: 0,
  });
  return tokens.map((barisToken) => {
    const hasil: [string, JenisToken][] = [];
    for (const t of barisToken) {
      const scopes = t.explanation?.flatMap((e) => e.scopes.map((s) => s.scopeName)) ?? [];
      const jenis = jenisDariScope(scopes);
      const terakhir = hasil[hasil.length - 1];
      if (terakhir && terakhir[1] === jenis) terakhir[0] += t.content;
      else hasil.push([t.content, jenis]);
    }
    return hasil;
  });
};

/**
 * Memeriksa sintaks kode buatan AI (PRD §8.5). JSON, JavaScript, dan
 * TypeScript diperiksa parser; Python lewat `python -m ast` jika terpasang.
 * Bahasa lain tidak bisa dipastikan, jadi "perlu-cek".
 */
export const periksaSintaks = async (
  baris: string[],
  bahasa: string,
): Promise<{ status: "lolos-parser" | "perlu-cek"; galat?: string }> => {
  const sumber = baris.join("\n");
  const b = bahasa.toLowerCase();
  if (b === "json") {
    try {
      JSON.parse(sumber);
      return { status: "lolos-parser" };
    } catch (e) {
      return { status: "perlu-cek", galat: (e as Error).message };
    }
  }
  if (["js", "javascript", "ts", "typescript", "jsx", "tsx", "mjs"].includes(b)) {
    const ts = (await import("typescript")).default;
    const jenis = b.includes("ts") ? (b.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS) : b.endsWith("x") ? ts.ScriptKind.JSX : ts.ScriptKind.JS;
    const sf = ts.createSourceFile(`kode.${b}`, sumber, ts.ScriptTarget.Latest, true, jenis);
    const diag = (sf as unknown as { parseDiagnostics: { messageText: string | { messageText: string }; start?: number }[] }).parseDiagnostics;
    if (!diag.length) return { status: "lolos-parser" };
    const d = diag[0];
    const baris1 = d.start !== undefined ? sf.getLineAndCharacterOfPosition(d.start).line + 1 : 0;
    return { status: "perlu-cek", galat: `baris ${baris1}: ${typeof d.messageText === "string" ? d.messageText : d.messageText.messageText}` };
  }
  if (["py", "python"].includes(b)) {
    const { spawnSync } = await import("node:child_process");
    for (const py of ["python3", "python"]) {
      const r = spawnSync(py, ["-c", "import ast,sys; ast.parse(sys.stdin.read())"], { input: sumber, encoding: "utf8" });
      if (r.error) continue;
      return r.status === 0 ? { status: "lolos-parser" } : { status: "perlu-cek", galat: r.stderr.trim().split("\n").pop() };
    }
  }
  return { status: "perlu-cek" };
};
