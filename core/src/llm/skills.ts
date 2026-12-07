import { z } from "zod";
import { ATURAN } from "../config/aturan";
import { RASIO, type RasioId } from "../config/rasio";
import { AKTOR, IKON_IDS, LATAR_IDS, LOGO_IDS, SLOT_ADEGAN, IKON_GELEMBUNG, TEKS_ADEGAN, TEMPLATE_BERASET, TEMPLATE_IDS, TEMPLATE_TEKS, TEMPLATE_VISUAL, type TemplateId } from "../library";
import { perkiraanTranskrip } from "../lib/waktu";
import { pecahKalimat } from "../naskah";
import {
  AdeganSchema,
  AlurSchema,
  AntarmukaSchema,
  ChatSchema,
  CompareSchema,
  DesainThumbnailSchema,
  DiagramSchema,
  DokumenSchema,
  GrafikSchema,
  KetukanSchema,
  LinimasaSchema,
  MediaSchema,
  PoinSchema,
  TerminalSchema,
  type Bible,
  type DesainThumbnail,
  type Scene,
  type Transkrip,
  type VideoProps,
} from "../schema";
import { periksaVideo } from "../schema/validasi";
import { ARAHAN, bobotTemplate, EFEK_KAMERA_IDS, GERAK, SHOT_IDS, TEMA, TRANSISI_IDS, modeSketsa } from "../tema";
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

/** Istilah teknis dari pengaturan bawaan, supaya ejaannya konsisten. */
type Glosarium = string[];

const platformDariFormat = (f: Ide["format"]) => (f === "16:9" ? "YouTube (16:9)" : "TikTok / Instagram Reels / YouTube Shorts");

const blokIde = (ide: Ide, glosarium: Glosarium = []) => {
  const hookInfo = ide.jenis_hook && ide.jenis_hook !== "auto" ? JENIS_HOOK.find((h) => h.id === ide.jenis_hook)?.nama ?? ide.jenis_hook : "Auto Select (pilih jenis hook paling sesuai)";
  return [
    `Ide: ${ide.teks}`,
    `Platform & Format: ${platformDariFormat(ide.format)} · ${ide.format} · durasi target ${ide.durasi_detik} detik · target audiens: ${ide.penonton}`,
    `Preferensi Hook: ${hookInfo}`,
    ide.tujuan_konten ? `Tujuan konten: ${ide.tujuan_konten}` : "",
    ide.gaya_komunikasi ? `Gaya komunikasi: ${ide.gaya_komunikasi}` : "",
    ide.catatan ? `Catatan pemilik:\n${ide.catatan}` : "",
    glosarium.length ? `Istilah teknis (eja persis begini): ${glosarium.join(", ")}` : "",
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

export const skillAlur: Skill<{ ide: Ide; glosarium?: Glosarium }, AlurVideo> = {
  id: "alur",
  versi: 2,
  suhu: 0.65,
  sistem: () =>
    `Kamu adalah expert Content Strategist, Video Scriptwriter, dan Prompt Engineer. Tugasmu menyusun alur (outline) video pendek yang memiliki opening hook kuat sejak 3–5 detik pertama agar retention tinggi sampai selesai.\n\n${PANDUAN_HOOK}\n\nStruktur Alur Wajib:\n1. HOOK (0–5 detik): Isi kolom \`hook\` dengan rekomendasi terbaik (maksimal ${MAKS_KATA_HOOK_ALUR} kata, 1–2 kalimat singkat & kuat), dan isi \`jenis_hook_terpilih\` dengan nama jenis & formulanya. Isi \`alternatif_hook\` dengan TEPAT 3 alternatif hook memakai jenis hook yang BERBEDA pendekatan (masing-masing singkat ≤ ${MAKS_KATA_HOOK_ALUR} kata, disertai \`alasan\` singkat).\n2. POIN ISI (\`poin\`, masing-masing satu gagasan untuk 1–2 scene) disusun berurutan dengan alur retensi:\n   - Poin pertama berfungsi sebagai INTRO / CONTEXT (5–15 detik): menjembatani hook menuju pembahasan utama & menjelaskan mengapa topik ini penting.\n   - Poin tengah berfungsi sebagai MAIN CONTENT: penjelasan bertahap dengan contoh konkret yang mudah dipahami.\n   - Poin terakhir berfungsi sebagai CLIMAX / KEY INSIGHT: insight utama paling menarik yang menjawab rasa penasaran dari hook.\n3. CLOSING / CTA (\`penutup\`): ringkasan singkat dan call to action relevan (ajak diskusi, komentar, atau ikuti akun ini).\n\n${GAYA}`,
  pengguna: ({ ide, glosarium }) => {
    const [a, b] = rentangPoin(ide.durasi_detik);
    const instruksiHook =
      ide.jenis_hook && ide.jenis_hook !== "auto"
        ? `User memilih jenis hook: ${JENIS_HOOK.find((h) => h.id === ide.jenis_hook)?.nama ?? ide.jenis_hook}. Gunakan jenis itu sebagai rekomendasi utama di \`hook\`, dan tetap buat 3 variasi berbeda di \`alternatif_hook\`.`
        : `Pilih jenis hook paling efektif untuk topik, audiens, dan platform di \`hook\`, dan sertakan 3 variasi berbeda di \`alternatif_hook\`.`;
    return `${blokIde(ide, glosarium)}\n\nBuat ${a}–${b} poin isi (poin 1 = Intro/Context, poin tengah = Main Content, poin terakhir = Climax/Key Insight). ${instruksiHook} Patuhi catatan pemilik.`;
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

export const skillNaskah: Skill<{ ide: Ide; glosarium?: Glosarium; alur: AlurVideo; kpd: number }, NaskahLlm> = {
  id: "naskah",
  versi: 2,
  suhu: 0.5,
  sistem: () =>
    `Kamu expert Video Scriptwriter yang menulis naskah narasi video siap rekam. Tulis naskah mengikuti alur yang disetujui: satu bagian untuk HOOK (0–5 detik), satu bagian untuk setiap poin (urutan: INTRO / CONTEXT 5–15 detik → MAIN CONTENT → CLIMAX / KEY INSIGHT), dan satu bagian untuk CLOSING / CTA.\n\nAturan Struktur & Retensi:\n- Bagian 1 (HOOK, 0–5 detik): Buka langsung dengan hook terpilih dari alur (tanpa sapaan klise "Halo guys..."). Kalimat pembuka maksimal ${MAKS_KATA_HOOK_KALIMAT} kata, membangun curiosity gap, dan mengalir natural ke bagian berikutnya tanpa memberi semua jawaban.\n- Bagian 2 (INTRO / CONTEXT, 5–15 detik): Beri konteks topik, mengapa penting bagi audiens, dan jembatani hook ke materi utama.\n- Bagian tengah (MAIN CONTENT): Jelaskan bertahap dengan contoh konkret dan bahasa percakapan yang mudah diikuti.\n- Bagian sebelum penutup (CLIMAX / KEY INSIGHT): Beri insight paling kuat/menarik yang menjawab rasa penasaran dari hook.\n- Bagian terakhir (CLOSING / CTA): Simpulkan inti pembahasan dan tutup dengan ajakan berdiskusi, komentar, atau mengikuti konten berikutnya.\n\nAturan Teknis Penulisan:\n- Teks adalah kalimat ucapan saja: tanpa poin-poin, tanpa markdown, tanpa petunjuk adegan, tanpa emoji.\n- Setiap kalimat diakhiri titik, tanda tanya, atau tanda seru, maksimal ${MAKS_KATA_KALIMAT} kata. Tulis angka sebagai angka (3, 2026).\n${GAYA}\n\nCatat juga: asumsi yang kamu ambil, hal yang sengaja dihindari, dan klaim faktual yang sebaiknya dicek pemilik.`,
  pengguna: ({ ide, glosarium, alur, kpd }) =>
    `${blokIde(ide, glosarium)}\n\nAlur yang disetujui:\n${JSON.stringify(alur, null, 1)}\n\nPanjang naskah sekitar ${targetKata(ide.durasi_detik, kpd)} kata (kecepatan bicara ${kpd} kata per detik).`,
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
export { TEMPLATE_BERASET };

const PANDUAN_TEMPLATE: Record<TemplateId, string> = {
  title: "judul besar + subjudul, TANPA ilustrasi; hanya untuk satu momen penegasan, bukan penjelasan",
  list: "2–5 poin pendek yang muncul saat disebut (berbasis teks; pakai hanya bila isinya memang daftar)",
  code: "potongan kode pendek dengan baris disorot",
  terminal: "perintah terminal yang diketik dan output-nya",
  diagram: "kotak dan panah: arsitektur, aliran data, komponen",
  compare: "2–3 pilihan berdampingan dengan kelebihan/kekurangan",
  chat: "percakapan aplikasi pesan (ilustrasi, bukan meniru aplikasi tertentu)",
  alur: "paket data bergerak antar 2–4 node, langkah demi langkah",
  adegan: `ILUSTRASI ANIMASI DENGAN TEKS MINIMAL: aktor bergambar di panggung yang mengalirkan request/orang, berubah keadaan, bergetar, bicara lewat gelembung, disorot, ditemani judul kata kunci dan teks pop pendek. Satu adegan = satu ide dengan satu pola cerita (sebab-akibat, sebelum-sesudah, antrean, rebutan, tokoh dan masalah). Aktor yang tersedia HANYA: ${Object.entries(AKTOR).map(([id, a]) => `${id} (${a.keadaan.join("/")})`).join(", ")}. Tulis ide_visual adegan memakai aktor dan keadaan ini saja (bukan tangan, grafik, meter, atau benda lain); konsep abstrak digambarkan lewat metafora aktor, mis. stok habis = tiket habis, beban tinggi = server kewalahan`,
  grafik: "DATA & STATISTIK ANIMASI: grafik bar, line, donut, counter angka besar, ranking, atau progress bar untuk kalimat yang menyebut angka, persentase, metrik, atau perbandingan data",
  dokumen: "DOKUMEN & SUMBER REFERENSI: cuplikan artikel web, kertas riset/PDF, koran digital, atau kutipan dengan stabilo highlight kalimat kunci dan badge sumber",
  linimasa: "LINIMASA & PERCABANGAN KEPUTUSAN: urutan kejadian kronologis (T+0, tahun, langkah) atau pohon keputusan bercabang",
  antarmuka: "ANTARMUKA & DEMO UI: jendela browser atau mockup ponsel dengan komponen UI (kartu, tombol, input, metrik) dan kursor animasi yang bergerak mengklik atau menyorot",
  media: "MEDIA / B-ROLL / SCREENSHOT ANOTASI: gambar unggahan, B-Roll dokumenter, atau cuplikan visual dengan gerak Ken Burns (zoom/geser) dan anotasi panah/lingkaran/kotak/teks",
};

export type MasukanStoryboard = {
  kalimat: { i: number; teks: string; bagian: string }[];
  bible: Bible;
  rasio: RasioId;
  template_aktif: TemplateId[];
  /** Catatan/referensi pemilik dari 01-ide.md. */
  catatan?: string;
};

export const skemaStoryboard = (m: MasukanStoryboard) => {
  const daftar = (m.template_aktif.length ? m.template_aktif : ["title"]) as [TemplateId, ...TemplateId[]];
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
          /** Override gerak kamera per scene (opsional, bawaan ikut gaya tema). */
          efek: z.enum(EFEK_KAMERA_IDS).optional(),
          /** Override transisi masuk ke scene ini (opsional, bawaan ikut gaya tema). */
          transisi: z.enum(TRANSISI_IDS).optional(),
          template: z.enum(daftar),
          heading: z.string().min(1),
          /** Heading digambar di layar? Bawaannya tidak: narasi dan caption sudah membawa kata-katanya. */
          heading_tampil: z.boolean().optional(),
          subjudul: z.string().optional(),
          kalimat_mulai: z.number().int().nonnegative(),
          kalimat_selesai: z.number().int().nonnegative(),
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

/** Porsi maksimal satu template di satu video (kanvas: diagram boleh sedikit lebih banyak). */
const MAKS_PORSI_TEMPLATE = 0.5;
const MAKS_PORSI_DIAGRAM_KANVAS = 0.6;
/** Elemen pertama scene harus muncul di porsi awal ini dari narasi scene. */
const PORSI_MUNCUL_AWAL = 0.4;

const MIN_PORSI_ADEGAN = 0.5;
const MIN_PORSI_VISUAL = 0.65;
const MAKS_PORSI_ADEGAN = 0.85;
/** Template berbasis teks dan heading yang tampil di layar, per video. */
const MAKS_TEMPLATE_TEKS = 2;
const MAKS_HEADING_TAMPIL = 2;

/** Porsi maksimal scene list (template berbasis teks). */
const MAKS_PORSI_LIST = 0.25;

const HEADING_KLISE = /^(kesimpulan|penutup|pendahuluan|intro|ringkasan|poin penting|kenapa ini penting|mari kita bahas)$/i;

const daftarTemplate = (m: MasukanStoryboard) => (m.template_aktif.length ? m.template_aktif : (["title"] as TemplateId[]));

export const skillStoryboard: Skill<MasukanStoryboard, { scenes: SceneStoryboard[] }> = {
  id: "storyboard",
  versi: 7,
  suhu: 0.6,
  sistem: (m) => {
    const sketsa = modeSketsa(TEMA[m.bible.tema]);
    const daftar = daftarTemplate(m);
    const a = ARAHAN[m.bible.tema];
    return `Kamu sutradara video animasi 2D. Pecah naskah bernomor menjadi scene dengan GAYA yang khas, bukan deretan slide.

${blokArahan(m.bible, daftar)}

PRINSIP ILUSTRASI (paling penting):
- Video ini adalah ILUSTRASI dari naskah. Setiap scene menggambarkan isi kalimatnya: benda, tokoh, tempat, proses, dan aksi yang disebut di naskah harus tampak di layar sebagai gambar (aktor adegan beraksi, ikon, node, alur yang bergerak); teks di layar hanya kata kunci pendek yang mengunci maknanya.
- TEKS MINIMAL, BUKAN TANPA TEKS: layar diisi ILUSTRASI ANIMASI, ditemani kata kunci pendek (judul 2–5 kata, label nama, angka/kata kunci yang diucapkan). Jangan menyalin kalimat narasi ke layar. Penonton harus menangkap inti setiap scene dalam 1 detik, bahkan tanpa suara.
${daftar.includes("adegan") ? `- Template adegan adalah BENTUK UTAMA video: minimal ${MIN_PORSI_ADEGAN * 100}% scene isi memakai adegan (aktor bergambar yang beraksi mengikuti narasi). Pengecualian wajar bila naskah padat data/sumber, di mana \`grafik\` dan \`dokumen\` ikut mengisi porsi visual utama.
` : ""}${daftar.includes("adegan") || daftar.includes("grafik") || daftar.includes("dokumen") ? `- SMART VISUAL DIRECTOR (pilih visual sesuai jenis informasi kalimatnya, bukan sekadar keren):
  • Kalimat menyebut angka, persentase, statistik, kenaikan/penurunan, atau peringkat → \`grafik\` (bar, line, donut, angka, ranking, progress).
  • Kalimat mengutip riset, berita, artikel, atau fakta dengan sumber → \`dokumen\` (artikel, riset, koran, kutipan).
  • Kalimat menjelaskan kronologi kejadian, urutan waktu, fase sejarah, atau percabangan kondisi → \`linimasa\` (kronologi / keputusan).
  • Kalimat menjelaskan cara kerja website, fitur aplikasi, klik tombol, atau dashboard UI → \`antarmuka\` (browser / ponsel + kursor).
  • Kalimat membutuhkan foto nyata, cuplikan B-Roll dokumenter, atau tangkapan layar yang dianotasi → \`media\` (Ken Burns + anotasi).
  • Kalimat membandingkan dua pendekatan atau sebelum/sesudah → \`compare\`.
  • Kalimat menjelaskan sistem/arsitektur → \`diagram\`; perjalanan data langkah demi langkah → \`alur\`.
  • Kalimat menggambarkan situasi, kerumunan, tokoh, emosi, atau analogi → \`adegan\`.
  Secara keseluruhan minimal ${MIN_PORSI_VISUAL * 100}% scene isi memakai template visual non-teks (${TEMPLATE_VISUAL.filter((t) => daftar.includes(t)).join(", ")}).
` : ""}- Template berbasis teks (${TEMPLATE_TEKS.join(", ")}) total maksimal ${MAKS_TEMPLATE_TEKS} scene: title untuk satu momen penegasan, list hanya bila isinya benar-benar daftar, code/terminal hanya bila video memang menunjukkan kode/perintah.
- heading adalah judul internal scene (untuk Studio dan chapter), TIDAK digambar di layar. Isi heading_tampil true hanya bila tulisan di layar benar-benar menambah makna (mis. kata kunci hook), maksimal ${MAKS_HEADING_TAMPIL} scene per video; selain itu kosongkan.
- ide_visual dan brief_aset memakai kata kunci yang sama dengan naskah (nama benda/konsep yang diucapkan), supaya gambar jelas sesuai naskah.

Cara kerja per scene (urutan field penting):
1. ide_visual dulu: tulis apa yang TERJADI di layar dalam 1–2 kalimat konkret (aksi, perubahan, metafora, apa yang muncul/dicoret/dilingkari). Bukan ringkasan topik. Gunakan elemen, nama, dan metafora yang sama dengan scene sebelumnya bila cerita masih membahas hal yang sama.
2. shot: lebar (seluruh konteks), sedang (satu bagian), atau dekat (satu detail). Opsional: isi \`efek\` (\`dorong-masuk\`, \`tarik-keluar\`, \`tegang\`, \`fokus-kilat\`) dan \`transisi\` hanya jika momen cerita memang butuh penekanan khusus di atas gaya bawaan tema.
3. Baru pilih template yang paling bisa mewujudkan ide_visual itu.

Aturan:
- Setiap scene mencakup rentang kalimat berurutan (kalimat_mulai..kalimat_selesai, inklusif). Semua kalimat tercakup tepat sekali, tanpa celah atau tumpang tindih, dimulai dari 0.
- Scene pertama berperan "hook", scene terakhir "penutup".
- Satu scene sekitar 2–${maksScene(m.rasio) / 1000} detik ucapan; kalimat panjang boleh satu scene sendiri.
- Heading maksimal ${ATURAN.scene.heading_maks_kata} kata, mengikuti gaya heading di atas, bukan salinan narasi, bukan judul slide generik ("Kesimpulan", "Poin Penting"), dan tidak ada dua heading yang sama.
- Variasi datang dari RITME, bukan dari mengganti template: template yang sama boleh dipakai beberapa scene berturut-turut bila ceritanya bersambung (misalnya diagram yang sama tumbuh), tetapi jangan tiga scene berturut-turut dengan shot yang sama.
- Template utama gaya ini harus jadi tulang punggung; template JARANG maksimal satu scene.
- Template yang butuh aset (${TEMPLATE_BERASET.filter((t) => daftar.includes(t)).join(", ")}) wajib punya brief_aset: apa yang ditampilkan, cukup jelas untuk dibuat orang lain, sesuai panduan aset gaya ini.
- RAGAM: satu template maksimal ${MAKS_PORSI_TEMPLATE * 100}% scene${GERAK[m.bible.tema].kanvas ? ` (diagram ${MAKS_PORSI_DIAGRAM_KANVAS * 100}%)` : ""}${daftar.includes("adegan") ? `, kecuali adegan (maksimal ${MAKS_PORSI_ADEGAN * 100}%)` : ""}. Selingi dengan momen berbeda: compare untuk pilihan, alur untuk proses berurutan, code/terminal untuk bukti.
- RITME LAYAR: layar tidak pernah kosong lama. Elemen utama scene harus sudah terlihat di ${PORSI_MUNCUL_AWAL * 100}% awal narasinya; detail berikutnya menyusul mengikuti kata.
- KETERBACAAN HP: satu scene maksimal ±6 komponen yang terlihat; label sangat pendek (≤ 2 kata) dan hanya bila gambarnya tidak cukup jelas. Lebih baik ikon/aktor tanpa label. Lebih baik dua scene sederhana daripada satu scene padat.
${GERAK[m.bible.tema].kanvas ? `- KANVAS BERSAMBUNG: gaya ini merender scene diagram berturut-turut sebagai SATU gambar yang tumbuh, bukan slide baru; kamera bergeser dan zoom ke bagian yang dibahas. Selama cerita membahas sistem yang sama, pakai diagram berturut-turut (sampai ${MAKS_DIAGRAM_BERSAMBUNG} scene) dengan nama komponen yang sama, dan setiap scene menambah 1–3 komponen atau menyorot/mencoret yang lama. Shot mengatur kamera di kanvas: lebar = seluruh gambar sejauh ini, sedang = komponen scene ini, dekat = komponen yang baru ditambahkan.` : ""}
- Kamera otomatis mendekat ke elemen yang disorot, dilingkari, atau dicoret. Tulis di brief_aset elemen mana yang perlu ditunjuk saat kalimatnya diucapkan.
${sketsa ? "- Gaya papan/sketsa: tulis di brief_aset elemen mana yang dilingkari (insight/solusi) atau dicoret (masalah/gagal) sesuai cerita." : ""}

Template yang tersedia:
${daftar.map((t) => `- ${t} [${bobotTemplate(a, t)}]: ${PANDUAN_TEMPLATE[t]}`).join("\n")}`;
  },
  pengguna: (m) =>
    `Rasio ${m.rasio}.${m.catatan ? `\nCatatan & referensi pemilik (sumber fakta/angka/kutipan resmi):\n${m.catatan}\n` : ""}\nNaskah bernomor:\n${m.kalimat.map((k) => `[${k.i}] (${k.bagian}) ${k.teks}`).join("\n")}\n\nBuat id scene s01, s02, dan seterusnya.`,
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
    if (jumlahList > maksList) e.push(`Template list dipakai ${jumlahList} kali; maksimal ${maksList}. Ilustrasikan isinya dengan adegan, diagram, alur, atau compare`);

    // Teks seminimal mungkin: template teks dan heading di layar dibatasi.
    const teks = sc.filter((s) => (TEMPLATE_TEKS as readonly TemplateId[]).includes(s.template));
    if (sc.length >= MIN_SCENE_CEK_GAYA && teks.length > MAKS_TEMPLATE_TEKS)
      e.push(`Template berbasis teks (${teks.map((s) => `${s.id} ${s.template}`).join(", ")}) dipakai ${teks.length} kali; maksimal ${MAKS_TEMPLATE_TEKS}. Ganti dengan adegan atau ilustrasi lain`);
    const headingTampil = sc.filter((s) => s.heading_tampil);
    if (headingTampil.length > MAKS_HEADING_TAMPIL) e.push(`heading_tampil true di ${headingTampil.length} scene; maksimal ${MAKS_HEADING_TAMPIL}. Biarkan narasi dan caption membawa kata-katanya`);

    // Heading kembar.
    const headingSama = sc.filter((s, i) => sc.findIndex((x) => x.heading.trim().toLowerCase() === s.heading.trim().toLowerCase()) !== i);
    for (const s of headingSama) e.push(`${s.id}: heading "${s.heading}" sudah dipakai scene lain`);

    // Ritme shot: tidak tiga kali sama berturut-turut.
    for (let i = 2; i < sc.length; i++) if (sc[i].shot === sc[i - 1].shot && sc[i].shot === sc[i - 2].shot) e.push(`${sc[i].id}: tiga scene berturut-turut dengan shot "${sc[i].shot}"; variasikan ukuran shot`);

    // Template sama boleh bersambung, tapi jangan empat kali; diagram di gaya kanvas boleh lebih panjang karena dirender sebagai satu gambar yang tumbuh.
    let beruntun = 1;
    for (let i = 1; i < sc.length; i++) {
      beruntun = sc[i].template === sc[i - 1].template ? beruntun + 1 : 1;
      const batas = (sc[i].template === "diagram" && GERAK[m.bible.tema].kanvas) || sc[i].template === "adegan" ? MAKS_DIAGRAM_BERSAMBUNG : 3;
      if (beruntun === batas + 1) e.push(`${sc[i].id}: ${batas + 1} scene berturut-turut memakai template ${sc[i].template}`);
    }

    // Aturan porsi gaya hanya untuk video dengan cukup scene; video sangat pendek terlalu sedikit untuk ritme.
    const cekPorsi = sc.length >= MIN_SCENE_CEK_GAYA;

    // Template jarang maksimal satu kali.
    const hitung = new Map<TemplateId, number>();
    for (const s of sc) hitung.set(s.template, (hitung.get(s.template) ?? 0) + 1);
    if (cekPorsi) for (const [t, n] of hitung) if (bobotTemplate(gaya, t) === "jarang" && n > 1) e.push(`Template ${t} jarang dipakai di gaya ini (maksimal 1 scene), dipakai ${n} kali`);

    // Ragam: satu template tidak boleh mendominasi video.
    if (cekPorsi)
      for (const [t, n] of hitung) {
        const maks = t === "adegan" ? MAKS_PORSI_ADEGAN : t === "diagram" && GERAK[m.bible.tema].kanvas ? MAKS_PORSI_DIAGRAM_KANVAS : MAKS_PORSI_TEMPLATE;
        if (n / sc.length > maks) e.push(`Template ${t} dipakai ${n} dari ${sc.length} scene; maksimal ${Math.round(maks * 100)}%. Ganti beberapa dengan adegan, compare, alur, atau diagram yang lebih cocok dengan kalimatnya`);
      }

    // Template utama harus jadi tulang punggung scene isi.
    const isi = sc.filter((s) => s.peran === "isi");
    const daftar = daftarTemplate(m);
    const utama = daftar.filter((t) => bobotTemplate(gaya, t) === "utama");
    if (cekPorsi && utama.length && isi.length) {
      const porsi = isi.filter((s) => utama.includes(s.template)).length / isi.length;
      if (porsi < MIN_PORSI_UTAMA) e.push(`Hanya ${Math.round(porsi * 100)}% scene isi memakai template utama gaya ini (${utama.join(", ")}); minimal ${MIN_PORSI_UTAMA * 100}%`);
    }
    const visualAktif = TEMPLATE_VISUAL.filter((t) => daftar.includes(t));
    if (cekPorsi && visualAktif.length && isi.length) {
      const porsi = isi.filter((s) => (TEMPLATE_VISUAL as readonly TemplateId[]).includes(s.template)).length / isi.length;
      if (porsi < MIN_PORSI_VISUAL)
        e.push(`Hanya ${Math.round(porsi * 100)}% scene isi memakai visual non-teks (${visualAktif.join(", ")}); minimal ${MIN_PORSI_VISUAL * 100}%`);
    }
    if (cekPorsi && daftar.includes("adegan") && isi.length) {
      const adaKhusus = isi.some((s) => s.template === "grafik" || s.template === "dokumen" || s.template === "linimasa" || s.template === "antarmuka" || s.template === "media");
      const porsi = isi.filter((s) => s.template === "adegan" || (adaKhusus && (s.template === "grafik" || s.template === "dokumen" || s.template === "linimasa" || s.template === "antarmuka" || s.template === "media"))).length / isi.length;
      if (porsi < MIN_PORSI_ADEGAN) e.push(`Hanya ${Math.round(porsi * 100)}% scene isi memakai adegan; minimal ${MIN_PORSI_ADEGAN * 100}%. Video ini harus didominasi ilustrasi animasi, bukan teks/diagram`);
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
  /** Catatan/referensi pemilik dari 01-ide.md. */
  catatan?: string;
  /** Props video lengkap (scene lain sudah ada) untuk validasi aturan. */
  props: VideoProps;
  /** Seluruh teks naskah, untuk aturan angka di Compare & Grafik. */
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
    case "adegan":
      return z.object({ adegan: AdeganSchema });
    case "grafik":
      return z.object({ grafik: GrafikSchema.omit({ status_cek: true }), ketukan });
    case "dokumen":
      return z.object({ dokumen: DokumenSchema.omit({ status_cek: true }), ketukan });
    case "linimasa":
      return z.object({ linimasa: LinimasaSchema.omit({ status_cek: true }), ketukan });
    case "antarmuka":
      return z.object({ antarmuka: AntarmukaSchema.omit({ status_cek: true }), ketukan });
    case "media":
      return z.object({ media: MediaSchema.omit({ status_cek: true }), ketukan });
    default:
      return z.object({ ketukan });
  }
};
export type HasilAset = Record<string, unknown> & { ketukan?: Scene["ketukan"] };

const PANDUAN_ASET: Partial<Record<TemplateId, string>> = {
  list: "poin: 2–5 poin, masing-masing maksimal 8 kata; pada_kata = nomor kata saat poin itu disebut. ketukan boleh memakai target \"1\", \"2\", … untuk aksi sorot/lingkari/coret.",
  code: "kode: bahasa (js, ts, python, json, bash, sql, go, …) dan baris kode yang benar dan bisa dijalankan. ketukan sorot dengan target nomor baris (\"1\", \"2\", …) pada kata yang membahas baris itu.",
  terminal: "terminal: prompt \"$\" dan baris perintah/output yang realistis. Perintah boleh punya pada_kata (mulai diketik saat kata itu). Jangan perintah berbahaya. ketukan sorot dengan target nomor baris (\"1\", \"2\", …, dihitung dari baris pertama termasuk perintah dan output), bukan teks barisnya.",
  diagram: "diagram: node (id pendek, label maksimal 3 kata, gambar ikon/logo opsional, catatan opsional 1–2 kata untuk anotasi pinggir papan) dan edge (dari, ke, label opsional). ketukan munculkan (target id node atau \"dari->ke\"), plus sorot, lingkari, atau coret pada kata yang membahasnya.",
  compare: "compare: 2–3 sisi (id, judul pendek, nada baik/buruk/netral, batang 0..1 opsional tanpa angka, maksimal 3 poin pendek). Angka hanya boleh jika ada di naskah. ketukan munculkan, plus lingkari/coret dengan target id sisi.",
  chat: "chat: judul (nama kontak), pesan kiri/kanan maksimal 80 karakter dengan pada_kata; dibaca_pada_kata opsional untuk pesan kanan.",
  alur: "alur: 2–4 node dengan gambar wajib (ikon atau logo), langkah berurutan (dari, ke opsional, label maksimal 2 kata, ikon opsional, pada_kata).",
  grafik: "grafik: jenis (bar, line, donut, angka, ranking, progress), satuan opsional (%, ms, x, rb, jt), sumber opsional, data (id pendek, label <= 4 kata, nilai numerik, tampil opsional, nada baik/buruk/netral, pada_kata opsional). WAJIB gunakan angka yang benar-benar ada di naskah atau catatan referensi (khusus donut boleh tambah satu irisan pelengkap 100 - nilai). ketukan sorot/lingkari/coret dengan target id item.",
  dokumen: "dokumen: bentuk (artikel, riset, koran, kutipan), judul_dokumen, sumber (domain/jurnal/publikasi), tanggal opsional, paragraf (maksimal sesuai batas karakter rasio), sorotan (1–4 potongan teks yang HARUS PERSIS ada di dalam paragraf, gaya stabilo/lingkari/garis-bawah/coret, pada_kata urut). JANGAN mengubah angka atau isi fakta sumber dari naskah/catatan.",
  linimasa: "linimasa: pola (kronologi atau keputusan), akar opsional (pertanyaan cabang untuk pola keputusan), titik (id pendek, penanda singkat mis. 'T+0'/'2024'/'Jika Ya', judul pendek, detail opsional, gambar ikon/logo opsional, nada baik/buruk/netral, pada_kata urut). ketukan sorot/lingkari/coret target id titik.",
  antarmuka: "antarmuka: wadah (browser atau ponsel), judul_jendela (URL/nama layar), komponen (1–5 item: id, jenis kartu/tombol/input/metrik/daftar, label, nilai opsional, nada baik/buruk/netral), aksi_kursor (target id komponen, gerakan arahkan/klik/centang/peringatan, catatan opsional <= 3 kata, pada_kata urut).",
  media: "media: deskripsi (brief gambar/B-Roll <= 160 karakter), sumber opsional, gerak (diam, zoom-masuk, zoom-keluar, geser-kiri, geser-kanan), anotasi (0–5 item: id pendek, bentuk lingkari/panah/kotak/teks, x & y persen 5..95, lebar persen opsional, label <= 32 karakter opsional, pada_kata urut). ketukan sorot/lingkari/coret target id anotasi.",
  adegan: `adegan: ILUSTRASI ANIMASI DENGAN TEKS MINIMAL. Gambar yang bercerita, teks pendek yang mengunci maknanya: penonton harus menangkap maksud adegan dalam 1 detik, bahkan tanpa suara.
POLA CERITA: pilih SATU, lalu susun aktornya supaya polanya terbaca:
- sebab-akibat: penyebab di kiri, akibat di kanan; alir dari kiri ke kanan, lalu akibatnya berubah keadaan.
- sebelum-sesudah: keadaan buruk dulu (getar, panik, kewalahan), lalu solusi datang (aktor masuk_dari samping / ubah) dan keadaan baik (sukses, senang, lompat).
- antrean / banyak-ke-satu: kerumunan atau paket deras dari kiri menuju satu aktor di kanan.
- rebutan: banyak aktor mengarah ke satu benda (tiket, gembok, koin) di tengah.
- tokoh-dan-masalah: orang di kiri bereaksi (pose, gelembung) terhadap benda di kanan.
PANGGUNG 3×3 slot (${SLOT_ADEGAN.join(", ")}); baris bawah paling depan dan sedikit lebih besar. Pakai 2–4 aktor (maksimal 5) supaya gambarnya besar dan jelas.
aktor: id pendek, jenis, slot (dua aktor tidak boleh di slot yang sama sejak awal), keadaan awal opsional, jumlah opsional (kerumunan 3–12, koin/dokumen bertumpuk), skala opsional 0.6–1.6 (aktor utama boleh 1.2–1.4), pada_kata opsional (muncul saat kata itu), masuk_dari opsional kiri/kanan/atas/bawah (meluncur masuk; untuk aktor yang "datang"), label opsional maksimal ${TEKS_ADEGAN.label_kata} kata berisi nama/peran yang tidak jelas dari gambarnya (mis. "Redis", "User", "Server tiket"); maksimal ${TEKS_ADEGAN.maks_label} label.
Jenis aktor dan keadaannya: ${Object.entries(AKTOR).map(([id, a]) => `${id} (${a.keadaan.join("/")})`).join(", ")}. Tokoh orang punya pose: menunjuk (ke aktor lain), mengetik, berpikir, menunggu, senang, panik; ganti pose dengan aksi ubah mengikuti narasi.
TEKS (wajib ada, tapi minimal; kata kunci, bukan kalimat narasi):
- judul: 2–${TEKS_ADEGAN.judul_kata} kata, inti adegan, mis. "Server tumbang", "RAM jauh lebih cepat", "Antre dulu".
- aksi teks: teks pop maksimal ${TEKS_ADEGAN.teks_kata} kata tepat saat kata/angka kunci diucapkan, dekat aktor yang dibahas (dekat) atau di atas panggung; nada baik/buruk/netral; 1–2 per adegan, maksimal ${TEKS_ADEGAN.maks_teks_pop}.
- aksi bicara: gelembung di atas aktor dengan ikon (${IKON_GELEMBUNG.join(", ")}) dan/atau teks maksimal ${TEKS_ADEGAN.bicara_kata} kata, untuk reaksi tokoh atau "suara" benda.
GERAK: 3–6 beat tersebar dari awal sampai akhir scene (bukan menumpuk di awal), berurutan menurut pada_kata:
pindah {aktor, ke slot}; alir {dari, ke, deras sedikit|banyak, sampai_kata opsional} = paket/orang kecil mengalir; ubah {aktor, keadaan dan/atau jumlah}; getar {aktor} = kaget/rusak; lompat {aktor} = senang/menang; sorot {aktor} = kamera mendekat dan aktor lain meredup (sekali, untuk inti adegan); keluar {aktor, ke opsional} = menghilang atau meluncur keluar layar; teks {teks, dekat, nada, sampai_kata opsional}; bicara {aktor, teks dan/atau ikon, sampai_kata opsional}.
Setiap aksi tepat pada kata yang mengucapkannya, misalnya "ramai" → alir deras banyak + teks "10.000 user"; "tumbang" → ubah mati + getar + bicara ikon seru; "solusinya" → aktor baru masuk_dari kanan + sorot + teks "Antrean" nada baik.`,
};

/** Kata dalam rentang scene, diberi nomor global untuk pada_kata. */
const kataBernomor = (scene: Scene, t: Transkrip) => {
  const a = t.kalimat[scene.kalimat_mulai].kata_mulai;
  const b = t.kalimat[scene.kalimat_selesai].kata_selesai;
  return { a, b, teks: t.kata.slice(a, b + 1).map((k) => `[${k.i}]${k.teks}`).join(" ") };
};

export const skillAset: Skill<MasukanAset, HasilAset> = {
  id: "aset",
  versi: 7,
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
  pengguna: ({ scene, props, kanvas, catatan }) => {
    const k = kataBernomor(scene, props.transkrip);
    const ref = catatan ?? props.referensi;
    const lanjut =
      kanvas && scene.template === "diagram"
        ? `\n\nKANVAS YANG SUDAH TERGAMBAR (scene diagram sebelumnya; scene ini MELANJUTKAN gambar yang sama, bukan menggambar ulang):\nnode: ${kanvas.node.map((n) => `${n.id} "${n.label}"`).join(", ")}\nedge: ${kanvas.edge.map((e) => `${e.dari}->${e.ke}`).join(", ") || "-"}\nSertakan node lama yang dibahas atau disambung scene ini dengan id yang PERSIS sama (minimal satu sebagai jangkar), lalu tambahkan 1–3 node baru. Ketukan munculkan hanya untuk node/edge baru; node lama sudah terlihat.`
        : "";
    return `Scene ${scene.id} · heading "${scene.heading}"${scene.shot ? ` · shot ${scene.shot}` : ""}\nIde visual: ${scene.ide_visual ?? "-"}\nBrief: ${scene.brief_aset ?? "-"}${ref ? `\nCatatan & referensi pemilik:\n${ref}` : ""}\nNarasi scene (kata ${k.a}–${k.b}):\n${k.teks}${lanjut}`;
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
    // Ritme: elemen pertama harus muncul di awal scene, supaya layar tidak kosong lama.
    {
      const r = props.transkrip.kalimat;
      const a = r[scene.kalimat_mulai]?.kata_mulai;
      const b = r[scene.kalimat_selesai]?.kata_selesai;
      if (a !== undefined && b !== undefined && b - a >= 6) {
        const muncul = (id: string) => baru.ketukan.find((k) => k.aksi === "munculkan" && k.target === id)?.pada_kata ?? a;
        const waktu = [
          ...(baru.diagram?.node.map((n) => muncul(n.id)) ?? []),
          ...(baru.poin?.map((p) => p.pada_kata) ?? []),
          ...(baru.alur?.langkah.map((l) => l.pada_kata) ?? []),
          ...(baru.chat?.pesan.map((p) => p.pada_kata) ?? []),
          ...(baru.terminal?.baris.map((x) => x.pada_kata ?? a) ?? []),
          ...(baru.grafik?.data.map((d) => d.pada_kata ?? a) ?? []),
          ...(baru.dokumen?.sorotan.map((sr) => sr.pada_kata) ?? []),
          ...(baru.linimasa?.titik.map((t) => t.pada_kata) ?? []),
          ...(baru.antarmuka?.aksi_kursor.map((ak) => ak.pada_kata) ?? []),
          ...(baru.media?.anotasi.map((an) => an.pada_kata) ?? []),
        ];
        const pertama = waktu.length ? Math.min(...waktu) : a;
        const batas = a + Math.round((b - a) * PORSI_MUNCUL_AWAL);
        if (pertama > batas) tambahan.push(`[ritme] Elemen pertama baru muncul di kata ${pertama}; munculkan elemen utama paling lambat di kata ${batas} supaya layar tidak kosong`);
      }
    }
    // Adegan: harus ada teks kata kunci, gambarnya cukup lapang, dan geraknya tersebar sepanjang scene.
    if (baru.adegan) {
      const r = props.transkrip.kalimat;
      const a = r[scene.kalimat_mulai]?.kata_mulai ?? 0;
      const b = r[scene.kalimat_selesai]?.kata_selesai ?? a;
      const x = baru.adegan.aksi;
      if (!baru.adegan.judul && !x.some((y) => y.aksi === "teks"))
        tambahan.push(`[teks] Adegan belum punya teks: isi judul 2–${TEKS_ADEGAN.judul_kata} kata kunci dan/atau satu aksi teks pada kata kunci yang diucapkan`);
      // 16:9 pendek: dua aktor di kolom yang sama dan baris bersebelahan saling menumpuk.
      if (props.rasio === "16:9") {
        const posisi = (sl: string) => {
          const i = SLOT_ADEGAN.indexOf(sl as (typeof SLOT_ADEGAN)[number]);
          return { baris: Math.floor(i / 3), kolom: i % 3 };
        };
        const ak = baru.adegan.aktor;
        for (let i = 0; i < ak.length; i++)
          for (let j = i + 1; j < ak.length; j++) {
            const p = posisi(ak[i].slot);
            const q = posisi(ak[j].slot);
            if (p.kolom === q.kolom && Math.abs(p.baris - q.baris) === 1)
              tambahan.push(`[tumpuk] Aktor ${ak[i].id} (${ak[i].slot}) dan ${ak[j].id} (${ak[j].slot}) bertumpuk di layar 16:9; taruh di kolom berbeda (kiri/tengah/kanan) atau baris atas dan bawah`);
          }
      }
      if (baru.adegan.aktor.length > 5) tambahan.push(`[jelas] ${baru.adegan.aktor.length} aktor terlalu ramai; pakai 2–4 (maksimal 5) supaya gambarnya besar dan jelas`);
      const beat = x.filter((y) => y.aksi !== "teks");
      if (b - a >= 10 && beat.length < 3) tambahan.push(`[gerak] Hanya ${beat.length} aksi gerak; buat 3–6 beat (alir, ubah, getar, lompat, pindah, sorot, bicara, keluar) yang tersebar mengikuti narasi`);
      if (b - a >= 12 && x.length && Math.max(...x.map((y) => y.pada_kata)) < a + (b - a) * 0.5)
        tambahan.push(`[gerak] Semua aksi menumpuk di paruh awal scene (kata ${a}–${Math.round(a + (b - a) / 2)}); taruh beat berikutnya sampai kata ${b}`);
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
  glosarium?: Glosarium;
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
  pengguna: ({ ide, glosarium, judul_kerja, bagian }) =>
    `${blokIde(ide, glosarium)}\nJudul kerja: ${judul_kerja}\n\nNaskah final per bagian:\n${bagian.map((b, i) => `[${i + 1}] ${b.judul}\n${b.teks}`).join("\n\n")}\n\nBuat tepat ${bagian.length} judul chapter.`,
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
  glosarium?: Glosarium;
  /** Judul unggah (dari metadata) atau judul kerja. */
  judul: string;
  bible: Bible;
  /** Naskah final, satu kalimat per baris; kalimat awal adalah hook. */
  naskah: string[];
  /** Scene yang bisa dibekukan sebagai visual. */
  scenes: { id: string; template: TemplateId; heading: string; ide_visual?: string; node?: { id: string; label: string }[] }[];
};

const T = ATURAN.thumbnail;
/** Template yang bisa dipakai sebagai visual thumbnail (bukan teks). */
const TEMPLATE_VISUAL_SAMPUL: TemplateId[] = ["adegan", "diagram", "compare", "alur", "code", "terminal", "chat"];
const normalTeks = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export const skemaThumbnail = () => z.object({ varian: z.array(DesainThumbnailSchema).length(T.jumlah_varian) });

export const skillThumbnail: Skill<MasukanThumbnail, { varian: DesainThumbnail[] }> = {
  id: "thumbnail",
  versi: 2,
  suhu: 0.8,
  sistem: (m) => {
    const gaya = ARAHAN[m.bible.tema];
    return `Kamu desainer thumbnail video edukasi. Buat ${T.jumlah_varian} varian desain thumbnail yang BERBEDA sudut pandangnya untuk satu video. Thumbnail dilihat sebagai kartu kecil di layar ponsel, jadi:
- teks maksimal ${T.teks_maks_kata} kata dan ${T.teks_maks_karakter} karakter; satu gagasan, bisa terbaca dalam sekejap. Teks berupa kata yang dibaca orang awam: minimal ${T.teks_min_kata_huruf} kata berhuruf; simbol/operator kode (??, ||, =>) hanya sebagai bumbu, bukan isi utama.
- teks MELENGKAPI judul video (judul tampil di bawah thumbnail), bukan mengulang judul. Bangun rasa penasaran dari isi naskah: angka yang mengejutkan, masalah yang dirasakan penonton, atau kontras. Jujur: tidak menjanjikan hal yang tidak ada di naskah, tidak clickbait.
- sorot: satu kata/frasa persis dari teks yang paling penting (diberi warna aksen).
- label opsional: pita kecil maksimal ${T.label_maks_karakter} karakter (topik), boleh kosong.
- satu fokus visual yang langsung terhubung dengan teks:
  · ikon: 1–3 ikon besar; relasi tunggal (satu benda), alur (A → B → C), atau lawan (A vs B).
  · scene: membekukan satu scene video (diagram/compare/alur/...) sebagai gambar; pakai id scene dari daftar. Untuk scene diagram, isi fokus dengan 1–3 id node yang paling penting: kartu di-zoom ke node itu supaya terbaca di layar kecil (diagram utuh terlalu kecil).
  · angka: satu angka hasil yang mengejutkan dari naskah (sesudah, mis. "50ms"), opsional angka awal pembanding (sebelum, dicoret, mis. "3 detik") dan label kecil. Angka HARUS ada di naskah; jangan mengarang.
- tata: teks-kiri atau teks-kanan (visual di sisi lain).
- ide: satu kalimat alasan desain untuk pemilik.
- nilai: nilai jujur tiap varian 1–5: terbaca (terbaca di kartu selebar 160 px?), penasaran (bikin ingin klik tanpa clickbait?), pelengkap (menambah info di luar judul?), plus catatan singkat kelemahannya. Jangan memberi semua varian nilai sama.
Variasikan jenis visual antar varian.

Gaya "${TEMA[m.bible.tema].nama}" (${gaya.sutradara}). Nada teks mengikuti gaya heading-nya: ${gaya.heading} Hindari: ${gaya.hindari.join("; ")}.
Ikon yang tersedia: ${IKON_IDS.join(", ")}.`;
  },
  pengguna: (m) =>
    `${blokIde(m.ide, m.glosarium)}\nJudul video: ${m.judul}\n\nNaskah:\n${m.naskah.join("\n")}\n\nScene yang bisa dipakai sebagai visual:\n${m.scenes
      .filter((s) => TEMPLATE_VISUAL_SAMPUL.includes(s.template))
      .map((s) => `- ${s.id} · ${s.template} · "${s.heading}"${s.ide_visual ? ` · ${s.ide_visual}` : ""}${s.node?.length ? `\n  node: ${s.node.map((n) => `${n.id}="${n.label}"`).join(", ")}` : ""}`)
      .join("\n") || "(tidak ada)"}`,
  skema: skemaThumbnail,
  periksa: (h, m) => {
    const e: string[] = [];
    h.varian.forEach((v, i) => {
      const n = `Varian ${i + 1}`;
      const kata = v.teks.trim().split(/\s+/);
      if (kata.length > T.teks_maks_kata) e.push(`${n}: teks ${kata.length} kata, maksimal ${T.teks_maks_kata}`);
      if (v.teks.length > T.teks_maks_karakter) e.push(`${n}: teks ${v.teks.length} karakter, maksimal ${T.teks_maks_karakter}`);
      if (v.sorot && !normalTeks(v.teks).includes(normalTeks(v.sorot))) e.push(`${n}: sorot "${v.sorot}" harus bagian dari teks`);
      if (v.label && v.label.length > T.label_maks_karakter) e.push(`${n}: label maksimal ${T.label_maks_karakter} karakter`);
      const kataHuruf = kata.filter((k) => /\p{L}{2,}/u.test(k)).length;
      if (kataHuruf < T.teks_min_kata_huruf) e.push(`${n}: teks "${v.teks}" hanya punya ${kataHuruf} kata berhuruf; tulis minimal ${T.teks_min_kata_huruf} kata yang dibaca orang awam (simbol/operator saja tidak terbaca di thumbnail)`);
      if (normalTeks(v.teks) === normalTeks(m.judul)) e.push(`${n}: teks sama dengan judul video; tulis sudut lain yang melengkapinya`);
      if (v.visual.jenis === "scene") {
        const sc = m.scenes.find((s) => s.id === (v.visual as { scene: string }).scene);
        if (!sc) e.push(`${n}: scene "${v.visual.scene}" tidak ada`);
        else if (!TEMPLATE_VISUAL_SAMPUL.includes(sc.template)) e.push(`${n}: scene ${sc.id} berbasis teks (${sc.template}); pilih scene bergambar`);
        else
          for (const f of v.visual.fokus ?? [])
            if (!sc.node?.some((x) => x.id === f)) e.push(`${n}: fokus "${f}" bukan id node scene ${sc.id}${sc.node?.length ? ` (pilih dari: ${sc.node.map((x) => x.id).join(", ")})` : " (scene ini tanpa node; hapus fokus)"}`);
      }
      if (v.visual.jenis === "angka") {
        const isi = normalTeks(m.naskah.join(" "));
        const angka = [v.visual.sesudah, v.visual.sebelum].filter((x): x is string => Boolean(x));
        for (const a of angka) {
          const inti = a.match(/\d+(?:[.,]\d+)?/)?.[0];
          if (!inti) e.push(`${n}: "${a}" bukan angka`);
          else if (!isi.includes(normalTeks(inti))) e.push(`${n}: angka ${a} tidak ada di naskah; pakai angka dari naskah`);
        }
      }
      if (!v.nilai) e.push(`${n}: isi nilai (terbaca, penasaran, pelengkap)`);
    });
    if (new Set(h.varian.map((v) => normalTeks(v.teks))).size < h.varian.length) e.push("Teks antar varian harus berbeda");
    if (new Set(h.varian.map((v) => v.visual.jenis)).size < 2) e.push("Pakai minimal dua jenis visual berbeda di antara varian");
    const total = h.varian.map((v) => (v.nilai ? v.nilai.terbaca + v.nilai.penasaran + v.nilai.pelengkap : 0));
    if (h.varian.every((v) => v.nilai) && new Set(total).size === 1) e.push("Nilai semua varian sama; bedakan supaya pemilik tahu mana yang terkuat");
    return e;
  },
};

export { TEMPLATE_IDS };
