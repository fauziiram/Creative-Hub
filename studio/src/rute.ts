import { useEffect, useState } from "react";

/** Rute hash sederhana: #/video/<id>/naskah → ["video", "<id>", "naskah"]. */
const bagian = () =>
  window.location.hash
    .replace(/^#\/?/, "")
    .split("?")[0]
    .split("/")
    .filter(Boolean)
    .map(decodeURIComponent);

export const parameter = () => new URLSearchParams(window.location.hash.split("?")[1] ?? "");

export const useRute = () => {
  const [r, setR] = useState(bagian);
  useEffect(() => {
    const ubah = () => {
      setR(bagian());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", ubah);
    return () => window.removeEventListener("hashchange", ubah);
  }, []);
  return r;
};

export const pergi = (ke: string) => {
  window.location.hash = ke;
};

export const TAHAP = ["ide", "naskah", "storyboard", "suara", "render"] as const;
export type Tahap = (typeof TAHAP)[number];
export const hrefTahap = (video: string, tahap: Tahap) => `#/video/${encodeURIComponent(video)}/${tahap}`;
