/**
 * Renderer per gaya (Tahap 4): kanvas yang tumbuh dan kamera yang fokus.
 *
 * - Kanvas: di gaya yang `kanvas`-nya aktif (Cetak Biru, papan, doodle), scene
 *   diagram berturut-turut yang berbagi komponen digabung menjadi satu gambar
 *   besar. Node lama tetap di tempatnya, node baru ditambahkan, dan kamera
 *   bergeser ke bagian yang sedang dibahas.
 * - Fokus: ketukan sorot/lingkari/coret membuat kamera mendekat ke elemen itu.
 *
 * Semua fungsi murni (tanpa React) supaya deterministik dan bisa diuji.
 */
import type { Diagram, Ketukan, Scene } from "../schema";
import { halus } from "./gerak";

export type Kotak = { x: number; y: number; lebar: number; tinggi: number };
/** Transform kamera dengan transform-origin di pusat area: translate(x, y) scale(skala). */
export type Bingkai = { skala: number; x: number; y: number };
export const BINGKAI_DIAM: Bingkai = { skala: 1, x: 0, y: 0 };

const jepit = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Kotak terkecil yang memuat semua kotak (null jika kosong). */
export const gabungKotak = (xs: Kotak[]): Kotak | null => {
  if (!xs.length) return null;
  const x0 = Math.min(...xs.map((k) => k.x));
  const y0 = Math.min(...xs.map((k) => k.y));
  const x1 = Math.max(...xs.map((k) => k.x + k.lebar));
  const y1 = Math.max(...xs.map((k) => k.y + k.tinggi));
  return { x: x0, y: y0, lebar: x1 - x0, tinggi: y1 - y0 };
};

/**
 * Bingkai yang menaruh `rect` di tengah `area`. Skala dipilih supaya rect
 * mengisi porsi `isi` dari area, dibatasi `min`..`maks`.
 */
export const bingkaiKe = (rect: Kotak, area: Kotak, o: { isi?: number; min?: number; maks?: number } = {}): Bingkai => {
  const isi = o.isi ?? 0.8;
  const k = jepit(Math.min((area.lebar * isi) / Math.max(1, rect.lebar), (area.tinggi * isi) / Math.max(1, rect.tinggi)), o.min ?? 0.2, o.maks ?? 4);
  const cx = area.x + area.lebar / 2;
  const cy = area.y + area.tinggi / 2;
  const rx = rect.x + rect.lebar / 2;
  const ry = rect.y + rect.tinggi / 2;
  // Titik p dipetakan ke c + t + k(p - c); pusat rect harus jatuh di c.
  return { skala: k, x: -k * (rx - cx), y: -k * (ry - cy) };
};

/** Bingkai fokus pada satu elemen: hanya mendekat (≥ 1), paling dekat `fokus` dari gaya. */
export const bingkaiFokus = (rect: Kotak, area: Kotak, fokus: number): Bingkai =>
  fokus <= 1 ? BINGKAI_DIAM : bingkaiKe(rect, area, { isi: 0.62, min: 1, maks: fokus });

export type TitikKamera = { frame: number; bingkai: Bingkai };

const campur = (a: Bingkai, b: Bingkai, p: number): Bingkai => ({
  // Skala dicampur di ruang log supaya zoom terasa merata.
  skala: Math.exp(Math.log(a.skala) + (Math.log(b.skala) - Math.log(a.skala)) * p),
  x: a.x + (b.x - a.x) * p,
  y: a.y + (b.y - a.y) * p,
});

/**
 * Posisi kamera di sepanjang daftar titik (urut frame). Setiap titik dicapai
 * dengan gerak halus selama `durasi` frame, mulai dari posisi kamera saat itu,
 * jadi titik yang berdekatan tidak membuat kamera meloncat.
 */
export const lintasKamera = (titik: TitikKamera[], frame: number, durasi: number): Bingkai => {
  if (!titik.length) return BINGKAI_DIAM;
  const urut = [...titik].sort((a, b) => a.frame - b.frame);
  const nilai = (n: number, f: number): Bingkai => {
    if (n === 0) return urut[0].bingkai;
    if (f < urut[n].frame) return nilai(n - 1, f);
    const awal = nilai(n - 1, urut[n].frame);
    return campur(awal, urut[n].bingkai, halus(jepit((f - urut[n].frame) / Math.max(1, durasi), 0, 1)));
  };
  return nilai(urut.length - 1, frame);
};

/** Target ketukan yang menarik kamera: sorot, lingkari, coret. */
export const ketukanFokus = (ketukan: Ketukan[]) => ketukan.filter((k) => k.aksi === "sorot" || k.aksi === "lingkari" || k.aksi === "coret");

// ---------- Kanvas bersambung ----------

export type SceneKanvas = {
  /** Indeks scene di daftar scene video. */
  indeks: number;
  /** Diagram scene ini dengan id yang sudah diselaraskan ke kanvas. */
  diagram: Diagram;
  ketukan: Ketukan[];
  /** Node yang pertama kali muncul di scene ini. */
  nodeBaru: string[];
  /** Edge ("dari->ke") yang pertama kali muncul di scene ini. */
  edgeBaru: string[];
};

export type BlokScene =
  | { jenis: "tunggal"; indeks: number }
  | { jenis: "kanvas"; mulai: number; selesai: number; gabungan: Diagram; scene: SceneKanvas[] };

/**
 * Batas node satu halaman kanvas. Lebih dari ini, shot lebar harus mengecil
 * sampai teks tidak terbaca di layar HP, jadi scene berikutnya membuka
 * "halaman papan" baru (kanvas baru) walaupun membahas sistem yang sama.
 */
export const MAKS_NODE_KANVAS = 8;
/** Node sejajar maksimal per baris kanvas; sisanya turun ke baris berikutnya. */
export const MAKS_SEJAJAR_KANVAS = 3;

const normal = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
export const kunciEdge = (dari: string, ke: string) => `${dari}->${ke}`;

/**
 * Mengelompokkan scene menjadi blok. Bila `aktif`, scene diagram berturut-turut
 * yang berbagi minimal satu komponen (id sama, atau label sama) dengan kanvas
 * sebelumnya digabung. Id node scene berikutnya diselaraskan ke id kanvas,
 * termasuk target ketukannya.
 */
export const rangkaiKanvas = (scenes: Scene[], aktif: boolean): BlokScene[] => {
  const blok: BlokScene[] = [];
  let run: { gabungan: Diagram; scene: SceneKanvas[] } | null = null;

  const tutup = () => {
    if (!run) return;
    if (run.scene.length === 1) blok.push({ jenis: "tunggal", indeks: run.scene[0].indeks });
    else blok.push({ jenis: "kanvas", mulai: run.scene[0].indeks, selesai: run.scene[run.scene.length - 1].indeks, gabungan: run.gabungan, scene: run.scene });
    run = null;
  };

  const mulaiRun = (s: Scene, i: number, d: Diagram) => {
    run = {
      gabungan: { ...d, node: d.node.map((n) => ({ ...n })), edge: d.edge.map((e) => ({ ...e })) },
      scene: [{ indeks: i, diagram: d, ketukan: s.ketukan, nodeBaru: d.node.map((n) => n.id), edgeBaru: d.edge.map((e) => kunciEdge(e.dari, e.ke)) }],
    };
  };

  scenes.forEach((s, i) => {
    const d = s.diagram;
    if (!aktif || s.template !== "diagram" || !d) {
      tutup();
      blok.push({ jenis: "tunggal", indeks: i });
      return;
    }
    const r = run as { gabungan: Diagram; scene: SceneKanvas[] } | null;
    if (!r) return mulaiRun(s, i, d);

    // Selaraskan id: id yang sama, atau label yang sama dengan node kanvas.
    const peta = new Map<string, string>();
    const idKanvas = new Set(r.gabungan.node.map((n) => n.id));
    const menurutLabel = new Map(r.gabungan.node.map((n) => [normal(n.label), n.id]));
    for (const n of d.node) {
      if (idKanvas.has(n.id)) peta.set(n.id, n.id);
      else if (menurutLabel.has(normal(n.label))) peta.set(n.id, menurutLabel.get(normal(n.label))!);
    }
    const jumlahBaru = d.node.filter((n) => !peta.has(n.id)).length;
    if (peta.size === 0 || r.gabungan.node.length + jumlahBaru > MAKS_NODE_KANVAS) {
      tutup();
      return mulaiRun(s, i, d);
    }
    // Node baru yang id-nya kebetulan dipakai node kanvas lain diberi id unik.
    const pakai = (id: string) => {
      if (peta.has(id)) return peta.get(id)!;
      let baru = id;
      for (let k = 2; idKanvas.has(baru); k++) baru = `${id}-${k}`;
      peta.set(id, baru);
      return baru;
    };
    const ubahTarget = (t: string) => (t.includes("->") ? t.split("->").map(pakai).join("->") : peta.has(t) || d.node.some((n) => n.id === t) ? pakai(t) : t);

    const node = d.node.map((n) => ({ ...n, id: pakai(n.id) }));
    const edge = d.edge.map((e) => ({ ...e, dari: pakai(e.dari), ke: pakai(e.ke) }));
    const nodeBaru: string[] = [];
    for (const n of node) {
      const lama = r.gabungan.node.find((x) => x.id === n.id);
      if (!lama) {
        r.gabungan.node.push({ ...n });
        idKanvas.add(n.id);
        nodeBaru.push(n.id);
      } else if (!lama.gambar && n.gambar) lama.gambar = n.gambar;
    }
    const edgeKanvas = new Set(r.gabungan.edge.map((e) => kunciEdge(e.dari, e.ke)));
    const edgeBaru: string[] = [];
    for (const e of edge) {
      const k = kunciEdge(e.dari, e.ke);
      if (edgeKanvas.has(k)) continue;
      r.gabungan.edge.push({ ...e });
      edgeKanvas.add(k);
      edgeBaru.push(k);
    }
    const ketukan = s.ketukan.map((k) => ("target" in k ? { ...k, target: ubahTarget(k.target) } : k)) as Ketukan[];
    r.scene.push({ indeks: i, diagram: { ...d, node, edge }, ketukan, nodeBaru, edgeBaru });
  });
  tutup();
  return blok;
};

/** Tingkat setiap node: jarak terpanjang dari node tanpa panah masuk. */
export const hitungTingkat = (d: Pick<Diagram, "node" | "edge">) => {
  const tingkat = new Map<string, number>(d.node.map((n) => [n.id, 0]));
  // Relaksasi berulang; siklus dibatasi jumlah putaran.
  for (let putaran = 0; putaran < d.node.length; putaran++) {
    for (const e of d.edge) {
      const a = tingkat.get(e.dari) ?? 0;
      if ((tingkat.get(e.ke) ?? 0) < a + 1) tingkat.set(e.ke, Math.min(a + 1, d.node.length - 1));
    }
  }
  return tingkat;
};

/**
 * Tata letak kanvas: ukuran kotak tetap, kanvas melebar mengikuti jumlah node.
 * Mendatar (tingkat ke kanan) di layar lanskap, menurun di layar tegak.
 * Posisi dihitung dari gabungan akhir, jadi node tidak pernah berpindah.
 */
export const tataKanvas = (d: Pick<Diagram, "node" | "edge">, o: { lanskap: boolean; s: number }) => {
  // Layar tegak: kotak lebih besar dan maksimal 2 sejajar, supaya satu baris
  // muat selebar layar tanpa kamera mengecil (label tetap terbaca di HP).
  const kotak = o.lanskap ? { lebar: 330 * o.s, tinggi: 140 * o.s } : { lebar: 400 * o.s, tinggi: 150 * o.s };
  const sejajar = o.lanskap ? MAKS_SEJAJAR_KANVAS : 2;
  const tingkat = hitungTingkat(d);
  const jumlah = Math.max(0, ...tingkat.values()) + 1;
  const perTingkat = Array.from({ length: jumlah }, (_, t) => d.node.filter((n) => tingkat.get(n.id) === t));
  // Tingkat yang terlalu lebar dipecah jadi beberapa baris supaya kanvas tidak
  // memanjang ke samping (shot lebar lalu mengecil sampai tidak terbaca).
  const baris = perTingkat.flatMap((daftar) =>
    daftar.length ? Array.from({ length: Math.ceil(daftar.length / sejajar) }, (_, k) => daftar.slice(k * sejajar, (k + 1) * sejajar)) : [],
  );
  const langkahUtama = o.lanskap ? kotak.lebar * 1.75 : kotak.tinggi * 2.2;
  const langkahSilang = o.lanskap ? kotak.tinggi * 1.75 : kotak.lebar * 1.18;
  const posisi = new Map<string, { x: number; y: number }>();
  baris.forEach((daftar, t) =>
    daftar.forEach((n, i) => {
      const u = langkahUtama * t;
      const c = langkahSilang * (i - (daftar.length - 1) / 2);
      posisi.set(n.id, o.lanskap ? { x: u, y: c } : { x: c, y: u });
    }),
  );
  /** Kotak node (plus ruang catatan pinggir) untuk daftar id. */
  const batas = (ids: Iterable<string>, tepi = 0): Kotak | null =>
    gabungKotak(
      [...ids].flatMap((id) => {
        const p = posisi.get(id);
        return p ? [{ x: p.x - kotak.lebar / 2 - tepi, y: p.y - kotak.tinggi / 2 - tepi - 40 * o.s, lebar: kotak.lebar + tepi * 2, tinggi: kotak.tinggi + tepi * 2 + 40 * o.s }] : [];
      }),
    );
  return { posisi, kotak, batas };
};
