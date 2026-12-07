import { useEffect, useRef, useState } from "react";
import type { LaporanSuara } from "@creative-hub/core/node";
import { formatDetik, formatUkuran, minta, unggahMusik, unggahRekaman, type DataVideo } from "../api";
import { Galat, StatusJob, Usang, sedangJalan } from "../komponen/umum";
import { Salin } from "../komponen/unggah";
import { hrefTahap } from "../rute";

const MODEL = [
  ["base", "Base · cepat, kurang akurat"],
  ["small", "Small · seimbang"],
  ["medium", "Medium · bawaan"],
  ["large-v3", "Large v3 · paling akurat, lambat"],
];

/** Gelombang narasi dari WebAudio, dengan pita scene dan kursor putar. */
const Gelombang = ({ src, waktu }: { src: string; waktu: DataVideo["waktuScene"] }) => {
  const kanvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [puncak, setPuncak] = useState<number[] | null>(null);
  const [durasi, setDurasi] = useState(0);
  const [kini, setKini] = useState(0);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    let hidup = true;
    (async () => {
      try {
        const buf = await (await fetch(src)).arrayBuffer();
        const ctx = new AudioContext();
        const a = await ctx.decodeAudioData(buf);
        void ctx.close();
        const data = a.getChannelData(0);
        const n = 600;
        const langkah = Math.floor(data.length / n) || 1;
        const p: number[] = [];
        for (let i = 0; i < n; i++) {
          let m = 0;
          for (let j = i * langkah; j < Math.min((i + 1) * langkah, data.length); j++) m = Math.max(m, Math.abs(data[j]));
          p.push(m);
        }
        if (hidup) {
          setPuncak(p);
          setDurasi(a.duration * 1000);
        }
      } catch (e) {
        if (hidup) setGalat(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      hidup = false;
    };
  }, [src]);

  useEffect(() => {
    const c = kanvas.current;
    if (!c || !puncak) return;
    const w = (c.width = c.clientWidth * devicePixelRatio);
    const h = (c.height = c.clientHeight * devicePixelRatio);
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, w, h);
    const maks = Math.max(...puncak, 0.01);
    const lebar = w / puncak.length;
    puncak.forEach((v, i) => {
      const t = (v / maks) * h * 0.9;
      g.fillStyle = (i / puncak.length) * durasi <= kini ? "#111111" : "#B8B5AC";
      g.fillRect(i * lebar, (h - t) / 2, Math.max(1, lebar - 1), Math.max(1, t));
    });
  }, [puncak, kini, durasi]);

  const total = durasi || waktu.reduce((x, w) => Math.max(x, w.mulai_ms + (w.rekaman_ms ?? w.rencana_ms)), 0) || 1;
  return (
    <div className="gelombang">
      <div className="pita">
        {waktu.map((w) => (
          <div key={w.id} style={{ left: `${(w.mulai_ms / total) * 100}%`, width: `${((w.rekaman_ms ?? w.rencana_ms) / total) * 100}%` }} title={w.heading}>
            {w.id}
          </div>
        ))}
      </div>
      <div style={{ position: "relative" }}>
        <canvas
          ref={kanvas}
          aria-label="Gelombang narasi; klik untuk lompat"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            if (audio.current && durasi) {
              audio.current.currentTime = (((e.clientX - r.left) / r.width) * durasi) / 1000;
              void audio.current.play();
            }
          }}
        />
        {durasi > 0 && <span className="kursor" style={{ left: `${(kini / durasi) * 100}%` }} />}
      </div>
      {galat && <p className="bantuan" style={{ padding: "0 10px" }}>Gelombang tidak bisa digambar: {galat}</p>}
      <audio ref={audio} src={src} controls preload="metadata" style={{ width: "100%", display: "block" }} onTimeUpdate={(e) => setKini(e.currentTarget.currentTime * 1000)} />
    </div>
  );
};

export const Suara = ({ d, muat }: { d: DataVideo; muat: () => void }) => {
  const id = d.video.id;
  const [galat, setGalat] = useState<string | null>(null);
  const [unggah, setUnggah] = useState<number | null>(null);
  const [seret, setSeret] = useState(false);
  const [model, setModel] = useState("medium");
  const jalan = sedangJalan(d.jobs, ["suara", "tts"]);
  const laporan = d.suara.laporan as LaporanSuara | null;
  const [sumber, setSumber] = useState<"rekaman" | "tts">(laporan?.sumber === "tts" ? "tts" : "rekaman");
  const [suaraTts, setSuaraTts] = useState(laporan?.tts?.suara ?? d.suara.tts.suara);
  const [kecepatan, setKecepatan] = useState(laporan?.tts?.kecepatan ?? 1);
  const [berkasMusik, setBerkasMusik] = useState(d.musik.aktif?.berkas ?? (d.musik.kandidat[0]?.berkas ? `aset/${d.musik.kandidat[0].berkas}` : ""));
  const [volumeMusik, setVolumeMusik] = useState(d.musik.aktif?.volume_db ?? -16);
  const [duckingMusik, setDuckingMusik] = useState(d.musik.aktif?.ducking_db ?? 18);
  const [lisensiMusik, setLisensiMusik] = useState("");
  const [sumberMusik, setSumberMusik] = useState("");
  const [unggahM, setUnggahM] = useState<number | null>(null);
  const tts = laporan?.sumber === "tts" ? laporan.tts : undefined;
  const disetujuiSb = d.video.gerbang.storyboard?.status === "disetujui";

  if (!d.keadaan.terkunci) {
    return (
      <main className="isi">
        <div className="kosong">
          <h2>Naskah belum dikunci</h2>
          <p>Rekam setelah naskah dikunci, supaya kata yang kamu ucapkan sama dengan yang diselaraskan.</p>
          <a className="tombol utama" href={hrefTahap(id, "naskah")}>
            Ke naskah
          </a>
        </div>
      </main>
    );
  }

  const proses = async (berkas?: string, paksa = false) => {
    setGalat(null);
    try {
      await minta(`/api/video/${id}/job`, { body: { jenis: "suara", masukan: { model, paksa, rekaman: berkas } } });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    }
    muat();
  };

  const kirim = async (f: File | undefined) => {
    if (!f) return;
    setGalat(null);
    setUnggah(0);
    try {
      await unggahRekaman(id, f, setUnggah);
      setUnggah(null);
      await proses();
    } catch (e) {
      setUnggah(null);
      setGalat(e instanceof Error ? e.message : String(e));
    }
  };

  const ditolak = laporan && !laporan.diterima;

  const buatTts = async () => {
    setGalat(null);
    try {
      await minta(`/api/video/${id}/job`, { body: { jenis: "tts", masukan: { suara: suaraTts, kecepatan } } });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    }
    muat();
  };

  const simpanMusik = async (hapus = false) => {
    setGalat(null);
    try {
      await minta(`/api/video/${id}/musik`, {
        metode: "PUT",
        body: hapus ? null : { berkas: berkasMusik, volume_db: volumeMusik, ducking_db: duckingMusik, lisensi: lisensiMusik || undefined, sumber: sumberMusik || undefined },
      });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    }
    muat();
  };

  const kirimMusik = async (f: File | undefined) => {
    if (!f) return;
    setGalat(null);
    setUnggahM(0);
    try {
      const { berkas } = await unggahMusik(id, f, setUnggahM);
      setUnggahM(null);
      setBerkasMusik(berkas);
      await minta(`/api/video/${id}/musik`, {
        metode: "PUT",
        body: { berkas, volume_db: volumeMusik, ducking_db: duckingMusik, lisensi: lisensiMusik || undefined, sumber: sumberMusik || undefined },
      });
    } catch (e) {
      setUnggahM(null);
      setGalat(e instanceof Error ? e.message : String(e));
    }
    muat();
  };

  return (
    <main className="isi">
      <header className="kepala">
        <div className="judul">
          <span className="kecil">LANGKAH 04 / 05 · {sumber === "tts" ? "SUARA AI" : "REKAM SENDIRI"}</span>
          <h1>Suara</h1>
          <p>
            {sumber === "tts"
              ? "Naskah terkunci dibacakan suara AI, satu potong per kalimat, jadi waktu tiap scene langsung pasti. Hanya teks naskah yang dikirim ke penyedia."
              : "Rekam naskah terkunci dengan alat apa pun, lalu unggah. Whisper menyelaraskan kata dengan naskah dan mengisi waktu tiap scene."}
          </p>
        </div>
        <div className="aksi">
          {d.keadaan.ada.transkrip && !d.keadaan.usang.some((u) => u.tahap === "suara") ? (
            <a className="tombol lanjut" href={hrefTahap(id, "render")}>
              Lanjut ke render <span className="panah">→</span>
            </a>
          ) : (
            <a className="tombol" href={hrefTahap(id, "render")}>
              Lewati suara, langsung ke render <span className="panah">→</span>
            </a>
          )}
        </div>
      </header>

      {!disetujuiSb && (
        <div className="pesan peringatan">
          <strong>Storyboard belum disetujui</strong>
          <span>Kamu boleh merekam sekarang; render tetap menunggu storyboard disetujui.</span>
        </div>
      )}
      <div className="chip-grup" role="tablist" aria-label="Sumber suara">
        {(
          [
            ["rekaman", "Rekam sendiri"],
            ["tts", "Suara AI"],
          ] as const
        ).map(([v, n]) => (
          <button key={v} type="button" role="tab" className="chip" aria-selected={sumber === v} onClick={() => setSumber(v)} style={sumber === v ? { borderColor: "var(--tinta)", color: "var(--tinta)" } : undefined}>
            {n}
            {laporan?.diterima && (laporan.sumber ?? "rekaman") === v ? " · dipakai" : ""}
          </button>
        ))}
      </div>
      <StatusJob jobs={d.jobs} jenis={["suara", "tts"]} padaUlang={muat} />
      {galat && <Galat pesan={galat} />}
      <Usang d={d} tahap={["suara"]} />

      <div className="dua">
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {sumber === "tts" ? (
            <section className="panel" style={{ display: "flex", flexDirection: "column", gap: 16 }} aria-label="Suara AI">
              {!d.suara.tts.siap && (
                <div className="pesan peringatan">
                  <strong>Penyedia suara AI belum diatur</strong>
                  <span>
                    Isi <span className="mono">TTS_BASE_URL</span> dan <span className="mono">TTS_API_KEY</span> di <span className="mono">.env</span> (lihat env.contoh), lalu mulai ulang Studio.
                  </span>
                </div>
              )}
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-end" }}>
                <label className="medan" style={{ minWidth: 180 }}>
                  <span>Suara</span>
                  <select value={suaraTts} onChange={(e) => setSuaraTts(e.target.value)}>
                    {d.suara.tts.pilihan.map((v) => (
                      <option key={v} value={v}>
                        {v}
                        {v === d.suara.tts.suara ? " · bawaan" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="medan" style={{ flex: 1, minWidth: 200 }}>
                  <span>Kecepatan · {kecepatan.toFixed(2).replace(".", ",")}×</span>
                  <input type="range" min={0.8} max={1.2} step={0.05} value={kecepatan} onChange={(e) => setKecepatan(Number(e.target.value))} />
                </label>
                <button type="button" className="tombol utama" disabled={jalan || !d.suara.tts.siap} onClick={() => void buatTts()}>
                  {tts ? "Buat ulang suara AI" : "Buat suara AI"}
                </button>
              </div>
              <span className="bantuan">
                Model {d.suara.tts.model}. Kalimat yang tidak berubah diambil dari cache, jadi membuat ulang setelah revisi kecil hanya menyintesis kalimat yang berubah. Istilah yang salah ucap bisa diberi cara baca di{" "}
                <span className="mono">konten/pengaturan.json</span>, misalnya <span className="mono">{'"lafal": { "SQL": "es-kyu-el" }'}</span>.
              </span>
            </section>
          ) : (
          <label
            className={`unggah${seret ? " seret" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setSeret(true);
            }}
            onDragLeave={() => setSeret(false)}
            onDrop={(e) => {
              e.preventDefault();
              setSeret(false);
              void kirim(e.dataTransfer.files[0]);
            }}
          >
            <strong>{unggah !== null ? `Mengunggah ${Math.round(unggah * 100)}%` : "Tarik rekaman ke sini, atau klik untuk memilih"}</strong>
            <span className="bantuan">WAV, MP3, M4A, FLAC, OGG, OPUS, atau WEBM. Hening di awal dan akhir dipotong otomatis.</span>
            <input type="file" accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg,.opus,.webm" hidden disabled={jalan || unggah !== null} onChange={(e) => void kirim(e.target.files?.[0])} />
          </label>
          )}

          {d.naskah && <NaskahLengkap naskah={d.naskah} kpd={d.kpd} buka={sumber === "rekaman"} />}

          {d.suara.narasi && (
            <section className="blok">
              <h2 style={{ fontSize: 16 }}>Narasi</h2>
              <Gelombang src={`/media/${id}/04-suara/narasi.wav?v=${encodeURIComponent(laporan?.dibuat ?? "")}`} waktu={d.waktuScene} />
            </section>
          )}

          {d.waktuScene.length > 0 && (
            <section className="blok">
              <h2 style={{ fontSize: 16 }}>Waktu scene</h2>
              <table className="tabel">
                <thead>
                  <tr>
                    <th>SCENE</th>
                    <th>HEADING</th>
                    <th style={{ textAlign: "right" }}>RENCANA</th>
                    <th style={{ textAlign: "right" }}>NARASI</th>
                  </tr>
                </thead>
                <tbody>
                  {d.waktuScene.map((w) => {
                    const selisih = w.rekaman_ms !== null ? w.rekaman_ms - w.rencana_ms : 0;
                    return (
                      <tr key={w.id}>
                        <td className="mono">{w.id}</td>
                        <td>{w.heading}</td>
                        <td className="mono" style={{ textAlign: "right" }}>
                          {formatDetik(w.rencana_ms)}
                        </td>
                        <td className="mono" style={{ textAlign: "right", color: Math.abs(selisih) > w.rencana_ms * 0.3 ? "var(--kuning)" : undefined }}>
                          {w.rekaman_ms !== null ? formatDetik(w.rekaman_ms) : "–"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}

          {laporan && !tts && (
            <section className="blok">
              <h2 style={{ fontSize: 16 }}>Yang perlu kamu dengar ulang</h2>
              {!laporan.mirip.length && !laporan.interpolasi.length && !laporan.tambahan.length && <p className="redup">Semua kata naskah terdengar jelas.</p>}
              {laporan.mirip.length > 0 && (
                <div>
                  <span className="kecil">TERDENGAR MIRIP · CEK EJAAN ATAU UCAPAN</span>
                  <ul>
                    {laporan.mirip.map((m) => (
                      <li key={m.i}>
                        <strong>{m.naskah}</strong> terdengar “{m.terdengar}” <span className="mono redup">({Math.round(m.cocok * 100)}%)</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {laporan.interpolasi.length > 0 && (
                <div>
                  <span className="kecil">TIDAK TERDENGAR · WAKTU DIPERKIRAKAN</span>
                  <p>{laporan.interpolasi.map((m) => m.naskah).join(", ")}</p>
                </div>
              )}
              {laporan.tambahan.length > 0 && (
                <div>
                  <span className="kecil">ADA DI REKAMAN, TIDAK ADA DI NASKAH</span>
                  <ul>
                    {laporan.tambahan.map((m, i) => (
                      <li key={i}>
                        <span className="mono redup">{formatDetik(m.mulai_ms)}</span> {m.teks}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          <section className="blok" aria-label="Musik latar">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ fontSize: 16 }}>Musik latar</h2>
                <span className="bantuan">Opsional · otomatis turun 15–20 dB saat narasi. Wajib bebas royalti dengan lisensi tercatat untuk render final.</span>
              </div>
              <label className="tombol kecil" style={{ cursor: "pointer" }}>
                {unggahM !== null ? `Mengunggah ${Math.round(unggahM * 100)}%` : "Unggah musik"}
                <input type="file" accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg,.opus,.webm" hidden disabled={unggahM !== null} onChange={(e) => void kirimMusik(e.target.files?.[0])} />
              </label>
            </div>
            {(d.musik.kandidat.length > 0 || d.musik.aktif) && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                  <label className="medan">
                    <span>Berkas audio</span>
                    <select value={berkasMusik} onChange={(e) => setBerkasMusik(e.target.value)}>
                      <option value="">Pilih audio di aset/</option>
                      {d.musik.kandidat.map((a) => {
                        const rel = a.berkas ? `aset/${a.berkas}` : a.id;
                        return (
                          <option key={a.id} value={rel}>
                            {rel} ({a.lisensi ? a.lisensi : a.status})
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <label className="medan">
                    <span>Volume dasar · {volumeMusik} dB</span>
                    <input type="range" min={-30} max={-4} step={1} value={volumeMusik} onChange={(e) => setVolumeMusik(Number(e.target.value))} />
                  </label>
                  <label className="medan">
                    <span>Ducking saat narasi · {duckingMusik} dB</span>
                    <input type="range" min={10} max={24} step={1} value={duckingMusik} onChange={(e) => setDuckingMusik(Number(e.target.value))} />
                  </label>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
                  <label className="medan">
                    <span>Lisensi</span>
                    <input type="text" value={lisensiMusik} onChange={(e) => setLisensiMusik(e.target.value)} placeholder="CC BY 4.0 / Bebas royalti / Milik sendiri" />
                  </label>
                  <label className="medan">
                    <span>Sumber</span>
                    <input type="text" value={sumberMusik} onChange={(e) => setSumberMusik(e.target.value)} placeholder="URL atau nama pembuat" />
                  </label>
                </div>
                <div className="aksi">
                  <button type="button" className="tombol utama" disabled={!berkasMusik} onClick={() => void simpanMusik(false)}>
                    {d.musik.aktif ? "Simpan setelan musik" : "Terapkan musik"}
                  </button>
                  {d.musik.aktif && (
                    <button type="button" className="tombol" onClick={() => void simpanMusik(true)}>
                      Hapus musik
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        <aside className="samping panel">
          {tts && laporan ? (
            <>
              <dl className="angka-besar">
                <div>
                  <dt>SUMBER</dt>
                  <dd>AI</dd>
                </div>
                <div>
                  <dt>DURASI</dt>
                  <dd>{formatDetik(laporan.durasi_ms)}</dd>
                </div>
              </dl>
              <span className="bantuan">
                Suara {tts.suara} · {tts.kecepatan.toFixed(2).replace(".", ",")}× · {laporan.kpd.toFixed(2).replace(".", ",")} kata/dtk (bawaan {String(laporan.kpd_seri).replace(".", ",")}) · {tts.penyedia}/{tts.model}
              </span>
              <span className="bantuan">
                {laporan.kalimat.length} kalimat: {tts.dari_cache} dari cache, {tts.karakter.toLocaleString("id-ID")} karakter disintesis. Dengarkan sekali sebelum render.
              </span>
            </>
          ) : laporan ? (
            <>
              <dl className="angka-besar">
                <div>
                  <dt>KECOCOKAN</dt>
                  <dd style={{ color: ditolak ? "var(--galat, #B42318)" : undefined }}>{Math.round(laporan.skor * 100)}%</dd>
                </div>
                <div>
                  <dt>DURASI</dt>
                  <dd>{formatDetik(laporan.durasi_ms)}</dd>
                </div>
              </dl>
              <span className="bantuan">
                {laporan.kpd.toFixed(2).replace(".", ",")} kata/dtk (bawaan {String(laporan.kpd_seri).replace(".", ",")}) · model {laporan.model} · batas {Math.round(laporan.batas * 100)}%
              </span>
              {ditolak && (
                <div className="pesan galat">
                  <strong>Transkrip tidak disimpan</strong>
                  <span>Kecocokan di bawah batas. Rekam ulang, atau pakai saja kalau kamu yakin naskahnya terbaca utuh.</span>
                  <span>
                    <button type="button" className="tombol kecil" disabled={jalan} onClick={() => proses(laporan.rekaman, true)}>
                      Pakai saja
                    </button>
                  </span>
                </div>
              )}
            </>
          ) : (
            <p className="redup">Belum ada narasi.</p>
          )}

          {sumber === "rekaman" && (
          <>
          <label className="medan">
            <span>Model Whisper</span>
            <select value={model} onChange={(e) => setModel(e.target.value)}>
              {MODEL.map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
            <span className="bantuan">Unduhan pertama tiap model memakan waktu.</span>
          </label>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="kecil">REKAMAN</span>
            {!d.suara.rekaman.length && <span className="redup">Belum ada.</span>}
            {d.suara.rekaman.map((r) => (
              <div key={r.nama} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 14 }}>
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                  <span className="mono">{r.nama}</span>
                  <span className="redup"> · {formatUkuran(r.ukuran)}</span>
                  {laporan?.rekaman.endsWith(r.nama) && <span className="kecil"> · DIPAKAI</span>}
                </span>
                <button type="button" className="tombol kecil" disabled={jalan} onClick={() => proses(r.nama)}>
                  Proses
                </button>
              </div>
            ))}
          </div>
          </>
          )}
        </aside>
      </div>
    </main>
  );
};

/** Naskah terkunci utuh untuk dibaca saat merekam (teleprompter, catatan HP, dsb.), dengan tombol salin. */
const NaskahLengkap = ({ naskah, kpd, buka }: { naskah: NonNullable<DataVideo["naskah"]>; kpd: number; buka: boolean }) => {
  const polos = naskah.bagian.map((b) => b.teks).join("\n\n");
  const berjudul = naskah.bagian.map((b) => `${b.judul}\n${b.teks}`).join("\n\n");
  const detik = Math.round(naskah.jumlah_kata / kpd);
  return (
    <details className="panel" open={buka} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <summary style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, cursor: "pointer" }}>
        <h2 style={{ fontSize: 16, margin: 0 }}>Naskah lengkap</h2>
        <span className="kecil">
          v{naskah.versi} · {naskah.jumlah_kata} kata · ±{Math.floor(detik / 60)}:{String(detik % 60).padStart(2, "0")}
        </span>
      </summary>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <Salin teks={polos} label="Salin naskah" utama />
        <Salin teks={berjudul} label="Salin dengan judul bagian" />
      </div>
      <div style={{ maxHeight: 360, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14, fontSize: 16, lineHeight: 1.6, userSelect: "text" }}>
        {naskah.bagian.map((b, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span className="kecil">{b.judul.toUpperCase()}</span>
            <p>{b.teks}</p>
          </div>
        ))}
      </div>
      <span className="bantuan">Baca persis seperti tertulis supaya Whisper bisa menyelaraskan kata dengan naskah.</span>
    </details>
  );
};
