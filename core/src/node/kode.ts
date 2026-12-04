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
    includeExplanation: true,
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
