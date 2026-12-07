import { useMemo, useState } from "react";
import type { IdeBank } from "@creative-hub/core";
import { minta, useData, type DataBankIde } from "../api";
import { Bilah, Galat } from "../komponen/umum";
import { hrefTahap } from "../rute";

type Saring = { kelompok: string; pilar: string; status: string; cari: string };

const NAMA_STATUS = { belum: "Belum", proses: "Diproses", selesai: "Sudah" } as const;
const TITIK = { belum: "abu", proses: "oranye", selesai: "hijau" } as const;
const NAMA_POTENSI = { "sangat-tinggi": "POTENSI SANGAT TINGGI", tinggi: "POTENSI TINGGI", sedang: "POTENSI SEDANG" } as const;

const persen = (x: number) => `${Math.round(x * 100)}%`;

const Breakdown = ({ x }: { x: IdeBank }) => {
  const b = x.breakdown;
  const baris: [string, string | null | undefined][] = [
    ["Sudut", b.sudut],
    ["Masalah", b.masalah],
    ["Pertanyaan", b.pertanyaan],
    ["Penjelasan sederhana", b.penjelasan],
    ["Teknis", b.teknis],
    ["Eksperimen / bukti", b.eksperimen],
    ["Visual", b.visual],
    ["Penutup", b.penutup],
  ];
  return (
    <div className="breakdown">
      <p className="hook">“{x.hook}”</p>
      <dl>
        {baris
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} style={{ display: "contents" }}>
              <dt className="kecil">{k.toUpperCase()}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        <dt className="kecil">ALUR</dt>
        <dd>
          <ol>
            {b.poin.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </dd>
        <dt className="kecil">SARAN</dt>
        <dd className="kecil">
          {x.saran.format} · {x.saran.durasi_detik} dtk · penonton {x.saran.penonton} · hook {x.saran.jenis_hook}
        </dd>
      </dl>
      {b.catatan && (
        <div className="pesan peringatan">
          <strong>Perhatian</strong>
          <span>{b.catatan}</span>
        </div>
      )}
    </div>
  );
};

/** Bank ide: ceklist ide konten, breakdown, dan jalan pintas membuat video dari ide. */
export const BankIde = () => {
  const { data, galat, muat } = useData<DataBankIde>("/api/bank-ide");
  const [s, setS] = useState<Saring>({ kelompok: "", pilar: "", status: "", cari: "" });
  const [buka, setBuka] = useState<string | null>(null);
  const [galatUbah, setGalatUbah] = useState<string | null>(null);

  const bank = data?.bank;
  const k = data?.keadaan;
  const judulIde = useMemo(() => new Map(bank?.ide.map((x) => [x.id, x.judul]) ?? []), [bank]);

  const lolos = (x: IdeBank) =>
    (!s.kelompok || x.kelompok === s.kelompok) &&
    (!s.pilar || x.pilar === s.pilar) &&
    (!s.status || k?.per[x.id].status === s.status) &&
    (!s.cari || `${x.judul} ${x.hook}`.toLowerCase().includes(s.cari.toLowerCase()));

  const centang = async (id: string, selesai: boolean) => {
    setGalatUbah(null);
    try {
      await minta(`/api/bank-ide/${id}`, { metode: "PUT", body: { selesai } });
      await muat();
    } catch (e) {
      setGalatUbah(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <Bilah remah="Bank ide" />
      <main className="isi" style={{ gap: 32 }}>
        <header className="kepala">
          <div className="judul">
            <span className="kecil">BANK IDE</span>
            <h1>Stok ide konten</h1>
            {bank && <p>{bank.formula}</p>}
          </div>
          <div className="aksi">
            <a className="tombol utama" href="#/baru">
              Video baru <span className="panah">→</span>
            </a>
          </div>
        </header>

        {galat && <Galat pesan={galat} ulang={muat} />}
        {galatUbah && <div className="pesan galat">{galatUbah}</div>}
        {!data && !galat && <div className="memuat">Memuat…</div>}
        {data && !bank && (
          <div className="kosong">
            <h2>Belum ada bank ide</h2>
            <p>Taruh berkas di konten/bank-ide/ide.json.</p>
          </div>
        )}

        {bank && k && (
          <>
            <section className="stat-grid" aria-label="Ringkasan bank ide">
              <div className="panel">
                <span className="kecil">SUDAH DIBUAT</span>
                <strong className="angka">
                  {k.total.selesai}
                  <span className="redup" style={{ fontSize: 16 }}>
                    {" "}
                    / {k.total.total}
                  </span>
                </strong>
                <span className="kecil">{k.total.proses} sedang diproses</span>
              </div>
              {bank.pilar.map((p) => {
                const x = k.pilar[p.id];
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="panel"
                    onClick={() => setS({ ...s, pilar: s.pilar === p.id ? "" : p.id })}
                    aria-pressed={s.pilar === p.id}
                    title={`${p.tujuan} (klik untuk menyaring)`}
                  >
                    <span className="kecil">{p.nama.toUpperCase()}</span>
                    <span style={{ fontSize: 14 }}>
                      {x.selesai} sudah · {x.proses} proses · {x.total} ide
                    </span>
                    <span className="kecil">
                      porsi {persen(x.porsi_kini)} dari target {persen(x.porsi_target)}
                    </span>
                  </button>
                );
              })}
            </section>

            {bank.jadwal.length > 0 && (
              <details className="lipat">
                <summary>
                  <span>Contoh jadwal 2 minggu</span>
                  <span className="kecil">{bank.jadwal.filter((j) => k.per[j.ide].status === "selesai").length} / {bank.jadwal.length} sudah</span>
                </summary>
                <ol className="jadwal">
                  {bank.jadwal.map((j, i) => (
                    <li key={i}>
                      <span className={`titik ${TITIK[k.per[j.ide].status]}`} />
                      <span className="kecil">{j.hari.toUpperCase()}</span>
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          setS({ kelompok: "", pilar: "", status: "", cari: "" });
                          setBuka(j.ide);
                          setTimeout(() => document.getElementById(`ide-${j.ide}`)?.scrollIntoView({ block: "center" }), 0);
                        }}
                      >
                        {j.judul}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>
            )}

            <section className="saring" aria-label="Saring ide">
              <label className="medan">
                <span>Cari</span>
                <input type="text" value={s.cari} onChange={(e) => setS({ ...s, cari: e.target.value })} placeholder="Redis, WhatsApp, AI…" />
              </label>
              <label className="medan">
                <span>Kelompok</span>
                <select value={s.kelompok} onChange={(e) => setS({ ...s, kelompok: e.target.value })}>
                  <option value="">Semua kelompok</option>
                  {bank.kelompok.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nama}
                    </option>
                  ))}
                </select>
              </label>
              <label className="medan">
                <span>Status</span>
                <select value={s.status} onChange={(e) => setS({ ...s, status: e.target.value })}>
                  <option value="">Semua status</option>
                  <option value="belum">Belum</option>
                  <option value="proses">Diproses</option>
                  <option value="selesai">Sudah</option>
                </select>
              </label>
            </section>

            {bank.kelompok.map((g) => {
              const daftar = bank.ide.filter((x) => x.kelompok === g.id && lolos(x));
              if (!daftar.length) return null;
              const h = k.kelompok[g.id];
              return (
                <section key={g.id} className="blok" style={{ gap: 0 }}>
                  <div className="blok-kepala" style={{ paddingBottom: 8 }}>
                    <h2>{g.nama}</h2>
                    <span className="kecil">
                      {h.selesai} / {h.total} SUDAH{h.proses ? ` · ${h.proses} PROSES` : ""}
                    </span>
                  </div>
                  {g.keterangan && <p className="redup" style={{ fontSize: 14, padding: "4px 0 8px" }}>{g.keterangan}</p>}
                  <ul>
                    {daftar.map((x) => {
                      const st = k.per[x.id];
                      const terbuka = buka === x.id;
                      const pilar = bank.pilar.find((p) => p.id === x.pilar);
                      return (
                        <li key={x.id} id={`ide-${x.id}`} className="ide-baris">
                          <div className="utama">
                            <input
                              type="checkbox"
                              checked={st.status === "selesai"}
                              disabled={st.status === "selesai" && !st.manual}
                              title={st.status === "selesai" && !st.manual ? "Selesai karena videonya sudah dirender" : "Tandai sudah dibuat"}
                              onChange={(e) => void centang(x.id, e.target.checked)}
                              aria-label={`Tandai "${x.judul}" sudah dibuat`}
                            />
                            <button
                              type="button"
                              onClick={() => setBuka(terbuka ? null : x.id)}
                              aria-expanded={terbuka}
                              className="judul-ide"
                            >
                              <span className={st.status === "selesai" ? "coret" : undefined}>
                                {g.seri ? `${x.level ? `L${x.level} · ` : `Part ${x.urutan} · `}` : ""}
                                {x.judul}
                              </span>
                              <span className="tanda">
                                <span className="kecil" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                  <span className={`titik ${TITIK[st.status]}`} />
                                  {NAMA_STATUS[st.status]}
                                </span>
                                <span className="label-tag">{pilar?.nama ?? x.pilar}</span>
                                {x.potensi && <span className="label-tag">{NAMA_POTENSI[x.potensi]}</span>}
                                <span className="kecil">{x.id}</span>
                              </span>
                            </button>
                            <span className="tombol-ide">
                              <button type="button" className="tombol" onClick={() => setBuka(terbuka ? null : x.id)}>
                                {terbuka ? "Tutup" : "Breakdown"}
                              </button>
                              <a className="tombol" href={`#/baru?ide=${encodeURIComponent(x.id)}`}>
                                Buat video →
                              </a>
                            </span>
                          </div>
                          {st.video.length > 0 && (
                            <div className="tambahan">
                              {st.video.map((v) => (
                                <a key={v.id} className="chip" href={hrefTahap(v.id, v.selesai ? "render" : "ide")}>
                                  {v.selesai ? "✓" : "◐"} {v.judul}
                                </a>
                              ))}
                            </div>
                          )}
                          {terbuka && (
                            <>
                              <Breakdown x={x} />
                              {x.terkait.length > 0 && (
                                <div className="tambahan" style={{ paddingTop: 0, paddingBottom: 4 }}>
                                  <span className="kecil">TERKAIT</span>
                                  {x.terkait
                                    .filter((t) => judulIde.has(t))
                                    .map((t) => (
                                      <button
                                        key={t}
                                        type="button"
                                        className="chip"
                                        onClick={() => {
                                          setS({ kelompok: "", pilar: "", status: "", cari: "" });
                                          setBuka(t);
                                          setTimeout(() => document.getElementById(`ide-${t}`)?.scrollIntoView({ block: "center" }), 0);
                                        }}
                                      >
                                        <span className={`titik ${TITIK[k.per[t].status]}`} /> {judulIde.get(t)}
                                      </button>
                                    ))}
                                </div>
                              )}
                            </>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </>
        )}
      </main>
    </>
  );
};
