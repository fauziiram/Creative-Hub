import { useEffect, useState } from "react";
import { minta, useData, type Pustaka, type Tema } from "../api";
import { PratinjauTema } from "../komponen/pratinjau";
import { Bilah, Galat } from "../komponen/umum";
import { pergi } from "../rute";

type Bible = { bahasa: string; tema: string; karakter_utama?: string; tanpa_maskot?: boolean; kecepatan_bicara_kpd: number; rasio_bawaan: string[]; transisi: string };
type SeriJson = { id: string; nama: string; kategori?: string; bible: Bible; template_aktif?: string[]; glosarium?: string[]; bahasa_aman?: string[] };
type DataSeri = {
  seri: SeriJson;
  tema: Tema | null;
  aset: { id: string; jenis?: string; asal: string; berkas: string | null; lisensi?: string | null; status: string; catatan?: string }[];
  video: { id: string; judul: string }[];
};

export const KATEGORI = ["teknologi", "sains", "umum", "kesehatan", "medis", "hukum", "keuangan"];
const SENSITIF = ["kesehatan", "medis", "hukum", "keuangan"];
const PANDUAN_TEMPLATE: Record<string, string> = {
  title: "Judul besar",
  character: "Maskot bicara",
  list: "Daftar poin",
  code: "Potongan kode",
  terminal: "Perintah + output",
  diagram: "Kotak dan panah",
  compare: "A vs B",
  chat: "Percakapan",
  alur: "Paket data bergerak",
};

/** Masukan daftar kata: Enter atau koma menambah, × menghapus. */
const DaftarKata = ({ nilai, ubah, label, contoh }: { nilai: string[]; ubah: (x: string[]) => void; label: string; contoh: string }) => {
  const [baru, setBaru] = useState("");
  const tambah = () => {
    const xs = baru.split(",").map((x) => x.trim()).filter(Boolean);
    if (xs.length) ubah([...new Set([...nilai, ...xs])]);
    setBaru("");
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="chip-grup" style={{ gap: 6 }}>
        {nilai.map((g) => (
          <span key={g} className="chip">
            {g}
            <button type="button" aria-label={`Hapus ${g}`} onClick={() => ubah(nilai.filter((x) => x !== g))}>
              ×
            </button>
          </span>
        ))}
        {!nilai.length && <span className="bantuan">Belum ada.</span>}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          type="text"
          aria-label={label}
          placeholder={contoh}
          value={baru}
          onChange={(e) => setBaru(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              tambah();
            }
          }}
        />
        <button type="button" className="tombol" onClick={tambah}>
          Tambah
        </button>
      </div>
    </div>
  );
};

const PilihTema = ({ pustaka, nilai, ubah }: { pustaka: Pustaka | null; nilai: string; ubah: (t: string) => void }) => (
  <div className="pilihan" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))" }}>
    {pustaka?.tema.map((t) => (
      <label key={t.id}>
        <input type="radio" name="tema" checked={nilai === t.id} onChange={() => ubah(t.id)} />
        <span style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
          <span style={{ fontWeight: 600 }}>{t.nama}</span>
          <span style={{ display: "flex", gap: 3 }} aria-hidden="true">
            {[...t.warna.latar, t.warna.aksen, t.warna.aksen2, t.maskot.badan].map((w, i) => (
              <i key={i} style={{ width: 16, height: 16, background: w, border: "1px solid rgba(0,0,0,.1)" }} />
            ))}
          </span>
          <span className="sub">{t.untuk}</span>
        </span>
      </label>
    ))}
  </div>
);

export const Seri = ({ id }: { id: string }) => {
  const { data, galat, muat, setData } = useData<DataSeri>(`/api/seri/${id}`);
  const { data: pustaka } = useData<Pustaka>("/api/pustaka");
  const [f, setF] = useState<SeriJson | null>(null);
  const [simpan, setSimpan] = useState<{ status: "diam" | "menyimpan" | "tersimpan" | "gagal"; pesan?: string }>({ status: "diam" });
  useEffect(() => {
    if (data) setF(structuredClone(data.seri));
  }, [data]);

  const ubah = (x: Partial<SeriJson>) => {
    setF((lama) => (lama ? { ...lama, ...x } : lama));
    setSimpan({ status: "diam" });
  };
  const ubahBible = (x: Partial<Bible>) => f && ubah({ bible: { ...f.bible, ...x } });
  const berubah = data && f && JSON.stringify(data.seri) !== JSON.stringify(f);

  const kirim = async () => {
    if (!f) return;
    setSimpan({ status: "menyimpan" });
    try {
      setData(await minta<DataSeri>(`/api/seri/${id}`, { metode: "PUT", body: f }));
      setSimpan({ status: "tersimpan" });
    } catch (e) {
      setSimpan({ status: "gagal", pesan: e instanceof Error ? e.message : String(e) });
    }
  };

  return (
    <>
      <Bilah remah={`Studio / ${data?.seri.nama ?? id}`} />
      <main className="isi">
        {galat && <Galat pesan={galat} ulang={muat} />}
        {!f && !galat && <div className="memuat">Memuat seri…</div>}
        {f && data && (
          <>
            <header className="kepala">
              <div className="judul">
                <span className="kecil">
                  SERI · {(f.kategori ?? "umum").toUpperCase()} · {data.video.length} VIDEO
                </span>
                <h1>{f.nama || "Tanpa nama"}</h1>
                <p>Aturan gaya untuk semua video di seri ini. Semua video di satu seri memakai tema yang sama.</p>
              </div>
              <div className="aksi">
                {simpan.status === "tersimpan" && <span className="kecil">TERSIMPAN</span>}
                <button type="button" className="tombol" disabled={!berubah || simpan.status === "menyimpan"} onClick={kirim}>
                  {simpan.status === "menyimpan" ? "Menyimpan…" : "Simpan"}
                </button>
                <a className="tombol utama" href={`#/baru?seri=${id}`}>
                  Video baru di seri ini <span className="panah">→</span>
                </a>
              </div>
            </header>
            {simpan.status === "gagal" && <Galat pesan={simpan.pesan ?? ""} />}

            <div className="dua" style={{ gridTemplateColumns: "minmax(0,1fr) 420px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
                <section className="blok">
                  <label className="medan">
                    <span>Nama seri</span>
                    <input type="text" value={f.nama} onChange={(e) => ubah({ nama: e.target.value })} />
                  </label>
                  <label className="medan">
                    <span>Kategori</span>
                    <select value={f.kategori ?? "umum"} onChange={(e) => ubah({ kategori: e.target.value })}>
                      {KATEGORI.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                    {SENSITIF.includes(f.kategori ?? "") && <span className="bantuan">Kategori sensitif: setiap video wajib ditinjau manual sebelum render.</span>}
                  </label>
                </section>

                <fieldset>
                  <legend>Tema</legend>
                  <PilihTema pustaka={pustaka} nilai={f.bible.tema} ubah={(tema) => ubahBible({ tema })} />
                </fieldset>

                <label className="medan" style={{ maxWidth: 340 }}>
                  <span>Maskot seri</span>
                  <select
                    value={f.bible.tanpa_maskot ? "tanpa" : (f.bible.karakter_utama ?? "")}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "") ubahBible({ karakter_utama: undefined, tanpa_maskot: undefined });
                      else if (v === "tanpa") ubahBible({ karakter_utama: undefined, tanpa_maskot: true });
                      else ubahBible({ karakter_utama: v, tanpa_maskot: undefined });
                    }}
                  >
                    <option value="">Sesuai bawaan tema ({pustaka?.tema.find((t) => t.id === f.bible.tema)?.maskot.id ?? "kursor"})</option>
                    <option value="tanpa">Tanpa maskot</option>
                    {(pustaka?.karakter ?? []).map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                  <span className="bantuan">Pilih "Tanpa maskot" jika video di seri ini fokus ke papan tulis, diagram, atau tipografi saja.</span>
                </label>

                <fieldset>
                  <legend>Format bawaan</legend>
                  <div className="pilihan">
                    {[
                      ["16:9", "Landscape 16:9", "YouTube, presentasi"],
                      ["9:16", "Portrait 9:16", "TikTok, Reels, Shorts"],
                    ].map(([r, n, k]) => (
                      <label key={r}>
                        <input type="radio" name="fmt" checked={f.bible.rasio_bawaan[0] === r} onChange={() => ubahBible({ rasio_bawaan: [r] })} />
                        <span>
                          {n}
                          <span className="sub">{k}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  <span className="bantuan">Bisa diganti per video.</span>
                </fieldset>

                <label className="medan" style={{ maxWidth: 320 }}>
                  <span>Kecepatan bicara (kata per detik)</span>
                  <input type="number" min={1} max={5} step={0.1} value={f.bible.kecepatan_bicara_kpd} onChange={(e) => ubahBible({ kecepatan_bicara_kpd: Number(e.target.value) })} />
                  <span className="bantuan">Menentukan panjang naskah. Lihat angka di laporan suara setelah merekam.</span>
                </label>

                <fieldset>
                  <legend>Template aktif</legend>
                  <span className="bantuan">AI hanya boleh memilih dari sini.</span>
                  <div className="pilihan" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}>
                    {(pustaka?.template ?? []).map((t) => {
                      const on = (f.template_aktif ?? []).includes(t);
                      return (
                        <label key={t}>
                          <input
                            type="checkbox"
                            checked={on}
                            disabled={t === "title" && on}
                            onChange={() => ubah({ template_aktif: on ? (f.template_aktif ?? []).filter((x) => x !== t) : [...(f.template_aktif ?? []), t] })}
                          />
                          <span>
                            <span className="mono">{t}</span>
                            <span className="sub">{PANDUAN_TEMPLATE[t] ?? ""}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset>
                  <legend>Glosarium istilah</legend>
                  <span className="bantuan">Membantu Whisper mengenali istilah dan menjaga ejaan di naskah.</span>
                  <DaftarKata nilai={f.glosarium ?? []} ubah={(glosarium) => ubah({ glosarium })} label="Istilah baru" contoh="Redis, event loop, …" />
                </fieldset>

                <fieldset>
                  <legend>Bahasa kode yang aman</legend>
                  <span className="bantuan">Kode dalam bahasa ini yang lolos parser tidak perlu kamu cek satu per satu.</span>
                  <DaftarKata nilai={f.bahasa_aman ?? []} ubah={(bahasa_aman) => ubah({ bahasa_aman })} label="Bahasa kode" contoh="json, typescript" />
                </fieldset>

                <section className="blok">
                  <div className="blok-kepala">
                    <h2>Aset dan lisensi</h2>
                    <span className="kecil">TANPA LISENSI = TIDAK BISA DIPUBLIKASIKAN</span>
                  </div>
                  {data.aset.length ? (
                    <table className="tabel">
                      <thead>
                        <tr>
                          <th>ASET</th>
                          <th>ASAL</th>
                          <th>LISENSI</th>
                          <th>STATUS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.aset.map((a) => (
                          <tr key={a.id}>
                            <td>
                              {a.id}
                              {a.catatan && <div className="bantuan">{a.catatan}</div>}
                            </td>
                            <td className="mono">{a.asal}</td>
                            <td>{a.lisensi ?? "—"}</td>
                            <td>
                              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <span className={`titik ${a.status === "siap" ? "hijau" : "kuning"}`} />
                                {a.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="bantuan">Belum ada. Taruh berkas di konten/seri/{id}/aset/ lalu catat lisensinya di aset.json.</p>
                  )}
                </section>
              </div>

              <aside className="samping" aria-label="Contoh tampilan">
                <span className="kecil">LEMBAR TEMA · BERUBAH LANGSUNG</span>
                <PratinjauTema tema={f.bible.tema} />
                {data.video.length > 0 && (
                  <div className="panel">
                    <h2>Video di seri ini</h2>
                    <ul style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {data.video.map((v) => (
                        <li key={v.id}>
                          <a href={`#/video/${v.id}`}>{v.judul}</a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </>
  );
};

export const SeriBaru = () => {
  const { data: pustaka } = useData<Pustaka>("/api/pustaka");
  const [f, setF] = useState({ nama: "", id: "", tema: "cetak-biru", karakter: "", format: "9:16", kategori: "teknologi" });
  const [idDiubah, setIdDiubah] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [kirim, setKirim] = useState(false);
  const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  return (
    <>
      <Bilah remah="Studio / Seri baru" />
      <main className="isi" style={{ maxWidth: 900 }}>
        <header className="kepala">
          <div className="judul">
            <span className="kecil">SERI BARU</span>
            <h1>Satu seri, satu gaya visual</h1>
            <p>Tema, format, dan glosarium seri diwarisi setiap video di dalamnya. Bisa diubah nanti.</p>
          </div>
        </header>
        <form
          style={{ display: "flex", flexDirection: "column", gap: 24 }}
          onSubmit={async (e) => {
            e.preventDefault();
            setKirim(true);
            setGalat(null);
            try {
              const body = {
                nama: f.nama,
                id: f.id,
                tema: f.tema,
                format: f.format,
                kategori: f.kategori,
                ...(f.karakter === "tanpa" ? { tanpa_maskot: true } : f.karakter ? { karakter_utama: f.karakter } : {}),
              };
              const { id } = await minta<{ id: string }>("/api/seri", { body });
              pergi(`/seri/${id}`);
            } catch (x) {
              setGalat(x instanceof Error ? x.message : String(x));
              setKirim(false);
            }
          }}
        >
          <label className="medan">
            <span>Nama seri</span>
            <input type="text" required value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value, id: idDiubah ? f.id : slug(e.target.value) })} placeholder="Git Tanpa Takut" />
          </label>
          <label className="medan">
            <span>Id folder</span>
            <input
              type="text"
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={f.id}
              onChange={(e) => {
                setIdDiubah(true);
                setF({ ...f, id: e.target.value });
              }}
            />
            <span className="bantuan">konten/seri/{f.id || "…"}/ · huruf kecil, angka, tanda hubung</span>
          </label>
          <label className="medan">
            <span>Kategori</span>
            <select value={f.kategori} onChange={(e) => setF({ ...f, kategori: e.target.value })}>
              {KATEGORI.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>Tema</legend>
            <PilihTema pustaka={pustaka} nilai={f.tema} ubah={(tema) => setF({ ...f, tema })} />
          </fieldset>
          <label className="medan" style={{ maxWidth: 340 }}>
            <span>Maskot seri</span>
            <select value={f.karakter} onChange={(e) => setF({ ...f, karakter: e.target.value })}>
              <option value="">Bawaan tema ({pustaka?.tema.find((t) => t.id === f.tema)?.maskot.id ?? "kursor"})</option>
              <option value="tanpa">Tanpa maskot</option>
              {(pustaka?.karakter ?? []).map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>Format bawaan</legend>
            <div className="chip-grup">
              {["9:16", "16:9"].map((r) => (
                <label key={r}>
                  <input type="radio" name="format" checked={f.format === r} onChange={() => setF({ ...f, format: r })} />
                  {r}
                </label>
              ))}
            </div>
          </fieldset>
          {galat && <Galat pesan={galat} />}
          <div className="aksi">
            <button type="submit" className="tombol utama" disabled={kirim || !f.nama || !f.id}>
              {kirim ? "Membuat…" : "Buat seri"} <span className="panah">→</span>
            </button>
            <a className="tombol" href="#/">
              Batal
            </a>
          </div>
        </form>
      </main>
    </>
  );
};
