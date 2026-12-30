import { useThemisStore } from "@/store/useThemisStore";
import { recommendable } from "@/engine/platformCue";
import { useEffect } from "react";
import { create } from "zustand";
import { platformScript, type PlatformScript } from "@/engine/announcement";
import { adviceAllowed, type JourneyState } from "@/engine/journey";
import { STATIONS } from "@/engine/stations";
import { useJourney, cuesFromSnapshot } from "@/store/useJourney";

/**
 * Mode pengumuman suara (spec 10).
 *   petugas  (bawaan) — web TIDAK bersuara sendiri. Naskah siap baca; petugas
 *            membacakannya lewat PA/HT, atau menekan "Putar suara".
 *   otomatis — web langsung membacakan begitu saran baru muncul.
 * Keduanya tunduk pada gerbang `adviceAllowed` (zona diam = tanpa suara).
 */
export type VoiceMode = "petugas" | "otomatis";
export type VoiceLang = "id" | "en" | "id+en";

export interface AnnounceLog {
  at: number;
  segmentNo: number;
  text: string;
  by: "Otomatis" | "Disetujui petugas" | "Dilewati petugas";
}

interface VoiceStore {
  mode: VoiceMode;
  lang: VoiceLang;
  /** antarstasiun terakhir yang sudah diumumkan / dilewati (maks 1 per antarstasiun). */
  doneSegment: number;
  log: AnnounceLog[];
  setMode: (m: VoiceMode) => void;
  setLang: (l: VoiceLang) => void;
  markDone: (segmentNo: number, text: string, by: AnnounceLog["by"]) => void;
}

const KEY = "themis-voice";

function load(): { mode: VoiceMode; lang: VoiceLang } {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return {
      mode: raw.mode === "otomatis" ? "otomatis" : "petugas",
      lang: raw.lang === "en" || raw.lang === "id+en" ? raw.lang : "id",
    };
  } catch {
    return { mode: "petugas", lang: "id" };
  }
}

function save(mode: VoiceMode, lang: VoiceLang) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ mode, lang }));
  } catch {
    /* abaikan */
  }
}

export const useVoice = create<VoiceStore>((set, get) => ({
  ...load(),
  doneSegment: 0,
  log: [],
  setMode: (mode) => {
    save(mode, get().lang);
    set({ mode });
  },
  setLang: (lang) => {
    save(get().mode, lang);
    set({ lang });
  },
  markDone: (segmentNo, text, by) =>
    set({ doneSegment: segmentNo, log: [{ at: Date.now(), segmentNo, text, by }, ...get().log].slice(0, 30) }),
}));

/** Tujuan akhir kereta menurut arah. */
export function destinationOf(j: JourneyState): string {
  return j.direction > 0 ? STATIONS[STATIONS.length - 1].name : STATIONS[0].name;
}

/** Naskah untuk antarstasiun saat ini (dari snapshot ukur). */
export function currentScript(): PlatformScript | null {
  const { j, snapshot } = useJourney.getState();
  if (!snapshot) return null;
  const cues = cuesFromSnapshot(snapshot, snapshot.at, j.segmentRun);
  const lega = cues
    // recommendable: tanpa gerbong terkunci dan tanpa posisi "akses penuh".
    .filter((c) => c.level === 1 && recommendable(c))
    .sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0))
    .map((c) => c.carId);
  return platformScript(destinationOf(j), Math.max(1, Math.ceil(j.timeToArrival / 60)), lega, useThemisStore.getState().redistribution?.toCarId);
}

export function hasVoice(prefix: string): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  return window.speechSynthesis.getVoices().some((v) => v.lang?.toLowerCase().startsWith(prefix));
}

/**
 * Bacakan naskah. Tidak menimpa pengumuman yang sedang diputar, dan tidak
 * bersuara di zona diam. Mengembalikan true bila benar-benar diputar.
 */
export function speakScript(script: PlatformScript, lang: VoiceLang): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  if (!adviceAllowed(useJourney.getState().j)) return false;
  const synth = window.speechSynthesis;
  if (synth.speaking) return false;
  const voices = synth.getVoices();
  const pick = (p: string) => voices.find((v) => v.lang?.toLowerCase().startsWith(p)) ?? null;
  const make = (text: string, l: "id" | "en") => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = l === "id" ? "id-ID" : "en-US";
    u.rate = 0.95;
    const v = pick(l);
    if (v) u.voice = v;
    return u;
  };
  const parts: SpeechSynthesisUtterance[] = [];
  if (lang !== "en") parts.push(make(script.id, "id"));
  if (lang !== "id") parts.push(make(script.en, "en"));
  for (let i = 0; i < parts.length - 1; i++) {
    const nxt = parts[i + 1];
    parts[i].onend = () => {
      // jangan lanjut bila kereta sudah masuk zona diam
      if (adviceAllowed(useJourney.getState().j)) synth.speak(nxt);
    };
  }
  playChime();
  window.setTimeout(() => synth.speak(parts[0]), 700);
  return true;
}

/** Satu pemeriksaan mode Otomatis. Mode Petugas TIDAK PERNAH bersuara di sini. */
export function maybeAutoAnnounce(j: JourneyState, segmentNo: number): boolean {
  const v = useVoice.getState();
  if (v.mode !== "otomatis") return false;
  if (!adviceAllowed(j)) return false;
  if (v.doneSegment === segmentNo) return false; // maks 1 per kereta per antarstasiun
  const script = currentScript();
  if (!script) return false;
  if (!speakScript(script, v.lang)) return false;
  v.markDone(segmentNo, script.id, "Otomatis");
  return true;
}

/** Mode Otomatis: bacakan sekali per antarstasiun saat saran aktif. */
export function useAutoAnnouncer() {
  useEffect(() => useJourney.subscribe((s) => void maybeAutoAnnounce(s.j, s.segmentNo)), []);
}

/** Chime dua nada menjelang pengumuman — meniru pengeras suara KRL. */
export function playChime() {
  if (typeof window === "undefined") return;
  const AC =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  try {
    const ctx = new AC();
    const now = ctx.currentTime;
    [587.33, 440].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = now + i * 0.42;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.55);
    });
    setTimeout(() => ctx.close(), 1600);
  } catch {
    /* AudioContext diblokir — abaikan. */
  }
}
