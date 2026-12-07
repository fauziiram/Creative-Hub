/**
 * Bahan unggah di layar Render: metadata (judul, deskripsi, chapter, tag)
 * dan thumbnail dari scene pilihan (PRD F22, F23).
 */
import { useEffect, useMemo, useState } from "react";
import { ATURAN, DesainThumbnailSchema, msKeFrame, RASIO, totalNilaiThumbnail, type DesainThumbnail } from "@creative-hub/core";
import { minta, type DataVideo } from "../api";

/** Waktu chapter dibulatkan ke bawah, sama seperti di metadata.md. */
const waktuChapter = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
import { GambarSampul, GambarScene } from "./pratinjau";
import { Galat, StatusJob, sedangJalan } from "./umum";

const JUDUL_MAKS = 70;

/** Menyalin teks ke clipboard; cadangan execCommand bila Clipboard API tidak tersedia (mis. bukan https/localhost). */
const keClipboard = async (teks: string) => {
  try {
    await navigator.clipboard.writeText(teks);
  } catch {
    const t = document.createElement("textarea");
    t.value = teks;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    document.execCommand("copy");
    t.remove();
  }
};

export const Salin = ({ teks, label = "Salin", utama }: { teks: string; label?: string; utama?: boolean }) => {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className={utama ? "tombol utama" : "tombol kecil"}
      onClick={async () => {
        await keClipboard(teks);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
    >
      {ok ? "Tersalin ✓" : label}
    </button>
  );
};

type Form = { judul: string; deskripsi: string; chapter: string[]; tag: string; tagar: string };

export const PanelMetadata = ({ d, muat }: { d: DataVideo; muat: () => void }) => {
  const id = d.video.id;
  const k = d.metadata;
  const m = k?.metadata;
  const awal = (): Form | null => (m ? { judul: m.judul, deskripsi: m.deskripsi, chapter: m.chapter.map((c) => c.judul), tag: m.tag.join(", "), tagar: m.tagar.join(" ") } : null);
  const [f, setF] = useState<Form | null>(awal);
  const [galat, setGalat] = useState<string | null>(null);
  const jalan = sedangJalan(d.jobs, ["metadata"]);
  // Metadata baru dari job atau server menimpa form yang belum diubah.
  useEffect(() => setF(awal()), [m?.versi, m?.dibuat, JSON.stringify(m?.chapter)]); // eslint-disable-line react-hooks/exhaustive-deps

  const buat = async () => {
    setGalat(null);
    try {
      await minta(`/api/video/${id}/job`, { body: { jenis: "metadata" } });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    }
    muat();
  };

  const ubah = f && m && (f.judul !== m.judul || f.deskripsi !== m.deskripsi || f.chapter.join("\n") !== m.chapter.map((c) => c.judul).join("\n") || f.tag !== m.tag.join(", ") || f.tagar !== m.tagar.join(" "));
  const simpan = async () => {
    if (!f) return;
    setGalat(null);
    try {
      await minta(`/api/video/${id}/metadata`, {
        metode: "PUT",
        body: { judul: f.judul, deskripsi: f.deskripsi, chapter: f.chapter, tag: f.tag.split(",").map((t) => t.trim()).filter(Boolean), tagar: f.tagar.split(/\s+/).filter(Boolean) },
      });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    }
    muat();
  };

  const bisa = d.keadaan.terkunci && Boolean(d.storyboard);

  return (
    <section className="blok" aria-labelledby="judul-metadata">
      <div className="blok-kepala">
        <h2 id="judul-metadata" style={{ fontSize: 16 }}>
          Metadata unggah
        </h2>
        {m && (
          <span className="kecil">
            VERSI {m.versi} · WAKTU {m.waktu === "rekaman" ? "DARI REKAMAN" : "PERKIRAAN"}
          </span>
        )}
      </div>
      <StatusJob jobs={d.jobs} jenis={["metadata"]} padaUlang={muat} />
      {galat && <Galat pesan={galat} />}

      {!m || !f ? (
        !jalan && (
          <div className="kosong" style={{ padding: 24 }}>
            <p>AI menulis judul, deskripsi, judul chapter, dan tag dari naskah terkunci. Waktu chapter dihitung dari scene, bukan ditebak.</p>
            <button type="button" className="tombol utama" disabled={!bisa} onClick={buat}>
              Buat metadata
            </button>
            {!bisa && <span className="bantuan">Butuh naskah terkunci dan storyboard.</span>}
          </div>
        )
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {k.usang.length > 0 && (
            <div className="pesan peringatan">
              <strong>Usang</strong>
              <span>{k.usang.join("; ")}</span>
              <span>
                <button type="button" className="tombol kecil" disabled={jalan} onClick={buat}>
                  Tulis ulang metadata
                </button>
              </span>
            </div>
          )}

          <label className="medan">
            <span style={{ display: "flex", justifyContent: "space-between" }}>
              Judul
              <span className="mono" style={{ fontSize: 12, color: f.judul.length > JUDUL_MAKS ? "var(--oranye-tua, #C2410C)" : "var(--redup)" }}>
                {f.judul.length}/{JUDUL_MAKS}
              </span>
            </span>
            <input value={f.judul} onChange={(e) => setF({ ...f, judul: e.target.value })} />
          </label>

          <label className="medan">
            <span>Deskripsi</span>
            <textarea rows={6} value={f.deskripsi} onChange={(e) => setF({ ...f, deskripsi: e.target.value })} />
            <span className="bantuan">Tanpa timestamp dan tagar; keduanya ditambahkan otomatis saat disalin.</span>
          </label>

          <fieldset>
            <legend>Chapter</legend>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {m.chapter.map((c, i) => (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "56px 1fr", gap: 10, alignItems: "center" }}>
                  <span className="mono redup" style={{ fontSize: 13 }}>
                    {waktuChapter(c.mulai_ms)}
                  </span>
                  <input
                    aria-label={`Judul chapter ${i + 1}`}
                    value={f.chapter[i] ?? ""}
                    onChange={(e) => setF({ ...f, chapter: f.chapter.map((x, j) => (j === i ? e.target.value : x)) })}
                  />
                </div>
              ))}
            </div>
            {k.chapter_alasan.length > 0 && <span className="bantuan">Tidak dimasukkan ke deskripsi: {k.chapter_alasan.join("; ")}.</span>}
          </fieldset>

          <label className="medan">
            <span>Tag</span>
            <input value={f.tag} onChange={(e) => setF({ ...f, tag: e.target.value })} />
            <span className="bantuan">Pisahkan dengan koma. {f.tag.length}/500 karakter.</span>
          </label>

          <label className="medan">
            <span>Tagar</span>
            <input value={f.tagar} onChange={(e) => setF({ ...f, tagar: e.target.value })} placeholder="#backend #cache" />
          </label>

          <div className="aksi" style={{ flexWrap: "wrap" }}>
            {ubah ? (
              <>
                <button type="button" className="tombol utama" onClick={simpan}>
                  Simpan perubahan
                </button>
                <button type="button" className="tombol teks" onClick={() => setF(awal())}>
                  Batalkan
                </button>
              </>
            ) : (
              <>
                <Salin teks={m.judul} label="Salin judul" />
                <Salin teks={k.deskripsi_lengkap} label="Salin deskripsi" />
                <Salin teks={m.tag.join(", ")} label="Salin tag" />
                <button type="button" className="tombol kecil" disabled={jalan} onClick={() => confirm("Tulis ulang semua metadata? Suntinganmu diganti versi baru.") && buat()}>
                  Tulis ulang
                </button>
              </>
            )}
          </div>
          <span className="bantuan">
            Tersimpan juga di <span className="mono">05-render/metadata.md</span>, siap tempel.
          </span>
        </div>
      )}
    </section>
  );
};

export const PilihThumbnail = ({ d, muat }: { d: DataVideo; muat: () => void }) => {
  const id = d.video.id;
  const t = d.thumbnail;
  const [scene, setScene] = useState<string>(t?.scene ?? d.waktuScene[0]?.id ?? "");
  const [posisi, setPosisi] = useState(t?.posisi ?? 0.6);
  const [galat, setGalat] = useState<string | null>(null);
  const jalan = sedangJalan(d.jobs, ["thumbnail"]);
  const tanpaCaption = useMemo(() => (d.props ? { ...d.props, tanpa_caption: true } : null), [d.props]);
  if (!tanpaCaption || !d.waktuScene.length) return null;
  const fps = RASIO[d.ide.format].fps;
  const frameDi = (sid: string, x: number) => {
    const w = d.waktuScene.find((s) => s.id === sid)!;
    const dur = w.rekaman_ms ?? w.rencana_ms;
    return msKeFrame(w.mulai_ms + dur * Math.min(x, 0.98), fps);
  };
  const potret = d.ide.format === "9:16";

  return (
    <section className="blok" aria-labelledby="judul-thumbnail">
      <div className="blok-kepala">
        <h2 id="judul-thumbnail" style={{ fontSize: 16 }}>
          Thumbnail
        </h2>
        <span className="kecil">FRAME SCENE TANPA CAPTION{potret ? "" : " · 1280×720"}</span>
      </div>
      <StatusJob jobs={d.jobs} jenis={["thumbnail"]} padaUlang={muat} />
      {galat && <Galat pesan={galat} />}

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: potret ? 260 : 560 }}>
          <div style={{ borderRadius: 6, overflow: "hidden", border: "1px solid var(--garis)" }}>
            <GambarScene props={tanpaCaption} frame={frameDi(scene, posisi)} />
          </div>
          <label className="medan">
            <span>Posisi di dalam scene · {Math.round(posisi * 100)}%</span>
            <input type="range" min={0} max={1} step={0.05} value={posisi} onChange={(e) => setPosisi(Number(e.target.value))} />
          </label>
          <span>
            <button
              type="button"
              className="tombol utama"
              disabled={jalan}
              onClick={async () => {
                setGalat(null);
                try {
                  await minta(`/api/video/${id}/job`, { body: { jenis: "thumbnail", masukan: { scene, posisi } } });
                } catch (e) {
                  setGalat(e instanceof Error ? e.message : String(e));
                }
                muat();
              }}
            >
              {t ? "Buat ulang thumbnail" : "Buat thumbnail"}
            </button>
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="kecil">PILIH SCENE</span>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${potret ? 70 : 130}px, 1fr))`, gap: 8 }} role="radiogroup" aria-label="Scene untuk thumbnail">
            {d.waktuScene.map((w) => (
              <button
                key={w.id}
                type="button"
                role="radio"
                aria-checked={scene === w.id}
                title={w.heading}
                onClick={() => setScene(w.id)}
                style={{ padding: 0, border: `2px solid ${scene === w.id ? "var(--oranye, #FF5A1F)" : "transparent"}`, borderRadius: 5, overflow: "hidden", background: "none", cursor: "pointer" }}
              >
                <GambarScene props={tanpaCaption} frame={frameDi(w.id, 0.6)} />
              </button>
            ))}
          </div>
          {t && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
              <span className="kecil">
                TERSIMPAN · {t.jenis === "desain" ? `DESAIN VARIAN ${(t.varian ?? 0) + 1}` : `${(t.scene ?? "").toUpperCase()} · ${Math.round((t.posisi ?? 0) * 100)}%`}
              </span>
              <a href={`/media/${id}/${t.berkas}`} download>
                <img src={`/media/${id}/${t.berkas}?v=${encodeURIComponent(t.dibuat)}`} alt={t.jenis === "desain" ? "Thumbnail desain" : `Thumbnail dari scene ${t.scene}`} style={{ width: "100%", maxWidth: potret ? 200 : 360, borderRadius: 5, display: "block" }} />
              </a>
              <span className="mono redup" style={{ fontSize: 12 }}>
                {t.berkas}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

const T = ATURAN.thumbnail;

/** Satu varian: pratinjau langsung, sunting teks, lalu pakai sebagai thumbnail final. */
const KartuVarian = ({
  d,
  indeks,
  awal,
  aktif,
  jalan,
  rekomendasi,
  padaPakai,
}: {
  d: DataVideo;
  indeks: number;
  awal: DesainThumbnail;
  aktif: boolean;
  jalan: boolean;
  rekomendasi: boolean;
  padaPakai: (x: DesainThumbnail) => void;
}) => {
  const [desain, setDesain] = useState(awal);
  useEffect(() => setDesain(awal), [awal]);
  if (!d.props) return null;
  const kata = desain.teks.trim().split(/\s+/).filter(Boolean).length;
  const terlalu = kata > T.teks_maks_kata || desain.teks.length > T.teks_maks_karakter;
  const sah = DesainThumbnailSchema.safeParse(desain).success && desain.teks.trim().length > 0;
  const ubah = (x: Partial<DesainThumbnail>) => setDesain((v) => ({ ...v, ...x }));
  return (
    <div className={`varian${aktif ? " aktif" : ""}`}>
      <div className="gambar-varian">
        <GambarSampul props={d.props} desain={desain} />
      </div>
      <span className="kecil">
        VARIAN {indeks + 1} · {desain.visual.jenis.toUpperCase()}
        {aktif ? " · DIPAKAI" : ""}
        {rekomendasi ? " · ★ REKOMENDASI AI" : ""}
      </span>
      {awal.nilai && <NilaiVarian nilai={awal.nilai} />}
      {desain.ide && <span className="redup" style={{ fontSize: 13 }}>{desain.ide}</span>}
      <label className="medan">
        <span>
          Teks · {kata} kata{terlalu ? ` (maksimal ${T.teks_maks_kata} kata / ${T.teks_maks_karakter} karakter)` : ""}
        </span>
        <input value={desain.teks} onChange={(e) => ubah({ teks: e.target.value })} aria-invalid={terlalu} />
      </label>
      <div className="dua-medan">
        <label className="medan">
          <span>Kata sorotan</span>
          <input value={desain.sorot ?? ""} onChange={(e) => ubah({ sorot: e.target.value || undefined })} />
        </label>
        <label className="medan">
          <span>Label</span>
          <input value={desain.label ?? ""} maxLength={T.label_maks_karakter} onChange={(e) => ubah({ label: e.target.value || undefined })} />
        </label>
      </div>
      <div className="aksi">
        <button type="button" className="tombol" onClick={() => ubah({ tata: desain.tata === "teks-kanan" ? "teks-kiri" : "teks-kanan" })}>
          Teks di {desain.tata === "teks-kanan" ? "kiri" : "kanan"}
        </button>
        <button type="button" className="tombol utama" disabled={jalan || !sah} onClick={() => padaPakai(desain)}>
          Pakai varian ini
        </button>
      </div>
    </div>
  );
};

/** Nilai AI per varian: tiga angka 1–5 dan catatan kelemahannya. */
const NilaiVarian = ({ nilai }: { nilai: NonNullable<DesainThumbnail["nilai"]> }) => {
  const total = nilai.terbaca + nilai.penasaran + nilai.pelengkap;
  const bagian: [string, number][] = [
    ["Terbaca", nilai.terbaca],
    ["Penasaran", nilai.penasaran],
    ["Pelengkap judul", nilai.pelengkap],
  ];
  return (
    <div className="nilai">
      <div className="baris-nilai">
        <strong className="total">{total}/15</strong>
        {bagian.map(([nama, n]) => (
          <span key={nama} title={`${nama}: ${n} dari 5`}>
            {nama} <span className={`bulat${n >= 4 ? " baik" : n <= 2 ? " lemah" : ""}`} aria-label={`${n} dari 5`}>{"●".repeat(n)}{"○".repeat(5 - n)}</span>
          </span>
        ))}
      </div>
      {nilai.catatan && <span className="redup">Kelemahan: {nilai.catatan}</span>}
    </div>
  );
};

/**
 * Pratinjau di feed HP: tiap varian sekecil kartu di layar ponsel (lebar
 * ~160 px), dengan judul video di bawahnya, untuk menguji keterbacaan.
 */
const PratinjauFeed = ({ d, varian }: { d: DataVideo; varian: DesainThumbnail[] }) => {
  if (!d.props) return null;
  const potret = d.ide.format === "9:16";
  return (
    <details className="lipat" style={{ marginTop: 14 }}>
      <summary>
        <span>Pratinjau di feed HP</span>
        <span className="kecil">UKURAN SEBENARNYA</span>
      </summary>
      <div className={`feed${potret ? "" : " lanskap"}`}>
        {varian.map((v, i) => (
          <div key={i} className="kartu-feed">
            <div className="gambar-feed">
              <GambarSampul props={d.props!} desain={v} />
            </div>
            <div className="teks-feed">
              <div className="judul-feed">{d.video.judul}</div>
              <div className="sub-feed">Varian {i + 1}</div>
            </div>
          </div>
        ))}
      </div>
    </details>
  );
};

/**
 * Thumbnail desain AI: teks hook + satu fokus visual dengan gaya tema video.
 * Pratinjau dibuat langsung di browser dengan komponen yang sama dengan render.
 */
export const DesainThumbnailAi = ({ d, muat }: { d: DataVideo; muat: () => void }) => {
  const id = d.video.id;
  const desain = d.thumbnailDesain;
  const t = d.thumbnail;
  const [galat, setGalat] = useState<string | null>(null);
  const jalan = sedangJalan(d.jobs, ["thumbnail-desain", "thumbnail"]);
  if (!d.props) return null;
  const potret = d.ide.format === "9:16";
  // Varian dengan nilai AI tertinggi (hanya kalau nilainya tidak seri).
  const total = desain?.varian.map(totalNilaiThumbnail) ?? [];
  const tertinggi = Math.max(...total.map((x) => x ?? -1));
  const terbaik = tertinggi >= 0 && total.filter((x) => x === tertinggi).length === 1 ? total.indexOf(tertinggi) : -1;
  const job = async (jenis: string, masukan: Record<string, unknown> = {}) => {
    setGalat(null);
    try {
      await minta(`/api/video/${id}/job`, { body: { jenis, masukan } });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    }
    muat();
  };

  return (
    <section className="blok" aria-labelledby="judul-desain-thumbnail">
      <div className="blok-kepala">
        <h2 id="judul-desain-thumbnail" style={{ fontSize: 16 }}>
          Thumbnail desain
        </h2>
        <span className="kecil">AI · GAYA TEMA VIDEO{potret ? "" : " · 1280×720"}</span>
      </div>
      <StatusJob jobs={d.jobs} jenis={["thumbnail-desain", "thumbnail"]} padaUlang={muat} />
      {galat && <Galat pesan={galat} />}
      <p className="redup" style={{ margin: "0 0 12px", fontSize: 14 }}>
        AI menulis {T.jumlah_varian} varian teks hook (maksimal {T.teks_maks_kata} kata) dengan satu fokus visual: ikon, angka hasil, atau scene video (di-zoom ke bagian penting). Tiap varian dinilai AI; buka pratinjau feed HP untuk melihatnya seukuran aslinya. Sunting teksnya bila perlu, lalu pakai satu sebagai thumbnail.
      </p>
      <span>
        <button type="button" className={desain ? "tombol" : "tombol utama"} disabled={jalan} onClick={() => job("thumbnail-desain")}>
          {desain ? "Desain ulang dengan AI" : "Desain dengan AI"}
        </button>
      </span>
      {desain && (
        <div className={`kisi-varian${potret ? " tegak" : ""}`}>
          {desain.varian.map((v, i) => (
            <KartuVarian
              key={`${desain.dibuat}-${i}`}
              d={d}
              indeks={i}
              awal={v}
              aktif={t?.jenis === "desain" && t.varian === i}
              rekomendasi={i === terbaik}
              jalan={jalan}
              padaPakai={(x) => job("thumbnail", { varian: i, desain: x })}
            />
          ))}
        </div>
      )}
      {desain && <PratinjauFeed d={d} varian={desain.varian} />}
    </section>
  );
};
