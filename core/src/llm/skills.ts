import { z } from "zod";
import { ATURAN } from "../config/aturan";
import { RASIO, type RasioId } from "../config/rasio";
import { EKSPRESI_IDS, IKON_IDS, KARAKTER_IDS, LATAR_IDS, LOGO_IDS, TEMPLATE_IDS, type TemplateId } from "../library";
import { perkiraanTranskrip } from "../lib/waktu";
import { pecahKalimat } from "../naskah";
import {
  AlurSchema,
  ChatSchema,
  CompareSchema,
  DesainThumbnailSchema,
  DiagramSchema,
  karakterUtama,
  KetukanSchema,
  PoinSchema,
  TerminalSchema,
  type Bible,
  type DesainThumbnail,
  type Scene,
  type Transkrip,
  type VideoProps,
} from "../schema";
import { periksaVideo } from "../schema/validasi";
import { ARAHAN, bobotTemplate, GERAK, SHOT_IDS, TEMA, modeSketsa } from "../tema";
import type { Skill } from "./skill";

const jumlahKata = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Gaya bahasa bersama semua skill penulisan. */
const GAYA = `Gaya: Bahasa Indonesia percakapan lisan yang natural, santai tapi tepat, seperti engineer menjelaskan ke teman (bukan bahasa artikel/buku). Kalimat singkat, kuat, dan mudah diucapkan. Istilah teknis tetap dalam bahasa aslinya (event loop, cache, thread). Jangan mengarang fakta, angka benchmark, atau kutipan.`;

export const JENIS_HOOK = [
  { id: "auto", nama: "Auto Select", keterangan: "AI menentukan jenis hook paling sesuai" },
  { id: "curiosity", nama: "Curiosity Hook", keterangan: "Memancing rasa penasaran" },
  { id: "question", nama: "Question Hook", keterangan: "Pertanyaan menarik yang memicu berpikir" },
  { id: "problem", nama: "Problem Hook", keterangan: "Mengangkat masalah yang sering dialami audiens" },
  { id: "shocking", nama: "Shocking Hook", keterangan: "Fakta atau informasi mengejutkan" },
  { id: "storytelling", nama: "Storytelling Hook", keterangan: "Membuka dengan situasi atau cerita singkat" },
  { id: "contrarian", nama: "Contrarian Hook", keterangan: "Perspektif yang menantang asumsi umum" },
  { id: "educational", nama: "Educational Hook", keterangan: "Menjanjikan pengetahuan konkret yang didapat" },
  { id: "statistic", nama: "Statistic Hook", keterangan: "Angka atau data relevan (tanpa mengarang)" },
  { id: "challenge", nama: "Challenge Hook", keterangan: "Tantangan atau tebakan untuk audiens" },
  { id: "direct", nama: "Direct Hook", keterangan: "Langsung ke inti pembahasan dengan tajam" },
] as const;

export const JENIS_HOOK_IDS = ["auto", "curiosity", "question", "problem", "shocking", "storytelling", "contrarian", "educational", "statistic", "challenge", "direct"] as const;
export type JenisHookId = (typeof JENIS_HOOK_IDS)[number];

const PANDUAN_HOOK = `
10 Jenis Hook yang dikuasai:
1. Curiosity Hook: Memancing rasa penasaran.
2. Question Hook: Pertanyaan menarik.
3. Problem Hook: Masalah nyata audiens.
4. Shocking Hook: Fakta/informasi mengejutkan yang benar.
5. Storytelling Hook: Situasi atau cerita singkat ("Bayangkan kamu...").
6. Contrarian Hook: Perspektif yang mematahkan asumsi umum.
7. Educational Hook: Menjanjikan pengetahuan penting yang akan dipelajari.
8. Statistic Hook: Data/angka relevan (hanya jika faktual/diberikan pemilik).
9. Challenge Hook: Tantangan yang memancing pemikiran.
10. Direct Hook: Langsung ke inti pembahasan secara tajam.

Prioritaskan 5 Formula Opening (0–5 detik):
- Formula A (Curiosity + Question + Promise): contoh "Pernahkah kamu membayangkan bagaimana website war ticket menampung jutaan user bersamaan? Sini aku bedah cara kerjanya!"
- Formula B (Problem + Curiosity): contoh "Bayangkan jutaan orang mengakses website bersamaan. Kenapa ada yang tetap normal, sementara yang lain langsung down?"
- Formula C (Contrarian + Explanation): contoh "Ternyata, menangani jutaan user bukan sekadar menambah jumlah server. Ada strategi khusus di baliknya."
- Formula D (Storytelling + Problem): contoh "Bayangkan kamu merilis website tiket konser, lalu jutaan orang masuk bersamaan. Apa yang terjadi?"
- Formula E (Question + Educational Promise): contoh "Bagaimana backend menangani jutaan request tanpa overload? Mari kita bedah!"

Aturan Hook Wajib:
- Buat curiosity gap: beri info secukupnya agar penonton penasaran dan menonton sampai selesai; JANGAN beri seluruh jawaban di hook.
- DILARANG pembuka formal/klise seperti "Halo guys", "Kembali lagi di channel saya", atau perkenalan membosankan.
- DILARANG clickbait yang tidak sesuai isi; transisi dari hook ke konteks harus natural.
- Pertimbangkan topik, target audiens, platform, durasi, tujuan konten, dan gaya komunikasi.
`.trim();

// ---------- Ide ----------
export const IdeSchema = z.object({
  teks: z.string().min(1),
  durasi_detik: z.number().positive(),
  format: z.enum(["9:16", "16:9", "1:1", "4:5"]),
  penonton: z.string().default("umum"),
  jenis_hook: z.enum(JENIS_HOOK_IDS).default("auto").optional(),
  tujuan_konten: z.string().optional(),
  gaya_komunikasi: z.string().optional(),
  catatan: z.string().optional(),
});
export type Ide = z.infer<typeof IdeSchema>;

type InfoSeri = { nama: string; glosarium: string[] } | null;

const platformDariFormat = (f: Ide["format"]) => (f === "16:9" ? "YouTube (16:9)" : "TikTok / Instagram Reels / YouTube Shorts");

const blokIde = (ide: Ide, seri: InfoSeri) => {
  const hookInfo = ide.jenis_hook && ide.jenis_hook !== "auto" ? JENIS_HOOK.find((h) => h.id === ide.jenis_hook)?.nama ?? ide.jenis_hook : "Auto Select (pilih jenis hook paling sesuai)";
  return [
    `Ide: ${ide.teks}`,
    `Platform & Format: ${platformDariFormat(ide.format)} · ${ide.format} · durasi target ${ide.durasi_detik} detik · target audiens: ${ide.penonton}`,
    `Preferensi Hook: ${hookInfo}`,
    ide.tujuan_konten ? `Tujuan konten: ${ide.tujuan_konten}` : "",
    ide.gaya_komunikasi ? `Gaya komunikasi: ${ide.gaya_komunikasi}` : "",
    ide.catatan ? `Catatan pemilik:\n${ide.catatan}` : "",
    seri ? `Seri: ${seri.nama}. Istilah seri: ${seri.glosarium.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
};

/** Jumlah poin isi yang wajar untuk durasi tertentu. */
export const rentangPoin = (durasi: number): [number, number] => (durasi <= 45 ? [2, 3] : durasi <= 90 ? [3, 4] : durasi <= 180 ? [4, 6] : [5, 8]);

// ---------- Skill Alur ----------
export const AlternatifHookSchema = z.object({
  jenis: z.string().min(1),
  teks: z.string().min(3),
  alasan: z.string().optional(),
});

export const AlurVideoSchema = z.object({
  judul: z.string().min(3).max(70),
  /** Kalimat pembuka rekomendasi terbaik (0–5 detik) yang membuat penonton bertahan. */
  hook: z.string().min(3),
  /** Nama jenis hook dan formula yang dipakai pada rekomendasi utama. */
  jenis_hook_terpilih: z.string().optional(),
  /** Tiga variasi alternatif hook dengan pendekatan berbeda + alasan rekomendasi. */
  alternatif_hook: z.array(AlternatifHookSchema).default([]),
  /** Poin isi berurutan: Intro/Context -> Main Content -> Climax/Key Insight. */
  poin: z.array(z.object({ judul: z.string().min(2), inti: z.string().min(3) })).min(2),
  penutup: z.string().min(3),
  /** Hal yang perlu diverifikasi pemilik sebelum naskah ditulis. */
  perlu_dicek: z.array(z.string()).default([]),
});
export type AlurVideo = z.infer<typeof AlurVideoSchema>;

export const MAKS_KATA_HOOK_ALUR = 20;
export const MAKS_KATA_HOOK_KALIMAT = 18;

export const skillAlur: Skill<{ ide: Ide; seri: InfoSeri }, AlurVideo> = {
  id: "alur",
  versi: 2,
  suhu: 0.65,
  sistem: () =>
    `Kamu adalah expert Content Strategist, Video Scriptwriter, dan Prompt Engineer. Tugasmu menyusun alur (outline) video pendek yang memiliki opening hook kuat sejak 3–5 detik pertama agar retention tinggi sampai selesai.\n\n${PANDUAN_HOOK}\n\nStruktur Alur Wajib:\n1. HOOK (0–5 detik): Isi kolom \`hook\` dengan rekomendasi terbaik (maksimal ${MAKS_KATA_HOOK_ALUR} kata, 1–2 kalimat singkat & kuat), dan isi \`jenis_hook_terpilih\` dengan nama jenis & formulanya. Isi \`alternatif_hook\` dengan TEPAT 3 alternatif hook memakai jenis hook yang BERBEDA pendekatan (masing-masing singkat ≤ ${MAKS_KATA_HOOK_ALUR} kata, disertai \`alasan\` singkat).\n2. POIN ISI (\`poin\`, masing-masing satu gagasan untuk 1–2 scene) disusun berurutan dengan alur retensi:\n   - Poin pertama berfungsi sebagai INTRO / CONTEXT (5–15 detik): menjembatani hook menuju pembahasan utama & menjelaskan mengapa topik ini penting.\n   - Poin tengah berfungsi sebagai MAIN CONTENT: penjelasan bertahap dengan contoh konkret yang mudah dipahami.\n   - Poin terakhir berfungsi sebagai CLIMAX / KEY INSIGHT: insight utama paling menarik yang menjawab rasa penasaran dari hook.\n3. CLOSING / CTA (\`penutup\`): ringkasan singkat dan call to action relevan (ajak diskusi, komentar, atau ikuti seri).\n\n${GAYA}`,
  pengguna: ({ ide, seri }) => {
    const [a, b] = rentangPoin(ide.durasi_detik);
    const instruksiHook =
      ide.jenis_hook && ide.jenis_hook !== "auto"
        ? `User memilih jenis hook: ${JENIS_HOOK.find((h) => h.id === ide.jenis_hook)?.nama ?? ide.jenis_hook}. Gunakan jenis itu sebagai rekomendasi utama di \`hook\`, dan tetap buat 3 variasi berbeda di \`alternatif_hook\`.`
        : `Pilih jenis hook paling efektif untuk topik, audiens, dan platform di \`hook\`, dan sertakan 3 variasi berbeda di \`alternatif_hook\`.`;
    return `${blokIde(ide, seri)}\n\nBuat ${a}–${b} poin isi (poin 1 = Intro/Context, poin tengah = Main Content, poin terakhir = Climax/Key Insight). ${instruksiHook} Patuhi catatan pemilik.`;
  },
  skema: () => AlurVideoSchema,
  periksa: (h, { ide }) => {
    const [a, b] = rentangPoin(ide.durasi_detik);
    const e: string[] = [];
    if (h.poin.length < a || h.poin.length > b) e.push(`Jumlah poin ${h.poin.length}, harus ${a}–${b} untuk ${ide.durasi_detik} detik`);
    if (jumlahKata(h.hook) > MAKS_KATA_HOOK_ALUR) e.push(`Hook ${jumlahKata(h.hook)} kata, maksimal ${MAKS_KATA_HOOK_ALUR}`);
    if (/^(halo\s+(guys|teman|semua)|selamat\s+(datang|pagi|siang|malam)|kembali\s+lagi)/i.test(h.hook.trim())) {
      e.push(`Hook tidak boleh memakai sapaan klise seperti "Halo guys" atau "Selamat datang"`);
    }
    if (h.alternatif_hook.length !== 3) e.push(`alternatif_hook harus berisi tepat 3 variasi hook berbeda, sekarang ${h.alternatif_hook.length}`);
    for (const [i, alt] of h.alternatif_hook.entries()) {
      if (jumlahKata(alt.teks) > MAKS_KATA_HOOK_ALUR) e.push(`Alternatif hook ${i + 1} ${jumlahKata(alt.teks)} kata, maksimal ${MAKS_KATA_HOOK_ALUR}`);
    }
    return e;
  },
};

// ---------- Skill Naskah ----------
export const NaskahLlmSchema = z.object({
  bagian: z.array(z.object({ judul: z.string().min(1), teks: z.string().min(1) })).min(3),
  asumsi: z.array(z.string()).default([]),
  dihindari: z.array(z.string()).default([]),
  klaim_perlu_dicek: z.array(z.string()).default([]),
});
export type NaskahLlm = z.infer<typeof NaskahLlmSchema>;

/** Target jumlah kata naskah dari durasi dan kecepatan bicara. */
export const targetKata = (durasi: number, kpd: number) => Math.round(durasi * kpd * 0.92);

export const MAKS_KATA_KALIMAT = 22;

export const skillNaskah: Skill<{ ide: Ide; seri: InfoSeri; alur: AlurVideo; kpd: number }, NaskahLlm> = {
  id: "naskah",
  versi: 2,
  suhu: 0.5,
  sistem: () =>
    `Kamu expert Video Scriptwriter yang menulis naskah narasi video siap rekam. Tulis naskah mengikuti alur yang disetujui: satu bagian untuk HOOK (0–5 detik), satu bagian untuk setiap poin (urutan: INTRO / CONTEXT 5–15 detik → MAIN CONTENT → CLIMAX / KEY INSIGHT), dan satu bagian untuk CLOSING / CTA.\n\nAturan Struktur & Retensi:\n- Bagian 1 (HOOK, 0–5 detik): Buka langsung dengan hook terpilih dari alur (tanpa sapaan klise "Halo guys..."). Kalimat pembuka maksimal ${MAKS_KATA_HOOK_KALIMAT} kata, membangun curiosity gap, dan mengalir natural ke bagian berikutnya tanpa memberi semua jawaban.\n- Bagian 2 (INTRO / CONTEXT, 5–15 detik): Beri konteks topik, mengapa penting bagi audiens, dan jembatani hook ke materi utama.\n- Bagian tengah (MAIN CONTENT): Jelaskan bertahap dengan contoh konkret dan bahasa percakapan yang mudah diikuti.\n- Bagian sebelum penutup (CLIMAX / KEY INSIGHT): Beri insight paling kuat/menarik yang menjawab rasa penasaran dari hook.\n- Bagian terakhir (CLOSING / CTA): Simpulkan inti pembahasan dan tutup dengan ajakan berdiskusi, komentar, atau mengikuti konten berikutnya.\n\nAturan Teknis Penulisan:\n- Teks adalah kalimat ucapan saja: tanpa poin-poin, tanpa markdown, tanpa petunjuk adegan, tanpa emoji.\n- Setiap kalimat diakhiri titik, tanda tanya, atau tanda seru, maksimal ${MAKS_KATA_KALIMAT} kata. Tulis angka sebagai angka (3, 2026).\n${GAYA}\n\nCatat juga: asumsi yang kamu ambil, hal yang sengaja dihindari, dan klaim faktual yang sebaiknya dicek pemilik.`,
  pengguna: ({ ide, seri, alur, kpd }) =>
    `${blokIde(ide, seri)}\n\nAlur yang disetujui:\n${JSON.stringify(alur, null, 1)}\n\nPanjang naskah sekitar ${targetKata(ide.durasi_detik, kpd)} kata (kecepatan bicara ${kpd} kata per detik).`,
  skema: () => NaskahLlmSchema,
  periksa: (h, { ide, alur, kpd }) => {
    const e: string[] = [];
    const target = targetKata(ide.durasi_detik, kpd);
    const total = h.bagian.reduce((a, b) => a + jumlahKata(b.teks), 0);
    if (Math.abs(total - target) / target > 0.15) e.push(`Naskah ${total} kata, target ${target} (±15%)`);
    if (h.bagian.length !== alur.poin.length + 2) e.push(`Harus ${alur.poin.length + 2} bagian (hook, ${alur.poin.length} poin, penutup), ada ${h.bagian.length}`);
    h.bagian.forEach((b, i) => {
      if (/^\s*[-*#>]|\*\*|\[|\]/m.test(b.teks)) e.push(`Bagian ${i + 1} berisi markdown atau petunjuk; tulis kalimat ucapan saja`);
      for (const k of pecahKalimat(b.teks)) {
        if (jumlahKata(k) > MAKS_KATA_KALIMAT) e.push(`Kalimat terlalu panjang (${jumlahKata(k)} kata) di bagian ${i + 1}: "${k.slice(0, 60)}…"`);
        if (!/[.?!…]["'”’)]*$/.test(k)) e.push(`Kalimat tanpa tanda baca akhir di bagian ${i + 1}: "${k.slice(0, 60)}"`);
      }
    });
    const pertama = pecahKalimat(h.bagian[0]?.teks ?? "")[0] ?? "";
    if (jumlahKata(pertama) > MAKS_KATA_HOOK_KALIMAT) e.push(`Kalimat pembuka hook ${jumlahKata(pertama)} kata, maksimal ${MAKS_KATA_HOOK_KALIMAT}`);
    if (/^(halo\s+(guys|teman|semua)|selamat\s+(datang|pagi|siang|malam)|kembali\s+lagi)/i.test(pertama.trim())) {
      e.push(`Hook tidak boleh diawali sapaan klise seperti "Halo guys" atau "Selamat datang"`);
    }
    return e;
  },
};

/** Revisi satu bagian naskah; bagian lain tidak disentuh. */
export const skillRevisiBagian: Skill<{ bagian: NaskahLlm["bagian"]; indeks: number; instruksi: string }, { teks: string }> = {
  id: "naskah-revisi",
  versi: 2,
  suhu: 0.5,
  sistem: () =>
    `Kamu merevisi SATU bagian naskah narasi video sesuai instruksi pemilik. Pertahankan nada percakapan yang kuat, curiosity gap, dan kesinambungan dengan bagian sebelum dan sesudahnya. Jika bagian yang direvisi adalah bagian [0] (hook), hindari pembuka formal/klise dan jaga agar tetap singkat (kalimat pembuka maksimal ${MAKS_KATA_HOOK_KALIMAT} kata). Teks hanya kalimat ucapan, maksimal ${MAKS_KATA_KALIMAT} kata per kalimat, tanpa markdown. ${GAYA}`,
  pengguna: ({ bagian, indeks, instruksi }) =>
    `Naskah lengkap:\n${bagian.map((b, i) => `[${i}] ${b.judul}\n${b.teks}`).join("\n\n")}\n\nRevisi bagian [${indeks}] "${bagian[indeks].judul}".\nInstruksi: ${instruksi}`,
  skema: () => z.object({ teks: z.string().min(1) }),
  periksa: (h) => pecahKalimat(h.teks).filter((k) => jumlahKata(k) > MAKS_KATA_KALIMAT).map((k) => `Kalimat terlalu panjang: "${k.slice(0, 60)}…"`),
};

// ---------- Skill Storyboard ----------
/** Template yang butuh aset dari skill Aset. */
export const TEMPLATE_BERASET: TemplateId[] = ["list", "code", "terminal", "diagram", "compare", "chat", "alur"];

const PANDUAN_TEMPLATE: Record<TemplateId, string> = {
  title: "judul besar + subjudul, TANPA ilustrasi; hanya untuk satu momen penegasan, bukan penjelasan",
  character: "maskot berbicara dengan ekspresi; untuk hook, reaksi, peringatan, penutup",
  list: "2–5 poin pendek yang muncul saat disebut (berbasis teks; pakai hanya bila isinya memang daftar)",
  code: "potongan kode pendek dengan baris disorot",
  terminal: "perintah terminal yang diketik dan output-nya",
  diagram: "kotak dan panah: arsitektur, aliran data, komponen",
  compare: "2–3 pilihan berdampingan dengan kelebihan/kekurangan",
  chat: "percakapan aplikasi pesan (ilustrasi, bukan meniru aplikasi tertentu)",
  alur: "paket data bergerak antar 2–4 node, langkah demi langkah",
};

export type MasukanStoryboard = {
  kalimat: { i: number; teks: string; bagian: string }[];
  bible: Bible;
  rasio: RasioId;
  template_aktif: TemplateId[];
};

export const skemaStoryboard = (m: MasukanStoryboard) => {
  const tanpaMaskot = karakterUtama(m.bible) === null;
  const aktif = tanpaMaskot ? m.template_aktif.filter((t) => t !== "character") : m.template_aktif;
  const daftar = (aktif.length ? aktif : ["title"]) as [TemplateId, ...TemplateId[]];
  return z.object({
    scenes: z
      .array(
        z.object({
          id: z.string().min(1),
          peran: z.enum(["hook", "isi", "transisi", "penutup"]),
          /** Apa yang TERJADI di layar (aksi, metafora, perubahan), ditulis sebelum memilih template. */
          ide_visual: z.string().min(1),
          /** Ukuran shot: lebar = seluruh konteks, sedang = satu bagian, dekat = satu detail. */
          shot: z.enum(SHOT_IDS),
          template: z.enum(daftar),
          heading: z.string().min(1),
          subjudul: z.string().optional(),
          kalimat_mulai: z.number().int().nonnegative(),
          kalimat_selesai: z.number().int().nonnegative(),
          karakter: z.object({ id: z.enum(KARAKTER_IDS), ekspresi: z.enum(EKSPRESI_IDS) }).optional(),
          latar: z.enum(LATAR_IDS).optional(),
          /** Spesifikasi singkat untuk skill Aset (wajib untuk template beraset). */
          brief_aset: z.string().optional(),
        }),
      )
      .min(2),
  });
};
export type SceneStoryboard = z.infer<ReturnType<typeof skemaStoryboard>>["scenes"][number];

/** Batas durasi scene (ms) sebelum harus dipecah, per orientasi. */
const maksScene = (rasio: RasioId) => (RASIO[rasio].width > RASIO[rasio].height ? 14000 : 10000);

/** Blok arahan sutradara khas gaya, disisipkan ke prompt storyboard dan aset. */
export const blokArahan = (bible: Bible, daftar: TemplateId[]) => {
  const a = ARAHAN[bible.tema];
  const per = (b: string) => daftar.filter((t) => bobotTemplate(a, t) === b);
  const baris = (label: string, ts: TemplateId[]) => (ts.length ? `- ${label}: ${ts.join(", ")}` : "");
  return `GAYA "${TEMA[bible.tema].nama}". Kamu adalah ${a.sutradara}.
Cara bercerita: ${a.cara_bercerita}
Ritme & shot: ${a.ritme}
Heading: ${a.heading}
Maskot: ${a.maskot}
Aset: ${a.aset}
Bobot template di gaya ini:
${[baris("UTAMA (bahasa visual khas, harus mendominasi scene isi)", per("utama")), baris("pendukung", per("pendukung")), baris("JARANG (maksimal 1 scene)", per("jarang"))].filter(Boolean).join("\n")}
Hindari di gaya ini: ${a.hindari.join("; ")}.
Contoh potongan storyboard yang baik untuk gaya ini:
${a.contoh}`;
};

/** Ambang porsi template utama di antara scene isi; hanya diperiksa untuk video dengan cukup scene. */
const MIN_PORSI_UTAMA = 0.4;
const MIN_SCENE_CEK_GAYA = 6;

/** Heading generik yang menandakan slide, bukan cerita. */
/** Kata umum yang tidak dihitung saat mencocokkan ide visual dengan naskah. */
const KATA_UMUM = new Set(
  "yang dengan untuk karena adalah tidak bukan juga akan sudah bisa atau dari pada kalau jadi lalu agar supaya seperti sangat lebih kita kamu mereka saya aku dia ini itu ada punya bikin kenapa bagaimana gimana semua setiap sering banyak cuma hanya masih tetap sama harus ketika saat terus sekarang nanti biar dalam atas bawah antara tentang hal cara orang buat kayak memang justru begitu begini makin paling satu dua tiga".split(" "),
);

/** Kata isi (≥4 huruf, bukan kata umum) dalam teks, huruf kecil. */
const kataIsi = (teks: string) =>
  teks
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((k) => k.length >= 4 && !KATA_UMUM.has(k));

/** True jika ide visual menyebut setidaknya satu kata isi naskah (cocok awalan 5 huruf, untuk imbuhan -nya/-mu/-kan). */
export const ideSesuaiNaskah = (ide: string, naskah: string) => {
  const akar = (k: string) => k.slice(0, 5);
  const dariNaskah = new Set(kataIsi(naskah).map(akar));
  if (dariNaskah.size === 0) return true;
  return kataIsi(ide).some((k) => dariNaskah.has(akar(k)));
};

/** Panjang maksimal kanvas diagram bersambung (scene). */
const MAKS_DIAGRAM_BERSAMBUNG = 5;

/** Porsi maksimal scene list (template berbasis teks). */
const MAKS_PORSI_LIST = 0.25;

const HEADING_KLISE = /^(kesimpulan|penutup|pendahuluan|intro|ringkasan|poin penting|kenapa ini penting|mari kita bahas)$/i;

const daftarTemplate = (m: MasukanStoryboard) => {
  const maskot = karakterUtama(m.bible);
  const aktif = maskot ? m.template_aktif : m.template_aktif.filter((t) => t !== "character");
  return aktif.length ? aktif : (["title"] as TemplateId[]);
};

export const skillStoryboard: Skill<MasukanStoryboard, { scenes: SceneStoryboard[] }> = {
  id: "storyboard",
  versi: 4,
  suhu: 0.6,
  sistem: (m) => {
    const maskot = karakterUtama(m.bible);
    const sketsa = modeSketsa(TEMA[m.bible.tema]);
    const daftar = daftarTemplate(m);
    const a = ARAHAN[m.bible.tema];
    return `Kamu sutradara video animasi 2D. Pecah naskah bernomor menjadi scene dengan GAYA yang khas, bukan deretan slide.

${blokArahan(m.bible, daftar)}

PRINSIP ILUSTRASI (paling penting):
- Video ini adalah ILUSTRASI dari naskah. Setiap scene menggambarkan isi kalimatnya: benda, tokoh, tempat, proses, dan aksi yang disebut di naskah harus tampak di layar sebagai gambar (ikon, node, maskot beraksi, alur yang bergerak), bukan sebagai teks.
- Video bisa diputar TANPA suara dan TANPA caption. Penonton harus tetap memahami inti setiap scene hanya dari gambarnya. Heading hanya label pendamping, bukan pengganti ilustrasi.
- Template berbasis teks (title, list) dipakai seminimal mungkin: title maksimal 1 scene per video, list hanya bila isinya benar-benar daftar.
- ide_visual dan brief_aset memakai kata kunci yang sama dengan naskah (nama benda/konsep yang diucapkan), supaya gambar jelas sesuai naskah.

Cara kerja per scene (urutan field penting):
1. ide_visual dulu: tulis apa yang TERJADI di layar dalam 1–2 kalimat konkret (aksi, perubahan, metafora, apa yang muncul/dicoret/dilingkari). Bukan ringkasan topik. Gunakan elemen, nama, dan metafora yang sama dengan scene sebelumnya bila cerita masih membahas hal yang sama.
2. shot: lebar (seluruh konteks), sedang (satu bagian), atau dekat (satu detail).
3. Baru pilih template yang paling bisa mewujudkan ide_visual itu.

Aturan:
- Setiap scene mencakup rentang kalimat berurutan (kalimat_mulai..kalimat_selesai, inklusif). Semua kalimat tercakup tepat sekali, tanpa celah atau tumpang tindih, dimulai dari 0.
- Scene pertama berperan "hook", scene terakhir "penutup".
- Satu scene sekitar 2–${maksScene(m.rasio) / 1000} detik ucapan; kalimat panjang boleh satu scene sendiri.
- Heading maksimal ${ATURAN.scene.heading_maks_kata} kata, mengikuti gaya heading di atas, bukan salinan narasi, bukan judul slide generik ("Kesimpulan", "Poin Penting"), dan tidak ada dua heading yang sama.
- Variasi datang dari RITME, bukan dari mengganti template: template yang sama boleh dipakai beberapa scene berturut-turut bila ceritanya bersambung (misalnya diagram yang sama tumbuh), tetapi jangan tiga scene berturut-turut dengan shot yang sama.
- Template utama gaya ini harus jadi tulang punggung; template JARANG maksimal satu scene.
- Template yang butuh aset (${TEMPLATE_BERASET.filter((t) => daftar.includes(t)).join(", ")}) wajib punya brief_aset: apa yang ditampilkan, cukup jelas untuk dibuat orang lain, sesuai panduan aset gaya ini.
${maskot ? `- Template character memakai karakter "${maskot}". Di ide_visual, maskot harus MELAKUKAN sesuatu (memegang benda, menunjuk, bereaksi pada hal yang terlihat), bukan hanya berdiri berbicara. Maksimal ${Math.round(a.maks_porsi_karakter * 100)}% scene memakai character, dan ekspresinya tidak sama dua kali berturut-turut.` : "- Video ini TANPA maskot: jangan memakai karakter/maskot; sampaikan seluruh cerita lewat template lain."}
${GERAK[m.bible.tema].kanvas ? `- KANVAS BERSAMBUNG: gaya ini merender scene diagram berturut-turut sebagai SATU gambar yang tumbuh, bukan slide baru; kamera bergeser dan zoom ke bagian yang dibahas. Selama cerita membahas sistem yang sama, pakai diagram berturut-turut (sampai ${MAKS_DIAGRAM_BERSAMBUNG} scene) dengan nama komponen yang sama, dan setiap scene menambah 1–3 komponen atau menyorot/mencoret yang lama. Shot mengatur kamera di kanvas: lebar = seluruh gambar sejauh ini, sedang = komponen scene ini, dekat = komponen yang baru ditambahkan.` : ""}
- Kamera otomatis mendekat ke elemen yang disorot, dilingkari, atau dicoret. Tulis di brief_aset elemen mana yang perlu ditunjuk saat kalimatnya diucapkan.
${sketsa ? "- Gaya papan/sketsa: tulis di brief_aset elemen mana yang dilingkari (insight/solusi) atau dicoret (masalah/gagal) sesuai cerita." : ""}

Template yang tersedia:
${daftar.map((t) => `- ${t} [${bobotTemplate(a, t)}]: ${PANDUAN_TEMPLATE[t]}`).join("\n")}`;
  },
  pengguna: (m) =>
    `Rasio ${m.rasio}. Naskah bernomor:\n${m.kalimat.map((k) => `[${k.i}] (${k.bagian}) ${k.teks}`).join("\n")}\n\nBuat id scene s01, s02, dan seterusnya.`,
  skema: skemaStoryboard,
  periksa: (h, m) => {
    const e: string[] = [];
    const sc = h.scenes;
    const terakhir = m.kalimat.length - 1;
    const gaya = ARAHAN[m.bible.tema];
    if (sc[0].kalimat_mulai !== 0) e.push("Scene pertama harus mulai di kalimat 0");
    if (sc[sc.length - 1].kalimat_selesai !== terakhir) e.push(`Scene terakhir harus berakhir di kalimat ${terakhir}`);
    if (sc[0].peran !== "hook") e.push("Scene pertama harus berperan hook");
    if (sc[sc.length - 1].peran !== "penutup") e.push("Scene terakhir harus berperan penutup");
    const waktu = perkiraanTranskrip(m.kalimat.map((k) => k.teks), m.bible.kecepatan_bicara_kpd);
    sc.forEach((s, i) => {
      if (s.kalimat_selesai < s.kalimat_mulai || s.kalimat_selesai > terakhir) e.push(`${s.id}: rentang kalimat tidak valid`);
      if (i > 0 && s.kalimat_mulai !== sc[i - 1].kalimat_selesai + 1) e.push(`${s.id}: harus mulai di kalimat ${sc[i - 1].kalimat_selesai + 1} (tanpa celah/tumpang tindih)`);
      if (jumlahKata(s.heading) > ATURAN.scene.heading_maks_kata) e.push(`${s.id}: heading ${jumlahKata(s.heading)} kata, maksimal ${ATURAN.scene.heading_maks_kata}`);
      if (HEADING_KLISE.test(s.heading.trim())) e.push(`${s.id}: heading "${s.heading}" terlalu generik seperti judul slide; tulis sesuai gaya heading`);
      if (jumlahKata(s.ide_visual) < 6) e.push(`${s.id}: ide_visual terlalu singkat; tulis apa yang terjadi di layar (aksi/perubahan/metafora)`);
      if (TEMPLATE_BERASET.includes(s.template) && !s.brief_aset) e.push(`${s.id}: template ${s.template} butuh brief_aset`);
      if (s.kalimat_selesai >= s.kalimat_mulai && s.kalimat_selesai <= terakhir) {
        const a = waktu.kata[waktu.kalimat[s.kalimat_mulai].kata_mulai].mulai_ms;
        const b = waktu.kata[waktu.kalimat[s.kalimat_selesai].kata_selesai].selesai_ms;
        if (b - a > maksScene(m.rasio) && s.kalimat_selesai > s.kalimat_mulai) e.push(`${s.id}: sekitar ${((b - a) / 1000).toFixed(1)} detik, pecah jadi beberapa scene (maks ${maksScene(m.rasio) / 1000} detik)`);
      }
    });

    // Ilustrasi harus sesuai naskah: ide visual menyebut isi kalimatnya.
    for (const s of sc) {
      if (s.kalimat_selesai < s.kalimat_mulai || s.kalimat_selesai > terakhir) continue;
      const naskah = m.kalimat.slice(s.kalimat_mulai, s.kalimat_selesai + 1).map((k) => k.teks).join(" ");
      if (!ideSesuaiNaskah(`${s.ide_visual} ${s.brief_aset ?? ""}`, naskah))
        e.push(`${s.id}: ide_visual tidak menggambarkan isi naskahnya; tampilkan benda/konsep yang diucapkan di kalimat ${s.kalimat_mulai}–${s.kalimat_selesai}`);
    }

    // Template berbasis teks dibatasi: video harus bisa dipahami tanpa suara dan caption.
    const jumlahTitle = sc.filter((s) => s.template === "title").length;
    if (jumlahTitle > 1) e.push(`Template title dipakai ${jumlahTitle} kali; maksimal 1. Ganti dengan template yang mengilustrasikan isi naskah`);
    const jumlahList = sc.filter((s) => s.template === "list").length;
    const maksList = Math.max(1, Math.floor(sc.length * MAKS_PORSI_LIST));
    if (jumlahList > maksList) e.push(`Template list dipakai ${jumlahList} kali; maksimal ${maksList}. Ilustrasikan isinya dengan diagram, alur, compare, atau maskot`);

    // Heading kembar.
    const headingSama = sc.filter((s, i) => sc.findIndex((x) => x.heading.trim().toLowerCase() === s.heading.trim().toLowerCase()) !== i);
    for (const s of headingSama) e.push(`${s.id}: heading "${s.heading}" sudah dipakai scene lain`);

    // Ritme shot: tidak tiga kali sama berturut-turut.
    for (let i = 2; i < sc.length; i++) if (sc[i].shot === sc[i - 1].shot && sc[i].shot === sc[i - 2].shot) e.push(`${sc[i].id}: tiga scene berturut-turut dengan shot "${sc[i].shot}"; variasikan ukuran shot`);

    // Template sama boleh bersambung, tapi jangan empat kali; diagram di gaya kanvas boleh lebih panjang karena dirender sebagai satu gambar yang tumbuh.
    let beruntun = 1;
    for (let i = 1; i < sc.length; i++) {
      beruntun = sc[i].template === sc[i - 1].template ? beruntun + 1 : 1;
      const batas = sc[i].template === "diagram" && GERAK[m.bible.tema].kanvas ? MAKS_DIAGRAM_BERSAMBUNG : 3;
      if (beruntun === batas + 1) e.push(`${sc[i].id}: ${batas + 1} scene berturut-turut memakai template ${sc[i].template}`);
    }

    // Aturan porsi gaya hanya untuk video dengan cukup scene; video sangat pendek terlalu sedikit untuk ritme.
    const cekPorsi = sc.length >= MIN_SCENE_CEK_GAYA;

    // Template jarang maksimal satu kali.
    const hitung = new Map<TemplateId, number>();
    for (const s of sc) hitung.set(s.template, (hitung.get(s.template) ?? 0) + 1);
    if (cekPorsi) for (const [t, n] of hitung) if (bobotTemplate(gaya, t) === "jarang" && n > 1) e.push(`Template ${t} jarang dipakai di gaya ini (maksimal 1 scene), dipakai ${n} kali`);

    // Porsi maskot.
    const karakter = sc.filter((s) => s.template === "character");
    const maksKarakter = Math.max(1, Math.floor(sc.length * gaya.maks_porsi_karakter));
    if (cekPorsi && karakter.length > maksKarakter) e.push(`Terlalu banyak scene character (${karakter.length}); di gaya ini maksimal ${maksKarakter}. Ganti dengan template yang menunjukkan isinya`);
    for (let i = 1; i < karakter.length; i++) {
      const [x, y] = [karakter[i - 1], karakter[i]];
      if (x.karakter && y.karakter && x.karakter.ekspresi === y.karakter.ekspresi) e.push(`${y.id}: ekspresi maskot sama dengan kemunculan sebelumnya (${x.id}); ubah ekspresi mengikuti emosi cerita`);
    }

    // Template utama harus jadi tulang punggung scene isi.
    const isi = sc.filter((s) => s.peran === "isi");
    const daftar = daftarTemplate(m);
    const utama = daftar.filter((t) => bobotTemplate(gaya, t) === "utama");
    if (cekPorsi && utama.length && isi.length) {
      const porsi = isi.filter((s) => utama.includes(s.template)).length / isi.length;
      if (porsi < MIN_PORSI_UTAMA) e.push(`Hanya ${Math.round(porsi * 100)}% scene isi memakai template utama gaya ini (${utama.join(", ")}); minimal ${MIN_PORSI_UTAMA * 100}%`);
    }
    return e;
  },
};

// ---------- Skill Aset ----------
export type MasukanAset = {
  scene: Scene & { brief_aset?: string; ide_visual?: string; shot?: string };
  /**
   * Kanvas diagram yang sudah tergambar oleh scene diagram sebelumnya (gaya
   * kanvas saja). Diagram scene ini melanjutkannya.
   */
  kanvas?: { node: { id: string; label: string }[]; edge: { dari: string; ke: string }[] };
  /** Props video lengkap (scene lain sudah ada) untuk validasi aturan. */
  props: VideoProps;
  /** Seluruh teks naskah, untuk aturan angka di Compare. */
};

/** Skema keluaran Skill Aset per template. */
export const skemaAset = (template: TemplateId) => {
  const ketukan = z.array(KetukanSchema).default([]);
  switch (template) {
    case "list":
      return z.object({ poin: z.array(PoinSchema).min(ATURAN.list.min_poin).max(ATURAN.list.maks_poin), ketukan });
    case "code":
      return z.object({ kode: z.object({ bahasa: z.string().min(1), baris: z.array(z.string()).min(1) }), ketukan });
    case "terminal":
      return z.object({ terminal: TerminalSchema.omit({ status_cek: true }), ketukan });
    case "diagram":
      return z.object({ diagram: DiagramSchema.omit({ status_cek: true }), ketukan });
    case "compare":
      return z.object({ compare: CompareSchema.omit({ status_cek: true }), ketukan });
    case "chat":
      return z.object({ chat: ChatSchema });
    case "alur":
      return z.object({ alur: AlurSchema });
    default:
      return z.object({ ketukan });
  }
};
export type HasilAset = Record<string, unknown> & { ketukan?: Scene["ketukan"] };

const PANDUAN_ASET: Partial<Record<TemplateId, string>> = {
  list: "poin: 2–5 poin, masing-masing maksimal 8 kata; pada_kata = nomor kata saat poin itu disebut. ketukan boleh memakai target \"1\", \"2\", … untuk aksi sorot/lingkari/coret.",
  code: "kode: bahasa (js, ts, python, json, bash, sql, go, …) dan baris kode yang benar dan bisa dijalankan. ketukan sorot dengan target nomor baris (\"1\", \"2\", …) pada kata yang membahas baris itu.",
  terminal: "terminal: prompt \"$\" dan baris perintah/output yang realistis. Perintah boleh punya pada_kata (mulai diketik saat kata itu). Jangan perintah berbahaya.",
  diagram: "diagram: node (id pendek, label maksimal 3 kata, gambar ikon/logo opsional, catatan opsional 1–2 kata untuk anotasi pinggir papan) dan edge (dari, ke, label opsional). ketukan munculkan (target id node atau \"dari->ke\"), plus sorot, lingkari, atau coret pada kata yang membahasnya.",
  compare: "compare: 2–3 sisi (id, judul pendek, nada baik/buruk/netral, batang 0..1 opsional tanpa angka, maksimal 3 poin pendek). Angka hanya boleh jika ada di naskah. ketukan munculkan, plus lingkari/coret dengan target id sisi.",
  chat: "chat: judul (nama kontak), pesan kiri/kanan maksimal 80 karakter dengan pada_kata; dibaca_pada_kata opsional untuk pesan kanan.",
  alur: "alur: 2–4 node dengan gambar wajib (ikon atau logo), langkah berurutan (dari, ke opsional, label maksimal 3 kata, ikon opsional, pada_kata).",
};

/** Kata dalam rentang scene, diberi nomor global untuk pada_kata. */
const kataBernomor = (scene: Scene, t: Transkrip) => {
  const a = t.kalimat[scene.kalimat_mulai].kata_mulai;
  const b = t.kalimat[scene.kalimat_selesai].kata_selesai;
  return { a, b, teks: t.kata.slice(a, b + 1).map((k) => `[${k.i}]${k.teks}`).join(" ") };
};

export const skillAset: Skill<MasukanAset, HasilAset> = {
  id: "aset",
  versi: 4,
  suhu: 0.3,
  sistem: ({ scene, props }) => {
    const batas = RASIO[props.rasio].aset;
    const sketsa = modeSketsa(TEMA[props.bible.tema]);
    const gaya = ARAHAN[props.bible.tema];
    return `Kamu membuat data aset untuk satu scene video animasi 2D (template "${scene.template}"). Isinya harus akurat secara teknis, sesuai narasi scene, dan mewujudkan ide visual dari sutradara. Ketukan dan pada_kata merujuk nomor kata di dalam kurung siku dan harus berada dalam rentang kata scene, berurutan sesuai narasi.

Scene ini adalah ILUSTRASI naskah dan harus bisa dipahami tanpa suara dan caption: setiap node diagram, node alur, dan sisi compare diberi gambar (ikon yang paling mendekati benda/konsep yang disebut naskah). Label memakai kata dari naskah.

Gaya "${TEMA[props.bible.tema].nama}" (${gaya.sutradara}). Panduan aset gaya ini: ${gaya.aset} Label dan teks di aset mengikuti nada gaya ini, bukan bahasa slide presentasi. Hindari: ${gaya.hindari.join("; ")}.

${PANDUAN_ASET[scene.template] ?? ""}
Kamera mendekat ke target ketukan sorot/lingkari/coret saat kata itu diucapkan, jadi taruh ketukan itu tepat pada kata yang membahas elemennya (1–3 per scene), bukan di awal scene.
${sketsa ? "Tema bergaya PAPAN TULIS/SKETSA: manfaatkan ketukan \"coret\" pada elemen yang gagal/keliru di cerita, \"lingkari\" pada solusi/insight kunci, dan `catatan` 1–2 kata pada node diagram bila membantu." : ""}

Batas untuk rasio ${props.rasio}: kode maksimal ${batas.kode_baris} baris dan ${batas.kode_karakter} karakter per baris; terminal maksimal ${batas.terminal_baris} baris; diagram maksimal ${batas.diagram_node} node.
Ikon yang tersedia: ${IKON_IDS.join(", ")}. Logo merek (hanya jika topiknya memang produk itu): ${LOGO_IDS.join(", ")}.`;
  },
  pengguna: ({ scene, props, kanvas }) => {
    const k = kataBernomor(scene, props.transkrip);
    const lanjut =
      kanvas && scene.template === "diagram"
        ? `\n\nKANVAS YANG SUDAH TERGAMBAR (scene diagram sebelumnya; scene ini MELANJUTKAN gambar yang sama, bukan menggambar ulang):\nnode: ${kanvas.node.map((n) => `${n.id} "${n.label}"`).join(", ")}\nedge: ${kanvas.edge.map((e) => `${e.dari}->${e.ke}`).join(", ") || "-"}\nSertakan node lama yang dibahas atau disambung scene ini dengan id yang PERSIS sama (minimal satu sebagai jangkar), lalu tambahkan 1–3 node baru. Ketukan munculkan hanya untuk node/edge baru; node lama sudah terlihat.`
        : "";
    return `Scene ${scene.id} · heading "${scene.heading}"${scene.shot ? ` · shot ${scene.shot}` : ""}\nIde visual: ${scene.ide_visual ?? "-"}\nBrief: ${scene.brief_aset ?? "-"}\nNarasi scene (kata ${k.a}–${k.b}):\n${k.teks}${lanjut}`;
  },
  skema: ({ scene }) => skemaAset(scene.template) as unknown as z.ZodType<HasilAset>,
  periksa: (h, { scene, props, kanvas }) => {
    // Pasang hasil ke scene, lalu jalankan semua aturan PRD dan ambil yang menyangkut scene ini.
    const baru = { ...scene, ...h, ketukan: h.ketukan ?? scene.ketukan } as Scene;
    const tambahan: string[] = [];
    if (kanvas && baru.diagram) {
      const lama = new Set(kanvas.node.map((n) => n.id));
      if (!baru.diagram.node.some((n) => lama.has(n.id)))
        tambahan.push(`[kanvas] Diagram ini harus melanjutkan kanvas sebelumnya: sertakan minimal satu node lama dengan id yang sama (${[...lama].join(", ")})`);
    }
    // Ilustrasi: sebagian besar node/sisi wajib bergambar (alur sudah wajib lewat skema).
    const tanpaGambar = (xs: { gambar?: unknown }[]) => xs.filter((x) => !x.gambar).length;
    if (baru.diagram && tanpaGambar(baru.diagram.node) > Math.floor(baru.diagram.node.length / 2))
      tambahan.push(`[ilustrasi] ${tanpaGambar(baru.diagram.node)} dari ${baru.diagram.node.length} node diagram tanpa gambar; beri ikon yang menggambarkan isinya`);
    if (baru.compare && tanpaGambar(baru.compare.sisi) > 0) tambahan.push(`[ilustrasi] Setiap sisi compare perlu gambar (ikon) yang menggambarkan pilihannya`);
    if (baru.diagram) {
      // Graf harus terhubung (abaikan arah): node yatim membingungkan penonton.
      const tetangga = new Map(baru.diagram.node.map((n) => [n.id, new Set<string>()]));
      for (const e of baru.diagram.edge) {
        tetangga.get(e.dari)?.add(e.ke);
        tetangga.get(e.ke)?.add(e.dari);
      }
      const awal = baru.diagram.node[0]?.id;
      const dikunjungi = new Set<string>(awal ? [awal] : []);
      const antre = awal ? [awal] : [];
      while (antre.length) for (const t of tetangga.get(antre.shift()!) ?? []) if (!dikunjungi.has(t)) dikunjungi.add(t), antre.push(t);
      const yatim = baru.diagram.node.filter((n) => !dikunjungi.has(n.id)).map((n) => n.id);
      if (yatim.length) tambahan.push(`[8.5-diagram] Node tidak terhubung: ${yatim.join(", ")}`);
    }
    const uji = { ...props, scenes: props.scenes.map((s) => (s.id === scene.id ? baru : s)) };
    return periksaVideo(uji, RASIO[props.rasio].fps)
      .filter((r) => r.jenis === "kaku" && r.artefak === scene.id)
      .map((r) => `[${r.aturan}] ${r.pesan}`)
      .concat(tambahan);
  },
};

// ---------- Skill Metadata (P1) ----------
export type MasukanMetadata = {
  ide: Ide;
  seri: InfoSeri;
  /** Judul kerja dari alur. */
  judul_kerja: string;
  /** Bagian naskah berurutan; satu bagian = satu chapter. */
  bagian: { judul: string; teks: string }[];
};

const M = ATURAN.metadata;

export const skemaMetadata = (m: MasukanMetadata) =>
  z.object({
    judul: z.string().min(10).max(100),
    /** Deskripsi tanpa timestamp chapter (ditambahkan kode). */
    deskripsi: z.string().min(50).max(M.deskripsi_maks),
    /** Judul chapter, satu per bagian naskah, berurutan. */
    chapter: z.array(z.string().min(2)).length(m.bagian.length),
    tag: z.array(z.string().min(2)).min(M.tag_min).max(M.tag_maks),
    tagar: z.array(z.string()).max(M.tagar_maks).default([]),
  });
export type HasilMetadata = z.infer<ReturnType<typeof skemaMetadata>>;

export const skillMetadata: Skill<MasukanMetadata, HasilMetadata> = {
  id: "metadata",
  versi: 1,
  suhu: 0.6,
  sistem: () =>
    `Kamu menyiapkan metadata unggah (YouTube, TikTok, Reels) untuk video edukasi pendek dari naskahnya yang sudah final. Judul jujur dan spesifik, memancing rasa ingin tahu tanpa clickbait, maksimal ${M.judul_maks} karakter. Deskripsi 2–3 paragraf pendek: apa yang dipelajari penonton, lalu ringkasan isi; tanpa timestamp, tanpa tagar, tanpa link, tanpa emoji berlebihan. Judul chapter singkat (maksimal ${M.judul_chapter_maks} karakter), satu per bagian naskah, berurutan. Tag berupa kata kunci pencarian tanpa tanda #, campuran istilah teknis dan bahasa sehari-hari. Tagar 0–${M.tagar_maks}, diawali #, tanpa spasi. Semua isi harus didukung naskah: jangan menambah klaim, angka, atau janji yang tidak ada di naskah. ${GAYA}`,
  pengguna: ({ ide, seri, judul_kerja, bagian }) =>
    `${blokIde(ide, seri)}\nJudul kerja: ${judul_kerja}\n\nNaskah final per bagian:\n${bagian.map((b, i) => `[${i + 1}] ${b.judul}\n${b.teks}`).join("\n\n")}\n\nBuat tepat ${bagian.length} judul chapter.`,
  skema: skemaMetadata,
  periksa: (h) => {
    const e: string[] = [];
    if (h.judul.length > M.judul_maks) e.push(`Judul ${h.judul.length} karakter, maksimal ${M.judul_maks}`);
    h.chapter.forEach((c, i) => c.length > M.judul_chapter_maks && e.push(`Judul chapter ${i + 1} ${c.length} karakter, maksimal ${M.judul_chapter_maks}`));
    if (/\b\d{1,2}:\d{2}\b/.test(h.deskripsi)) e.push("Deskripsi berisi timestamp; chapter ditambahkan otomatis, hapus timestamp");
    if (/(^|\s)#\w/.test(h.deskripsi)) e.push("Deskripsi berisi tagar; taruh tagar di field tagar");
    const tagBersih = h.tag.map((t) => t.trim().toLowerCase());
    if (h.tag.some((t) => t.includes("#"))) e.push("Tag tidak boleh memakai #");
    if (new Set(tagBersih).size !== tagBersih.length) e.push("Ada tag ganda");
    const total = h.tag.join(",").length;
    if (total > M.tag_total_maks) e.push(`Total tag ${total} karakter, maksimal ${M.tag_total_maks}`);
    h.tagar.forEach((t) => !/^#[\p{L}\p{N}_]+$/u.test(t) && e.push(`Tagar "${t}" harus diawali # tanpa spasi`));
    return e;
  },
};

// ---------- Skill Thumbnail (desain sampul) ----------
export type MasukanThumbnail = {
  ide: Ide;
  seri: InfoSeri;
  /** Judul unggah (dari metadata) atau judul kerja. */
  judul: string;
  bible: Bible;
  /** Naskah final, satu kalimat per baris; kalimat awal adalah hook. */
  naskah: string[];
  /** Scene yang bisa dibekukan sebagai visual. */
  scenes: { id: string; template: TemplateId; heading: string; ide_visual?: string }[];
};

const T = ATURAN.thumbnail;
/** Template yang bisa dipakai sebagai visual thumbnail (bukan teks). */
const TEMPLATE_VISUAL_SAMPUL: TemplateId[] = ["diagram", "compare", "alur", "character", "code", "terminal", "chat"];
const normalTeks = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export const skemaThumbnail = () => z.object({ varian: z.array(DesainThumbnailSchema).length(T.jumlah_varian) });

export const skillThumbnail: Skill<MasukanThumbnail, { varian: DesainThumbnail[] }> = {
  id: "thumbnail",
  versi: 1,
  suhu: 0.8,
  sistem: (m) => {
    const maskot = karakterUtama(m.bible);
    const gaya = ARAHAN[m.bible.tema];
    return `Kamu desainer thumbnail video edukasi. Buat ${T.jumlah_varian} varian desain thumbnail yang BERBEDA sudut pandangnya untuk satu video. Thumbnail dilihat sebagai kartu kecil di layar ponsel, jadi:
- teks maksimal ${T.teks_maks_kata} kata dan ${T.teks_maks_karakter} karakter; satu gagasan, bisa terbaca dalam sekejap.
- teks MELENGKAPI judul video (judul tampil di bawah thumbnail), bukan mengulang judul. Bangun rasa penasaran dari isi naskah: angka yang mengejutkan, masalah yang dirasakan penonton, atau kontras. Jujur: tidak menjanjikan hal yang tidak ada di naskah, tidak clickbait.
- sorot: satu kata/frasa persis dari teks yang paling penting (diberi warna aksen).
- label opsional: pita kecil maksimal ${T.label_maks_karakter} karakter (topik/seri), boleh kosong.
- satu fokus visual yang langsung terhubung dengan teks:
  ${maskot ? `· maskot: maskot "${maskot}" dengan ekspresi kuat (kaget, bingung, senang, ...), opsional memegang/bereaksi pada satu ikon benda.
  ` : ""}· ikon: 1–3 ikon besar; relasi tunggal (satu benda), alur (A → B → C), atau lawan (A vs B).
  · scene: membekukan satu scene video (diagram/compare/alur/...) sebagai gambar; pakai id scene dari daftar.
- tata: teks-kiri atau teks-kanan (visual di sisi lain).
- ide: satu kalimat alasan desain untuk pemilik.
Variasikan jenis visual antar varian${maskot ? "" : " (video ini TANPA maskot: jangan memakai jenis maskot)"}.

Gaya "${TEMA[m.bible.tema].nama}" (${gaya.sutradara}). Nada teks mengikuti gaya heading-nya: ${gaya.heading} Hindari: ${gaya.hindari.join("; ")}.
Ikon yang tersedia: ${IKON_IDS.join(", ")}. Ekspresi maskot: ${EKSPRESI_IDS.join(", ")}.`;
  },
  pengguna: (m) =>
    `${blokIde(m.ide, m.seri)}\nJudul video: ${m.judul}\n\nNaskah:\n${m.naskah.join("\n")}\n\nScene yang bisa dipakai sebagai visual:\n${m.scenes
      .filter((s) => TEMPLATE_VISUAL_SAMPUL.includes(s.template))
      .map((s) => `- ${s.id} · ${s.template} · "${s.heading}"${s.ide_visual ? ` · ${s.ide_visual}` : ""}`)
      .join("\n") || "(tidak ada)"}`,
  skema: skemaThumbnail,
  periksa: (h, m) => {
    const e: string[] = [];
    const maskot = karakterUtama(m.bible);
    h.varian.forEach((v, i) => {
      const n = `Varian ${i + 1}`;
      const kata = v.teks.trim().split(/\s+/);
      if (kata.length > T.teks_maks_kata) e.push(`${n}: teks ${kata.length} kata, maksimal ${T.teks_maks_kata}`);
      if (v.teks.length > T.teks_maks_karakter) e.push(`${n}: teks ${v.teks.length} karakter, maksimal ${T.teks_maks_karakter}`);
      if (v.sorot && !normalTeks(v.teks).includes(normalTeks(v.sorot))) e.push(`${n}: sorot "${v.sorot}" harus bagian dari teks`);
      if (v.label && v.label.length > T.label_maks_karakter) e.push(`${n}: label maksimal ${T.label_maks_karakter} karakter`);
      if (normalTeks(v.teks) === normalTeks(m.judul)) e.push(`${n}: teks sama dengan judul video; tulis sudut lain yang melengkapinya`);
      if (v.visual.jenis === "maskot" && !maskot) e.push(`${n}: video ini tanpa maskot; pakai ikon atau scene`);
      if (v.visual.jenis === "scene") {
        const sc = m.scenes.find((s) => s.id === (v.visual as { scene: string }).scene);
        if (!sc) e.push(`${n}: scene "${v.visual.scene}" tidak ada`);
        else if (!TEMPLATE_VISUAL_SAMPUL.includes(sc.template)) e.push(`${n}: scene ${sc.id} berbasis teks (${sc.template}); pilih scene bergambar`);
      }
    });
    if (new Set(h.varian.map((v) => normalTeks(v.teks))).size < h.varian.length) e.push("Teks antar varian harus berbeda");
    if (new Set(h.varian.map((v) => v.visual.jenis)).size < 2) e.push("Pakai minimal dua jenis visual berbeda di antara varian");
    return e;
  },
};

export { TEMPLATE_IDS };
