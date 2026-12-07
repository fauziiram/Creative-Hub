/**
 * Review versi turunan (PRD F29): setiap scene dilihat di rasio lain, yang
 * tidak muat disusun ulang (heading pendek, aset untuk batas rasio itu), lalu
 * disetujui pemilik sebelum render final rasio tersebut.
 */
import { useEffect, useMemo, useState } from "react";
import { hitungWaktuScene, RASIO, type RasioId } from "@creative-hub/core";
import type { KeadaanTurunan } from "@creative-hub/core/node";
import { GalatPermintaan, jobAktif, minta, useData, type DataVideo, type HasilQc } from "../api";
import { GambarScene } from "../komponen/pratinjau";
import { DaftarQc, Galat, StatusJob, sedangJalan } from "../komponen/umum";
import { hrefTahap } from "../rute";

const BERASET = ["list", "code", "terminal", "diagram", "compare", "chat", "alur", "adegan"];
const NAMA_STATUS = { disetujui: "Disetujui", usang: "Berubah sejak direview", "perlu review": "Perlu review" } as const;
const TITIK = { disetujui: "hijau", usang: "kuning", "perlu review": "oranye" } as const;

export const hrefTurunan = (video: string, rasio: string) => `#/video/${encodeURIComponent(video)}/turunan/${rasio.replace(":", "x")}`;

const Heading = ({ awal, utama, simpan }: { awal: string | undefined; utama: string; simpan: (h: string | null) => void }) => {
  const [h, setH] = useState(awal ?? "");
  useEffect(() => setH(awal ?? ""), [awal]);
  const berubah = h.trim() !== (awal ?? "");
  return (
    <form
      style={{ display: "flex", gap: 6 }}
      onSubmit={(e) => {
        e.preventDefault();
        simpan(h.trim() || null);
      }}
    >
      <input aria-label="Heading khusus rasio ini" placeholder={utama} value={h} onChange={(e) => setH(e.target.value)} style={{ flex: 1, minWidth: 0 }} />
      {berubah && (
        <button type="submit" className="tombol kecil">
          Simpan
        </button>
      )}
    </form>
  );
};

export const Turunan = ({ d, muat, rasio: rasioUrl }: { d: DataVideo; muat: () => void; rasio: string }) => {
  const id = d.video.id;
  const rasio = rasioUrl.replace("x", ":") as RasioId;
  const url = `/api/video/${id}/turunan/${rasioUrl}`;
  const jalan = sedangJalan(d.jobs, ["aset-turunan", "render"]);
  const { data: k, setData, galat: galatMuat, muat: muatUlang } = useData<KeadaanTurunan>(url);
  const [galat, setGalat] = useState<{ pesan: string; hasil?: HasilQc[] } | null>(null);
  const [buka, setBuka] = useState<Record<string, boolean>>({});

  // Data turunan diambil lagi setiap job video ini selesai.
  const nAktif = jobAktif(d.jobs).length;
  useEffect(() => {
    if (nAktif === 0) void muatUlang();
  }, [nAktif, muatUlang]);

  const waktu = useMemo(() => (k ? new Map(hitungWaktuScene(k.props.scenes, k.props.transkrip, RASIO[rasio].fps).map((w) => [w.scene.id, w])) : new Map()), [k, rasio]);

  const aksi = async (f: () => Promise<KeadaanTurunan | unknown>) => {
    setGalat(null);
    try {
      const baru = await f();
      if (baru && typeof baru === "object" && "scenes" in baru) setData(baru as KeadaanTurunan);
    } catch (e) {
      setGalat({ pesan: e instanceof Error ? e.message : String(e), hasil: e instanceof GalatPermintaan ? e.data?.hasil : undefined });
    }
    muat();
  };
  const setujui = (ids: string[]) => aksi(() => minta(`${url}/setujui`, { body: { ids } }));
  const timpa = (sid: string, isi: Record<string, unknown> | null) => aksi(() => minta(`${url}/scene/${sid}`, { metode: "PUT", body: { timpa: isi } }));
  const job = (jenis: string, masukan: unknown) => aksi(() => minta(`/api/video/${id}/job`, { body: { jenis, masukan } }));

  if (galatMuat && !k)
    return (
      <main className="isi">
        <Galat pesan={galatMuat} ulang={() => void muatUlang()} />
      </main>
    );
  if (!k) return <div className="memuat">Memuat…</div>;

  const r = RASIO[rasio];
  const potret = r.height > r.width;
  const bisaSetuju = k.scenes.filter((s) => s.status !== "disetujui" && !s.masalah.some((m) => m.jenis === "kaku")).map((s) => s.id);
  const render = d.render.filter((f) => f.nama.includes(`-${rasioUrl}-`));
  const pilihan = d.turunan;

  return (
    <main className="isi">
      <header className="kepala">
        <div className="judul">
          <span className="kecil">
            VERSI TURUNAN · DARI {k.format} · {r.width}×{r.height}
          </span>
          <h1>Versi {rasio}</h1>
          <p>Tata letak disusun ulang dari ukuran frame. Lihat setiap scene; yang tidak muat diberi heading pendek atau aset khusus {rasio}. Scene utama tidak berubah.</p>
        </div>
        <div className="aksi">
          <a className="tombol" href={hrefTahap(id, "render")}>
            Kembali ke render {k.format}
          </a>
          {bisaSetuju.length > 0 && (
            <button type="button" className="tombol" onClick={() => confirm(`Setujui ${bisaSetuju.length} scene (${bisaSetuju.join(", ")})? Pastikan kamu sudah melihat gambarnya.`) && setujui(bisaSetuju)}>
              Setujui {bisaSetuju.length} scene yang lolos
            </button>
          )}
          <button type="button" className="tombol" disabled={jalan} onClick={() => job("render", { rasio, draf: true })}>
            Render draf
          </button>
          <button type="button" className="tombol lanjut" disabled={jalan || !k.siap} onClick={() => job("render", { rasio, draf: false })}>
            Render final {rasio} <span className="panah">→</span>
          </button>
        </div>
      </header>

      {pilihan.length > 1 && (
        <div className="chip-grup">
          {pilihan.map((p) => (
            <a key={p.rasio} className="chip" href={hrefTurunan(id, p.rasio)} aria-current={p.rasio === rasio ? "page" : undefined} style={p.rasio === rasio ? { borderColor: "var(--tinta)" } : undefined}>
              {p.rasio} · {p.disetujui}/{p.total}
            </a>
          ))}
        </div>
      )}

      <StatusJob jobs={d.jobs} jenis={["aset-turunan", "render"]} padaUlang={muat} />
      {galat && (galat.hasil?.length ? <DaftarQc judul={galat.pesan} hasil={galat.hasil} /> : <Galat pesan={galat.pesan} />)}

      <div className="statistik">
        <span>{k.scenes.length} SCENE</span>
        <span>
          <span className="titik hijau" />
          {k.disetujui} DISETUJUI
        </span>
        <span>
          <span className="titik oranye" />
          {k.scenes.length - k.disetujui} PERLU REVIEW
        </span>
        {k.kaku > 0 && (
          <span>
            <span className="titik" style={{ background: "#B42318" }} />
            {k.kaku} ATURAN KAKU GAGAL
          </span>
        )}
      </div>

      <section className="kisi-scene" aria-label={`Scene di ${rasio}`} style={potret ? { gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))" } : undefined}>
        {k.scenes.map((s, i) => {
          const w = waktu.get(s.id);
          const frame = w ? w.mulai_frame + Math.floor(w.durasi_frame * 0.6) : 0;
          const kaku = s.masalah.filter((m) => m.jenis === "kaku");
          const sceneProps = k.props.scenes.find((x) => x.id === s.id);
          const headingTimpa = s.ditimpa.includes("heading") ? sceneProps?.heading : undefined;
          return (
            <article key={s.id} className={`scene${s.status === "usang" ? " usang" : ""}`}>
              <div className="gambar">
                <GambarScene props={k.props} frame={frame} />
                <span className="tpl">{s.template.toUpperCase()}</span>
              </div>
              <div className="badan">
                <div className="meta">
                  <span>
                    S{String(i + 1).padStart(2, "0")} · {s.id}
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <span className={`titik ${TITIK[s.status]}`} />
                    {NAMA_STATUS[s.status]}
                  </span>
                </div>
                <h3>{s.heading}</h3>
                {s.masalah.map((m, j) => (
                  <div key={j} className="status-aset">
                    <span className="titik" style={{ background: m.jenis === "kaku" ? "#B42318" : "var(--kuning, #B45309)" }} />
                    <span>{m.pesan}</span>
                  </div>
                ))}
                {s.ditimpa.length > 0 && <span className="kecil">KHUSUS {rasio}: {s.ditimpa.join(", ").toUpperCase()}</span>}
                {buka[s.id] && (
                  <label className="medan">
                    <span>Heading khusus {rasio}</span>
                    <Heading
                      awal={headingTimpa}
                      utama={s.heading}
                      simpan={(h) => {
                        const ada = Object.fromEntries(s.ditimpa.filter((x) => x !== "heading").map((x) => [x, (sceneProps as Record<string, unknown> | undefined)?.[x]]));
                        void timpa(s.id, h ? { ...ada, heading: h } : ada);
                      }}
                    />
                  </label>
                )}
                <div className="tindakan">
                  {s.status !== "disetujui" && (
                    <button type="button" className="tombol kecil utama" disabled={kaku.length > 0} title={kaku.length ? "Bereskan aturan kaku dulu" : undefined} onClick={() => setujui([s.id])}>
                      Sudah kulihat, setujui
                    </button>
                  )}
                  <button type="button" className="tombol kecil" onClick={() => setBuka({ ...buka, [s.id]: !buka[s.id] })} aria-expanded={Boolean(buka[s.id])}>
                    {buka[s.id] ? "Tutup" : "Ubah heading"}
                  </button>
                  {BERASET.includes(s.template) && (
                    <button type="button" className={`tombol kecil${kaku.length ? " utama" : ""}`} disabled={jalan} onClick={() => job("aset-turunan", { rasio, scene: s.id })}>
                      Susun ulang aset untuk {rasio}
                    </button>
                  )}
                  {s.ditimpa.length > 0 && (
                    <button type="button" className="tombol kecil teks" onClick={() => confirm(`Kembalikan ${s.id} ke versi ${k.format}?`) && timpa(s.id, null)}>
                      Kembalikan ke versi utama
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {(k.render || render.length > 0) && (
        <section className="blok">
          <h2 style={{ fontSize: 16 }}>Hasil render {rasio}</h2>
          {k.render && (
            <div className={`pesan ${k.render.status === "disetujui" ? "sukses" : "peringatan"}`}>
              <strong>{k.render.status === "disetujui" ? "Disetujui" : "Menunggu ditonton"}</strong>
              <span className="mono">{k.render.berkas}</span>
              {k.render.status !== "disetujui" && (
                <span>
                  <button type="button" className="tombol kecil" onClick={() => aksi(() => minta(`${url}/setujui`, { body: { render: true } }))}>
                    Sudah kutonton, setujui
                  </button>
                </span>
              )}
            </div>
          )}
          <div className="hasil-render" style={{ maxWidth: potret ? 360 : undefined }}>
            {[...render]
              .sort((a, b) => b.diubah.localeCompare(a.diubah))
              .map((f) => (
                <div key={f.nama} className="item">
                  <span className="mono" style={{ fontSize: 13 }}>
                    {f.nama}
                  </span>
                  <video src={`/media/${id}/05-render/${encodeURIComponent(f.nama)}?v=${encodeURIComponent(f.diubah)}`} controls preload="metadata" />
                </div>
              ))}
          </div>
        </section>
      )}
    </main>
  );
};
