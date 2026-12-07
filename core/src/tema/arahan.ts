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
  /** Panduan isi aset (dipakai skill storyboard dan skill aset). */
  aset: string;
  template: Partial<Record<TemplateId, BobotTemplate>>;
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
    aset: "node diagram memakai nama komponen yang sama dengan scene sebelumnya; sertakan catatan pinggir (angka kapasitas hanya jika ada di naskah) dan sorot jalur data yang sedang dibahas.",
    template: { diagram: "utama", alur: "utama", compare: "pendukung", code: "pendukung", title: "jarang", chat: "jarang", list: "jarang" },
    hindari: ["daftar poin generik", "diagram baru dengan nama komponen berbeda untuk sistem yang sama"],
    contoh: `s02 diagram (lebar) ide_visual: "Blueprint kosong; satu kotak 'App' lalu panah ke 'PostgreSQL' tergambar, panah menebal merah saat narasi menyebut ribuan request."
s03 diagram (dekat) ide_visual: "Kamera fokus ke 'PostgreSQL' dari scene sebelumnya; kotak 'Redis' muncul di antaranya dan jalur lama dicoret."`,
  },
  "terminal-malam": {
    sutradara: "developer senior yang live-coding sambil ngobrol santai di malam hari",
    cara_bercerita:
      "Tunjukkan, jangan ceritakan: setiap klaim dibuktikan dengan perintah yang dijalankan atau kode yang diubah. Pola: masalah terlihat di output → coba sesuatu → output berubah → penjelasan singkat. Penonton merasa duduk di sebelah layar.",
    ritme: "cepat; scene pendek. Kebanyakan shot dekat (satu baris/perintah), sesekali sedang untuk memperlihatkan konteks file.",
    heading: "seperti komentar kode atau nama perintah, huruf kecil. Contoh: \"// kenapa lambat?\", \"npm run build\", \"fix: race condition\".",
    aset: "perintah dan output realistis yang saling bersambung antar scene (file, nama variabel, dan angka yang sama); output error ditulis persis seperti tool aslinya.",
    template: { terminal: "utama", code: "utama", compare: "pendukung", list: "pendukung", title: "jarang", chat: "jarang", diagram: "jarang" },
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
    aset: "terminal memakai perintah git sungguhan dengan nama branch yang sama antar scene; alur menggambarkan commit sebagai node berurutan.",
    template: { terminal: "utama", alur: "utama", diagram: "utama", compare: "pendukung", code: "pendukung", chat: "pendukung", title: "jarang", list: "jarang" },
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
    aset: "log dan output dengan stempel waktu; chat dipakai untuk pesan alert atau obrolan tim on-call; linimasa cocok untuk kronologi T+0..T+N insiden; diagram menandai komponen yang gagal (coret) dan yang benar-benar bermasalah (lingkari).",
    template: { terminal: "utama", diagram: "utama", chat: "utama", linimasa: "pendukung", code: "pendukung", compare: "pendukung", alur: "pendukung", title: "jarang", list: "jarang" },
    hindari: ["membuka dengan definisi atau teori", "langsung memberi jawaban tanpa dugaan yang salah dulu"],
    contoh: `s01 chat (dekat) ide_visual: "Notifikasi alert beruntun di grup on-call pukul 02:13: 'checkout 500 error'."
s03 diagram (lebar) ide_visual: "Arsitektur checkout; 'database' dilingkari sebagai tersangka lalu dicoret karena metriknya normal."`,
  },
  "langit-pagi": {
    sutradara: "guru sains ceria yang menjelaskan ke penonton umum, penuh analogi sehari-hari",
    cara_bercerita:
      "Mulai dari pengalaman sehari-hari penonton, lalu satu analogi benda nyata yang dipakai konsisten sepanjang video. Seorang tokoh (aktor orang) penasaran mengalami kejadiannya; penjelasan datang sebagai jawaban atas rasa penasarannya.",
    ritme: "riang; banyak shot sedang, shot dekat untuk momen 'oh begitu!'.",
    heading: "pertanyaan atau seruan pendek seperti stiker. Contoh: \"kok bisa?\", \"ternyata!\", \"mirip antre kasir\".",
    aset: "ikon benda sehari-hari untuk analogi; alur langkah demi langkah dengan label sederhana tanpa jargon.",
    template: { alur: "utama", compare: "utama", list: "pendukung", diagram: "pendukung", title: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    hindari: ["jargon tanpa analogi", "panel teknis yang kaku"],
    contoh: `s01 adegan (dekat) ide_visual: "Seorang tokoh menatap gelas es; es bergetar lalu mengapung, tokoh berubah bingung lalu senang saat jawabannya muncul."
s02 compare (sedang) ide_visual: "Es vs air: dua sisi, partikel renggang vs rapat."`,
  },
  "merah-muda": {
    sutradara: "teman yang paham kesehatan, hangat dan menenangkan, tidak menggurui",
    cara_bercerita:
      "Tubuh digambarkan lewat tokoh dan benda yang mengalami cerita: apa yang terjadi saat kita melakukan kebiasaan tertentu. Gunakan sebab → akibat di tubuh, dan mitos vs fakta (mitos dicoret). Tutup dengan satu kebiasaan kecil yang bisa dicoba.",
    ritme: "lembut; shot sedang, dekat pada reaksi tokoh di momen emosional.",
    heading: "kalimat pendek yang hangat, boleh dari sudut pandang tokoh. Contoh: \"aku kelelahan…\", \"mitos!\", \"cukup 2 gelas\".",
    aset: "alur sebab-akibat sederhana; compare mitos vs fakta dengan nada buruk/baik; hindari angka medis yang tidak ada di naskah.",
    template: { alur: "utama", compare: "utama", list: "pendukung", title: "jarang", diagram: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    hindari: ["menakut-nakuti", "istilah medis tanpa penjelasan", "klaim pengobatan"],
    contoh: `s02 adegan (sedang) ide_visual: "Seorang tokoh lelah di samping jam yang berputar lama; koin air habis, tokoh berubah panik."
s03 compare (sedang) ide_visual: "Mitos 'minum saat haus saja' dicoret, fakta di sisi lain dilingkari."`,
  },
  "papan-tulis": {
    sutradara: "dosen yang menjelaskan dengan kapur di papan tulis hijau, satu papan dibangun sampai penuh",
    cara_bercerita:
      "Papan diisi bertahap. Scene berikutnya MELANJUTKAN gambar yang sama (menambah node, panah, atau coretan), bukan menghapus papan. Kesalahan dicoret, insight dilingkari. Di akhir, papan penuh menjadi ringkasan visual.",
    ritme: "sedang dan berirama tangan menulis; shot dekat saat menulis detail, lebar saat melihat papan utuh.",
    heading: "tulisan kapur singkat, huruf kecil, boleh tanda tanya atau panah. Contoh: \"kenapa macet?\", \"solusi →\".",
    aset: "diagram dan list ditulis seperti di papan: label pendek, catatan pinggir 1–2 kata; untuk angka atau kutipan pakai grafik/dokumen bergaya coretan kapur; tentukan apa yang dicoret dan dilingkari.",
    template: { diagram: "utama", list: "utama", compare: "utama", alur: "pendukung", grafik: "pendukung", dokumen: "pendukung", title: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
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
    aset: "list bernomor yang ringkas, alur langkah demi langkah, diagram konsep dengan catatan pinggir.",
    template: { list: "utama", alur: "utama", diagram: "utama", compare: "pendukung", title: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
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
    aset: "ikon dipakai sebagai metafora benda; compare dan alur dengan label santai; tentukan coretan dan lingkaran.",
    template: { compare: "utama", alur: "utama", list: "utama", diagram: "pendukung", title: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    hindari: ["istilah teknis tanpa metafora", "layout simetris kaku seperti slide"],
    contoh: `s02 alur (sedang) ide_visual: "Doodle leher botol: banyak bola (request) berdesakan masuk ke satu lubang kecil."
s03 compare (sedang) ide_visual: "Laci kecil di meja (cache) vs gudang jauh (database); tokoh berlari ke gudang dicoret."`,
  },
  "ui-animasi": {
    sutradara: "product designer yang mendemokan alur aplikasi langkah demi langkah",
    cara_bercerita:
      "Walkthrough alur pengguna: tunjukkan antarmuka, bukan konsep abstrak. Pola: masalah UX terlihat → aksi pengguna (klik, ketik, geser) → state berubah → hasil. Bandingkan sebelum dan sesudah.",
    ritme: "halus dan rapi; shot dekat pada elemen yang berubah, sedang untuk layar utuh.",
    heading: "microcopy seperti label UI, singkat dan sentence case. Contoh: \"Sebelum\", \"Klik simpan\", \"Loading 3 detik\".",
    aset: "antarmuka menampilkan layar browser/ponsel beserta gerakan kursor klik nyata; chat dan compare menggambarkan layar aplikasi; alur menggambarkan perpindahan state; teks UI realistis dan pendek.",
    template: { antarmuka: "utama", media: "pendukung", chat: "utama", alur: "utama", compare: "utama", list: "pendukung", code: "pendukung", title: "jarang", diagram: "pendukung", terminal: "jarang" },
    hindari: ["diagram arsitektur backend", "heading berteriak huruf besar semua"],
    contoh: `s01 compare (sedang) ide_visual: "Dua layar checkout: kiri spinner berputar lama, kanan skeleton loading lalu konten muncul."
s02 alur (dekat) ide_visual: "Klik tombol 'Bayar' → state 'memproses' → centang hijau."`,
  },
  stickman: {
    sutradara: "pendongeng komik yang membuat konsep jadi cerita tokoh orang",
    cara_bercerita:
      "Ada satu tokoh (aktor orang) dengan masalah nyata. Cerita tiga babak: masalah → usaha yang gagal (dicoret) → penemuan → hasil. Konsep teknis muncul sebagai alat yang dipakai tokoh. Emosi tokoh berubah mengikuti cerita.",
    ritme: "seperti panel komik; selang-seling shot sedang (tokoh) dan dekat (detail/ekspresi).",
    heading: "seperti teks komik atau gelembung pikiran. Contoh: \"aduh…\", \"coba cara lain\", \"berhasil!\".",
    aset: "compare dan alur menggambarkan pilihan atau langkah yang diambil tokoh; adegan memperlihatkan tokoh beraksi dengan benda (laptop, ponsel, tiket, koin).",
    template: { compare: "utama", alur: "utama", list: "pendukung", diagram: "pendukung", title: "jarang", code: "jarang", terminal: "jarang", chat: "jarang" },
    hindari: ["tokoh yang hanya berdiri tanpa aksi", "keadaan tokoh sama berturut-turut"],
    contoh: `s01 adegan (sedang) ide_visual: "Seorang tokoh menatap laptop yang terus memuat; jam berputar lama, tokoh berubah panik."
s03 compare (sedang) ide_visual: "Dua jalan pilihan si tokoh: beli server lebih besar (dicoret) vs pasang cache."`,
  },
  editorial: {
    sutradara: "jurnalis investigasi dan editor dokumenter fakta yang lugas serta berbasis bukti",
    cara_bercerita:
      "Buka dengan temuan atau angka kunci yang mengejutkan, buktikan dengan kutipan dokumen resmi/riset/koran, urutkan kronologi kejadiannya di linimasa, lalu tunjukkan dampak nyatanya. Setiap klaim ditopang sumber yang jelas.",
    ritme: "terukur dan berwibawa; shot sedang untuk bukti dokumen dan grafik, shot dekat untuk sorotan kalimat kunci atau foto B-Roll.",
    heading: "seperti subjudul koran/dokumenter: singkat, faktual, jelas. Contoh: \"Temuan riset\", \"2019 → 2026\", \"Dampak nyata\".",
    aset: "dokumen memakai kutipan faktual dan sorotan stabilo/garis-bawah; grafik membawa angka akurat dengan sumber; media menampilkan foto/cuplikan dengan Ken Burns dan anotasi panah/lingkaran.",
    template: { dokumen: "utama", grafik: "utama", media: "utama", linimasa: "utama", compare: "pendukung", diagram: "pendukung", antarmuka: "pendukung", adegan: "jarang", title: "jarang", list: "jarang" },
    hindari: ["klaim sensasional tanpa sumber", "kode atau terminal jika bukan topik pemrograman", "terlalu banyak daftar teks"],
    contoh: `s01 grafik (dekat) ide_visual: "Donut besar menyorot angka 53% pengguna keluar sebelum 3 detik."
s02 dokumen (sedang) ide_visual: "Potongan halaman riset dengan kalimat temuan kunci distabilo dan label sumber di sudut bawah."`,
  },
};

export const arahanDari = (id: TemaId): ArahanGaya => ARAHAN[id];

/** Bobot template di gaya ini (default pendukung). */
/** Adegan (ilustrasi animasi minim teks) adalah bentuk utama di semua gaya. */
export const bobotTemplate = (a: ArahanGaya, t: TemplateId): BobotTemplate => a.template[t] ?? (t === "adegan" ? "utama" : "pendukung");
