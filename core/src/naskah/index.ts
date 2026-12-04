import { z } from "zod";

/**
 * Naskah: sumber kebenaran untuk teks video (PRD §8.2). Ditulis sebagai
 * markdown (`02-naskah/naskah.md`): frontmatter, lalu bagian `## Judul` berisi
 * paragraf. Setiap kalimat diberi nomor global; scene dan transkrip merujuk
 * nomor ini.
 */
export const KalimatNaskahSchema = z.object({
  i: z.number().int().nonnegative(),
  teks: z.string().min(1),
  /** Indeks bagian tempat kalimat ini berada. */
  bagian: z.number().int().nonnegative(),
});
export type KalimatNaskah = z.infer<typeof KalimatNaskahSchema>;

export const NaskahSchema = z.object({
  versi: z.number().int().positive().default(1),
  terkunci: z.boolean().default(false),
  bagian: z.array(
    z.object({
      judul: z.string().min(1),
      kalimat_mulai: z.number().int().nonnegative(),
      kalimat_selesai: z.number().int().nonnegative(),
    }),
  ),
  kalimat: z.array(KalimatNaskahSchema).min(1),
});
export type Naskah = z.infer<typeof NaskahSchema>;

/** Singkatan yang titiknya bukan akhir kalimat. */
const SINGKATAN = new Set(["dll", "dsb", "dst", "mis", "misal", "dr", "no", "hlm", "tsb", "yth", "sdh", "bpk", "ibu", "vs", "e.g", "i.e", "etc"]);

/**
 * Memecah paragraf menjadi kalimat. Akhir kalimat = `.`, `?`, `!`, atau `…`
 * (boleh diikuti tanda kutip/kurung tutup) lalu spasi atau akhir teks.
 * Titik di dalam token (`3.5`, `node.js`, `user:1`) tidak memecah karena tidak
 * diikuti spasi; singkatan umum dikecualikan.
 */
export const pecahKalimat = (paragraf: string): string[] => {
  const token = paragraf.trim().split(/\s+/).filter(Boolean);
  const hasil: string[] = [];
  let kini: string[] = [];
  token.forEach((t, idx) => {
    kini.push(t);
    const inti = t.replace(/["'”’)\]]+$/u, "");
    const akhir = /[.?!…]$/.test(inti);
    const singkatan = /\.$/.test(inti) && SINGKATAN.has(inti.slice(0, -1).toLowerCase());
    if ((akhir && !singkatan) || idx === token.length - 1) {
      hasil.push(kini.join(" "));
      kini = [];
    }
  });
  return hasil;
};

/** Membaca frontmatter sederhana `kunci: nilai` (tanpa YAML bersarang). */
const bacaFrontmatter = (md: string) => {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {} as Record<string, string>, isi: md };
  const data: Record<string, string> = {};
  for (const baris of m[1].split(/\r?\n/)) {
    const kv = baris.match(/^([\w-]+):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].trim();
  }
  return { data, isi: md.slice(m[0].length) };
};

/**
 * Mengubah naskah.md menjadi Naskah. Teks sebelum `##` pertama masuk bagian
 * "Pembuka". Baris kosong memisahkan paragraf; komentar HTML diabaikan.
 */
export const bacaNaskah = (md: string): Naskah => {
  const { data, isi } = bacaFrontmatter(md);
  const tanpaKomentar = isi.replace(/<!--[\s\S]*?-->/g, "");
  const bagianMentah: { judul: string; teks: string[] }[] = [];
  let aktif: { judul: string; teks: string[] } | null = null;
  for (const baris of tanpaKomentar.split(/\r?\n/)) {
    const h = baris.match(/^#{1,3}\s+(.+?)\s*$/);
    if (h) {
      aktif = { judul: h[1], teks: [] };
      bagianMentah.push(aktif);
      continue;
    }
    if (!aktif) {
      if (!baris.trim()) continue;
      aktif = { judul: "Pembuka", teks: [] };
      bagianMentah.push(aktif);
    }
    aktif.teks.push(baris);
  }

  const kalimat: KalimatNaskah[] = [];
  const bagian: Naskah["bagian"] = [];
  for (const b of bagianMentah) {
    const paragraf = b.teks.join("\n").split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
    const mulai = kalimat.length;
    for (const p of paragraf) for (const k of pecahKalimat(p)) kalimat.push({ i: kalimat.length, teks: k, bagian: bagian.length });
    if (kalimat.length > mulai) bagian.push({ judul: b.judul, kalimat_mulai: mulai, kalimat_selesai: kalimat.length - 1 });
  }

  return NaskahSchema.parse({
    versi: data.versi ? Number(data.versi) : 1,
    terkunci: data.terkunci === "true",
    bagian,
    kalimat,
  });
};

/** Teks setiap kalimat, untuk perkiraanTranskrip dan penyelarasan. */
export const teksKalimat = (naskah: Naskah) => naskah.kalimat.map((k) => k.teks);
