import { useEffect, useState, type ReactNode } from "react";
import { jobAktif, minta, NAMA_JOB, type DataVideo, type HasilQc, type Job } from "../api";
import { hrefTahap, TAHAP, type Tahap } from "../rute";

/** Bilah atas: merek, remah, dan antrean job global. */
export const Bilah = ({ remah }: { remah: ReactNode }) => {
  const [aktif, setAktif] = useState<Job[]>([]);
  useEffect(() => {
    let hidup = true;
    let t: ReturnType<typeof setTimeout>;
    const muat = async () => {
      try {
        const d = await minta<{ aktif: Job[] }>("/api/antrean");
        if (hidup) setAktif(d.aktif);
      } catch {
        // Server mati sebentar: coba lagi di putaran berikutnya.
      }
      if (hidup) t = setTimeout(muat, 3000);
    };
    void muat();
    return () => {
      hidup = false;
      clearTimeout(t);
    };
  }, []);
  const jalan = aktif.find((j) => j.status === "jalan");
  return (
    <header className="bilah">
      <a href="#/" className="merek">
        Creative Hub
      </a>
      <span className="pemisah" />
      <span className="remah">{remah}</span>
      <span className={`antrean${aktif.length ? " aktif" : ""}`} title={aktif.map((j) => `${j.video}: ${NAMA_JOB[j.jenis] ?? j.jenis}`).join("\n")}>
        <i />
        {jalan ? `${NAMA_JOB[jalan.jenis] ?? jalan.jenis}${aktif.length > 1 ? ` · ${aktif.length - 1} antre` : ""}` : aktif.length ? `${aktif.length} job antre` : "Antrean kosong"}
      </span>
    </header>
  );
};

type StatusRel = { ket: string; titik: "hijau" | "oranye" | "kuning" | "abu" };

/** Status tiap tahap dari data video, untuk rel. */
export const statusTahap = (d: DataVideo): Record<Tahap, StatusRel> => {
  const g = d.video.gerbang;
  const usang = (t: string) => d.keadaan.usang.some((u) => u.tahap === t);
  const setuju = (t: string) => g[t]?.status === "disetujui";
  return {
    ide: { ket: d.alur ? "Alur dibuat" : "Topik, durasi, format", titik: d.alur ? "hijau" : "oranye" },
    naskah: usang("alur") || usang("naskah") ? { ket: "Usang", titik: "kuning" } : d.naskah?.terkunci ? { ket: "Terkunci", titik: "hijau" } : d.naskah ? { ket: "Menunggu review", titik: "oranye" } : { ket: d.alur ? "Menunggu review alur" : "Menunggu", titik: d.alur ? "oranye" : "abu" },
    storyboard: usang("storyboard") ? { ket: "Ada scene usang", titik: "kuning" } : setuju("storyboard") ? { ket: "Disetujui", titik: "hijau" } : d.storyboard ? { ket: d.keadaan.butuhAset.length ? "Butuh aset" : d.keadaan.perluCek.length ? "Aset perlu dicek" : "Menunggu review", titik: "oranye" } : { ket: "Menunggu", titik: "abu" },
    suara: usang("suara") ? { ket: "Usang, rekam ulang", titik: "kuning" } : d.keadaan.ada.transkrip ? { ket: (d.suara.laporan as { sumber?: string } | null)?.sumber === "tts" ? "Suara AI" : `Cocok ${Math.round(Number(g.suara?.kecocokan ?? 0) * 100)}%`, titik: "hijau" } : { ket: setuju("storyboard") ? "Rekam · sinkron otomatis" : "Menunggu", titik: setuju("storyboard") ? "oranye" : "abu" },
    render: setuju("render") && !usang("render") ? { ket: "Disetujui", titik: "hijau" } : g.render?.berkas ? { ket: usang("render") ? "Usang, render ulang" : "Menunggu ditonton", titik: usang("render") ? "kuning" : "oranye" } : { ket: "Cek · render", titik: d.keadaan.ada.transkrip ? "oranye" : "abu" },
  };
};

const NAMA_TAHAP: Record<Tahap, string> = { ide: "Ide", naskah: "Naskah", storyboard: "Storyboard", suara: "Suara", render: "Render" };

export const Rel = ({ d, kini }: { d: DataVideo; kini: Tahap }) => {
  const st = statusTahap(d);
  return (
    <nav className="rel" aria-label="Tahapan video">
      {TAHAP.map((t, i) => (
        <a key={t} href={hrefTahap(d.video.id, t)} className={t === kini ? "kini" : ""} aria-current={t === kini ? "page" : undefined}>
          <span className="atas">
            <span className="no">{String(i + 1).padStart(2, "0")}</span>
            <span className="nama">{NAMA_TAHAP[t]}</span>
          </span>
          <span className="ket">
            <span className={`titik ${st[t].titik}`} />
            {st[t].ket}
          </span>
        </a>
      ))}
    </nav>
  );
};

/** Job terakhir untuk jenis tertentu: progres saat berjalan, galat dan tombol ulangi saat gagal. */
export const StatusJob = ({ jobs, jenis, padaUlang }: { jobs: Job[]; jenis: string[]; padaUlang: () => void }) => {
  const j = jobs.find((x) => jenis.includes(x.jenis));
  const [buka, setBuka] = useState(false);
  if (!j || j.status === "selesai") return null;
  if (j.status === "gagal") {
    return (
      <div className="job gagal" role="alert">
        <div className="baris">
          <strong>{NAMA_JOB[j.jenis] ?? j.jenis} gagal</strong>
          <span className="aksi">
            {j.log && (
              <button type="button" className="tombol teks" onClick={() => setBuka(!buka)}>
                {buka ? "Sembunyikan log" : "Lihat log"}
              </button>
            )}
            <button
              type="button"
              className="tombol kecil"
              onClick={async () => {
                await minta(`/api/job/${j.id}/ulang`, { body: {} });
                padaUlang();
              }}
            >
              Ulangi
            </button>
          </span>
        </div>
        <span style={{ fontSize: 14 }}>{j.galat}</span>
        {buka && <pre>{j.log}</pre>}
      </div>
    );
  }
  return (
    <div className="job" role="status">
      <div className="baris">
        <strong>{NAMA_JOB[j.jenis] ?? j.jenis}</strong>
        <span className="kecil">
          {j.status === "antre" ? "MENUNGGU GILIRAN" : `${j.langkah ?? "Berjalan"} · ${Math.round(j.progres * 100)}%`}
        </span>
      </div>
      <div className="batang">
        <i style={{ width: `${Math.max(3, j.progres * 100)}%` }} />
      </div>
    </div>
  );
};

export const sedangJalan = (jobs: Job[], jenis: string[]) => jobAktif(jobs).some((j) => jenis.includes(j.jenis));

export const Galat = ({ pesan, ulang }: { pesan: string; ulang?: () => void }) => (
  <div className="pesan galat" role="alert">
    <strong>Ada yang gagal</strong>
    <span>{pesan}</span>
    {ulang && (
      <span>
        <button type="button" className="tombol kecil" onClick={ulang}>
          Coba lagi
        </button>
      </span>
    )}
  </div>
);

export const DaftarQc = ({ hasil, judul }: { hasil: HasilQc[]; judul: string }) => (
  <div className="pesan galat" role="alert">
    <strong>{judul}</strong>
    <ul>
      {hasil.map((h, i) => (
        <li key={i}>
          <span className="mono">{h.artefak}</span> · {h.pesan}
        </li>
      ))}
    </ul>
  </div>
);

export const Usang = ({ d, tahap }: { d: DataVideo; tahap: string[] }) => {
  const u = d.keadaan.usang.filter((x) => tahap.includes(x.tahap));
  if (!u.length) return null;
  return (
    <div className="pesan peringatan">
      <strong>Usang</strong>
      <ul>
        {u.map((x, i) => (
          <li key={i}>
            <span className="mono">{x.artefak}</span> · {x.alasan}
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Kepala kotak Kursor (maskot bawaan) dengan warna tema. */
export const Maskot = ({ badan, ukuran = 40 }: { badan: string; ukuran?: number }) => (
  <svg width={ukuran} height={ukuran} viewBox="0 0 100 100" aria-hidden="true" style={{ flex: "none" }}>
    <rect x="8" y="12" width="84" height="76" rx="18" fill={badan} />
    <rect x="20" y="26" width="60" height="44" rx="8" fill="#14171C" />
    <rect x="32" y="38" width="9" height="14" rx="3" fill="#FFFFFF" />
    <rect x="59" y="38" width="9" height="14" rx="3" fill="#FFFFFF" />
    <rect x="44" y="58" width="14" height="4" rx="2" fill={badan} />
  </svg>
);
