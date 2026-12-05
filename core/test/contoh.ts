import { perkiraanTranskrip, type VideoProps } from "../src";

/** Data video kecil untuk uji: 3 kalimat, 2 scene. */
export const buatContoh = (): VideoProps => ({
  judul: "Uji",
  rasio: "9:16",
  debug_safezone: false,
  bible: { bahasa: "id", tema: "cetak-biru", kecepatan_bicara_kpd: 2.5, rasio_bawaan: ["9:16"], transisi: "gaya" },
  transkrip: perkiraanTranskrip(["Redis itu sangat cepat.", "Datanya ada di RAM, bukan disk.", "Simpan videonya ya."], 2.5),
  scenes: [
    { id: "s1", peran: "hook", template: "character", heading: "Redis cepat", kalimat_mulai: 0, kalimat_selesai: 0, karakter: { id: "kursor", ekspresi: "kaget" }, ketukan: [] },
    { id: "s2", peran: "isi", template: "title", heading: "Di RAM", kalimat_mulai: 1, kalimat_selesai: 2, ketukan: [] },
  ],
});
