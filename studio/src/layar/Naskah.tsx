import { useEffect, useState } from "react";
import { formatDurasi, GalatPermintaan, minta, unggahRekaman, type DataVideo } from "../api";
import { DaftarQc, Galat, StatusJob, Usang, sedangJalan } from "../komponen/umum";
import { PanelGaya } from "../komponen/gaya";
import { hrefTahap } from "../rute";

type Alur = {
  judul: string;
  hook: string;
  jenis_hook_terpilih?: string;
  alternatif_hook?: { jenis: string; teks: string; alasan?: string }[];
  poin: { judul: string; inti: string }[];
  penutup: string;
  perlu_dicek: string[];
} & Record<string, unknown>;

const labelBagian = (i: number, n: number) => (i === 0 ? "HOOK" : i === n - 1 ? "PENUTUP" : `POIN ${i}`);

const TabAlur = ({ d, muat, aksi }: { d: DataVideo; muat: () => void; aksi: (f: () => Promise<unknown>) => Promise<void> }) => {
  const [a, setA] = useState<Alur | null>(d.alur as Alur | null);
  useEffect(() => setA(d.alur as Alur | null), [d.alur]);
  const jalan = sedangJalan(d.jobs, ["alur", "naskah"]);
  const berubah = JSON.stringify(a) !== JSON.stringify(d.alur);
  const disetujui = d.video.gerbang.alur?.status === "disetujui";

  if (!a) {
    return (
      <div className="kosong" style={{ gap: 16 }}>
        <h2>Belum ada alur</h2>
        <p>AI menyusun hook, poin utama, dan penutup dari idemu, atau langsung mulai dari rekaman suara tanpa naskah.</p>
        <div className="aksi" style={{ justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" className="tombol lanjut" disabled={jalan} onClick={() => aksi(() => minta(`/api/video/${d.video.id}/job`, { body: { jenis: "alur" } }))}>
            {jalan ? "Menyusun…" : "Buat alur"} <span className="panah">→</span>
          </button>
          <label className="tombol" style={{ cursor: "pointer" }}>
            Unggah rekaman tanpa naskah
            <input
              type="file"
              accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg,.opus,.webm"
              hidden
              disabled={jalan}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                void aksi(async () => {
                  const { berkas } = await unggahRekaman(d.video.id, f, () => {});
                  await minta(`/api/video/${d.video.id}/job`, { body: { jenis: "transkripsi-mentah", masukan: { rekaman: berkas } } });
                });
              }}
            />
          </label>
        </div>
        <StatusJob jobs={d.jobs} jenis={["alur", "transkripsi-mentah"]} padaUlang={muat} />
      </div>
    );
  }
  const ubahPoin = (i: number, x: Partial<Alur["poin"][number]>) => setA({ ...a, poin: a.poin.map((p, j) => (j === i ? { ...p, ...x } : p)) });

  return (
    <div className="dua">
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <Usang d={d} tahap={["alur"]} />
        <label className="medan">
          <span>Judul kerja</span>
          <input type="text" value={a.judul} onChange={(e) => setA({ ...a, judul: e.target.value })} />
        </label>
        <label className="medan">
          <span>Hook · 0–5 detik pertama{a.jenis_hook_terpilih ? ` (${a.jenis_hook_terpilih})` : ""}</span>
          <textarea rows={2} value={a.hook} onChange={(e) => setA({ ...a, hook: e.target.value })} />
        </label>
        {a.alternatif_hook && a.alternatif_hook.length > 0 && (
          <fieldset>
            <legend>Alternatif hook · klik untuk memakai</legend>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {a.alternatif_hook.map((alt, i) => (
                <button
                  key={i}
                  type="button"
                  className="tombol"
                  style={{ textAlign: "left", justifyContent: "space-between", height: "auto", padding: "10px 12px", whiteSpace: "normal" }}
                  onClick={() => setA({ ...a, hook: alt.teks, jenis_hook_terpilih: alt.jenis })}
                >
                  <span>
                    <span className="kecil" style={{ display: "block", marginBottom: 2 }}>
                      Hook {i + 1} · {alt.jenis}
                    </span>
                    {alt.teks}
                    {alt.alasan && (
                      <span className="bantuan" style={{ display: "block", marginTop: 2 }}>
                        {alt.alasan}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <fieldset>
          <legend>Poin utama · satu gagasan per poin</legend>
          {a.poin.map((p, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "28px minmax(0,1fr) minmax(0,2fr) auto", gap: 8, alignItems: "center" }}>
              <span className="kecil">{String(i + 1).padStart(2, "0")}</span>
              <input type="text" aria-label={`Judul poin ${i + 1}`} value={p.judul} onChange={(e) => ubahPoin(i, { judul: e.target.value })} />
              <input type="text" aria-label={`Inti poin ${i + 1}`} value={p.inti} onChange={(e) => ubahPoin(i, { inti: e.target.value })} />
              <button type="button" className="tombol kecil" aria-label={`Hapus poin ${i + 1}`} disabled={a.poin.length <= 1} onClick={() => setA({ ...a, poin: a.poin.filter((_, j) => j !== i) })}>
                ×
              </button>
            </div>
          ))}
          <span>
            <button type="button" className="tombol kecil" onClick={() => setA({ ...a, poin: [...a.poin, { judul: "", inti: "" }] })}>
              + Poin
            </button>
          </span>
        </fieldset>
        <label className="medan">
          <span>Penutup · ringkasan atau ajakan</span>
          <textarea rows={2} value={a.penutup} onChange={(e) => setA({ ...a, penutup: e.target.value })} />
        </label>
      </div>
      <aside className="samping">
        {a.perlu_dicek?.length > 0 && (
          <div className="panel">
            <h2>Perlu dicek</h2>
            <ul className="catatan-ai">
              {a.perlu_dicek.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
        )}
        <StatusJob jobs={d.jobs} jenis={["alur", "naskah"]} padaUlang={muat} />
        <div className="panel">
          <h2>{disetujui ? "Alur disetujui" : "Setuju dengan alurnya?"}</h2>
          <p className="bantuan">Menulis naskah dari alur ini berarti alur disetujui. Kamu masih bisa mengedit naskahnya.</p>
          {berubah && (
            <button type="button" className="tombol" onClick={() => aksi(() => minta(`/api/video/${d.video.id}/alur`, { metode: "PUT", body: { alur: a } }))}>
              Simpan perubahan alur
            </button>
          )}
          <button
            type="button"
            className="tombol lanjut"
            disabled={jalan || berubah || d.keadaan.terkunci}
            onClick={() => aksi(() => minta(`/api/video/${d.video.id}/job`, { body: { jenis: "naskah" } }))}
          >
            {d.naskah ? "Tulis ulang naskah dari alur" : "Tulis naskah"} <span className="panah">→</span>
          </button>
          {d.keadaan.terkunci && <span className="bantuan">Naskah terkunci. Buka kunci dulu untuk menulis ulang.</span>}
          {!disetujui && (
            <button type="button" className="tombol" disabled={berubah} onClick={() => aksi(() => minta(`/api/video/${d.video.id}/setujui`, { body: { tahap: "alur" } }))}>
              Setujui alur saja
            </button>
          )}
          <button type="button" className="tombol teks" disabled={jalan} onClick={() => aksi(() => minta(`/api/video/${d.video.id}/job`, { body: { jenis: "alur" } }))}>
            Buat ulang alur
          </button>
        </div>
        <PanelGaya d={d} muat={muat} />
      </aside>
    </div>
  );
};

const TabNaskah = ({ d, muat, aksi }: { d: DataVideo; muat: () => void; aksi: (f: () => Promise<unknown>) => Promise<void> }) => {
  const n = d.naskah;
  const [edit, setEdit] = useState<string | null>(null);
  const [revisi, setRevisi] = useState({ indeks: 0, instruksi: "" });
  const jalan = sedangJalan(d.jobs, ["naskah", "revisi"]);
  if (!n) {
    return (
      <div className="kosong" style={{ gap: 16 }}>
        <h2>Belum ada naskah</h2>
        <p>{d.alur ? "Tinjau alurnya dulu, lalu minta AI menulis naskah." : "Buat alur dulu dari idemu, atau unggah rekaman suara tanpa naskah."}</p>
        {!d.alur && (
          <label className="tombol" style={{ cursor: "pointer" }}>
            Unggah rekaman tanpa naskah
            <input
              type="file"
              accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg,.opus,.webm"
              hidden
              disabled={jalan}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                void aksi(async () => {
                  const { berkas } = await unggahRekaman(d.video.id, f, () => {});
                  await minta(`/api/video/${d.video.id}/job`, { body: { jenis: "transkripsi-mentah", masukan: { rekaman: berkas } } });
                });
              }}
            />
          </label>
        )}
        <StatusJob jobs={d.jobs} jenis={["naskah", "transkripsi-mentah"]} padaUlang={muat} />
      </div>
    );
  }
  const terkunci = n.terkunci;
  const minta_revisi = (indeks: number, instruksi: string) => aksi(() => minta(`/api/video/${d.video.id}/job`, { body: { jenis: "revisi", masukan: { indeks, instruksi } } }));
  const istilah = d.seri?.glosarium ?? [];

  return (
    <div className="dua">
      <section aria-label="Naskah" style={{ display: "flex", flexDirection: "column" }}>
        <Usang d={d} tahap={["naskah"]} />
        <StatusJob jobs={d.jobs} jenis={["naskah", "revisi"]} padaUlang={muat} />
        {edit !== null ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <label className="medan">
              <span>naskah.md</span>
              <textarea className="kode" rows={24} value={edit} onChange={(e) => setEdit(e.target.value)} />
              <span className="bantuan">Satu bagian per judul `## …`. Kalimat dipecah otomatis di titik, tanda tanya, dan tanda seru.</span>
            </label>
            <div className="aksi">
              <button
                type="button"
                className="tombol utama"
                onClick={async () => {
                  await aksi(() => minta(`/api/video/${d.video.id}/naskah`, { metode: "PUT", body: { md: edit } }));
                  setEdit(null);
                }}
              >
                Simpan naskah
              </button>
              <button type="button" className="tombol" onClick={() => setEdit(null)}>
                Batal
              </button>
            </div>
          </div>
        ) : (
          n.bagian.map((b, i) => (
            <article key={i} className="bagian">
              <div className="label">
                <b>{labelBagian(i, n.bagian.length)}</b>
                <span>±{formatDurasi((b.kata / d.kpd) * 1000)}</span>
                <span>
                  {b.kata} kata · k{b.kalimat_mulai}–{b.kalimat_selesai}
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <span className="judul-b">{b.judul}</span>
                <p className="teks">{b.teks}</p>
                {!terkunci && (
                  <div className="aksi">
                    <button type="button" className="tombol kecil" disabled={jalan} onClick={() => setRevisi({ indeks: i, instruksi: revisi.indeks === i ? revisi.instruksi : "" })}>
                      Tulis ulang…
                    </button>
                    <button type="button" className="tombol kecil" disabled={jalan} onClick={() => minta_revisi(i, "Pendekkan bagian ini sekitar sepertiga tanpa membuang gagasan utamanya.")}>
                      Pendekkan
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))
        )}
      </section>

      <aside className="samping">
        {d.catatanNaskah && (
          <div className="panel">
            <h2>Catatan dari AI</h2>
            <div className="catatan-ai">
              {d.catatanNaskah.klaim.map((x, i) => (
                <div key={`k${i}`}>
                  <span className="jenis cek">KLAIM PERLU DICEK</span>
                  <span>{x}</span>
                </div>
              ))}
              {d.catatanNaskah.asumsi.map((x, i) => (
                <div key={`a${i}`}>
                  <span className="jenis">ASUMSI</span>
                  <span>{x}</span>
                </div>
              ))}
              {d.catatanNaskah.dihindari.map((x, i) => (
                <div key={`h${i}`}>
                  <span className="jenis">SENGAJA DIHINDARI</span>
                  <span>{x}</span>
                </div>
              ))}
              {!d.catatanNaskah.klaim.length && !d.catatanNaskah.asumsi.length && !d.catatanNaskah.dihindari.length && <span className="bantuan">Tidak ada catatan.</span>}
            </div>
          </div>
        )}
        {istilah.length > 0 && (
          <div className="panel">
            <h2>Istilah yang perlu jelas saat rekam</h2>
            <div className="chip-grup">
              {istilah.map((x) => (
                <span key={x} className="chip">
                  {x}
                </span>
              ))}
            </div>
            <span className="bantuan">Dipakai juga untuk membantu Whisper mengenali kata ini.</span>
          </div>
        )}
        {!terkunci && edit === null && (
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              void minta_revisi(revisi.indeks, revisi.instruksi).then(() => setRevisi({ ...revisi, instruksi: "" }));
            }}
          >
            <h2>Minta revisi</h2>
            <label className="medan">
              <span>Bagian</span>
              <select value={revisi.indeks} onChange={(e) => setRevisi({ ...revisi, indeks: Number(e.target.value) })}>
                {n.bagian.map((b, i) => (
                  <option key={i} value={i}>
                    {labelBagian(i, n.bagian.length)} · {b.judul}
                  </option>
                ))}
              </select>
            </label>
            <label className="medan">
              <span>Instruksi untuk AI</span>
              <textarea rows={3} value={revisi.instruksi} onChange={(e) => setRevisi({ ...revisi, instruksi: e.target.value })} placeholder="Tambahkan analogi sederhana untuk event loop." />
            </label>
            <button type="submit" className="tombol utama" disabled={jalan || !revisi.instruksi.trim()}>
              Kirim ke AI
            </button>
            <span className="bantuan">Versi lama disimpan di 02-naskah/riwayat/.</span>
          </form>
        )}
        {!terkunci && edit === null && (
          <button type="button" className="tombol" onClick={() => setEdit(n.md)}>
            Edit teks langsung
          </button>
        )}
        <PanelGaya d={d} muat={muat} />
      </aside>
    </div>
  );
};

export const Naskah = ({ d, muat }: { d: DataVideo; muat: () => void }) => {
  const [tab, setTab] = useState<"alur" | "naskah">(d.naskah ? "naskah" : "alur");
  const [galat, setGalat] = useState<{ pesan: string; hasil?: { aturan: string; jenis: "kaku" | "saran"; artefak: string; pesan: string }[] } | null>(null);
  const [skorKurang, setSkorKurang] = useState<number | null>(null);
  useEffect(() => {
    if (d.naskah && !sedangJalan(d.jobs, ["naskah"])) setTab((t) => t);
  }, [d.naskah, d.jobs]);
  // Naskah baru selesai ditulis: pindah ke tabnya.
  const [versi, setVersi] = useState(d.naskah?.versi);
  useEffect(() => {
    if (d.naskah?.versi !== versi) {
      if (d.naskah && !versi) setTab("naskah");
      setVersi(d.naskah?.versi);
    }
  }, [d.naskah, versi]);

  const aksi = async (f: () => Promise<unknown>) => {
    setGalat(null);
    setSkorKurang(null);
    try {
      await f();
    } catch (e) {
      setGalat({ pesan: e instanceof Error ? e.message : String(e), hasil: e instanceof GalatPermintaan ? e.data?.hasil : undefined });
      const skor = e instanceof GalatPermintaan ? (e.data as { skor?: number } | undefined)?.skor : undefined;
      if (typeof skor === "number") setSkorKurang(skor);
    }
    muat();
  };
  const n = d.naskah;
  const target = d.ide.durasi_detik * 1000;
  const perkiraan = n ? (n.jumlah_kata / d.kpd) * 1000 : 0;
  const rasio = target ? perkiraan / target : 0;

  return (
    <main className="isi">
      <header className="kepala">
        <div className="judul">
          <span className="kecil">
            LANGKAH 02 / 05{n ? ` · VERSI ${n.versi}` : ""}
            {n?.terkunci ? " · TERKUNCI" : ""}
          </span>
          <h1>{n ? "Review naskah" : "Review alur"}</h1>
        </div>
        <div className="aksi">
          {n && (
            <div className="meteran" aria-label={`Perkiraan ${formatDurasi(perkiraan)}, target ${formatDurasi(target)}`}>
              <div className="angka">
                <span>PERKIRAAN {formatDurasi(perkiraan)}</span>
                <span>TARGET {formatDurasi(target)}</span>
              </div>
              <div className="batang">
                <i className={Math.abs(rasio - 1) > 0.1 ? "lebih" : ""} style={{ width: `${Math.min(rasio, 1.25) * 80}%` }} />
                <b style={{ left: "80%" }} />
              </div>
            </div>
          )}
          {n && !n.terkunci && d.transkripMentah?.ada && (
            <button
              type="button"
              className="tombol lanjut"
              disabled={sedangJalan(d.jobs, ["naskah", "revisi", "transkripsi-mentah"])}
              onClick={() => aksi(() => minta(`/api/video/${d.video.id}/terima-transkrip`, { body: {} }))}
            >
              Kunci naskah &amp; selaraskan rekaman <span className="panah">→</span>
            </button>
          )}
          {n && !n.terkunci && !d.transkripMentah?.ada && (
            <button type="button" className="tombol lanjut" disabled={sedangJalan(d.jobs, ["naskah", "revisi"])} onClick={() => aksi(() => minta(`/api/video/${d.video.id}/setujui`, { body: { tahap: "naskah" } }))}>
              Setujui dan kunci naskah <span className="panah">→</span>
            </button>
          )}
          {n?.terkunci && (
            <>
              <button type="button" className="tombol" onClick={() => confirm("Buka kunci naskah? Scene dan rekaman yang kalimatnya kamu ubah akan ditandai usang.") && aksi(() => minta(`/api/video/${d.video.id}/buka-kunci`, { body: {} }))}>
                Buka kunci
              </button>
              <a className="tombol lanjut" href={hrefTahap(d.video.id, "storyboard")}>
                Ke storyboard <span className="panah">→</span>
              </a>
            </>
          )}
        </div>
      </header>
      {galat && (galat.hasil?.length ? <DaftarQc judul={galat.pesan} hasil={galat.hasil} /> : <Galat pesan={galat.pesan} />)}
      {skorKurang !== null && (
        <div className="pesan peringatan" style={{ marginBottom: 16 }}>
          <strong>Kecocokan dengan rekaman {Math.round(skorKurang * 100)}%</strong>
          <span>Kamu mengubah cukup banyak kata dari hasil Whisper. Lanjutkan kalau kamu yakin teks ini sudah benar.</span>
          <span>
            <button type="button" className="tombol kecil" onClick={() => aksi(() => minta(`/api/video/${d.video.id}/terima-transkrip`, { body: { paksa: true } }))}>
              Pakai saja
            </button>
          </span>
        </div>
      )}
      <div className="tab" role="tablist" aria-label="Alur dan naskah">
        <button type="button" role="tab" aria-selected={tab === "alur"} onClick={() => setTab("alur")}>
          <span className={`titik ${d.video.gerbang.alur?.status === "disetujui" ? "hijau" : d.alur ? "oranye" : ""}`} />
          Alur{d.video.gerbang.alur?.status === "disetujui" ? " · disetujui" : ""}
        </button>
        <button type="button" role="tab" aria-selected={tab === "naskah"} onClick={() => setTab("naskah")}>
          Naskah lengkap
        </button>
      </div>
      {tab === "alur" ? <TabAlur d={d} muat={muat} aksi={aksi} /> : <TabNaskah d={d} muat={muat} aksi={aksi} />}
    </main>
  );
};
