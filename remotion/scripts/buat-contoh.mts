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

const bible = (tema: Bible["tema"], rasio: Bible["rasio_bawaan"][number]): Bible => ({
  bahasa: "id",
  tema,
  kecepatan_bicara_kpd: 2.5,
  rasio_bawaan: [rasio],
  transisi: "gaya",
});

/** Satu tokoh orang di tengah: ilustrasi pembuka/penutup tanpa teks. */
const tokoh = (keadaan: "normal" | "panik" | "senang") => ({ aktor: [{ id: "tokoh", jenis: "orang" as const, slot: "tengah" as const, keadaan, skala: 1.3 }], aksi: [] });

// ---------- Kenapa Redis cepat? (Cetak Biru, 16:9) ----------
// Menguji semua template teknologi: Adegan, Title, Compare, Terminal, Diagram, Code, List.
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
      { id: "s1", peran: "hook", template: "adegan", heading: "Kenapa Redis cepat?", ...rentang(0), adegan: tokoh("panik"), ketukan: [] },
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
        id: "s8", peran: "isi", template: "adegan", heading: "Tapi hati-hati", ...rentang(11, 12), adegan: tokoh("panik"),
      },
      { id: "s9", peran: "penutup", template: "adegan", heading: "Memori · thread · struktur", ...rentang(13), adegan: tokoh("senang") },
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
      { id: "s1", peran: "hook", template: "adegan", heading: "Nol jadi sepuluh?", ...rentang(0), adegan: tokoh("panik") },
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
      { id: "s5", peran: "penutup", template: "adegan", heading: "Simpan tips ini", ...rentang(5), adegan: tokoh("senang") },
    ],
  }),
);

// ---------- Ginjal rusak diam-diam (Merah Muda, 9:16) ----------
tulis(
  "contoh-ginjal",
  await buatVideo({
    judul: "Ginjal rusak diam-diam",
    rasio: "9:16",
    bible: bible("merah-muda", "9:16"),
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
      { id: "s1", peran: "hook", template: "adegan", heading: "Rusak diam-diam", ...rentang(0), adegan: tokoh("panik"), latar: "sel-darah" },
      { id: "s2", peran: "isi", template: "adegan", heading: "Kenapa bisa begitu?", ...rentang(1), adegan: tokoh("normal"), latar: "sel-darah" },
      { id: "s3", peran: "isi", template: "title", heading: "Gejala datang terlambat", subjudul: "saat fungsinya sudah banyak menurun", ...rentang(2), latar: "gelembung" },
      { id: "s4", peran: "isi", template: "list", heading: "Tanda yang sering diabaikan", ...rentang(3), latar: "bintik", poin: [{ teks: "Kaki bengkak", pada_kata: cari(3, "kaki") }, { teks: "Mudah lelah", pada_kata: cari(3, "mudah") }, { teks: "Urine berbusa", pada_kata: cari(3, "urine") }] },
      { id: "s5", peran: "isi", template: "adegan", heading: "Siapa yang lebih berisiko?", ...rentang(4), adegan: tokoh("panik"), latar: "sel-darah" },
      { id: "s6", peran: "isi", template: "title", heading: "Bisa dideteksi lebih awal", subjudul: "cukup cek darah dan urine", ...rentang(5), latar: "gelembung" },
      { id: "s7", peran: "isi", template: "list", heading: "Jaga ginjalmu", ...rentang(6), latar: "bintik", poin: [{ teks: "Cukup minum air", pada_kata: cari(6, "cukup") }, { teks: "Batasi garam", pada_kata: cari(6, "batasi") }, { teks: "Jangan asal minum obat", pada_kata: cari(6, "jangan") }] },
      { id: "s8", peran: "penutup", template: "adegan", heading: "Yuk, cek ke dokter", ...rentang(7, 8), adegan: tokoh("senang"), latar: "polos" },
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

// ---------- Web War Ticket (Papan Tulis, 9:16) ----------
// Memperagakan mode sketsa papan tulis: kotak digambar bertahap, coretan silang/lingkari
// sesuai cerita (Diagram, Compare, List).
tulis(
  "contoh-papan-tulis",
  await buatVideo({
    judul: "Kenapa Web War Ticket Bisa Bertahan?",
    rasio: "9:16",
    bible: bible("papan-tulis", "9:16"),
    kalimat: [
      "Pernah lihat jutaan orang rebutan tiket konser dalam satu detik?",
      "Kalau semua request langsung masuk ke database, server pasti langsung jebol.",
      "Menambah server saja ternyata tidak cukup karena database tetap menjadi bottleneck.",
      "Solusinya pakai antrean virtual dan cache supaya beban tersaring lebih dulu.",
      "Jadi kuncinya bukan server besar, tapi antrean dan cache.",
      "Menurutmu sistem antrean apa yang paling adil saat war tiket?",
    ],
    buatScene: ({ rentang, cari }) => [
      {
        id: "s1",
        peran: "hook",
        template: "title",
        heading: "1 Juta User Barengan?",
        subjudul: "Kok web war ticket gak down?",
        ...rentang(0),
      },
      {
        id: "s2",
        peran: "isi",
        template: "diagram",
        heading: "Saat Semua Langsung Masuk",
        ...rentang(1),
        diagram: {
          tata: "otomatis",
          node: [
            { id: "user", label: "Jutaan User", gambar: { ikon: "pengguna" } },
            { id: "srv", label: "Server Web", gambar: { ikon: "server" }, catatan: "macet!" },
            { id: "db", label: "Database", gambar: { ikon: "database" }, catatan: "jebol!" },
          ],
          edge: [
            { dari: "user", ke: "srv", label: "banjir request" },
            { dari: "srv", ke: "db", label: "antre penuh" },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [
          { aksi: "munculkan", target: "user", pada_kata: cari(1, "semua") },
          { aksi: "munculkan", target: "srv", pada_kata: cari(1, "langsung") },
          { aksi: "munculkan", target: "db", pada_kata: cari(1, "database") },
          { aksi: "coret", target: "db", pada_kata: cari(1, "jebol") },
        ],
      },
      {
        id: "s3",
        peran: "isi",
        template: "compare",
        heading: "Cara Salah vs Benar",
        ...rentang(2, 3),
        compare: {
          sisi: [
            {
              id: "besar",
              judul: "Tambah Server Saja",
              nada: "buruk",
              gambar: { ikon: "server" },
              poin: ["Database tetap penuh", "Biaya server membengkak"],
            },
            {
              id: "antre",
              judul: "Antrean + Cache",
              nada: "baik",
              gambar: { ikon: "antrean" },
              poin: ["Request masuk antrean rapi", "Data stok dibaca cepat"],
            },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [
          { aksi: "munculkan", target: "besar", pada_kata: cari(2, "Menambah") },
          { aksi: "coret", target: "besar", pada_kata: cari(2, "bottleneck") },
          { aksi: "munculkan", target: "antre", pada_kata: cari(3, "Solusinya") },
          { aksi: "lingkari", target: "antre", pada_kata: cari(3, "dulu") },
        ],
      },
      {
        id: "s4",
        peran: "isi",
        template: "list",
        heading: "Kunci Anti Down",
        ...rentang(4),
        poin: [
          { teks: "Saring trafik lewat antrean", pada_kata: cari(4, "antrean") },
          { teks: "Simpan stok di cache", pada_kata: cari(4, "cache") },
        ],
        ketukan: [{ aksi: "lingkari", target: "2", pada_kata: cari(4, "cache") }],
      },
      {
        id: "s5",
        peran: "penutup",
        template: "title",
        heading: "Diskusi Di Komentar",
        subjudul: "Mana sistem antrean terbaik menurutmu?",
        ...rentang(5),
      },
    ],
  }),
);

// Kanvas bersambung (Tahap 4): scene diagram berturut-turut membangun SATU
// gambar. Dirender di dua gaya kanvas untuk membandingkan bahasa visualnya.
const kanvasWarTiket = (alat: Alat): Scene[] => {
  const { rentang, cari } = alat;
  const n = {
    user: { id: "user", label: "Pembeli", gambar: { ikon: "pengguna" as const } },
    server: { id: "server", label: "Server", gambar: { ikon: "server" as const } },
    db: { id: "db", label: "Database", gambar: { ikon: "database" as const } },
    antrean: { id: "antrean", label: "Antrean Virtual", gambar: { ikon: "antrean" as const } },
    cache: { id: "cache", label: "Cache Stok", gambar: { ikon: "cache" as const } },
  };
  const diagram = (node: (typeof n)[keyof typeof n][], edge: { dari: string; ke: string; label?: string }[]) => ({ tata: "otomatis" as const, node, edge, status_cek: "lolos-otomatis" as const });
  return [
    {
      id: "s1",
      peran: "hook",
      template: "diagram",
      shot: "dekat",
      heading: "1 detik, 1 juta klik",
      ...rentang(0),
      diagram: diagram([n.user, n.server], [{ dari: "user", ke: "server", label: "beli!" }]),
      ketukan: [
        { aksi: "munculkan", target: "user", pada_kata: cari(0, "Jutaan") },
        { aksi: "munculkan", target: "server", pada_kata: cari(0, "tombol") },
      ],
    },
    {
      id: "s2",
      peran: "isi",
      template: "diagram",
      shot: "sedang",
      heading: "server → database",
      ...rentang(1),
      diagram: diagram([n.server, n.db], [{ dari: "server", ke: "db" }]),
      ketukan: [{ aksi: "munculkan", target: "db", pada_kata: cari(1, "database") }],
    },
    {
      id: "s3",
      peran: "isi",
      template: "diagram",
      shot: "dekat",
      heading: "bottleneck di sini",
      ...rentang(2),
      diagram: diagram([n.server, { ...n.db, catatan: "penuh!" } as typeof n.db], [{ dari: "server", ke: "db" }]),
      ketukan: [
        { aksi: "lingkari", target: "db", pada_kata: cari(2, "bottleneck") },
        { aksi: "coret", target: "server", pada_kata: cari(2, "tumbang") },
      ],
    },
    {
      id: "s4",
      peran: "isi",
      template: "diagram",
      shot: "sedang",
      heading: "antrean di depan",
      ...rentang(3),
      diagram: diagram([n.user, n.antrean, n.server], [{ dari: "user", ke: "server" }, { dari: "user", ke: "antrean", label: "masuk antre" }, { dari: "antrean", ke: "server" }]),
      ketukan: [
        { aksi: "coret", target: "user->server", pada_kata: cari(3, "Solusinya") },
        { aksi: "munculkan", target: "antrean", pada_kata: cari(3, "antrean") },
        { aksi: "sorot", target: "antrean", pada_kata: cari(3, "depan") },
      ],
    },
    {
      id: "s5",
      peran: "isi",
      template: "diagram",
      shot: "dekat",
      heading: "+ cache stok",
      ...rentang(4),
      diagram: diagram([n.server, n.cache, n.db], [{ dari: "server", ke: "cache", label: "stok?" }]),
      ketukan: [
        { aksi: "munculkan", target: "cache", pada_kata: cari(4, "cache") },
        { aksi: "sorot", target: "cache", pada_kata: cari(4, "stok") },
      ],
    },
    {
      id: "s6",
      peran: "isi",
      template: "diagram",
      shot: "lebar",
      heading: "beban tersaring",
      ...rentang(5),
      diagram: diagram([n.user, n.antrean, n.server, n.cache, n.db], []),
      ketukan: [{ aksi: "lingkari", target: "antrean", pada_kata: cari(5, "tersaring") }],
    },
    {
      id: "s7",
      peran: "penutup",
      template: "title",
      heading: "pernah kena antre?",
      subjudul: "Cerita di komentar",
      ...rentang(6),
    },
  ];
};
const kalimatKanvas = [
  "Jutaan orang menekan tombol beli tiket di detik yang sama.",
  "Semua request itu langsung menghantam server dan database.",
  "Database jadi bottleneck, query menumpuk dan server ikut tumbang.",
  "Solusinya, taruh antrean virtual di depan server.",
  "Lalu tambahkan cache supaya stok tiket tidak selalu dibaca dari database.",
  "Hasilnya, beban tersaring dan database tetap bernapas.",
  "Kamu pernah kena antrean virtual saat war tiket?",
];
tulis(
  "contoh-kanvas",
  await buatVideo({ judul: "War Tiket di Satu Blueprint", rasio: "16:9", bible: bible("cetak-biru", "16:9"), kalimat: kalimatKanvas, buatScene: kanvasWarTiket }),
);
tulis(
  "contoh-kanvas-papan",
  await buatVideo({ judul: "War Tiket di Papan Tulis", rasio: "9:16", bible: bible("papan-tulis", "9:16"), kalimat: kalimatKanvas, buatScene: kanvasWarTiket }),
);

// ---------- Data & Dokumen Visual Storytelling (Papan Biru, 9:16) ----------
// Memperagakan template baru `grafik` (donut, bar) dan `dokumen` (riset/kutipan)
// dengan validasi angka/sumber ketat serta override `efek` kamera per scene.
tulis(
  "contoh-data",
  await buatVideo({
    judul: "Kenapa Halaman Lambat Bikin User Kabur?",
    rasio: "9:16",
    bible: bible("papan-biru", "9:16"),
    kalimat: [
      "Sekitar 53 persen pengunjung mobile meninggalkan halaman jika loading lebih dari 3 detik.",
      "Laporan riset web menunjukkan waktu muat 1 sampai 3 detik menaikkan peluang batal 32 persen.",
      "Bandingkan halaman 1 detik versus 5 detik saat promo besar.",
      "Solusinya pangkas ukuran gambar dan aktifkan cache.",
    ],
    buatScene: ({ rentang, cari }) => [
      {
        id: "s1",
        peran: "hook",
        template: "grafik",
        shot: "dekat",
        efek: "dorong-masuk",
        heading: "53% user langsung kabur",
        heading_tampil: true,
        ...rentang(0),
        grafik: {
          jenis: "donut",
          satuan: "%",
          sumber: "Think With Google",
          data: [
            { id: "kabur", label: "Keluar > 3 detik", nilai: 53, nada: "buruk", pada_kata: cari(0, "53") },
            { id: "bertahan", label: "Tetap menunggu", nilai: 47, nada: "baik", pada_kata: cari(0, "detik.") },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [{ aksi: "lingkari", target: "kabur", pada_kata: cari(0, "53") }],
      },
      {
        id: "s2",
        peran: "isi",
        template: "dokumen",
        shot: "sedang",
        efek: "fokus-kilat",
        heading: "temuan riset web",
        heading_tampil: true,
        ...rentang(1),
        dokumen: {
          bentuk: "riset",
          judul_dokumen: "Mobile Page Speed Benchmarks",
          sumber: "Think With Google",
          paragraf: "Saat waktu muat naik dari 1 detik ke 3 detik, peluang pengunjung batal naik 32 persen.",
          sorotan: [
            { teks: "peluang pengunjung batal naik 32 persen", gaya: "stabilo", pada_kata: cari(1, "32") },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [],
      },
      {
        id: "s3",
        peran: "isi",
        template: "grafik",
        shot: "sedang",
        heading: "1 detik vs 5 detik",
        heading_tampil: true,
        ...rentang(2),
        grafik: {
          jenis: "bar",
          satuan: "detik",
          data: [
            { id: "cepat", label: "Halaman cepat", nilai: 1, nada: "baik", pada_kata: cari(2, "1") },
            { id: "lambat", label: "Saat promo lambat", nilai: 5, nada: "buruk", pada_kata: cari(2, "5") },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [{ aksi: "coret", target: "lambat", pada_kata: cari(2, "5") }],
      },
      {
        id: "s4",
        peran: "penutup",
        template: "title",
        shot: "lebar",
        heading: "Pangkas gambar & cache",
        subjudul: "Biar user tetap bertahan",
        ...rentang(3),
      },
    ],
  }),
);

// ---------- UI Interaktif & Linimasa (UI Animasi, 9:16) ----------
// Memperagakan template baru `antarmuka` (mockup + aksi kursor) dan `linimasa`
// (pola keputusan dan kronologi) serta transisi per scene.
tulis(
  "contoh-interaktif",
  await buatVideo({
    judul: "Cara Pangkas Biaya Langganan SaaS",
    rasio: "9:16",
    bible: bible("ui-animasi", "9:16"),
    kalimat: [
      "Buka panel akun, klik menu billing, lalu tekan tombol jeda.",
      "Pilih jalur terbaik: bayar penuh atau aktifkan mode hemat.",
      "Hari 1 cek log, hari 3 pangkas kuota, hari 7 saldo aman.",
      "Atur ulang langganan sekarang sebelum tagihan naik.",
    ],
    buatScene: ({ rentang, cari }) => [
      {
        id: "s1",
        peran: "hook",
        template: "antarmuka",
        shot: "dekat",
        efek: "dorong-masuk",
        heading: "Jeda lewat menu billing",
        heading_tampil: true,
        ...rentang(0),
        antarmuka: {
          wadah: "browser",
          judul_jendela: "app.contoh.id/billing — Dasbor Tagihan",
          komponen: [
            { id: "nav_billing", jenis: "daftar", label: "Menu Billing & Paket", nilai: "Aktif", nada: "netral" },
            { id: "ringkas_biaya", jenis: "metrik", label: "Tagihan Bulan Ini", nilai: "Rp 490rb", nada: "buruk" },
            { id: "btn_jeda", jenis: "tombol", label: "Jeda Langganan", nada: "baik" },
          ],
          aksi_kursor: [
            { target: "nav_billing", gerakan: "klik", pada_kata: cari(0, "billing,"), catatan: "Buka billing" },
            { target: "btn_jeda", gerakan: "klik", pada_kata: cari(0, "jeda."), catatan: "Jeda 1 klik" },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [],
      },
      {
        id: "s2",
        peran: "isi",
        template: "linimasa",
        shot: "sedang",
        transisi: "potong",
        heading: "Pilih jalur hemat",
        heading_tampil: true,
        ...rentang(1),
        linimasa: {
          pola: "keputusan",
          akar: "Tagihan bulanan naik?",
          titik: [
            { id: "t1", penanda: "OPSI A", judul: "Tetap bayar penuh", detail: "Cocok jika semua kursi tim terpakai", nada: "buruk", pada_kata: cari(1, "bayar") },
            { id: "t2", penanda: "OPSI B", judul: "Aktifkan mode hemat", detail: "Potong biaya hingga 40%", nada: "baik", pada_kata: cari(1, "hemat.") },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [{ aksi: "lingkari", target: "t2", pada_kata: cari(1, "hemat.") }],
      },
      {
        id: "s3",
        peran: "isi",
        template: "linimasa",
        shot: "sedang",
        transisi: "dorong",
        heading: "Evaluasi 7 hari",
        heading_tampil: true,
        ...rentang(2),
        linimasa: {
          pola: "kronologi",
          titik: [
            { id: "h1", penanda: "HARI 1", judul: "Cek log pemakaian", detail: "Catat kursi yang tidak aktif", nada: "netral", pada_kata: cari(2, "1") },
            { id: "h3", penanda: "HARI 3", judul: "Pangkas kuota berlebih", detail: "Turunkan paket sementara", nada: "netral", pada_kata: cari(2, "3") },
            { id: "h7", penanda: "HARI 7", judul: "Saldo lebih aman", detail: "Pengeluaran terkendali", nada: "baik", pada_kata: cari(2, "7") },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [{ aksi: "sorot", target: "h7", pada_kata: cari(2, "7") }],
      },
      {
        id: "s4",
        peran: "penutup",
        template: "title",
        shot: "lebar",
        heading: "Atur ulang sekarang",
        subjudul: "Cek menu billing tiap bulan",
        ...rentang(3),
      },
    ],
  }),
);

// ---------- Editorial Dokumenter & Media Anotasi (Editorial, 9:16) ----------
// Memperagakan tema baru `editorial` dan template baru `media` (Ken Burns + anotasi)
// bersama `grafik` (`angka`) dan `dokumen` (`koran`).
tulis(
  "contoh-editorial",
  await buatVideo({
    judul: "Kenapa Kabel Laut Bawah Samudra Jadi Rebutan?",
    rasio: "9:16",
    bible: bible("editorial", "9:16"),
    kalimat: [
      "Lebih dari 98 persen lalu lintas internet dunia melintas lewat kabel bawah laut.",
      "Laporan industri menunjukkan panjang jaringan kabel global menembus 1,4 juta kilometer.",
      "Satu titik putus di perairan dangkal bisa mengganggu rute finansial antar benua.",
      "Kini perlindungan jalur laut menjadi prioritas keamanan digital.",
    ],
    buatScene: ({ rentang, cari }) => [
      {
        id: "s1",
        peran: "hook",
        template: "grafik",
        shot: "dekat",
        efek: "dorong-masuk",
        heading: "98% internet di bawah laut",
        heading_tampil: true,
        ...rentang(0),
        grafik: {
          jenis: "angka",
          satuan: "%",
          sumber: "TeleGeography",
          data: [
            { id: "kabel", label: "Internet lewat kabel laut", nilai: 98, nada: "netral", pada_kata: cari(0, "98") },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [{ aksi: "lingkari", target: "kabel", pada_kata: cari(0, "laut.") }],
      },
      {
        id: "s2",
        peran: "isi",
        template: "dokumen",
        shot: "sedang",
        heading: "Catatan jaringan global",
        heading_tampil: true,
        ...rentang(1),
        dokumen: {
          bentuk: "koran",
          judul_dokumen: "Peta Infrastruktur Kabel Bawah Laut Global",
          sumber: "TeleGeography Report",
          tanggal: "2026",
          paragraf: "Panjang jaringan kabel serat optik aktif telah menembus 1,4 juta kilometer di seluruh dunia.",
          sorotan: [{ teks: "1,4 juta kilometer", gaya: "garis-bawah", pada_kata: cari(1, "1,4") }],
          status_cek: "lolos-otomatis",
        },
        ketukan: [],
      },
      {
        id: "s3",
        peran: "isi",
        template: "media",
        shot: "sedang",
        heading: "Titik rawan jalur dangkal",
        heading_tampil: true,
        ...rentang(2),
        media: {
          deskripsi: "Kapal perbaikan dan peta rute kabel serat optik melintasi selat perairan dangkal",
          sumber: "Arsip Dokumentasi Kabel Laut",
          gerak: "zoom-masuk",
          anotasi: [
            { id: "a1", bentuk: "lingkari", x: 52, y: 48, lebar: 30, label: "Titik rawan", pada_kata: cari(2, "putus") },
            { id: "a2", bentuk: "panah", x: 74, y: 66, lebar: 22, label: "Rute finansial", pada_kata: cari(2, "finansial") },
          ],
          status_cek: "lolos-otomatis",
        },
        ketukan: [{ aksi: "sorot", target: "a1", pada_kata: cari(2, "putus") }],
      },
      {
        id: "s4",
        peran: "penutup",
        template: "title",
        shot: "lebar",
        heading: "Infrastruktur tak terlihat",
        subjudul: "Menjaga nadi ekonomi digital",
        ...rentang(3),
      },
    ],
  }),
);

if (gagal) {
  console.error("\nAda aturan kaku yang dilanggar.");
  process.exit(1);
}
