/**
 * Pemeriksa aturan untuk data video (PRD §8). Aturan "kaku" menghalangi
 * render, aturan "saran" hanya peringatan. Dipakai juga oleh perintah `hub cek`.
 */
import { ATURAN } from "../config/aturan";
import { RASIO } from "../config/rasio";
import { AKTOR, TEKS_ADEGAN } from "../library";
import { GERAK } from "../tema/gerak";
import { hitungWaktuScene } from "../lib/waktu";
import type { Scene, VideoProps } from ".";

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
  s.terminal?.baris.forEach((_, i) => t.add(String(i + 1)));
  s.poin?.forEach((_, i) => t.add(String(i + 1)));
  s.diagram?.node.forEach((n) => t.add(n.id));
  s.diagram?.edge.forEach((e) => t.add(`${e.dari}->${e.ke}`));
  s.compare?.sisi.forEach((x) => t.add(x.id));
  s.adegan?.aktor.forEach((x) => t.add(x.id));
  s.grafik?.data.forEach((d) => t.add(d.id));
  s.dokumen?.sorotan.forEach((_, i) => t.add(String(i + 1)));
  s.linimasa?.titik.forEach((x) => t.add(x.id));
  s.antarmuka?.komponen.forEach((x) => t.add(x.id));
  s.media?.anotasi.forEach((x) => t.add(x.id));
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

    // Template butuh datanya.
    const butuh: Partial<Record<Scene["template"], unknown>> = {
      list: s.poin,
      code: s.kode,
      terminal: s.terminal,
      diagram: s.diagram,
      compare: s.compare,
      chat: s.chat,
      alur: s.alur,
      adegan: s.adegan,
      grafik: s.grafik,
      dokumen: s.dokumen,
      linimasa: s.linimasa,
      antarmuka: s.antarmuka,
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

    // Compare: angka hanya boleh jika ada di naskah atau referensi ide.
    const sumberFakta = `${kata.map((k) => k.teks).join(" ")} ${props.referensi ?? ""}`;
    if (s.compare) {
      s.compare.sisi.forEach((x) => {
        for (const angka of `${x.judul} ${x.poin.join(" ")}`.match(/\d+(?:[.,]\d+)?/g) ?? []) {
          if (!sumberFakta.includes(angka)) kaku("8.5-compare", s.id, `Angka "${angka}" di sisi "${x.judul}" tidak ada di naskah`);
        }
      });
    }

    // Grafik: jumlah item sesuai rasio, pada_kata urut, dan angka wajib bersumber dari naskah/referensi.
    if (s.grafik) {
      if (s.grafik.data.length > batas.grafik_item) kaku("8.5-grafik", s.id, `Grafik ${s.grafik.data.length} item, batas ${batas.grafik_item} untuk ${props.rasio}`);
      if (s.grafik.jenis === "angka" && s.grafik.data.length > 3) kaku("8.5-grafik", s.id, `Grafik angka maksimal 3 metrik, ada ${s.grafik.data.length}`);
      const kataGrafik: number[] = [];
      const nilaiLain = new Set(s.grafik.data.map((d) => 100 - d.nilai));
      s.grafik.data.forEach((d, i) => {
        if (jumlahKata(d.label) > 4) kaku("8.5-grafik", s.id, `Label grafik "${d.label}" lebih dari 4 kata`);
        if (d.pada_kata !== undefined) {
          cekKata(d.pada_kata, `Item grafik ${i + 1}`, "8.5-grafik");
          kataGrafik.push(d.pada_kata);
        }
        const cocokAngka = sumberFakta.includes(String(d.nilai)) || (s.grafik!.jenis === "donut" && nilaiLain.has(d.nilai) && s.grafik!.data.some((o) => sumberFakta.includes(String(o.nilai))));
        if (!cocokAngka) kaku("8.5-grafik", s.id, `Nilai grafik ${d.nilai} ("${d.label}") tidak ada di naskah atau catatan referensi`);
        if (d.tampil) {
          for (const angka of d.tampil.match(/\d+(?:[.,]\d+)?/g) ?? []) {
            if (!sumberFakta.includes(angka) && !(s.grafik!.jenis === "donut" && nilaiLain.has(Number(angka)))) {
              kaku("8.5-grafik", s.id, `Angka "${angka}" di grafik tidak ada di naskah atau catatan referensi`);
            }
          }
        }
      });
      urut(kataGrafik, "Item grafik", "8.5-grafik");
    }

    // Dokumen: sorotan harus benar-benar bagian dari paragraf, angka harus ada di naskah/referensi, panjang sesuai rasio.
    if (s.dokumen) {
      if ([...s.dokumen.paragraf].length > batas.dokumen_karakter)
        kaku("8.5-dokumen", s.id, `Teks dokumen ${[...s.dokumen.paragraf].length} karakter, batas ${batas.dokumen_karakter} untuk ${props.rasio}`);
      const isiKecil = s.dokumen.paragraf.toLowerCase();
      s.dokumen.sorotan.forEach((sr, i) => {
        cekKata(sr.pada_kata, `Sorotan dokumen ${i + 1}`, "8.5-dokumen");
        if (!isiKecil.includes(sr.teks.toLowerCase())) {
          kaku("8.5-dokumen", s.id, `Teks sorotan "${sr.teks}" tidak ditemukan di dalam paragraf dokumen`);
        }
      });
      urut(s.dokumen.sorotan.map((sr) => sr.pada_kata), "Sorotan dokumen", "8.5-dokumen");
      for (const angka of s.dokumen.paragraf.match(/\d+(?:[.,]\d+)?/g) ?? []) {
        if (!sumberFakta.includes(angka)) kaku("8.5-dokumen", s.id, `Angka "${angka}" di kutipan dokumen tidak ada di naskah atau catatan referensi`);
      }
    }

    // Linimasa: jumlah titik sesuai rasio, pada_kata urut dan dalam rentang.
    if (s.linimasa) {
      if (s.linimasa.titik.length > batas.linimasa_titik)
        kaku("8.5-linimasa", s.id, `Linimasa ${s.linimasa.titik.length} titik, batas ${batas.linimasa_titik} untuk ${props.rasio}`);
      const idsTitik = new Set<string>();
      s.linimasa.titik.forEach((t, i) => {
        if (idsTitik.has(t.id)) kaku("8.5-linimasa", s.id, `Id titik linimasa "${t.id}" ganda`);
        idsTitik.add(t.id);
        cekKata(t.pada_kata, `Titik linimasa ${i + 1}`, "8.5-linimasa");
      });
      urut(s.linimasa.titik.map((t) => t.pada_kata), "Titik linimasa", "8.5-linimasa");
    }

    // Antarmuka: komponen sesuai rasio, target aksi kursor valid dan urut.
    if (s.antarmuka) {
      if (s.antarmuka.komponen.length > batas.antarmuka_komponen)
        kaku("8.5-antarmuka", s.id, `Antarmuka ${s.antarmuka.komponen.length} komponen, batas ${batas.antarmuka_komponen} untuk ${props.rasio}`);
      const idsKomp = new Set(s.antarmuka.komponen.map((c) => c.id));
      s.antarmuka.aksi_kursor.forEach((ak, i) => {
        if (!idsKomp.has(ak.target)) kaku("8.5-antarmuka", s.id, `Aksi kursor ${i + 1} merujuk komponen "${ak.target}" yang tidak ada`);
        cekKata(ak.pada_kata, `Aksi kursor ${i + 1}`, "8.5-antarmuka");
      });
      urut(s.antarmuka.aksi_kursor.map((ak) => ak.pada_kata), "Aksi kursor", "8.5-antarmuka");
    }

    // Media: batas jumlah anotasi per rasio, id unik, pada_kata urut dan dalam rentang.
    if (s.media) {
      if (s.media.anotasi.length > batas.media_anotasi)
        kaku("8.5-media", s.id, `Media punya ${s.media.anotasi.length} anotasi, batas ${batas.media_anotasi} untuk ${props.rasio}`);
      const idsAno = new Set<string>();
      s.media.anotasi.forEach((an, i) => {
        if (idsAno.has(an.id)) kaku("8.5-media", s.id, `Id anotasi media "${an.id}" ganda`);
        idsAno.add(an.id);
        cekKata(an.pada_kata, `Anotasi media ${i + 1}`, "8.5-media");
      });
      urut(s.media.anotasi.map((an) => an.pada_kata), "Anotasi media", "8.5-media");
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

    // Adegan: aktor unik, keadaan sesuai jenisnya, aksi merujuk aktor yang ada, teks minimal.
    if (s.adegan) {
      const aktor = new Map<string, (typeof s.adegan.aktor)[number]>();
      for (const a of s.adegan.aktor) {
        if (aktor.has(a.id)) kaku("template-adegan", s.id, `Id aktor "${a.id}" ganda`);
        aktor.set(a.id, a);
        const boleh = AKTOR[a.jenis].keadaan as readonly string[];
        if (a.keadaan && !boleh.includes(a.keadaan)) kaku("template-adegan", s.id, `Aktor ${a.id} (${a.jenis}) tidak punya keadaan "${a.keadaan}"; pilih ${boleh.join("/")}`);
        if (a.pada_kata !== undefined) cekKata(a.pada_kata, `Aktor ${a.id}`, "template-adegan");
        if (a.label && jumlahKata(a.label) > TEKS_ADEGAN.label_kata) kaku("template-adegan", s.id, `Label aktor ${a.id} lebih dari ${TEKS_ADEGAN.label_kata} kata`);
      }
      const awal = s.adegan.aktor.filter((a) => a.pada_kata === undefined);
      const slotAwal = awal.map((a) => a.slot);
      for (const slot of new Set(slotAwal)) if (slotAwal.filter((x) => x === slot).length > 1) kaku("template-adegan", s.id, `Dua aktor di slot "${slot}" sejak awal; pindahkan salah satunya`);
      const label = s.adegan.aktor.filter((a) => a.label).length;
      if (label > TEKS_ADEGAN.maks_label) saran("teks-minimal", s.id, `Adegan punya ${label} label; maksimal ${TEKS_ADEGAN.maks_label}, biarkan gambar yang bercerita`);
      if (s.adegan.judul && jumlahKata(s.adegan.judul) > TEKS_ADEGAN.judul_kata) kaku("template-adegan", s.id, `Judul adegan lebih dari ${TEKS_ADEGAN.judul_kata} kata`);
      const pop = s.adegan.aksi.filter((x) => x.aksi === "teks");
      if (pop.length > TEKS_ADEGAN.maks_teks_pop) saran("teks-minimal", s.id, `Adegan punya ${pop.length} teks pop; maksimal ${TEKS_ADEGAN.maks_teks_pop}`);
      const ada = (id: string, apa: string) => {
        if (!aktor.has(id)) kaku("template-adegan", s.id, `${apa} merujuk aktor "${id}" yang tidak ada`);
      };
      s.adegan.aksi.forEach((x, i) => {
        cekKata(x.pada_kata, `Aksi ${i + 1}`, "template-adegan");
        if (x.aksi === "alir") {
          ada(x.dari, `Aksi ${i + 1}`);
          ada(x.ke, `Aksi ${i + 1}`);
          if (x.dari === x.ke) kaku("template-adegan", s.id, `Aksi ${i + 1}: alir dari dan ke aktor yang sama`);
          if (x.sampai_kata !== undefined) {
            cekKata(x.sampai_kata, `Akhir aliran ${i + 1}`, "template-adegan");
            if (x.sampai_kata <= x.pada_kata) kaku("template-adegan", s.id, `Aksi ${i + 1}: aliran berhenti sebelum mulai`);
          }
        } else if (x.aksi === "teks") {
          if (x.dekat) ada(x.dekat, `Teks ${i + 1}`);
          if (jumlahKata(x.teks) > TEKS_ADEGAN.teks_kata) kaku("template-adegan", s.id, `Teks pop "${x.teks}" lebih dari ${TEKS_ADEGAN.teks_kata} kata`);
          if (x.sampai_kata !== undefined && x.sampai_kata <= x.pada_kata) kaku("template-adegan", s.id, `Teks pop ${i + 1} hilang sebelum muncul`);
        } else {
          ada(x.aktor, `Aksi ${i + 1}`);
          if (x.aksi === "bicara") {
            if (!x.teks && !x.ikon) kaku("template-adegan", s.id, `Gelembung ${i + 1} kosong; isi teks atau ikon`);
            if (x.teks && jumlahKata(x.teks) > TEKS_ADEGAN.bicara_kata) kaku("template-adegan", s.id, `Gelembung "${x.teks}" lebih dari ${TEKS_ADEGAN.bicara_kata} kata`);
            if (x.sampai_kata !== undefined && x.sampai_kata <= x.pada_kata) kaku("template-adegan", s.id, `Gelembung ${i + 1} hilang sebelum muncul`);
          }
          const a = aktor.get(x.aktor);
          if (a && x.aksi === "ubah" && x.keadaan && !(AKTOR[a.jenis].keadaan as readonly string[]).includes(x.keadaan))
            kaku("template-adegan", s.id, `Aksi ${i + 1}: ${a.jenis} tidak punya keadaan "${x.keadaan}"`);
        }
      });
      urut(s.adegan.aksi.map((x) => x.pada_kata), "Aksi", "template-adegan");
    }

    // Ketukan
    const target = targetAset(s);
    s.ketukan.forEach((k, i) => {
      cekKata(k.pada_kata, `Ketukan ${i + 1}`, "ketukan");
      if (!target.has(k.target)) kaku("ketukan", s.id, `Target ketukan "${k.target}" tidak ada di aset scene${target.size ? ` (pilihan: ${[...target].slice(0, 12).map((x) => `"${x}"`).join(", ")})` : "; scene ini tidak punya target, kosongkan ketukan"}`);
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
    const bergerak = ["list", "chat", "alur", "terminal", "diagram", "compare", "adegan", "grafik", "dokumen", "linimasa", "antarmuka", "media"].includes(w.scene.template);
    const punyaAksiAdegan =
      w.scene.template === "adegan"
        ? (w.scene.adegan?.aksi.length ?? 0) > 0
        : w.scene.template === "media"
          ? w.scene.media?.gerak !== "diam" || (w.scene.media?.anotasi.length ?? 0) > 0
          : bergerak;
    if (dur > butuhKetukan && w.scene.ketukan.length === 0 && !punyaAksiAdegan) saran("8.4-5", w.scene.id, "Scene panjang tanpa ketukan visual");
    if (w.scene.peran === "hook" && dur > ATURAN.scene.hook_maks_ms)
      saran("8.4-1", w.scene.id, `Hook ${detik} detik, sebaiknya di bawah ${ATURAN.scene.hook_maks_ms / 1000} detik`);
  }

  // Di gaya kanvas, diagram berturut-turut adalah satu gambar yang tumbuh, bukan pengulangan.
  const kanvas = GERAK[props.bible.tema].kanvas;
  // Adegan adalah bentuk utama: aktor dan aksinya berganti tiap scene, jadi boleh beruntun sampai 5.
  let beruntun = 1;
  for (let i = 1; i < scenes.length; i++) {
    beruntun = scenes[i].template === scenes[i - 1].template ? beruntun + 1 : 1;
    if (kanvas && scenes[i].template === "diagram") continue;
    const batas = scenes[i].template === "adegan" ? 5 : 2;
    if (beruntun === batas + 1) saran("8.4-7", scenes[i].id, `${beruntun} scene berturut-turut memakai template ${scenes[i].template}`);
  }

  return hasil;
};

export const formatHasil = (hasil: HasilAturan[]) =>
  hasil.map((h) => `[${h.jenis}] ${h.aturan} · ${h.artefak}: ${h.pesan}`).join("\n");
