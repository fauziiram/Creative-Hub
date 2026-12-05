/**
 * Arahan sutradara per gaya: cara sebuah tema BERCERITA, bukan hanya warnanya.
 * Dibaca skill storyboard dan skill aset supaya tiap gaya menghasilkan
 * susunan scene, ritme, heading, dan aset yang khas.
 *
 * Bobot template:
 * - utama: bahasa visual khas gaya ini; harus mendominasi scene isi.
 * - pendukung: boleh dipakai bila memang paling menjelaskan.
 * - jarang: maksimal satu scene per video.
 * Template yang tidak disebut dianggap pendukung.
 */
import type { TemplateId } from "../library";
import type { TemaId } from "./index";

export type BobotTemplate = "utama" | "pendukung" | "jarang";

export type ArahanGaya = {
  /** Persona sutradara. */
  sutradara: string;
  /** Perangkat naratif utama: bagaimana cerita disusun dari scene ke scene. */
  cara_bercerita: string;
  /** Kecepatan dan pola ukuran shot. */
  ritme: string;
  /** Gaya penulisan heading di layar. */
  heading: string;
  /** Peran maskot dalam cerita. */
  maskot: string;
  /** Panduan isi aset (dipakai skill storyboard dan skill aset). */
  aset: string;
  template: Partial<Record<TemplateId, BobotTemplate>>;
  /** Porsi maksimal scene character (0..1). */
  maks_porsi_karakter: number;
  /** Klise yang harus dihindari di gaya ini. */
  hindari: string[];
  /** Contoh potongan storyboard yang baik untuk gaya ini (untuk LLM). */
  contoh: string;
};

const PAPAN_HINDARI = [
  "kartu atau panel rapi seperti slide presentasi",
  "kode panjang dan terminal (papan bukan IDE)",
  "scene yang mulai dari papan kosong padahal masih membahas gambar yang sama",
];

export const ARAHAN: Record<TemaId, ArahanGaya> = {
  "cetak-biru": {
    sutradara: "arsitek sistem yang menggambar blueprint di meja kerja, tenang dan presisi",
    cara_bercerita:
      "Satu sistem dibangun bertahap. Setiap scene menambah, menyorot, atau mempertanyakan SATU komponen dari sistem yang sama; nama komponen konsisten di semua scene sehingga penonton merasa melihat satu gambar besar yang tumbuh, bukan slide terpisah. Klimaks: seluruh sistem terlihat utuh dan bagian kuncinya disorot.",
    ritme: "tenang; selang-seling shot lebar (seluruh sistem) dan dekat (satu komponen). Mulai dekat di hook, buka lebar di klimaks.",
    heading: "seperti label anotasi teknis: pendek, huruf kecil, boleh memakai tanda → atau ×, tanpa Title Case. Contoh: \"cache → db\", \"bottleneck di sini\".",
    maskot: "sangat jarang; hanya untuk reaksi singkat di hook atau penutup.",
    aset: "node diagram memakai nama komponen yang sama dengan scene sebelumnya; sertakan catatan pinggir (angka kapasitas hanya jika ada di naskah) dan sorot jalur data yang sedang dibahas.",
    template: { diagram: "utama", alur: "utama", compare: "pendukung", code: "pendukung", title: "jarang", character: "jarang", chat: "jarang", list: "jarang" },
    maks_porsi_karakter: 0.15,
    hindari: ["daftar poin generik", "maskot yang cuma muncul berbicara tanpa konteks", "diagram baru dengan nama komponen berbeda untuk sistem yang sama"],
    contoh: `s02 diagram (lebar) ide_visual: "Blueprint kosong; satu kotak 'App' lalu panah ke 'PostgreSQL' tergambar, panah menebal merah saat narasi menyebut ribuan request."
s03 diagram (dekat) ide_visual: "Kamera fokus ke 'PostgreSQL' dari scene sebelumnya; kotak 'Redis' muncul di antaranya dan jalur lama dicoret."`,
  },
  "terminal-malam": {
    sutradara: "developer senior yang live-coding sambil ngobrol santai di malam hari",
    cara_bercerita:
      "Tunjukkan, jangan ceritakan: setiap klaim dibuktikan dengan perintah yang dijalankan atau kode yang diubah. Pola: masalah terlihat di output → coba sesuatu → output berubah → penjelasan singkat. Penonton merasa duduk di sebelah layar.",
    ritme: "cepat; scene pendek. Kebanyakan shot dekat (satu baris/perintah), sesekali sedang untuk memperlihatkan konteks file.",
    heading: "seperti komentar kode atau nama perintah, huruf kecil. Contoh: \"// kenapa lambat?\", \"npm run build\", \"fix: race condition\".",
    maskot: "jarang; kalau muncul, ia bereaksi pada output (kaget saat error, senang saat lolos).",
    aset: "perintah dan output realistis yang saling bersambung antar scene (file, nama variabel, dan angka yang sama); output error ditulis persis seperti tool aslinya.",
    template: { terminal: "utama", code: "utama", compare: "pendukung", list: "pendukung", title: "jarang", character: "jarang", chat: "jarang", diagram: "jarang" },
    maks_porsi_karakter: 0.15,
    hindari: ["diagram kotak-panah abstrak untuk hal yang bisa ditunjukkan dengan output", "heading motivasional", "kode yang tidak pernah dijalankan atau dilihat hasilnya"],
    contoh: `s01 terminal (dekat) ide_visual: "Kursor berkedip, perintah 'npm test' diketik, output merah: 1 failed. Hook langsung dari error."
s02 code (dekat) ide_visual: "Baris penyebab di file yang sama disorot; satu baris dicoret lalu diganti."`,
  },
  cabang: {
    sutradara: "maintainer repo yang menjelaskan riwayat commit ke anggota tim baru",
    cara_bercerita:
      "Cerita berjalan seperti riwayat commit: kronologis, setiap scene adalah satu langkah/commit. Ada percabangan (dua orang bekerja paralel), konflik, lalu penyelesaian. Nama branch dan file konsisten sepanjang video.",
    ritme: "sedang; mulai lebar (grafik branch), lalu dekat ke perintah atau diff, kembali lebar setelah merge.",
    heading: "seperti pesan commit konvensional, huruf kecil. Contoh: \"feat: tambah login\", \"merge conflict!\", \"rebase ke main\".",
    maskot: "jarang; sebagai rekan tim yang bingung lalu paham.",
    aset: "terminal memakai perintah git sungguhan dengan nama branch yang sama antar scene; alur menggambarkan commit sebagai node berurutan.",
    template: { terminal: "utama", alur: "utama", diagram: "utama", compare: "pendukung", code: "pendukung", chat: "pendukung", title: "jarang", character: "jarang", list: "jarang" },
    maks_porsi_karakter: 0.15,
    hindari: ["penjelasan git yang abstrak tanpa contoh repo", "nama branch berbeda-beda tanpa alasan"],
    contoh: `s03 alur (lebar) ide_visual: "Dua branch 'fitur-a' dan 'fitur-b' bercabang dari main; masing-masing mendapat satu commit."
s04 terminal (dekat) ide_visual: "'git merge fitur-b' diketik, output CONFLICT di app.ts."`,
  },
  "log-debug": {
    sutradara: "SRE yang menceritakan postmortem insiden seperti cerita detektif",
    cara_bercerita:
      "Kronologi insiden: gejala → dugaan pertama (ternyata salah, dicoret) → bukti dari log → akar masalah → perbaikan → pelajaran. Ketegangan dibangun dari waktu yang terus berjalan. Penonton ikut menebak.",
    ritme: "tegang di awal (shot dekat, scene pendek), melambat saat akar masalah ditemukan (shot lebar menjelaskan).",
    heading: "berformat waktu atau fase insiden. Contoh: \"T+0 · alarm bunyi\", \"T+12m · dugaan salah\", \"akar masalah\".",
    maskot: "jarang; sebagai engineer on-call yang panik lalu lega.",
    aset: "log dan output dengan stempel waktu; chat dipakai untuk pesan alert atau obrolan tim on-call; diagram menandai komponen yang gagal (coret) dan yang benar-benar bermasalah (lingkari).",
    template: { terminal: "utama", diagram: "utama", chat: "utama", code: "pendukung", compare: "pendukung", alur: "pendukung", title: "jarang", list: "jarang", character: "jarang" },
    maks_porsi_karakter: 0.15,
    hindari: ["membuka dengan definisi atau teori", "langsung memberi jawaban tanpa dugaan yang salah dulu"],
    contoh: `s01 chat (dekat) ide_visual: "Notifikasi alert beruntun di grup on-call pukul 02:13: 'checkout 500 error'."
s03 diagram (lebar) ide_visual: "Arsitektur checkout; 'database' dilingkari sebagai tersangka lalu dicoret karena metriknya normal."`,
  },
  "langit-pagi": {
    sutradara: "guru sains ceria yang menjelaskan ke penonton umum, penuh analogi sehari-hari",
    cara_bercerita:
      "Mulai dari pengalaman sehari-hari penonton, lalu satu analogi benda nyata yang dipakai konsisten sepanjang video. Maskot penasaran bertanya dan bereaksi; penjelasan datang sebagai jawaban atas pertanyaannya.",
    ritme: "riang; banyak shot sedang, shot dekat untuk momen 'oh begitu!'.",
    heading: "pertanyaan atau seruan pendek seperti stiker. Contoh: \"kok bisa?\", \"ternyata!\", \"mirip antre kasir\".",
    maskot: "tokoh utama yang penasaran; di setiap kemunculan ia memegang benda, menunjuk, atau bereaksi terhadap sesuatu yang terlihat.",
    aset: "ikon benda sehari-hari untuk analogi; alur langkah demi langkah dengan label sederhana tanpa jargon.",
    template: { character: "utama", alur: "utama", compare: "utama", list: "pendukung", diagram: "pendukung", title: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    maks_porsi_karakter: 0.4,
    hindari: ["jargon tanpa analogi", "panel teknis yang kaku"],
    contoh: `s01 character (dekat) ide_visual: "Maskot memegang segelas es yang mencair, wajah kaget: kenapa es mengapung?"
s02 compare (sedang) ide_visual: "Es vs air: dua sisi, partikel renggang vs rapat."`,
  },
  "merah-muda": {
    sutradara: "teman yang paham kesehatan, hangat dan menenangkan, tidak menggurui",
    cara_bercerita:
      "Maskot organ adalah tokoh yang mengalami cerita: apa yang ia rasakan saat kita melakukan kebiasaan tertentu. Gunakan sebab → akibat di tubuh, dan mitos vs fakta (mitos dicoret). Tutup dengan satu kebiasaan kecil yang bisa dicoba.",
    ritme: "lembut; shot sedang, dekat pada ekspresi maskot di momen emosional.",
    heading: "kalimat pendek yang hangat, boleh dari sudut pandang maskot. Contoh: \"aku kelelahan…\", \"mitos!\", \"cukup 2 gelas\".",
    maskot: "tokoh utama yang ekspresinya mengikuti kondisi tubuh dalam cerita (lelah, lega, senang).",
    aset: "alur sebab-akibat sederhana; compare mitos vs fakta dengan nada buruk/baik; hindari angka medis yang tidak ada di naskah.",
    template: { character: "utama", alur: "utama", compare: "utama", list: "pendukung", title: "jarang", diagram: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    maks_porsi_karakter: 0.45,
    hindari: ["menakut-nakuti", "istilah medis tanpa penjelasan", "klaim pengobatan"],
    contoh: `s02 character (sedang) ide_visual: "Maskot ginjal terengah memegang botol kosong; ekspresi lelah."
s03 compare (sedang) ide_visual: "Mitos 'minum saat haus saja' dicoret, fakta di sisi lain dilingkari."`,
  },
  "papan-tulis": {
    sutradara: "dosen yang menjelaskan dengan kapur di papan tulis hijau, satu papan dibangun sampai penuh",
    cara_bercerita:
      "Papan diisi bertahap. Scene berikutnya MELANJUTKAN gambar yang sama (menambah node, panah, atau coretan), bukan menghapus papan. Kesalahan dicoret, insight dilingkari. Di akhir, papan penuh menjadi ringkasan visual.",
    ritme: "sedang dan berirama tangan menulis; shot dekat saat menulis detail, lebar saat melihat papan utuh.",
    heading: "tulisan kapur singkat, huruf kecil, boleh tanda tanya atau panah. Contoh: \"kenapa macet?\", \"solusi →\".",
    maskot: "stickman kecil di pojok papan yang menunjuk atau bereaksi; jarang jadi fokus.",
    aset: "diagram dan list ditulis seperti di papan: label pendek, catatan pinggir 1–2 kata; tentukan apa yang dicoret dan dilingkari.",
    template: { diagram: "utama", list: "utama", compare: "utama", alur: "pendukung", title: "jarang", character: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    maks_porsi_karakter: 0.15,
    hindari: PAPAN_HINDARI,
    contoh: `s02 diagram (lebar) ide_visual: "Kapur menggambar 'User' → 'Server'; tulisan '1 juta?' di pinggir."
s03 diagram (dekat) ide_visual: "Lanjutan papan yang sama: panah ke 'Server' dicoret, 'Antrean' ditulis di tengahnya dan dilingkari."`,
  },
  "papan-biru": {
    sutradara: "pengajar les yang memecah konsep menjadi langkah berurut di papan biru kelas",
    cara_bercerita:
      "Struktur pelajaran: definisi singkat → contoh konkret → kesalahan umum (dicoret) → aturan yang benar (dilingkari) → rangkuman berbingkai. Setiap langkah bernomor dan dibangun di atas langkah sebelumnya.",
    ritme: "teratur; shot sedang untuk tiap langkah, lebar untuk rangkuman.",
    heading: "seperti judul langkah di papan: bernomor atau berlabel. Contoh: \"1. definisi\", \"contoh\", \"salah kaprah\".",
    maskot: "stickman sebagai murid yang bertanya; jarang.",
    aset: "list bernomor yang ringkas, alur langkah demi langkah, diagram konsep dengan catatan pinggir.",
    template: { list: "utama", alur: "utama", diagram: "utama", compare: "pendukung", title: "jarang", character: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    maks_porsi_karakter: 0.15,
    hindari: PAPAN_HINDARI,
    contoh: `s02 list (sedang) ide_visual: "Langkah 1–3 ditulis kapur satu per satu, langkah 2 dilingkari kuning."
s04 compare (sedang) ide_visual: "Salah kaprah di kiri dicoret merah, cara benar di kanan diberi centang."`,
  },
  "doodle-sketsa": {
    sutradara: "pembuat sketchnote yang mencorat-coret ide di buku catatan dengan spidol",
    cara_bercerita:
      "Setiap gagasan diwujudkan sebagai doodle metafora (mis. bottleneck = leher botol, cache = laci meja). Lompatan ide asosiatif yang lucu tapi tepat. Metafora yang sama dipakai ulang supaya penonton mengingatnya.",
    ritme: "ringan dan lincah; banyak shot sedang, sesekali dekat pada coretan lucu.",
    heading: "coretan tangan pendek yang santai, boleh dengan emotikon teks. Contoh: \"laci ajaib\", \"eh, macet :(\".",
    maskot: "stickman sebagai tokoh di dalam doodle yang menjalani metafora.",
    aset: "ikon dipakai sebagai metafora benda; compare dan alur dengan label santai; tentukan coretan dan lingkaran.",
    template: { compare: "utama", alur: "utama", list: "utama", diagram: "pendukung", character: "pendukung", title: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    maks_porsi_karakter: 0.25,
    hindari: ["istilah teknis tanpa metafora", "layout simetris kaku seperti slide"],
    contoh: `s02 alur (sedang) ide_visual: "Doodle leher botol: banyak bola (request) berdesakan masuk ke satu lubang kecil."
s03 compare (sedang) ide_visual: "Laci kecil di meja (cache) vs gudang jauh (database); stickman berlari ke gudang dicoret."`,
  },
  "ui-animasi": {
    sutradara: "product designer yang mendemokan alur aplikasi langkah demi langkah",
    cara_bercerita:
      "Walkthrough alur pengguna: tunjukkan antarmuka, bukan konsep abstrak. Pola: masalah UX terlihat → aksi pengguna (klik, ketik, geser) → state berubah → hasil. Bandingkan sebelum dan sesudah.",
    ritme: "halus dan rapi; shot dekat pada elemen yang berubah, sedang untuk layar utuh.",
    heading: "microcopy seperti label UI, singkat dan sentence case. Contoh: \"Sebelum\", \"Klik simpan\", \"Loading 3 detik\".",
    maskot: "kursor sebagai jari pengguna; jarang tampil sebagai karakter berbicara.",
    aset: "chat dan compare menggambarkan layar aplikasi; alur menggambarkan perpindahan state; teks UI realistis dan pendek.",
    template: { chat: "utama", alur: "utama", compare: "utama", list: "pendukung", code: "pendukung", title: "jarang", diagram: "pendukung", terminal: "jarang", character: "jarang" },
    maks_porsi_karakter: 0.15,
    hindari: ["diagram arsitektur backend", "heading berteriak huruf besar semua"],
    contoh: `s01 compare (sedang) ide_visual: "Dua layar checkout: kiri spinner berputar lama, kanan skeleton loading lalu konten muncul."
s02 alur (dekat) ide_visual: "Klik tombol 'Bayar' → state 'memproses' → centang hijau."`,
  },
  stickman: {
    sutradara: "pendongeng komik stickman yang membuat konsep jadi cerita tokoh",
    cara_bercerita:
      "Ada satu tokoh stickman dengan masalah nyata. Cerita tiga babak: masalah → usaha yang gagal (dicoret) → penemuan → hasil. Konsep teknis muncul sebagai alat yang dipakai tokoh. Emosi tokoh berubah mengikuti cerita.",
    ritme: "seperti panel komik; selang-seling shot sedang (tokoh) dan dekat (detail/ekspresi).",
    heading: "seperti teks komik atau gelembung pikiran. Contoh: \"aduh…\", \"coba cara lain\", \"berhasil!\".",
    maskot: "tokoh utama; setiap kemunculan punya aksi dan ekspresi berbeda yang mengikuti emosi cerita.",
    aset: "compare dan alur menggambarkan pilihan atau langkah yang diambil tokoh; ikon sebagai properti yang dipegang tokoh.",
    template: { character: "utama", compare: "utama", alur: "utama", list: "pendukung", diagram: "pendukung", title: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    maks_porsi_karakter: 0.5,
    hindari: ["tokoh yang hanya berdiri dan berbicara", "ekspresi sama berturut-turut"],
    contoh: `s01 character (sedang) ide_visual: "Stickman menatap layar yang loading terus, ekspresi kesal."
s03 compare (sedang) ide_visual: "Dua jalan pilihan si stickman: beli server lebih besar (dicoret) vs pasang cache."`,
  },
};

export const arahanDari = (id: TemaId): ArahanGaya => ARAHAN[id];

/** Bobot template di gaya ini (default pendukung). */
export const bobotTemplate = (a: ArahanGaya, t: TemplateId): BobotTemplate => a.template[t] ?? "pendukung";
