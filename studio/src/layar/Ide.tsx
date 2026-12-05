import { useEffect, useState } from "react";
import { minta, useData, type Beranda, type DataVideo, type Pustaka } from "../api";
import { Bilah, Galat, StatusJob, sedangJalan } from "../komponen/umum";
import { PanelGaya } from "../komponen/gaya";
import { hrefTahap, parameter, pergi } from "../rute";

type FormIde = { teks: string; seri: string; format: string; durasi_detik: number; penonton: string; jenis_hook: string; tema: string; karakter: string; latar: string; sensitif: boolean; catatan: string };

const DURASI = [30, 45, 60, 90, 120];
const PENONTON = [
  ["pemula", "Pemula"],
  ["menengah", "Sudah ngoding"],
  ["umum", "Umum"],
];
const SENSITIF = ["kesehatan", "medis", "hukum", "keuangan"];

const Rencana = ({ durasi, kpd }: { durasi: number; kpd: number }) => (
  <>
    <h2 style={{ fontSize: 16 }}>Yang terjadi setelah ini</h2>
    <ol style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {[
        ["01", "AI menyusun alur: hook, poin, penutup", "AI"],
        ["02", "Kamu review alur, AI menulis naskah", "KAMU"],
        ["03", "Naskah dikunci, AI memecahnya jadi scene + aset", "AI"],
        ["04", "Kamu cek kode dan terminal, setujui storyboard", "KAMU"],
        ["05", "Kamu rekam, waktu scene terisi otomatis", "KAMU"],
        ["06", "Pemeriksa kualitas, lalu render MP4", "AI"],
      ].map(([no, teks, siapa]) => (
        <li key={no} style={{ display: "grid", gridTemplateColumns: "26px 1fr auto", gap: 8, fontSize: 14 }}>
          <span className="kecil">{no}</span>
          <span>{teks}</span>
          <span className="kecil">{siapa}</span>
        </li>
      ))}
    </ol>
    <dl className="angka-besar">
      <div>
        <dt>KATA</dt>
        <dd>±{Math.round(durasi * kpd)}</dd>
      </div>
      <div>
        <dt>SCENE</dt>
        <dd>±{Math.max(3, Math.round(durasi / 5))}</dd>
      </div>
    </dl>
    <span className="bantuan">
      {durasi} dtk × {String(kpd).replace(".", ",")} kata/dtk (kecepatan bicara di seri ini)
    </span>
  </>
);

/** Formulir ide. Tanpa `d` = video baru; dengan `d` = ide video yang sudah ada. */
export const Ide = ({ d, muat }: { d?: DataVideo; muat?: () => void }) => {
  const { data: beranda } = useData<Beranda>("/api/beranda");
  const { data: pustaka } = useData<Pustaka>("/api/pustaka");
  const seriAwal = parameter().get("seri") ?? "";
  const [f, setF] = useState<FormIde>(() =>
    d
      ? {
          teks: d.ide.teks,
          seri: d.video.seri ?? "",
          format: d.ide.format,
          durasi_detik: d.ide.durasi_detik,
          penonton: String(d.ide.penonton ?? "umum"),
          jenis_hook: String((d.ide as { jenis_hook?: string }).jenis_hook ?? "auto"),
          tema: d.gaya?.tema ?? "",
          karakter: d.gaya?.tanpa_maskot ? "tanpa" : (d.gaya?.karakter_utama ?? ""),
          latar: d.gaya?.latar ?? "",
          sensitif: Boolean(d.ide.sensitif),
          catatan: d.ide.catatan,
        }
      : { teks: "", seri: seriAwal, format: "", durasi_detik: 60, penonton: "pemula", jenis_hook: "auto", tema: "", karakter: "", latar: "", sensitif: false, catatan: "" },
  );
  const [kirim, setKirim] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  // Video baru mewarisi format bawaan seri.
  useEffect(() => {
    if (d || !beranda) return;
    const s = beranda.seri.find((x) => x.id === f.seri) ?? (f.seri ? undefined : beranda.seri[0]);
    if (s && !f.seri) setF((x) => ({ ...x, seri: s.id }));
    if (s && !f.format) setF((x) => ({ ...x, format: s.format.split(" · ")[0] }));
  }, [beranda, d, f.seri, f.format]);

  const seri = beranda?.seri.find((s) => s.id === f.seri);
  const kpd = d?.kpd ?? 2.5;
  const format = f.format || "9:16";
  const berubah =
    d &&
    (f.teks !== d.ide.teks ||
      f.format !== d.ide.format ||
      f.durasi_detik !== d.ide.durasi_detik ||
      f.penonton !== String(d.ide.penonton ?? "umum") ||
      f.jenis_hook !== String((d.ide as { jenis_hook?: string }).jenis_hook ?? "auto") ||
      f.sensitif !== Boolean(d.ide.sensitif) ||
      f.catatan !== d.ide.catatan);
  const alurJalan = d ? sedangJalan(d.jobs, ["alur"]) : false;

  const simpanIde = async () => {
    if (!d) return;
    await minta(`/api/video/${d.video.id}/ide`, { metode: "PUT", body: { ...f, format } });
  };

  const buatAlur = async () => {
    setKirim(true);
    setGalat(null);
    try {
      let id = d?.video.id;
      if (!d) {
        const gaya =
          f.tema || f.karakter || f.latar
            ? {
                ...(f.tema ? { tema: f.tema } : {}),
                ...(f.karakter === "tanpa"
                  ? { tanpa_maskot: true }
                  : f.karakter
                    ? { karakter_utama: f.karakter, tanpa_maskot: false }
                    : {}),
                ...(f.latar ? { latar: f.latar } : {}),
              }
            : undefined;
        const r = await minta<{ id: string }>("/api/video", {
          body: { ide: f.teks, seri: f.seri, format, durasi: f.durasi_detik, penonton: f.penonton, jenis_hook: f.jenis_hook, gaya, sensitif: f.sensitif, catatan: f.catatan },
        });
        id = r.id;
      } else if (berubah) await simpanIde();
      await minta(`/api/video/${id}/job`, { body: { jenis: "alur" } });
      if (d) {
        muat?.();
        setKirim(false);
      } else pergi(`/video/${id}/naskah`);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
      setKirim(false);
    }
  };

  const isi = (
    <main className="isi">
      <div className="dua">
        <form
          style={{ display: "flex", flexDirection: "column", gap: 28 }}
          onSubmit={(e) => {
            e.preventDefault();
            void buatAlur();
          }}
        >
          <div className="judul" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span className="kecil">LANGKAH 01 / 05</span>
            <h1 style={{ fontSize: 40, fontWeight: 600, letterSpacing: "-0.035em" }}>{d ? "Ide" : "Ceritakan idenya"}</h1>
            <p className="redup">Cukup ide kasar. AI menyusun alur dan naskah, lalu kamu yang memutuskan sebelum lanjut.</p>
          </div>
          {d?.keadaan.usang.some((u) => u.tahap === "alur") && (
            <div className="pesan peringatan">
              <strong>Ide berubah setelah alur dibuat</strong>
              <span>Susun ulang alur supaya naskah mengikuti ide yang baru.</span>
            </div>
          )}
          <label className="medan">
            <span>Ide video</span>
            <textarea rows={5} required value={f.teks} onChange={(e) => setF({ ...f, teks: e.target.value })} placeholder="Jelaskan kenapa … Tutup dengan …" />
            <span className="bantuan">Poin yang wajib disebut, sudut pandang, atau contoh yang kamu mau.</span>
          </label>
          <label className="medan">
            <span>Catatan dan referensi</span>
            <textarea rows={3} value={f.catatan} onChange={(e) => setF({ ...f, catatan: e.target.value })} placeholder="Link referensi, angka yang boleh dipakai, hal yang harus dihindari" />
            <span className="bantuan">Ikut dibaca AI saat menyusun alur dan naskah. Angka benchmark hanya dipakai kalau kamu tulis di sini.</span>
          </label>
          <fieldset>
            <legend>Seri</legend>
            {d ? (
              <p>{d.seri?.nama ?? "Tanpa seri"}</p>
            ) : (
              <>
                <div className="pilihan">
                  {beranda?.seri.map((s) => (
                    <label key={s.id}>
                      <input type="radio" name="seri" checked={f.seri === s.id} onChange={() => setF({ ...f, seri: s.id, format: s.format.split(" · ")[0] })} />
                      <span>
                        {s.nama}
                        <span className="sub">
                          {pustaka?.tema.find((t) => t.id === s.tema)?.nama ?? s.tema} · {s.format}
                        </span>
                      </span>
                    </label>
                  ))}
                  {beranda && !beranda.seri.length && (
                    <p className="bantuan">
                      Belum ada seri. <a href="#/seri-baru">Buat seri</a> dulu supaya video punya tema dan glosarium.
                    </p>
                  )}
                </div>
                <span className="bantuan">
                  Seri menentukan tema bawaan, glosarium, lafal TTS, dan kecepatan bicara.{" "}
                  <a href="#/seri-baru">+ Buat seri baru</a>
                </span>
                <details className="lipat" open={Boolean(f.tema || f.karakter || f.latar)}>
                  <summary>
                    <span>Sesuaikan tampilan khusus video ini</span>
                    <span className="kecil">
                      {f.tema || f.karakter || f.latar
                        ? [
                            f.tema ? pustaka?.tema.find((t) => t.id === f.tema)?.nama ?? f.tema : null,
                            f.karakter === "tanpa"
                              ? "Tanpa maskot"
                              : f.karakter
                                ? pustaka?.karakter.find((k) => k.id === f.karakter)?.nama ?? f.karakter
                                : null,
                            f.latar ? pustaka?.latar.find((l) => l.id === f.latar)?.nama ?? f.latar : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : "Ikuti bawaan seri"}
                    </span>
                  </summary>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
                    <label className="medan">
                      <span>Tema</span>
                      <select value={f.tema} onChange={(e) => setF({ ...f, tema: e.target.value })}>
                        <option value="">Bawaan seri ({pustaka?.tema.find((t) => t.id === seri?.tema)?.nama ?? seri?.tema ?? "Cetak Biru"})</option>
                        {(pustaka?.tema ?? []).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.nama}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="medan">
                      <span>Maskot</span>
                      <select value={f.karakter} onChange={(e) => setF({ ...f, karakter: e.target.value })}>
                        <option value="">Bawaan seri/tema</option>
                        <option value="tanpa">Tanpa maskot</option>
                        {(pustaka?.karakter ?? []).map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.nama}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="medan">
                      <span>Latar</span>
                      <select value={f.latar} onChange={(e) => setF({ ...f, latar: e.target.value })}>
                        <option value="">Bawaan tema</option>
                        {(pustaka?.latar ?? []).map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.nama}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </details>
              </>
            )}
          </fieldset>
          <fieldset>
            <legend>Format</legend>
            <div className="pilihan">
              {[
                ["9:16", "Portrait 9:16", "TikTok, Reels, Shorts"],
                ["16:9", "Landscape 16:9", "YouTube, presentasi"],
              ].map(([r, n, k]) => (
                <label key={r}>
                  <input type="radio" name="format" checked={format === r} onChange={() => setF({ ...f, format: r })} />
                  <span>
                    {n}
                    <span className="sub">{k}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 24 }}>
            <fieldset>
              <legend>Durasi</legend>
              <div className="chip-grup">
                {DURASI.map((x) => (
                  <label key={x}>
                    <input type="radio" name="durasi" checked={f.durasi_detik === x} onChange={() => setF({ ...f, durasi_detik: x })} />
                    {x < 60 ? `${x} dtk` : `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Penonton</legend>
              <div className="chip-grup">
                {PENONTON.map(([v, n]) => (
                  <label key={v}>
                    <input type="radio" name="penonton" checked={f.penonton === v} onChange={() => setF({ ...f, penonton: v })} />
                    {n}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <label className="medan">
            <span>Jenis Hook</span>
            <select value={f.jenis_hook} onChange={(e) => setF({ ...f, jenis_hook: e.target.value })}>
              {(pustaka?.hook ?? [{ id: "auto", nama: "Auto Select", keterangan: "AI menentukan jenis hook paling sesuai" }]).map((h) => (
                <option key={h.id} value={h.id}>
                  {h.nama} · {h.keterangan}
                </option>
              ))}
            </select>
            <span className="bantuan">Bawaan Auto Select: AI memilih hook terbaik untuk 3–5 detik pertama dan menyiapkan 3 alternatif.</span>
          </label>
          <fieldset>
            <legend>Suara</legend>
            <p className="bantuan" style={{ margin: 0 }}>
              Dipilih di langkah Suara setelah naskah dikunci: rekam suaramu sendiri, atau suara AI yang membacakan naskah. Bisa diganti kapan saja sebelum render.
            </p>
          </fieldset>
          <label className="opsi">
            <input type="checkbox" checked={f.sensitif || SENSITIF.includes(seri?.kategori ?? "")} disabled={SENSITIF.includes(seri?.kategori ?? "")} onChange={(e) => setF({ ...f, sensitif: e.target.checked })} />
            <span>
              Konten sensitif (kesehatan, hukum, keuangan)
              <span className="sub">Wajib kamu tinjau manual sebelum render.</span>
            </span>
          </label>
          {galat && <Galat pesan={galat} />}
        </form>

        <aside className="samping">
          <div className="panel">
            <Rencana durasi={f.durasi_detik} kpd={kpd} />
            {d && <StatusJob jobs={d.jobs} jenis={["alur"]} padaUlang={() => muat?.()} />}
            {d?.alur ? (
              <div className="aksi" style={{ flexDirection: "column", alignItems: "stretch" }}>
                {berubah && (
                  <button type="button" className="tombol" disabled={kirim} onClick={async () => { await simpanIde(); muat?.(); }}>
                    Simpan ide
                  </button>
                )}
                <a className="tombol lanjut" href={hrefTahap(d.video.id, "naskah")}>
                  Lihat alur <span className="panah">→</span>
                </a>
                <button type="button" className="tombol" disabled={kirim || alurJalan} onClick={buatAlur}>
                  Susun ulang alur
                </button>
              </div>
            ) : (
              <button type="button" className="tombol lanjut" disabled={kirim || alurJalan || !f.teks.trim()} onClick={buatAlur}>
                {kirim || alurJalan ? "Menyusun alur…" : "Buat alur cerita"} <span className="panah">→</span>
              </button>
            )}
          </div>
          {d && muat && <PanelGaya d={d} muat={muat} />}
        </aside>
      </div>
    </main>
  );

  if (d) return isi;
  return (
    <>
      <Bilah remah="Studio / Video baru" />
      {isi}
    </>
  );
};
