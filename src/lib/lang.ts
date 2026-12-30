import { useSyncExternalStore } from "react";

/** Bahasa situs. Kunci yang sama dipakai Pusat Operasi dan bagian "Satu sistem". */
export type Lang = "id" | "en";
const KEY = "themis.lang";
const listeners = new Set<() => void>();

function first(): Lang {
  try {
    const q = new URLSearchParams(location.search).get("lang") ?? new URLSearchParams(location.hash.split("?")[1] ?? "").get("lang");
    if (q === "id" || q === "en") return q;
    const s = localStorage.getItem(KEY);
    if (s === "id" || s === "en") return s;
  } catch {
    /* penyimpanan ditolak */
  }
  return (globalThis.navigator?.language ?? "en").toLowerCase().startsWith("id") ? "id" : "en";
}
let lang: Lang = first();
if (typeof document !== "undefined") document.documentElement.lang = lang;

export const getLang = () => lang;
export function setLang(l: Lang) {
  lang = l;
  document.documentElement.lang = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* berlaku untuk kunjungan ini saja */
  }
  listeners.forEach((f) => f());
}
export function onLang(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}
export const useLang = () => useSyncExternalStore(onLang, getLang);
/** Untuk komponen baru: tulis dua bahasa di tempatnya. */
export const tt = (id: string, en: string) => (lang === "en" ? en : id);
