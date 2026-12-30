import { useEffect, useState } from "react";
import { pub } from "@/lib/base";

/** Kereta di semua lintas KRL, dari mesin yang sama dengan aplikasi dan Pusat Operasi (public/app/feed.js). */
export interface LiveTrain {
  id: string; no: string; dir: 0 | 1; n: number; to: string; k: number; here: number; next: number;
  stop: boolean; prog: number; eta: number; late: number; live: boolean;
}
export interface Arrival extends LiveTrain { at: number; k1: number; T: (number | null)[] }
export interface Line { key: string; name: string; color: string; stops: number[]; last: number; order: [number[], number[]] }
interface Feed {
  LINES: Record<string, Line>;
  STN: { i: number; name: string }[];
  trains(t: number, line?: Line): LiveTrain[];
  next(st: number, dir: 0 | 1, t: number, count?: number, line?: Line): Arrival[];
}
declare const FEED: Feed;

let loading: Promise<void> | null = null;
const script = (src: string) =>
  new Promise<void>((ok, no) => {
    const s = document.createElement("script");
    s.src = pub(src);
    s.onload = () => ok();
    s.onerror = () => no(new Error(src));
    document.head.append(s);
  });

export function useFeed(): Feed | null {
  const [f, setF] = useState<Feed | null>(null);
  useEffect(() => {
    loading ??= script("app/jadwal.js").then(() => script("app/feed.js"));
    let on = true;
    loading.then(() => on && setF(() => FEED)).catch(() => {});
    return () => void (on = false);
  }, []);
  return f;
}

/** Detak satu detik. */
export function useNow(): number {
  const [t, setT] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const id = window.setInterval(() => setT(Date.now() / 1000), 1000);
    return () => window.clearInterval(id);
  }, []);
  return t;
}

/** Kabar perjalanan, isinya sama dengan TripUpdate pada GTFS-Realtime. Kedaluwarsa sendiri. */
export function sendLive(up: Record<string, { delay: number; n?: number }> | null) {
  try {
    if (up) localStorage.setItem("themis.live", JSON.stringify({ src: "simulasi", until: Date.now() + 120_000, up }));
    else localStorage.removeItem("themis.live");
  } catch {
    /* penyimpanan ditolak: halaman tetap memakai jadwal */
  }
}
export const wib = (t: number, sec = false) =>
  new Date((t + 25200) * 1000).toISOString().slice(11, sec ? 19 : 16).replaceAll(":", ".");
