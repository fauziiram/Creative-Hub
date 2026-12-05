import { useEffect, useState } from "react";
import { minta, useData, type Beranda, type DataVideo, type Pustaka } from "../api";

const nilaiMaskot = (g?: { karakter_utama?: string; tanpa_maskot?: boolean } | null) =>
  g?.tanpa_maskot ? "tanpa" : (g?.karakter_utama ?? "");

/** Panel pengubah gaya visual per video (seri, tema, maskot, latar) di tahap mana pun. */
export const PanelGaya = ({ d, muat }: { d: DataVideo; muat: () => void }) => {
  const { data: pustaka } = useData<Pustaka>("/api/pustaka");
  const { data: beranda } = useData<Beranda>("/api/beranda");
  const [seri, setSeri] = useState(d.video.seri ?? "");
  const [tema, setTema] = useState(d.gaya?.tema ?? "");
  const [karakter, setKarakter] = useState(() => nilaiMaskot(d.gaya));
  const [latar, setLatar] = useState(d.gaya?.latar ?? "");
  const [simpan, setSimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    setSeri(d.video.seri ?? "");
    setTema(d.gaya?.tema ?? "");
    setKarakter(nilaiMaskot(d.gaya));
    setLatar(d.gaya?.latar ?? "");
  }, [d.video.seri, d.gaya]);

  const berubah =
    seri !== (d.video.seri ?? "") ||
    tema !== (d.gaya?.tema ?? "") ||
    karakter !== nilaiMaskot(d.gaya) ||
    latar !== (d.gaya?.latar ?? "");

  const temaAktif = tema || d.seri?.bible.tema || "cetak-biru";
  const maskotBawaan = d.seri?.bible.tanpa_maskot
    ? "tanpa maskot"
    : (pustaka?.tema.find((t) => t.id === temaAktif)?.maskot.id ?? "kursor");

  const terapkan = async (reset = false) => {
    setSimpan(true);
    setGalat(null);
    try {
      await minta(`/api/video/${d.video.id}/gaya`, {
        metode: "PUT",
        body: reset
          ? { reset: true }
          : {
              seri: seri || null,
              tema: tema || null,
              karakter_utama: karakter && karakter !== "tanpa" ? karakter : null,
              tanpa_maskot: karakter === "tanpa" ? true : karakter ? false : null,
              latar: latar || null,
            },
      });
      muat();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    } finally {
      setSimpan(false);
    }
  };

  return (
    <div className="panel">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <h2>Seri & gaya visual</h2>
        <span className="kecil">{d.gaya ? "Khusus video ini" : "Ikuti seri"}</span>
      </div>
      <label className="medan">
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span>Seri (preset & glosarium)</span>
          {seri && (
            <a className="kecil" href={`#/seri/${seri}`}>
              Edit seri ↗
            </a>
          )}
        </span>
        <select value={seri} onChange={(e) => setSeri(e.target.value)}>
          <option value="">Tanpa seri</option>
          {(beranda?.seri ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.nama}
            </option>
          ))}
        </select>
      </label>
      <div className="gaya-batas">
        <span className="bantuan">Timpa visual khusus video ini tanpa mengubah naskah atau video lain di seri yang sama.</span>
        <label className="medan">
          <span>Tema</span>
          <select value={tema} onChange={(e) => setTema(e.target.value)}>
            <option value="">Bawaan seri ({pustaka?.tema.find((t) => t.id === (d.seri?.bible.tema ?? "cetak-biru"))?.nama ?? d.seri?.bible.tema ?? "Cetak Biru"})</option>
            {(pustaka?.tema ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.nama}
              </option>
            ))}
          </select>
        </label>
        <div className="gaya-grid">
          <label className="medan">
            <span>Maskot</span>
            <select value={karakter} onChange={(e) => setKarakter(e.target.value)}>
              <option value="">Bawaan ({maskotBawaan})</option>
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
            <select value={latar} onChange={(e) => setLatar(e.target.value)}>
              <option value="">Bawaan tema</option>
              {(pustaka?.latar ?? []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nama}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {galat && <span className="bantuan" style={{ color: "var(--galat, #B42318)" }}>{galat}</span>}
      <div className="aksi">
        <button type="button" className="tombol utama" disabled={simpan || !berubah} onClick={() => void terapkan(false)}>
          {simpan ? "Menyimpan…" : "Terapkan gaya"}
        </button>
        {d.gaya && (
          <button type="button" className="tombol kecil" disabled={simpan} onClick={() => void terapkan(true)}>
            Reset
          </button>
        )}
      </div>
    </div>
  );
};

