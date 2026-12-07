import { useState } from "react";
import { msKeFrame, RASIO, TEMPLATE_BERASET, type Scene } from "@creative-hub/core";
import { formatDetik, GalatPermintaan, minta, unggahGambar, useData, type DataVideo, type HasilQc, type Pustaka } from "../api";
import { GambarScene } from "../komponen/pratinjau";
import { PanelGaya } from "../komponen/gaya";
import { DaftarQc, Galat, StatusJob, Usang, sedangJalan } from "../komponen/umum";
import { hrefTahap } from "../rute";

/** Isi aset scene sebagai teks, supaya bisa dicek tanpa membuka berkas. */
const IsiAset = ({ s }: { s: Scene }) => {
  if (s.kode)
    return (
      <pre className="isi-aset">
        {s.kode.baris.map((b, i) => (
          <span key={i}>
            <span className="nomor">{String(i + 1).padStart(2)} </span>
            {b}
            {"\n"}
          </span>
        ))}
      </pre>
    );
  if (s.terminal) return <pre className="isi-aset">{s.terminal.baris.map((b) => (b.tipe === "perintah" ? `${s.terminal!.prompt} ${b.teks}` : b.teks)).join("\n")}</pre>;
  if (s.diagram)
    return (
      <pre className="isi-aset">
        {s.diagram.node.map((n) => `[${n.label}]`).join("  ")}
        {"\n"}
        {s.diagram.edge.map((e) => `${e.dari} → ${e.ke}${e.label ? ` (${e.label})` : ""}`).join("\n")}
      </pre>
    );
  if (s.compare) return <pre className="isi-aset">{s.compare.sisi.map((x) => `${x.judul}${x.batang !== undefined ? ` [batang ${Math.round(x.batang * 100)}%]` : ""}\n  ${x.poin.join("\n  ")}`).join("\n")}</pre>;
  if (s.poin) return <pre className="isi-aset">{s.poin.map((p, i) => `${i + 1}. ${p.teks}`).join("\n")}</pre>;
  if (s.chat) return <pre className="isi-aset">{s.chat.pesan.map((p) => `${p.dari === "kanan" ? "→" : "←"} ${p.teks}`).join("\n")}</pre>;
  if (s.alur) return <pre className="isi-aset">{s.alur.langkah.map((l) => `${l.dari}${l.ke ? ` → ${l.ke}` : ""}: ${l.label}`).join("\n")}</pre>;
  if (s.adegan)
    return (
      <pre className="isi-aset">
        {s.adegan.judul ? `[${s.adegan.judul}]\n` : ""}
        {s.adegan.aktor.map((a) => `${a.id}(${a.jenis}@${a.slot}${a.keadaan ? `:${a.keadaan}` : ""})`).join("  ")}
        {s.adegan.aksi.length ? `\n${s.adegan.aksi.map((x) => `${x.aksi}@k${x.pada_kata}`).join(", ")}` : ""}
      </pre>
    );
  if (s.grafik)
    return (
      <pre className="isi-aset">
        [{s.grafik.jenis}
        {s.grafik.satuan ? ` · ${s.grafik.satuan}` : ""}]{"\n"}
        {s.grafik.data.map((d) => `${d.label}: ${d.tampil ?? d.nilai}`).join("\n")}
        {s.grafik.sumber ? `\nSumber: ${s.grafik.sumber}` : ""}
      </pre>
    );
  if (s.dokumen)
    return (
      <pre className="isi-aset">
        [{s.dokumen.bentuk}] {s.dokumen.judul_dokumen} ({s.dokumen.sumber}){"\n"}
        {s.dokumen.paragraf}
        {"\nSorot: "}
        {s.dokumen.sorotan.map((sr) => `"${sr.teks}"`).join(", ")}
      </pre>
    );
  if (s.linimasa)
    return (
      <pre className="isi-aset">
        [{s.linimasa.pola}] {s.linimasa.akar ?? ""}{"\n"}
        {s.linimasa.titik.map((t) => `${t.penanda}: ${t.judul}${t.detail ? ` — ${t.detail}` : ""}`).join("\n")}
      </pre>
    );
  if (s.antarmuka)
    return (
      <pre className="isi-aset">
        [{s.antarmuka.wadah}] {s.antarmuka.judul_jendela}{"\n"}
        {s.antarmuka.komponen.map((k) => `${k.id} (${k.jenis}): ${k.label}${k.nilai ? ` = ${k.nilai}` : ""}`).join("\n")}
        {s.antarmuka.aksi_kursor.length ? `\nKursor: ${s.antarmuka.aksi_kursor.map((a) => `${a.gerakan}@${a.target}`).join(" → ")}` : ""}
        {s.antarmuka.gambar_latar ? `\nGambar latar: ${s.antarmuka.gambar_latar}` : ""}
      </pre>
    );
  if (s.media)
    return (
      <pre className="isi-aset">
        [{s.media.gerak}] {s.media.deskripsi}
        {s.media.berkas ? `\nBerkas: ${s.media.berkas}` : "\nBerkas: (belum diunggah, pakai kartu visual)"}
        {s.media.sumber ? `\nSumber: ${s.media.sumber}` : ""}
        {s.media.anotasi.length ? `\nAnotasi: ${s.media.anotasi.map((a) => `${a.bentuk}@${a.x},${a.y}`).join(", ")}` : ""}
      </pre>
    );
  return null;
};

export const Storyboard = ({ d, muat }: { d: DataVideo; muat: () => void }) => {
  const { data: pustaka } = useData<Pustaka>("/api/pustaka");
  const [galat, setGalat] = useState<{ pesan: string; hasil?: HasilQc[] } | null>(null);
  const [buka, setBuka] = useState<Record<string, boolean>>({});
  const id = d.video.id;
  const jalan = sedangJalan(d.jobs, ["storyboard", "aset"]);
  const aksi = async (f: () => Promise<unknown>) => {
    setGalat(null);
    try {
      await f();
    } catch (e) {
      setGalat({ pesan: e instanceof Error ? e.message : String(e), hasil: e instanceof GalatPermintaan ? e.data?.hasil : undefined });
    }
    muat();
  };
  const job = (jenis: string, masukan?: unknown) => aksi(() => minta(`/api/video/${id}/job`, { body: { jenis, masukan } }));
  const setujui = (terimaUsang = false) => aksi(() => minta(`/api/video/${id}/setujui`, { body: { tahap: "storyboard", terimaUsang } }));

  const r = RASIO[d.ide.format];
  const disetujui = d.video.gerbang.storyboard?.status === "disetujui";
  const usangScene = (sid: string) => d.keadaan.usang.filter((u) => u.tahap === "storyboard" && u.artefak === sid);
  const hanyaUsang = galat?.hasil?.length && galat.hasil.every((h) => h.aturan === "8.1-3" && h.artefak.startsWith("storyboard/"));

  if (!d.keadaan.terkunci && !d.storyboard) {
    return (
      <main className="isi">
        <div className="kosong">
          <h2>Naskah belum dikunci</h2>
          <p>Storyboard dibuat dari kalimat naskah yang sudah dikunci, supaya batas scene tidak bergeser.</p>
          <a className="tombol utama" href={hrefTahap(id, "naskah")}>
            Ke naskah
          </a>
        </div>
      </main>
    );
  }

  const scenes = d.scenes ?? [];
  const nAset = scenes.filter((s) => TEMPLATE_BERASET.includes(s.template)).length;
  const fps = r.fps;
  const waktu = new Map(d.waktuScene.map((w) => [w.id, w]));

  return (
    <main className="isi">
      <header className="kepala">
        <div className="judul">
          <span className="kecil">
            LANGKAH 03 / 05 · {d.ide.format} · {r.width}×{r.height}
            {d.storyboard ? ` · VERSI ${d.storyboard.versi}` : ""}
          </span>
          <h1>Storyboard</h1>
          <p>Satu kartu = satu scene. Batas scene mengikuti kalimat naskah; waktunya baru pasti setelah rekaman.</p>
        </div>
        <div className="aksi">
          <button
            type="button"
            className="tombol"
            disabled={jalan || !d.keadaan.terkunci}
            onClick={() => (!d.storyboard || confirm("Buat ulang seluruh storyboard? Versi sekarang disimpan di riwayat, aset per scene dibuat lagi.")) && job("storyboard")}
          >
            {d.storyboard ? "Buat ulang storyboard" : "Buat storyboard"}
          </button>
          {d.keadaan.butuhAset.length > 0 && (
            <button type="button" className="tombol utama" disabled={jalan} onClick={() => job("aset")}>
              Buat aset ({d.keadaan.butuhAset.length} scene)
            </button>
          )}
          {d.storyboard && !d.keadaan.butuhAset.length && (
            disetujui && !d.keadaan.usang.some((u) => u.tahap === "storyboard") ? (
              <a className="tombol lanjut" href={hrefTahap(id, "suara")}>
                Lanjut ke suara <span className="panah">→</span>
              </a>
            ) : (
              <button type="button" className="tombol lanjut" disabled={jalan || d.keadaan.perluCek.length > 0} onClick={() => setujui()}>
                Setujui storyboard <span className="panah">→</span>
              </button>
            )
          )}
        </div>
      </header>

      <StatusJob jobs={d.jobs} jenis={["storyboard", "aset"]} padaUlang={muat} />
      {galat &&
        (galat.hasil?.length ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <DaftarQc judul={galat.pesan} hasil={galat.hasil} />
            {hanyaUsang && (
              <span>
                <button type="button" className="tombol" onClick={() => setujui(true)}>
                  Terima scene usang apa adanya
                </button>
              </span>
            )}
          </div>
        ) : (
          <Galat pesan={galat.pesan} />
        ))}
      <Usang d={d} tahap={["naskah"]} />
      {d.propsGalat && <Galat pesan={`Pratinjau tidak bisa dibuat: ${d.propsGalat}`} />}
      <div style={{ marginBottom: 20 }}>
        <PanelGaya d={d} muat={muat} />
      </div>

      {d.storyboard ? (
        <>
          <div className="statistik">
            <span>{scenes.length} SCENE</span>
            <span>{nAset} ASET</span>
            <span>
              <span className="titik hijau" />
              {nAset - d.keadaan.perluCek.length - d.keadaan.butuhAset.length} SIAP
            </span>
            <span>
              <span className="titik oranye" />
              {d.keadaan.perluCek.length} PERLU KAMU CEK
            </span>
            {d.keadaan.butuhAset.length > 0 && (
              <span>
                <span className="titik" />
                {d.keadaan.butuhAset.length} BELUM DIBUAT
              </span>
            )}
          </div>

          <section className="kisi-scene" aria-label="Daftar scene">
            {scenes.map((s, i) => {
              const w = waktu.get(s.id);
              const cek = d.keadaan.perluCek.filter((c) => c.scene === s.id);
              const butuh = d.keadaan.butuhAset.includes(s.id);
              const usang = usangScene(s.id);
              const beraset = TEMPLATE_BERASET.includes(s.template);
              const narasi = d.naskah?.kalimat.slice(s.kalimat_mulai, s.kalimat_selesai + 1).join(" ");
              const frame = w ? msKeFrame(w.mulai_ms + (w.rekaman_ms ?? w.rencana_ms) * 0.6, fps) : 0;
              const berkasGambar = s.media?.berkas ?? s.antarmuka?.gambar_latar;
              const entriGambar = berkasGambar ? d.keadaan.aset.find((a) => a.berkas && berkasGambar.endsWith(a.berkas)) : undefined;
              const perluLisensiGambar = Boolean(berkasGambar && (!entriGambar?.lisensi || entriGambar.status !== "siap"));
              return (
                <article key={s.id} className={`scene${usang.length ? " usang" : ""}`}>
                  <div className="gambar">
                    {d.props && !butuh ? (
                      <GambarScene props={d.props} frame={frame} />
                    ) : (
                      <div style={{ aspectRatio: `${r.width} / ${r.height}`, display: "grid", placeItems: "center", color: "#8a8f99", fontSize: 13, maxHeight: 360 }}>
                        {butuh ? "Aset belum dibuat" : "Tanpa pratinjau"}
                      </div>
                    )}
                    <span className="tpl">
                      {s.template.toUpperCase()}
                      {s.shot ? ` · ${s.shot.toUpperCase()}` : ""}
                      {s.efek && s.efek !== "bawaan" ? ` · ${s.efek.toUpperCase()}` : ""}
                      {s.transisi ? ` · ${s.transisi.toUpperCase()}` : ""}
                    </span>
                  </div>
                  <div className="badan">
                    <div className="meta">
                      <span>
                        S{String(i + 1).padStart(2, "0")} · {s.peran.toUpperCase()} · K{s.kalimat_mulai}–{s.kalimat_selesai}
                      </span>
                      {w && <span>±{formatDetik(w.rekaman_ms ?? w.rencana_ms)}</span>}
                    </div>
                    <h3>{s.heading}</h3>
                    <p className="narasi">{narasi}</p>
                    {usang.map((u, j) => (
                      <div key={j} className="status-aset">
                        <span className="titik kuning" />
                        <span>Usang: {u.alasan}</span>
                      </div>
                    ))}
                    {beraset && (
                      <div className="status-aset">
                        <span className={`titik ${butuh ? "" : cek.length || perluLisensiGambar ? "oranye" : "hijau"}`} />
                        <span>
                          {butuh
                            ? `Aset ${s.template} belum dibuat`
                            : perluLisensiGambar
                              ? "Gambar belum punya keterangan lisensi (butuh sebelum render)"
                              : cek.length
                                ? cek.map((c) => c.alasan).join("; ")
                                : `Aset ${s.template} siap`}
                        </span>
                      </div>
                    )}
                    {buka[s.id] && <IsiAset s={s} />}
                    <div className="tindakan">
                      {beraset && !butuh && (
                        <button type="button" className="tombol kecil" onClick={() => setBuka({ ...buka, [s.id]: !buka[s.id] })} aria-expanded={Boolean(buka[s.id])}>
                          {buka[s.id] ? "Tutup aset" : "Lihat aset"}
                        </button>
                      )}
                      {cek.length > 0 && (
                        <button type="button" className="tombol kecil utama" onClick={() => aksi(() => minta(`/api/video/${id}/cek-aset`, { body: { ids: [s.id] } }))}>
                          Sudah kucek, benar
                        </button>
                      )}
                      {beraset && (
                        <button type="button" className="tombol kecil" disabled={jalan} onClick={() => job("aset", { scene: s.id })}>
                          {butuh ? "Buat aset" : "Buat ulang aset"}
                        </button>
                      )}
                      {(s.template === "media" || (s.template === "antarmuka" && !butuh)) && (
                        <label className="tombol kecil" style={{ cursor: "pointer" }}>
                          {berkasGambar ? "Ganti gambar" : "Unggah gambar"}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                            hidden
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void aksi(() => unggahGambar(id, f, s.id));
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                      {perluLisensiGambar && berkasGambar && (
                        <button
                          type="button"
                          className="tombol kecil utama"
                          onClick={() => aksi(() => minta(`/api/video/${id}/aset-lisensi`, { metode: "PUT", body: { kunci: berkasGambar, lisensi: "milik sendiri" } }))}
                        >
                          Tandai milik sendiri
                        </button>
                      )}
                    </div>
                    {pustaka && (
                      <details className="lipat kamera-lipat">
                        <summary>
                          <span>Kamera &amp; transisi</span>
                          <span className="kecil">
                            {s.shot ?? "bawaan"} · {s.efek ?? "bawaan"} · {s.transisi ?? "bawaan"}
                          </span>
                        </summary>
                        <div className="kamera-grid">
                          <label>
                            <span>Shot</span>
                            <select
                              value={s.shot ?? ""}
                              onChange={(e) => aksi(() => minta(`/api/video/${id}/scene/${s.id}`, { metode: "PUT", body: { shot: e.target.value || null } }))}
                            >
                              <option value="">bawaan</option>
                              {(pustaka.shot ?? []).map((x) => (
                                <option key={x} value={x}>
                                  {x}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            <span>Efek</span>
                            <select
                              value={s.efek ?? ""}
                              onChange={(e) => aksi(() => minta(`/api/video/${id}/scene/${s.id}`, { metode: "PUT", body: { efek: e.target.value || null } }))}
                            >
                              <option value="">bawaan</option>
                              {(pustaka.efek ?? []).map((x) => (
                                <option key={x} value={x}>
                                  {x}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            <span>Transisi</span>
                            <select
                              value={s.transisi ?? ""}
                              onChange={(e) => aksi(() => minta(`/api/video/${id}/scene/${s.id}`, { metode: "PUT", body: { transisi: e.target.value || null } }))}
                            >
                              <option value="">bawaan</option>
                              {(pustaka.transisi ?? []).map((x) => (
                                <option key={x} value={x}>
                                  {x}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </details>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        </>
      ) : (
        !jalan && (
          <div className="kosong">
            <h2>Belum ada storyboard</h2>
            <p>AI memecah naskah terkunci menjadi scene: rentang kalimat, template, heading, dan brief aset.</p>
            <button type="button" className="tombol lanjut" onClick={() => job("storyboard")}>
              Buat storyboard <span className="panah">→</span>
            </button>
          </div>
        )
      )}
    </main>
  );
};
