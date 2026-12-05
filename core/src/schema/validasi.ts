/**
 * Pemeriksa aturan untuk data video (PRD §8). Aturan "kaku" menghalangi
 * render, aturan "saran" hanya peringatan. Dipakai juga oleh perintah `hub cek`.
 */
import { ATURAN } from "../config/aturan";
import { RASIO } from "../config/rasio";
import { KARAKTER } from "../library";
import { GERAK } from "../tema/gerak";
import { hitungWaktuScene } from "../lib/waktu";
import { karakterUtama, type Scene, type VideoProps } from ".";

export type HasilAturan = {
  aturan: string;
  jenis: "kaku" | "saran";
  artefak: string;
  pesan: string;
};

const jumlahKata = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Id bagian aset yang boleh jadi target ketukan munculkan/sorot. */
const targetAset = (s: Scene): Set<string> => {
  const t = new Set<string>();
  s.kode?.baris.forEach((_, i) => t.add(String(i + 1)));
  s.poin?.forEach((_, i) => t.add(String(i + 1)));
  s.diagram?.node.forEach((n) => t.add(n.id));
  s.diagram?.edge.forEach((e) => t.add(`${e.dari}->${e.ke}`));
  s.compare?.sisi.forEach((x) => t.add(x.id));
  return t;
};

export const periksaVideo = (props: VideoProps, fps = 30): HasilAturan[] => {
  const hasil: HasilAturan[] = [];
  const kaku = (aturan: string, artefak: string, pesan: string) => hasil.push({ aturan, jenis: "kaku", artefak, pesan });
  const saran = (aturan: string, artefak: string, pesan: string) => hasil.push({ aturan, jenis: "saran", artefak, pesan });

  const { transkrip, scenes } = props;
  const { kata, kalimat } = transkrip;
  const batas = RASIO[props.rasio].aset;

  // --- Transkrip: urutan kata dan kalimat ---
  kata.forEach((k, idx) => {
    if (k.i !== idx) kaku("transkrip-indeks", `kata ${idx}`, `Indeks kata ${k.i}, seharusnya ${idx}`);
    if (k.selesai_ms <= k.mulai_ms) kaku("transkrip-waktu", `kata ${idx}`, `"${k.teks}" selesai sebelum atau tepat saat mulai`);
    const sebelum = kata[idx - 1];
    if (sebelum && k.mulai_ms < sebelum.selesai_ms) kaku("transkrip-waktu", `kata ${idx}`, `"${k.teks}" tumpang tindih dengan kata sebelumnya`);
  });
  kalimat.forEach((k, idx) => {
    const awal = idx === 0 ? 0 : kalimat[idx - 1].kata_selesai + 1;
    if (k.i !== idx || k.kata_mulai !== awal || k.kata_selesai < k.kata_mulai)
      kaku("transkrip-kalimat", `kalimat ${idx}`, "Kalimat harus berurutan tanpa celah");
  });
  if (kalimat[kalimat.length - 1].kata_selesai !== kata.length - 1)
    kaku("transkrip-kalimat", "transkrip", "Kalimat terakhir harus berakhir di kata terakhir");
  if (hasil.length) return hasil;

  // --- Cakupan scene: tanpa celah, tanpa tumpang tindih, batas di kalimat ---
  if (scenes[0].kalimat_mulai !== 0) kaku("8.4-2", scenes[0].id, "Scene pertama harus mulai di kalimat 0");
  if (scenes[scenes.length - 1].kalimat_selesai !== kalimat.length - 1)
    kaku("8.4-2", scenes[scenes.length - 1].id, `Scene terakhir harus berakhir di kalimat ${kalimat.length - 1}`);
  if (scenes[0].peran !== "hook") kaku("8.4-1", scenes[0].id, "Scene pertama harus berperan hook");

  const ids = new Set<string>();
  scenes.forEach((s, idx) => {
    if (ids.has(s.id)) kaku("scene-id", s.id, "Id scene ganda");
    ids.add(s.id);
    if (s.kalimat_selesai < s.kalimat_mulai || s.kalimat_selesai >= kalimat.length) {
      kaku("8.4-2", s.id, "Rentang kalimat tidak valid");
      return;
    }
    const berikut = scenes[idx + 1];
    if (berikut && berikut.kalimat_mulai !== s.kalimat_selesai + 1)
      kaku("8.4-2", s.id, `Ada celah atau tumpang tindih sebelum ${berikut.id}`);

    const kMulai = kalimat[s.kalimat_mulai].kata_mulai;
    const kSelesai = kalimat[s.kalimat_selesai].kata_selesai;
    const dalam = (i: number) => i >= kMulai && i <= kSelesai;
    const cekKata = (i: number, apa: string, aturan: string) => {
      if (!dalam(i)) kaku(aturan, s.id, `${apa} di kata ${i}, di luar rentang scene (${kMulai}–${kSelesai})`);
    };
    const urut = (xs: number[], apa: string, aturan: string) => {
      for (let i = 1; i < xs.length; i++) if (xs[i] < xs[i - 1]) kaku(aturan, s.id, `${apa} ${i + 1} terjadi sebelum ${apa.toLowerCase()} ${i}`);
    };

    if (jumlahKata(s.heading) > ATURAN.scene.heading_maks_kata)
      kaku("8.4-6", s.id, `Heading ${jumlahKata(s.heading)} kata, batas ${ATURAN.scene.heading_maks_kata}`);

    // Karakter dan ekspresi harus ada di library (kecuali mode tanpa maskot).
    const karakterId = s.karakter?.id ?? karakterUtama(props.bible);
    const ekspresiAda = (e: string) => (karakterId ? (KARAKTER[karakterId].ekspresi as readonly string[]).includes(e) : false);
    if (s.karakter && (!karakterId || !ekspresiAda(s.karakter.ekspresi)))
      kaku("library-ekspresi", s.id, karakterId ? `Ekspresi "${s.karakter.ekspresi}" tidak ada pada karakter ${karakterId}` : "Mode tanpa maskot tidak memakai karakter");

    // Template butuh datanya.
    const butuh: Partial<Record<Scene["template"], unknown>> = {
      character: s.karakter,
      list: s.poin,
      code: s.kode,
      terminal: s.terminal,
      diagram: s.diagram,
      compare: s.compare,
      chat: s.chat,
      alur: s.alur,
    };
    if (s.template in butuh && !butuh[s.template]) kaku(`template-${s.template}`, s.id, `Template ${s.template} butuh datanya`);

    // List
    if (s.template === "list" && s.poin) {
      if (s.poin.length < ATURAN.list.min_poin || s.poin.length > ATURAN.list.maks_poin)
        kaku("template-list", s.id, `List butuh ${ATURAN.list.min_poin}–${ATURAN.list.maks_poin} poin, ada ${s.poin.length}`);
      s.poin.forEach((p, i) => {
        if (jumlahKata(p.teks) > ATURAN.list.maks_kata_per_poin) kaku("template-list", s.id, `Poin ${i + 1} lebih dari ${ATURAN.list.maks_kata_per_poin} kata`);
        cekKata(p.pada_kata, `Poin ${i + 1}`, "template-list");
      });
      urut(s.poin.map((p) => p.pada_kata), "Poin", "template-list");
    }

    // Code (PRD §8.5)
    if (s.kode) {
      if (s.kode.baris.length > batas.kode_baris) kaku("8.5-code", s.id, `Kode ${s.kode.baris.length} baris, batas ${batas.kode_baris} untuk ${props.rasio}`);
      s.kode.baris.forEach((b, i) => {
        if (b.length > batas.kode_karakter) kaku("8.5-code", s.id, `Baris kode ${i + 1} ${b.length} karakter, batas ${batas.kode_karakter}`);
      });
      if (s.kode.token && s.kode.token.length !== s.kode.baris.length) kaku("8.5-code", s.id, "Jumlah baris token tidak sama dengan jumlah baris kode");
    }

    // Terminal
    if (s.terminal) {
      if (s.terminal.baris.length > batas.terminal_baris) kaku("8.5-terminal", s.id, `Terminal ${s.terminal.baris.length} baris, batas ${batas.terminal_baris}`);
      s.terminal.baris.forEach((b, i) => {
        if (b.pada_kata !== undefined) cekKata(b.pada_kata, `Baris terminal ${i + 1}`, "8.5-terminal");
        if (/rm\s+-rf\s+\/(\s|$)|mkfs|:\(\)\s*\{|dd\s+if=.*of=\/dev\//.test(b.teks)) kaku("8.5-terminal", s.id, `Baris terminal ${i + 1} berisi perintah berbahaya`);
      });
    }

    // Diagram
    if (s.diagram) {
      const node = new Set(s.diagram.node.map((n) => n.id));
      if (s.diagram.node.length > batas.diagram_node) kaku("8.5-diagram", s.id, `Diagram ${s.diagram.node.length} node, batas ${batas.diagram_node}`);
      s.diagram.node.forEach((n) => {
        if (jumlahKata(n.label) > 3) kaku("8.5-diagram", s.id, `Label node "${n.label}" lebih dari 3 kata`);
      });
      s.diagram.edge.forEach((e) => {
        if (!node.has(e.dari) || !node.has(e.ke)) kaku("8.5-diagram", s.id, `Edge ${e.dari}->${e.ke} merujuk node yang tidak ada`);
      });
    }

    // Compare: angka hanya boleh jika ada di naskah.
    if (s.compare) {
      const teksNaskah = kata.map((k) => k.teks).join(" ");
      s.compare.sisi.forEach((x) => {
        for (const angka of `${x.judul} ${x.poin.join(" ")}`.match(/\d+(?:[.,]\d+)?/g) ?? []) {
          if (!teksNaskah.includes(angka)) kaku("8.5-compare", s.id, `Angka "${angka}" di sisi "${x.judul}" tidak ada di naskah`);
        }
      });
    }

    // Chat
    if (s.chat) {
      s.chat.pesan.forEach((p, i) => {
        cekKata(p.pada_kata, `Pesan ${i + 1}`, "template-chat");
        if (p.teks.length > 80) kaku("template-chat", s.id, `Pesan ${i + 1} lebih dari 80 karakter`);
      });
      urut(s.chat.pesan.map((p) => p.pada_kata), "Pesan", "template-chat");
    }

    // Alur
    if (s.alur) {
      const node = new Set(s.alur.node.map((n) => n.id));
      s.alur.langkah.forEach((l, i) => {
        if (!node.has(l.dari) || (l.ke && !node.has(l.ke))) kaku("template-alur", s.id, `Langkah ${i + 1} merujuk node yang tidak ada`);
        if (jumlahKata(l.label) > 3) kaku("template-alur", s.id, `Label langkah ${i + 1} lebih dari 3 kata`);
        cekKata(l.pada_kata, `Langkah ${i + 1}`, "template-alur");
      });
      urut(s.alur.langkah.map((l) => l.pada_kata), "Langkah", "template-alur");
    }

    // Ketukan
    const target = targetAset(s);
    s.ketukan.forEach((k, i) => {
      cekKata(k.pada_kata, `Ketukan ${i + 1}`, "ketukan");
      if (k.aksi === "ekspresi" && (!karakterId || !ekspresiAda(k.nilai)))
        kaku("ketukan", s.id, karakterId ? `Ekspresi "${k.nilai}" tidak ada pada karakter ${karakterId}` : "Mode tanpa maskot tidak memakai ekspresi karakter");
      if (k.aksi !== "ekspresi" && !target.has(k.target)) kaku("ketukan", s.id, `Target ketukan "${k.target}" tidak ada di aset scene`);
    });

    // Aset yang perlu dicek pemilik (menghalangi gerbang storyboard, bukan pratinjau).
    for (const [nama, aset] of [["kode", s.kode], ["terminal", s.terminal]] as const) {
      if (aset?.status_cek === "perlu-cek") saran("8.5-cek", s.id, `Aset ${nama} perlu dicek sebelum storyboard disetujui`);
    }
  });

  if (hasil.some((h) => h.jenis === "kaku")) return hasil;

  // --- Durasi (butuh rentang yang sudah valid) ---
  const lanskap = props.rasio === "16:9";
  const idealMaks = lanskap ? 10000 : ATURAN.scene.ideal_maks_ms;
  const butuhKetukan = lanskap ? 12000 : ATURAN.scene.butuh_ketukan_ms;
  for (const w of hitungWaktuScene(scenes, transkrip, fps)) {
    const dur = w.selesai_ms - w.mulai_ms;
    const detik = (dur / 1000).toFixed(1);
    if (dur < ATURAN.scene.min_ms) kaku("8.4-4", w.scene.id, `Scene ${detik} detik, minimal ${ATURAN.scene.min_ms / 1000} detik`);
    else if (dur < ATURAN.scene.ideal_min_ms || dur > idealMaks)
      saran("8.4-4", w.scene.id, `Scene ${detik} detik, ideal ${ATURAN.scene.ideal_min_ms / 1000}–${idealMaks / 1000} detik`);
    const bergerak = ["list", "chat", "alur", "terminal", "diagram", "compare"].includes(w.scene.template);
    if (dur > butuhKetukan && w.scene.ketukan.length === 0 && !bergerak) saran("8.4-5", w.scene.id, "Scene panjang tanpa ketukan visual");
    if (w.scene.peran === "hook" && dur > ATURAN.scene.hook_maks_ms)
      saran("8.4-1", w.scene.id, `Hook ${detik} detik, sebaiknya di bawah ${ATURAN.scene.hook_maks_ms / 1000} detik`);
  }

  // Di gaya kanvas, diagram berturut-turut adalah satu gambar yang tumbuh, bukan pengulangan.
  const kanvas = GERAK[props.bible.tema].kanvas;
  for (let i = 2; i < scenes.length; i++) {
    if (kanvas && scenes[i].template === "diagram") continue;
    if (scenes[i].template === scenes[i - 1].template && scenes[i].template === scenes[i - 2].template)
      saran("8.4-7", scenes[i].id, `Tiga scene berturut-turut memakai template ${scenes[i].template}`);
  }

  return hasil;
};

export const formatHasil = (hasil: HasilAturan[]) =>
  hasil.map((h) => `[${h.jenis}] ${h.aturan} · ${h.artefak}: ${h.pesan}`).join("\n");
