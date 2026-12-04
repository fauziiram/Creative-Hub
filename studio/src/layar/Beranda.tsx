import { useData, type Beranda as DataBeranda, type Pustaka } from "../api";
import { Bilah, Galat, Maskot } from "../komponen/umum";
import { hrefTahap, TAHAP } from "../rute";

const NAMA = ["Ide", "Naskah", "Storyboard", "Suara", "Render"];

export const Beranda = () => {
  const { data, galat, muat } = useData<DataBeranda>("/api/beranda", { selama: (d) => d.antrean.length > 0, jeda: 3000 });
  const { data: pustaka } = useData<Pustaka>("/api/pustaka");
  const tema = (id: string) => pustaka?.tema.find((t) => t.id === id);
  const menunggu = data?.video.filter((v) => v.tahap_no < 6) ?? [];
  const selesai = data?.video.filter((v) => v.tahap_no >= 6) ?? [];

  return (
    <>
      <Bilah remah="Studio" />
      <main className="isi" style={{ gap: 48 }}>
        <header className="kepala">
          <div className="judul">
            <span className="kecil">STUDIO</span>
            <h1>Mau bikin video apa hari ini?</h1>
          </div>
          <div className="aksi">
            <a className="tombol" href="#/seri-baru">
              Seri baru
            </a>
            <a className="tombol utama" href="#/baru">
              Video baru <span className="panah">→</span>
            </a>
          </div>
        </header>

        {galat && <Galat pesan={galat} ulang={muat} />}
        {!data && !galat && <div className="memuat">Memuat…</div>}

        {data && (
          <section className="blok" aria-labelledby="judul-lanjut" style={{ gap: 0 }}>
            <div className="blok-kepala" style={{ paddingBottom: 12 }}>
              <h2 id="judul-lanjut">Lanjutkan</h2>
              <span className="kecil">{menunggu.length} VIDEO MENUNGGU KAMU</span>
            </div>
            {!data.video.length && (
              <div className="kosong">
                <h2>Belum ada video</h2>
                <p>Mulai dari ide kasar. AI menyusun alur dan naskah, kamu yang memutuskan di setiap tahap.</p>
                <a className="tombol utama" href="#/baru">
                  Video baru <span className="panah">→</span>
                </a>
              </div>
            )}
            {[...menunggu, ...selesai].map((v) => {
              const seri = data.seri.find((s) => s.id === v.seri);
              const no = Math.min(v.tahap_no, 5);
              const tahap = TAHAP[no - 1];
              const titik = v.usang ? "kuning" : v.tahap_no >= 6 ? "hijau" : "oranye";
              return (
                <a key={v.id} className="baris-video" href={hrefTahap(v.id, tahap)}>
                  <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                    <span className="judul-v">{v.judul}</span>
                    <span className="kecil">
                      {seri?.nama ?? "Tanpa seri"} · {v.format} · {Math.floor(v.durasi / 60)}:{String(v.durasi % 60).padStart(2, "0")}
                    </span>
                  </span>
                  <span style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <span className="kemajuan" aria-hidden="true">
                      {NAMA.map((_, i) => (
                        <i key={i} className={i + 1 < v.tahap_no ? "selesai" : i + 1 === v.tahap_no ? "kini" : ""} />
                      ))}
                    </span>
                    <span className="kecil">{v.tahap_no >= 6 ? "SELESAI" : `${String(no).padStart(2, "0")} / 05 · ${NAMA[no - 1].toUpperCase()}`}</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--redup)" }}>
                    <span className={`titik ${titik}`} />
                    {v.keterangan}
                    {v.usang ? ` · ${v.usang} usang` : ""}
                  </span>
                  <span className="aksi-v">{v.tahap_no >= 6 ? "Lihat" : "Buka"} →</span>
                </a>
              );
            })}
          </section>
        )}

        {data && (
          <section className="blok" aria-labelledby="judul-seri" style={{ gap: 0 }}>
            <div className="blok-kepala" style={{ paddingBottom: 12 }}>
              <h2 id="judul-seri">Seri</h2>
              <span className="kecil">SATU SERI = SATU GAYA VISUAL</span>
            </div>
            {!data.seri.length && (
              <div className="kosong">
                <h2>Belum ada seri</h2>
                <p>Seri menyimpan tema, maskot, format bawaan, dan glosarium untuk semua videonya.</p>
                <a className="tombol" href="#/seri-baru">
                  Seri baru
                </a>
              </div>
            )}
            {data.seri.map((s) => {
              const t = tema(s.tema);
              return (
                <a key={s.id} className="baris-seri" href={`#/seri/${s.id}`}>
                  <span className="sampul" style={{ background: t ? `linear-gradient(135deg, ${t.warna.latar.join(", ")})` : "#14171c" }}>
                    <span className="mono" style={{ fontSize: 12, color: t?.warna.aksen ?? "#fff", whiteSpace: "pre" }}>
                      {t?.nama ?? s.tema}
                    </span>
                    <Maskot badan={t?.maskot.badan ?? "#FFC247"} />
                  </span>
                  <span style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.015em" }}>{s.nama}</span>
                      {s.kategori && <span className="label-tag">{s.kategori.toUpperCase()}</span>}
                    </span>
                    <span className="redup" style={{ fontSize: 14 }}>
                      {t?.untuk ?? ""}
                    </span>
                  </span>
                  <span className="mono redup" style={{ fontSize: 12 }}>
                    {s.format}
                  </span>
                  <span className="redup" style={{ fontSize: 13 }}>
                    Tema {t?.nama ?? s.tema}
                  </span>
                  <span className="mono" style={{ justifySelf: "end", fontSize: 13 }}>
                    {s.jumlah_video} video
                  </span>
                </a>
              );
            })}
          </section>
        )}
      </main>
    </>
  );
};
