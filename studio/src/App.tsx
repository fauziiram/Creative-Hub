import { jobAktif, useData, type DataVideo } from "./api";
import { Bilah, Galat, Rel } from "./komponen/umum";
import { Beranda } from "./layar/Beranda";
import { Ide } from "./layar/Ide";
import { Naskah } from "./layar/Naskah";
import { Render } from "./layar/Render";
import { Seri, SeriBaru } from "./layar/Seri";
import { Storyboard } from "./layar/Storyboard";
import { Suara } from "./layar/Suara";
import { Turunan } from "./layar/Turunan";
import { TAHAP, useRute, type Tahap } from "./rute";

/** Tahap bawaan saat video dibuka tanpa tahap: tahap langkah berikutnya. */
const tahapBawaan = (d: DataVideo): Tahap => {
  const no = Number(d.langkah.tahap.slice(0, 2));
  return no >= 1 && no <= 5 ? TAHAP[no - 1] : "render";
};

const LayarVideo = ({ id, tahap, rasio }: { id: string; tahap?: string; rasio?: string }) => {
  const { data: d, galat, muat } = useData<DataVideo>(`/api/video/${encodeURIComponent(id)}`, { selama: (x) => jobAktif(x.jobs).length > 0 });
  const turunan = tahap === "turunan" && rasio;
  const kini = turunan ? "render" : TAHAP.includes(tahap as Tahap) ? (tahap as Tahap) : d ? tahapBawaan(d) : "ide";
  const ulang = () => void muat();

  return (
    <>
      <Bilah
        remah={
          <>
            {d?.seri ? <a href={`#/seri/${d.seri.id}`}>{d.seri.nama}</a> : "Studio"} / <span style={{ color: "var(--tinta)" }}>{d?.video.judul ?? id}</span>
          </>
        }
      />
      {galat && !d && (
        <main className="isi">
          <Galat pesan={galat} ulang={ulang} />
        </main>
      )}
      {!d && !galat && <div className="memuat">Memuat…</div>}
      {d && (
        <>
          <Rel d={d} kini={kini} />
          {kini === "ide" && <Ide key={id} d={d} muat={ulang} />}
          {kini === "naskah" && <Naskah d={d} muat={ulang} />}
          {kini === "storyboard" && <Storyboard d={d} muat={ulang} />}
          {kini === "suara" && <Suara d={d} muat={ulang} />}
          {kini === "render" && (turunan ? <Turunan key={rasio} d={d} muat={ulang} rasio={rasio} /> : <Render d={d} muat={ulang} />)}
        </>
      )}
    </>
  );
};

export const App = () => {
  const [a, b, c, e] = useRute();
  if (!a) return <Beranda />;
  if (a === "baru") return <Ide />;
  if (a === "seri-baru") return <SeriBaru />;
  if (a === "seri" && b) return <Seri key={b} id={b} />;
  if (a === "video" && b) return <LayarVideo key={b} id={b} tahap={c} rasio={e} />;
  return (
    <>
      <Bilah remah="Studio" />
      <main className="isi">
        <div className="kosong">
          <h2>Halaman tidak ada</h2>
          <a className="tombol utama" href="#/">
            Ke beranda
          </a>
        </div>
      </main>
    </>
  );
};
