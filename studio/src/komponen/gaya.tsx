import { useEffect, useState } from "react";
import { minta, useData, type DataVideo, type Pustaka } from "../api";

/** Panel pengubah gaya visual per video (tema, latar) di tahap mana pun. */
export const PanelGaya = ({ d, muat, terbuka = false }: { d: DataVideo; muat: () => void; terbuka?: boolean }) => {
  const { data: pustaka } = useData<Pustaka>("/api/pustaka");
  const [tema, setTema] = useState(d.gaya?.tema ?? "");
  const [latar, setLatar] = useState(d.gaya?.latar ?? "");
  const [simpan, setSimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    setTema(d.gaya?.tema ?? "");
    setLatar(d.gaya?.latar ?? "");
  }, [d.gaya]);

  const berubah = tema !== (d.gaya?.tema ?? "") || latar !== (d.gaya?.latar ?? "");
  const namaTema = (id: string) => pustaka?.tema.find((t) => t.id === id)?.nama ?? id;
  const bawaan = d.pengaturan.tema;

  const terapkan = async (reset = false) => {
    setSimpan(true);
    setGalat(null);
    try {
      await minta(`/api/video/${d.video.id}/gaya`, {
        metode: "PUT",
        body: reset ? { reset: true } : { tema: tema || null, latar: latar || null },
      });
      muat();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
    } finally {
      setSimpan(false);
    }
  };

  // Ringkasan di judul: gaya yang sedang dipakai, supaya panel tidak perlu dibuka hanya untuk melihatnya.
  const nLatar = d.gaya?.latar ? pustaka?.latar.find((l) => l.id === d.gaya?.latar)?.nama ?? d.gaya.latar : "latar bawaan tema";
  const ringkas = [d.tema.nama, nLatar].join(" · ");

  return (
    <details className="panel-gaya" open={terbuka || berubah || undefined}>
      <summary>
        <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          <h2>Gaya visual</h2>
          <span className="ringkas">{ringkas}</span>
        </span>
      </summary>
      <div className="isi-gaya">
        <div className="gaya-grid">
          <label className="medan">
            <span>Tema</span>
            <select value={tema} onChange={(e) => setTema(e.target.value)}>
              <option value="">Bawaan ({namaTema(bawaan)})</option>
              {(pustaka?.tema ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nama}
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
        <span className="bantuan">Hanya mengubah visual video ini; naskah dan video lain tidak tersentuh.</span>
        {galat && <span className="bantuan" style={{ color: "var(--merah)" }}>{galat}</span>}
        <div className="aksi">
          <button type="button" className="tombol utama" disabled={simpan || !berubah} onClick={() => void terapkan(false)}>
            {simpan ? "Menyimpan…" : "Terapkan gaya"}
          </button>
        </div>
      </div>
    </details>
  );
};
