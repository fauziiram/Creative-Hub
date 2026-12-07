import { useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import type { HasilPerbaikan } from "@creative-hub/core/node";
import { msKeFrame, RASIO } from "@creative-hub/core";
import { formatDurasi, formatUkuran, GalatPermintaan, minta, type DataVideo, type HasilQc } from "../api";
import { Pratinjau } from "../komponen/pratinjau";
import { PanelGaya } from "../komponen/gaya";
import { DesainThumbnailAi, PanelMetadata, PilihThumbnail } from "../komponen/unggah";
import { hrefTurunan } from "./Turunan";
import { DaftarQc, Galat, StatusJob, Usang, sedangJalan } from "../komponen/umum";
import { hrefTahap } from "../rute";

export const Render = ({ d, muat }: { d: DataVideo; muat: () => void }) => {
  const id = d.video.id;
  const pemutar = useRef<PlayerRef>(null);
  const [galat, setGalat] = useState<{ pesan: string; hasil?: HasilQc[] } | null>(null);
  const [perBagian, setPerBagian] = useState(false);
  const rasio = d.ide.format;
  const jalan = sedangJalan(d.jobs, ["render"]);
  const memperbaiki = sedangJalan(d.jobs, ["perbaiki", "aset"]);
  const tanpaCaption = Boolean((d.video as { tanpa_caption?: boolean }).tanpa_caption);
  const adaSuara = Boolean(d.props?.transkrip.audio.berkas);
  // Hasil perbaikan otomatis terakhir (job selesai paling baru).
  const jobPerbaiki = d.jobs.find((j) => j.jenis === "perbaiki");
  const hasilPerbaiki = jobPerbaiki?.status === "selesai" && jobPerbaiki.hasil ? (JSON.parse(jobPerbaiki.hasil) as HasilPerbaikan) : null;
  const g = d.video.gerbang;
  const qc = d.qc.render;
  const kaku = qc?.hasil.filter((h) => h.jenis === "kaku") ?? [];
  const saran = qc?.hasil.filter((h) => h.jenis === "saran") ?? [];
  const usangRender = d.keadaan.usang.filter((u) => u.tahap === "render");
  const berkasFinal = typeof g.render?.berkas === "string" ? g.render.berkas : null;
  const disetujui = g.render?.status === "disetujui" && !usangRender.length;
  const ditinjau = g.tinjauan?.status === "disetujui" && !d.keadaan.usang.some((u) => u.tahap === "tinjauan");
  const fps = RASIO[d.ide.format].fps;

  // Job render terakhir yang gagal karena QC membawa laporannya.
  const jobGagal = d.jobs.find((j) => j.jenis === "render");
  const qcJob = jobGagal?.status === "gagal" && jobGagal.hasil ? (JSON.parse(jobGagal.hasil) as { qc?: { hasil: HasilQc[] } }).qc : undefined;

  const aksi = async (f: () => Promise<unknown>) => {
    setGalat(null);
    try {
      await f();
    } catch (e) {
      setGalat({ pesan: e instanceof Error ? e.message : String(e), hasil: e instanceof GalatPermintaan ? e.data?.hasil : undefined });
    }
    muat();
  };
  const render = (draf: boolean) => aksi(() => minta(`/api/video/${id}/job`, { body: { jenis: "render", masukan: { rasio, draf, perBagian: perBagian || undefined } } }));
  const eksporSrt = () => aksi(() => minta(`/api/video/${id}/srt`, { body: { rasio } }));
  const perbaiki = () => aksi(() => minta(`/api/video/${id}/job`, { body: { jenis: "perbaiki", masukan: { rasio } } }));
  const aturCaption = (tampil: boolean) => aksi(() => minta(`/api/video/${id}/caption`, { metode: "PUT", body: { tampil } }));
  const setujui = (tahap: "render" | "tinjauan") => aksi(() => minta(`/api/video/${id}/setujui`, { body: { tahap } }));

  if (!d.props) {
    return (
      <main className="isi">
        <div className="kosong">
          <h2>Belum bisa dipratinjau</h2>
          <p>{d.propsGalat ?? "Render butuh naskah terkunci dan storyboard."}</p>
          <a className="tombol utama" href={hrefTahap(id, d.storyboard ? "suara" : "storyboard")}>
            {d.storyboard ? "Ke suara" : "Ke storyboard"}
          </a>
        </div>
      </main>
    );
  }

  const cek: [boolean, string, string][] = [
    [d.keadaan.terkunci, "Naskah terkunci", d.naskah ? `v${d.naskah.versi}` : ""],
    [g.storyboard?.status === "disetujui", "Storyboard disetujui", d.storyboard ? `${d.scenes?.length ?? 0} scene` : ""],
    [!d.keadaan.perluCek.length && !d.keadaan.butuhAset.length, "Aset lengkap dan sudah dicek", d.keadaan.perluCek.length ? `${d.keadaan.perluCek.length} perlu cek` : ""],
    [true, "Narasi suara (opsional)", d.keadaan.ada.transkrip ? (g.suara?.kecocokan !== undefined ? `${Math.round(Number(g.suara.kecocokan) * 100)}%` : "tersedia") : "waktu perkiraan"],
    ...(d.keadaan.sensitif ? [[ditinjau, "Tinjauan manual konten sensitif", ""] as [boolean, string, string]] : []),
    [!kaku.length, "Pemeriksa kualitas", qc ? `${qc.ringkasan.lolos} lolos · ${kaku.length} gagal` : ""],
  ];

  return (
    <main className="isi">
      <header className="kepala">
        <div className="judul">
          <span className="kecil">
            LANGKAH 05 / 05 · {d.ide.format} · {formatDurasi(d.waktuScene.reduce((x, w) => Math.max(x, w.mulai_ms + (w.rekaman_ms ?? w.rencana_ms)), 0))}
          </span>
          <h1>Render</h1>
          <p>Tonton pratinjau dulu. Render final hanya jalan kalau semua aturan kaku lolos; draf boleh kapan saja.</p>
        </div>
        <div className="aksi">
          <label className="opsi" style={{ padding: "6px 10px" }} title={adaSuara ? "Narasi tetap ada, teks caption tidak ditampilkan" : "Video tanpa suara memang tidak memakai caption"}>
            <input type="checkbox" checked={tanpaCaption} onChange={(e) => void aturCaption(!e.target.checked)} />
            <span>Tanpa caption</span>
          </label>
          <label className="opsi" style={{ padding: "6px 10px" }}>
            <input type="checkbox" checked={perBagian} onChange={(e) => setPerBagian(e.target.checked)} />
            <span>Render per bagian</span>
          </label>
          <button type="button" className="tombol" disabled={!d.props?.transkrip.audio.berkas} title={d.props?.transkrip.audio.berkas ? undefined : "Video tanpa suara tidak memakai caption"} onClick={() => void eksporSrt()}>
            Ekspor SRT
          </button>
          <button type="button" className="tombol" disabled={jalan} onClick={() => render(true)}>
            Render draf
          </button>
          <button type="button" className={berkasFinal && !usangRender.length ? "tombol" : "tombol lanjut"} disabled={jalan || kaku.length > 0} onClick={() => render(false)}>
            Render final {berkasFinal && !usangRender.length ? "lagi" : <span className="panah">→</span>}
          </button>
        </div>
      </header>

      <StatusJob jobs={d.jobs} jenis={["render", "perbaiki"]} padaUlang={muat} />
      {qcJob?.hasil && <DaftarQc judul="Render ditolak pemeriksa kualitas" hasil={qcJob.hasil.filter((h) => h.jenis === "kaku")} />}
      {galat && (galat.hasil?.length ? <DaftarQc judul={galat.pesan} hasil={galat.hasil} /> : <Galat pesan={galat.pesan} />)}
      <Usang d={d} tahap={["render", "suara"]} />
      {!d.keadaan.ada.transkrip && (
        <div className="pesan peringatan">
          <strong>Belum ada rekaman suara</strong>
          <span>Video tetap bisa dirender tanpa suara narasi (atau dengan musik latar saja) memakai waktu perkiraan. Tanpa suara, video juga tanpa caption: cerita disampaikan lewat ilustrasi scene.</span>
        </div>
      )}

      <div className="dua">
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={d.ide.format === "9:16" ? { maxWidth: 420, width: "100%", alignSelf: "center" } : undefined}>
            <Pratinjau ref={pemutar} video={id} props={d.props} />
          </div>

          <section className="blok">
            <h2 style={{ fontSize: 16 }}>Scene</h2>
            <table className="tabel">
              <tbody>
                {d.waktuScene.map((w) => (
                  <tr key={w.id} style={{ cursor: "pointer" }} onClick={() => pemutar.current?.seekTo(msKeFrame(w.mulai_ms, fps))}>
                    <td className="mono" style={{ width: 64 }}>
                      {formatDurasi(w.mulai_ms)}
                    </td>
                    <td>{w.heading}</td>
                    <td className="mono redup" style={{ textAlign: "right" }}>
                      {w.template}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <span className="bantuan">Klik untuk melompat. Chapter untuk unggahan ada di metadata di bawah.</span>
          </section>

          {d.render.length > 0 && (
            <section className="blok">
              <h2 style={{ fontSize: 16 }}>Hasil render</h2>
              <div className="hasil-render">
                {[...d.render]
                  .sort((a, b) => b.diubah.localeCompare(a.diubah))
                  .map((r) => (
                    <div key={r.nama} className="item">
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
                        <span className="mono">{r.nama}</span>
                        <span className="redup">
                          {formatUkuran(r.ukuran)}
                          {berkasFinal?.endsWith(r.nama) ? " · FINAL" : r.nama.includes("-draf") ? " · DRAF" : ""}
                        </span>
                      </div>
                      <video src={`/media/${id}/05-render/${encodeURIComponent(r.nama)}?v=${encodeURIComponent(r.diubah)}`} controls preload="metadata" style={d.ide.format === "9:16" ? { maxHeight: 520 } : undefined} />
                    </div>
                  ))}
              </div>
            </section>
          )}

          {d.srt.length > 0 && (
            <section className="blok">
              <h2 style={{ fontSize: 16 }}>Caption SRT</h2>
              <div className="aksi" style={{ flexWrap: "wrap" }}>
                {d.srt.map((s) => (
                  <a key={s.nama} className="tombol kecil" href={`/media/${id}/05-render/${encodeURIComponent(s.nama)}?v=${encodeURIComponent(s.diubah)}`} download={s.nama}>
                    {s.nama} · {formatUkuran(s.ukuran)}
                  </a>
                ))}
              </div>
            </section>
          )}

          {d.turunan.length > 0 && (
            <section className="blok">
              <h2 style={{ fontSize: 16 }}>Versi rasio lain</h2>
              <p className="redup" style={{ fontSize: 14 }}>
                Turunan dari storyboard {d.ide.format}. Setiap scene wajib kamu lihat di rasio itu sebelum render final.
              </p>
              <div className="aksi" style={{ flexWrap: "wrap" }}>
                {d.turunan.map((t) => (
                  <a key={t.rasio} className="tombol" href={hrefTurunan(id, t.rasio)}>
                    <span className={`titik ${t.render?.status === "disetujui" ? "hijau" : t.siap ? "hijau" : t.disetujui ? "oranye" : "abu"}`} />
                    Versi {t.rasio} · {t.render?.status === "disetujui" ? "selesai" : `${t.disetujui}/${t.total} scene${t.belum_muat ? ` · ${t.belum_muat} belum muat` : ""}${t.galat ? ` · ${t.galat}` : ""}`}
                  </a>
                ))}
              </div>
            </section>
          )}

          <DesainThumbnailAi d={d} muat={muat} />
          <PilihThumbnail d={d} muat={muat} />
          <PanelMetadata d={d} muat={muat} />
        </div>

        <aside className="samping">
          <div className="panel">
          <h2 style={{ fontSize: 16 }}>Siap render?</h2>
          <div className="gerbang-daftar">
            {cek.map(([ok, nama, k]) => (
              <div key={nama}>
                <span className={`titik ${ok ? "hijau" : "oranye"}`} />
                <span>{nama}</span>
                <span className="k">{k}</span>
              </div>
            ))}
          </div>
          {kaku.length > 0 && <DaftarQc judul="Harus dibereskan dulu" hasil={kaku} />}
          {(kaku.length > 0 || qcJob?.hasil?.length) && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <button type="button" className="tombol utama" disabled={memperbaiki || jalan} onClick={() => void perbaiki()}>
                {memperbaiki ? "AI sedang memperbaiki…" : "✨ Perbaiki otomatis dengan AI"}
              </button>
              <span className="bantuan">AI membuat ulang aset scene yang bermasalah dan merapikan heading. Hal yang butuh keputusanmu (cek aset, persetujuan, lisensi) ditunjukkan langkahnya.</span>
            </div>
          )}
          {hasilPerbaiki && <HasilPerbaikanPanel h={hasilPerbaiki} id={id} />}
          {saran.length > 0 && (
            <div className="pesan peringatan">
              <strong>Saran</strong>
              <ul>
                {saran.map((h, i) => (
                  <li key={i}>
                    <span className="mono">{h.artefak}</span> · {h.pesan}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {d.keadaan.sensitif && !ditinjau && (
            <div className="pesan peringatan">
              <strong>Konten sensitif</strong>
              <span>Baca ulang naskah terkunci dengan teliti (klaim, angka, saran). Setelah yakin, tandai sudah ditinjau.</span>
              <span>
                <button type="button" className="tombol kecil" onClick={() => confirm("Kamu sudah membaca seluruh naskah dan bertanggung jawab atas isinya?") && setujui("tinjauan")}>
                  Sudah kutinjau
                </button>
              </span>
            </div>
          )}

          {berkasFinal && !usangRender.length && (
            disetujui ? (
              <div className="pesan sukses">
                <strong>Selesai</strong>
                <span className="mono">{berkasFinal}</span>
              </div>
            ) : (
              <button type="button" className="tombol lanjut" onClick={() => setujui("render")}>
                Sudah kutonton, setujui <span className="panah">→</span>
              </button>
            )
          )}
          </div>
          <PanelGaya d={d} muat={muat} />
        </aside>
      </div>
    </main>
  );
};

const HasilPerbaikanPanel = ({ h, id }: { h: HasilPerbaikan; id: string }) => (
  <div className={`pesan ${h.manual.length || h.gagal.length ? "peringatan" : "sukses"}`}>
    <strong>
      Perbaikan otomatis: {h.sebelum.gagal} → {h.sesudah.gagal} isu kaku
    </strong>
    {h.diperbaiki.length > 0 && (
      <ul>
        {h.diperbaiki.map((x, i) => (
          <li key={i}>
            ✓ <span className="mono">{x.artefak}</span> · {x.tindakan}
          </li>
        ))}
      </ul>
    )}
    {h.gagal.length > 0 && (
      <ul>
        {h.gagal.map((x, i) => (
          <li key={i}>
            ✗ <span className="mono">{x.artefak}</span> · {x.tindakan}
          </li>
        ))}
      </ul>
    )}
    {h.setujuiUlangStoryboard && (
      <span>
        Scene yang diperbaiki perlu kamu lihat lalu setujui ulang storyboard. <a href={hrefTahap(id, "storyboard")}>Ke storyboard →</a>
      </span>
    )}
    {h.manual.length > 0 && (
      <>
        <span>Perlu kamu:</span>
        <ul>
          {h.manual.map((x, i) => (
            <li key={i}>
              <span className="mono">{x.artefak}</span> · {x.arahan}{" "}
              {x.ke && x.ke !== "render" && <a href={hrefTahap(id, x.ke)}>Buka {x.ke} →</a>}
            </li>
          ))}
        </ul>
      </>
    )}
    {!h.diperbaiki.length && !h.manual.length && !h.gagal.length && <span>Tidak ada isu yang perlu diperbaiki.</span>}
  </div>
);
