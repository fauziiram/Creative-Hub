// Membuat data video contoh di src/data/ dengan waktu kata perkiraan (belum ada
// audio). Di tahap suara, waktu kata datang dari rekaman lewat Whisper.
//
// Jalankan: npm run contoh:buat
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  formatHasil,
  periksaVideo,
  perkiraanTranskrip,
  RASIO,
  VideoPropsSchema,
  type Bible,
  type VideoPropsMasukan,
} from "@creative-hub/core";
import { tokenKode } from "@creative-hub/core/node";

type Scene = VideoPropsMasukan["scenes"][number];
type Alat = {
  /** Rentang kalimat (inklusif) sebuah scene. */
  rentang: (dari: number, sampai?: number) => { kalimat_mulai: number; kalimat_selesai: number };
  /** Indeks kata pertama di kalimat k (atau sesudahnya) yang cocok dengan teks. */
  cari: (k: number, teks: string) => number;
  /** Blok kode dengan token dari Shiki. */
  kode: (bahasa: string, sumber: string) => Promise<NonNullable<Scene["kode"]>>;
};

const bersih = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, "");

const buatVideo = async (o: {
  judul: string;
  rasio: VideoPropsMasukan["rasio"];
  bible: Bible;
  kalimat: string[];
  buatScene: (alat: Alat) => Promise<Scene[]> | Scene[];
}): Promise<VideoPropsMasukan> => {
  const transkrip = perkiraanTranskrip(o.kalimat, o.bible.kecepatan_bicara_kpd);
  const alat: Alat = {
    rentang: (dari, sampai = dari) => ({ kalimat_mulai: dari, kalimat_selesai: sampai }),
    cari: (k, teks) => {
      for (let i = transkrip.kalimat[k].kata_mulai; i < transkrip.kata.length; i++) {
        if (bersih(transkrip.kata[i].teks) === bersih(teks)) return i;
      }
      throw new Error(`Kata "${teks}" tidak ditemukan sejak kalimat ${k}`);
    },
    kode: async (bahasa, sumber) => {
      const baris = sumber.replace(/^\n|\n\s*$/g, "").split("\n");
      return { bahasa, baris, token: await tokenKode(baris, bahasa), status_cek: "dicek" };
    },
  };
  return { judul: o.judul, rasio: o.rasio, debug_safezone: false, bible: o.bible, transkrip, scenes: await o.buatScene(alat) };
};

let gagal = false;
const tulis = (nama: string, masukan: VideoPropsMasukan) => {
  const props = VideoPropsSchema.parse(masukan);
  const hasil = periksaVideo(props, RASIO[props.rasio].fps);
  const tujuan = fileURLToPath(new URL(`../src/data/${nama}.json`, import.meta.url));
  mkdirSync(path.dirname(tujuan), { recursive: true });
  writeFileSync(tujuan, JSON.stringify(masukan, null, 2) + "\n");
  console.log(`\nDitulis: src/data/${nama}.json · ${props.transkrip.kata.length} kata, ${props.scenes.length} scene, ${(props.transkrip.audio.durasi_ms / 1000).toFixed(1)} detik`);
  console.log(formatHasil(hasil));
  if (hasil.some((h) => h.jenis === "kaku")) gagal = true;
};

const bible = (tema: Bible["tema"], rasio: Bible["rasio_bawaan"][number], karakter_utama?: Bible["karakter_utama"]): Bible => ({
  bahasa: "id",
  tema,
  karakter_utama,
  kecepatan_bicara_kpd: 2.5,
  rasio_bawaan: [rasio],
  transisi: "fade",
});

// ---------- Kenapa Redis cepat? (Cetak Biru, 16:9) ----------
// Menguji semua template teknologi: Character, Title, Compare, Terminal, Diagram, Code, List.
tulis(
  "contoh-redis",
  await buatVideo({
    judul: "Kenapa Redis cepat?",
    rasio: "16:9",
    bible: bible("cetak-biru", "16:9"),
    kalimat: [
      "Kenapa Redis bisa secepat itu?",
      "Banyak aplikasi menaruh Redis di depan database supaya respons terasa instan.",
      "Alasan pertama: Redis menyimpan data di RAM, bukan di disk.",
      "Membaca dari RAM jauh lebih cepat daripada dari SSD, apalagi hard disk.",
      "Coba di terminal: perintah SET menyimpan nilai, dan GET mengambilnya lagi.",
      "Alasan kedua: Redis menjalankan perintah di satu thread dengan event loop.",
      "Semua permintaan masuk antrean, lalu dikerjakan satu per satu tanpa rebutan lock.",
      "Dari aplikasi, kodenya juga singkat.",
      "Buat klien, sambungkan, lalu simpan dan ambil nilai.",
      "Alasan ketiga: struktur datanya sederhana.",
      "Ada string, hash, list, dan set.",
      "Tapi jangan jadikan Redis satu-satunya tempat data penting.",
      "RAM terbatas, dan tanpa persistensi data bisa hilang saat server mati.",
      "Jadi ingat: memori, satu thread, struktur sederhana.",
    ],
    buatScene: async ({ rentang, cari, kode }) => [
      { id: "s1", peran: "hook", template: "character", heading: "Kenapa Redis cepat?", ...rentang(0), karakter: { id: "kursor", ekspresi: "kaget" }, ketukan: [] },
      { id: "s2", peran: "isi", template: "title", heading: "Cache di depan database", subjudul: "supaya respons terasa instan", ...rentang(1) },
      {
        id: "s3", peran: "isi", template: "compare", heading: "Data di RAM", ...rentang(2, 3),
        compare: {
          sisi: [
            { id: "ram", judul: "RAM", gambar: { ikon: "memori" }, nada: "baik", batang: 1, poin: ["Paling cepat", "Akses langsung"] },
            { id: "ssd", judul: "SSD", gambar: { ikon: "disk" }, nada: "netral", batang: 0.35, poin: ["Cukup cepat"] },
            { id: "hdd", judul: "Hard disk", gambar: { ikon: "disk" }, nada: "buruk", batang: 0.08, poin: ["Paling lambat"] },
          ],
          status_cek: "dicek",
        },
        ketukan: [
          { pada_kata: cari(2, "menyimpan"), aksi: "munculkan", target: "ram" },
          { pada_kata: cari(3, "SSD,"), aksi: "munculkan", target: "ssd" },
          { pada_kata: cari(3, "hard"), aksi: "munculkan", target: "hdd" },
        ],
      },
      {
        id: "s4", peran: "isi", template: "terminal", heading: "Coba sendiri", ...rentang(4),
        terminal: {
          prompt: "$",
          baris: [
            { tipe: "perintah", teks: 'redis-cli SET user:1 "Rani"', pada_kata: cari(4, "SET") },
            { tipe: "output", teks: "OK" },
            { tipe: "perintah", teks: "redis-cli GET user:1", pada_kata: cari(4, "GET") },
            { tipe: "output", teks: '"Rani"' },
          ],
          status_cek: "dicek",
        },
      },
      {
        id: "s5", peran: "isi", template: "diagram", heading: "Satu thread, event loop", ...rentang(5, 6),
        diagram: {
          tata: "otomatis",
          node: [
            { id: "klien", label: "Klien", gambar: { ikon: "pengguna" } },
            { id: "antrean", label: "Antrean", gambar: { ikon: "antrean" } },
            { id: "loop", label: "Event loop", gambar: { ikon: "gir" } },
            { id: "ram", label: "Memori", gambar: { ikon: "memori" } },
          ],
          edge: [
            { dari: "klien", ke: "antrean", label: "permintaan" },
            { dari: "antrean", ke: "loop", label: "satu per satu" },
            { dari: "loop", ke: "ram" },
          ],
          status_cek: "dicek",
        },
        ketukan: [
          { pada_kata: cari(5, "Redis"), aksi: "munculkan", target: "loop" },
          { pada_kata: cari(5, "thread"), aksi: "sorot", target: "loop" },
          { pada_kata: cari(6, "Semua"), aksi: "munculkan", target: "klien" },
          { pada_kata: cari(6, "antrean,"), aksi: "munculkan", target: "antrean" },
          { pada_kata: cari(6, "antrean,"), aksi: "munculkan", target: "klien->antrean" },
          { pada_kata: cari(6, "dikerjakan"), aksi: "munculkan", target: "antrean->loop" },
          { pada_kata: cari(6, "dikerjakan"), aksi: "sorot", target: "antrean->loop" },
          { pada_kata: cari(6, "tanpa"), aksi: "munculkan", target: "ram" },
          { pada_kata: cari(6, "tanpa"), aksi: "munculkan", target: "loop->ram" },
        ],
      },
      {
        id: "s6", peran: "isi", template: "code", heading: "Dari aplikasi", ...rentang(7, 8),
        kode: await kode("js", `
import { createClient } from "redis";

const klien = createClient();
await klien.connect();

await klien.set("user:1", "Rani");
const nama = await klien.get("user:1");
`),
        ketukan: [
          { pada_kata: cari(8, "Buat"), aksi: "sorot", target: "3" },
          { pada_kata: cari(8, "sambungkan,"), aksi: "sorot", target: "4" },
          { pada_kata: cari(8, "simpan"), aksi: "sorot", target: "6" },
          { pada_kata: cari(8, "ambil"), aksi: "sorot", target: "7" },
        ],
      },
      {
        id: "s7", peran: "isi", template: "list", heading: "Struktur data sederhana", ...rentang(9, 10),
        poin: [
          { teks: "String", pada_kata: cari(10, "string,") },
          { teks: "Hash", pada_kata: cari(10, "hash,") },
          { teks: "List", pada_kata: cari(10, "list,") },
          { teks: "Set", pada_kata: cari(10, "set.") },
        ],
      },
      {
        id: "s8", peran: "isi", template: "character", heading: "Tapi hati-hati", ...rentang(11, 12), karakter: { id: "kursor", ekspresi: "sedih" },
        ketukan: [{ pada_kata: cari(12, "hilang"), aksi: "ekspresi", nilai: "kaget" }],
      },
      { id: "s9", peran: "penutup", template: "character", heading: "Memori · thread · struktur", ...rentang(13), karakter: { id: "kursor", ekspresi: "senang" } },
    ],
  }),
);

// ---------- Jebakan || vs ?? (Terminal Malam, 9:16) ----------
tulis(
  "contoh-nullish",
  await buatVideo({
    judul: "Jebakan operator OR di JavaScript",
    rasio: "9:16",
    bible: bible("terminal-malam", "9:16"),
    kalimat: [
      "Angka nol kamu tiba-tiba berubah jadi sepuluh?",
      "Lihat kode ini: jumlah diisi nol, tapi hasilnya sepuluh.",
      "Operator OR menganggap nol sebagai nilai salah, jadi ia memakai cadangan.",
      "Operator nullish hanya memakai cadangan kalau nilainya null atau undefined.",
      "Ganti saja dengan dua tanda tanya, dan nol tetap nol.",
      "Simpan tips ini supaya tidak kena jebakan yang sama.",
    ],
    buatScene: async ({ rentang, cari, kode }) => [
      { id: "s1", peran: "hook", template: "character", heading: "Nol jadi sepuluh?", ...rentang(0), karakter: { id: "kursor", ekspresi: "kaget" } },
      {
        id: "s2", peran: "isi", template: "code", heading: "Kode yang menjebak", ...rentang(1, 2),
        kode: await kode("js", `
const jumlah = 0;
const hasil = jumlah || 10;
console.log(hasil); // 10
`),
        ketukan: [
          { pada_kata: cari(1, "jumlah"), aksi: "sorot", target: "1" },
          { pada_kata: cari(1, "hasilnya"), aksi: "sorot", target: "3" },
          { pada_kata: cari(2, "Operator"), aksi: "sorot", target: "2" },
        ],
      },
      {
        id: "s3", peran: "isi", template: "compare", heading: "OR lawan nullish", ...rentang(3),
        compare: {
          sisi: [
            { id: "or", judul: "a || b", nada: "buruk", poin: ["Nol dianggap salah", "String kosong juga"] },
            { id: "nullish", judul: "a ?? b", nada: "baik", poin: ["Hanya null dan undefined", "Nol tetap nol"] },
          ],
          status_cek: "dicek",
        },
        ketukan: [{ pada_kata: cari(3, "nullish"), aksi: "munculkan", target: "nullish" }],
      },
      {
        id: "s4", peran: "isi", template: "code", heading: "Perbaikannya", ...rentang(4),
        kode: await kode("js", `
const jumlah = 0;
const hasil = jumlah ?? 10;
console.log(hasil); // 0
`),
        ketukan: [
          { pada_kata: cari(4, "Ganti"), aksi: "sorot", target: "2" },
          { pada_kata: cari(4, "tetap"), aksi: "sorot", target: "3" },
        ],
      },
      { id: "s5", peran: "penutup", template: "character", heading: "Simpan tips ini", ...rentang(5), karakter: { id: "kursor", ekspresi: "senang" } },
    ],
  }),
);

// ---------- Ginjal rusak diam-diam (Merah Muda, 9:16) ----------
tulis(
  "contoh-ginjal",
  await buatVideo({
    judul: "Ginjal rusak diam-diam",
    rasio: "9:16",
    bible: bible("merah-muda", "9:16", "ginjal"),
    kalimat: [
      "Ginjal bisa rusak diam-diam, tanpa rasa sakit sama sekali.",
      "Kenapa begitu? Karena ginjal punya cadangan kerja yang besar.",
      "Gejalanya sering baru terasa saat fungsinya sudah banyak menurun.",
      "Beberapa tanda yang sering diabaikan: kaki bengkak, mudah lelah, dan urine berbusa.",
      "Risikonya lebih tinggi pada orang dengan diabetes atau tekanan darah tinggi.",
      "Kabar baiknya, pemeriksaan darah dan urine sederhana bisa mendeteksinya lebih awal.",
      "Jaga ginjalmu dengan cukup minum air, batasi garam, dan jangan sembarangan minum obat.",
      "Kalau kamu punya faktor risiko, yuk cek ke dokter.",
      "Simpan video ini dan bagikan ke orang tersayang.",
    ],
    buatScene: ({ rentang, cari }) => [
      { id: "s1", peran: "hook", template: "character", heading: "Rusak diam-diam", ...rentang(0), karakter: { id: "ginjal", ekspresi: "kaget" }, latar: "sel-darah" },
      { id: "s2", peran: "isi", template: "character", heading: "Kenapa bisa begitu?", ...rentang(1), karakter: { id: "ginjal", ekspresi: "bicara" }, latar: "sel-darah", ketukan: [{ pada_kata: cari(1, "Karena"), aksi: "ekspresi", nilai: "senang" }] },
      { id: "s3", peran: "isi", template: "title", heading: "Gejala datang terlambat", subjudul: "saat fungsinya sudah banyak menurun", ...rentang(2), latar: "gelembung" },
      { id: "s4", peran: "isi", template: "list", heading: "Tanda yang sering diabaikan", ...rentang(3), latar: "bintik", poin: [{ teks: "Kaki bengkak", pada_kata: cari(3, "kaki") }, { teks: "Mudah lelah", pada_kata: cari(3, "mudah") }, { teks: "Urine berbusa", pada_kata: cari(3, "urine") }] },
      { id: "s5", peran: "isi", template: "character", heading: "Siapa yang lebih berisiko?", ...rentang(4), karakter: { id: "ginjal", ekspresi: "sedih" }, latar: "sel-darah" },
      { id: "s6", peran: "isi", template: "title", heading: "Bisa dideteksi lebih awal", subjudul: "cukup cek darah dan urine", ...rentang(5), latar: "gelembung" },
      { id: "s7", peran: "isi", template: "list", heading: "Jaga ginjalmu", ...rentang(6), latar: "bintik", poin: [{ teks: "Cukup minum air", pada_kata: cari(6, "cukup") }, { teks: "Batasi garam", pada_kata: cari(6, "batasi") }, { teks: "Jangan asal minum obat", pada_kata: cari(6, "jangan") }] },
      { id: "s8", peran: "penutup", template: "character", heading: "Yuk, cek ke dokter", ...rentang(7, 8), karakter: { id: "ginjal", ekspresi: "senang" }, latar: "polos" },
    ],
  }),
);

// ---------- Perjalanan sebuah pesan (Terminal Malam, 9:16) ----------
// Template Chat dan Alur. Logo WhatsApp tampil sebagai slot sampai berkas
// resminya diunggah ke public/logo/ (lihat core/src/logo/).
tulis(
  "contoh-pesan",
  await buatVideo({
    judul: "Bagaimana pesan WhatsApp sampai?",
    rasio: "9:16",
    bible: bible("terminal-malam", "9:16"),
    kalimat: [
      "Pernah penasaran bagaimana pesan WhatsApp sampai ke temanmu?",
      "Saat kamu menekan kirim, pesan dienkripsi dulu di ponselmu.",
      "Lalu pesan terkunci itu dikirim ke server.",
      "Server meneruskannya ke ponsel temanmu, tanpa bisa membaca isinya.",
      "Di ponsel temanmu, pesan didekripsi dan muncul di layar.",
      "Itulah yang disebut enkripsi end-to-end.",
    ],
    buatScene: ({ rentang, cari }) => [
      {
        id: "s1", peran: "hook", template: "chat", heading: "Pesanmu lewat mana?", ...rentang(0),
        chat: {
          judul: "Rani", gambar: { logo: "whatsapp" },
          pesan: [
            { dari: "kanan", teks: "Udah sampai rumah?", pada_kata: cari(0, "Pernah"), dibaca_pada_kata: cari(0, "pesan") },
            { dari: "kiri", teks: "Udah, makasih ya!", pada_kata: cari(0, "temanmu?") },
          ],
        },
      },
      {
        id: "s2", peran: "isi", template: "alur", heading: "Perjalanan sebuah pesan", ...rentang(1, 4),
        alur: {
          node: [
            { id: "kamu", label: "Ponselmu", gambar: { ikon: "ponsel" } },
            { id: "server", label: "Server", gambar: { logo: "whatsapp" } },
            { id: "teman", label: "Ponsel teman", gambar: { ikon: "ponsel" } },
          ],
          langkah: [
            { dari: "kamu", label: "dienkripsi", ikon: "gembok", pada_kata: cari(1, "dienkripsi") },
            { dari: "kamu", ke: "server", label: "pesan terkunci", ikon: "gembok", pada_kata: cari(2, "dikirim") },
            { dari: "server", ke: "teman", label: "diteruskan", ikon: "gembok", pada_kata: cari(3, "meneruskannya") },
            { dari: "server", label: "tidak bisa membaca", ikon: "silang", pada_kata: cari(3, "tanpa") },
            { dari: "teman", label: "didekripsi", ikon: "kunci", pada_kata: cari(4, "didekripsi") },
          ],
        },
      },
      { id: "s3", peran: "penutup", template: "title", heading: "Enkripsi end-to-end", subjudul: "hanya pengirim dan penerima yang bisa membaca", ...rentang(5) },
    ],
  }),
);

if (gagal) {
  console.error("\nAda aturan kaku yang dilanggar.");
  process.exit(1);
}
