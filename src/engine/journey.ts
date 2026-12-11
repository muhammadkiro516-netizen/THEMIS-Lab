import { STATIONS } from "@/engine/stations";

/**
 * Mesin fase perjalanan antarstasiun (fungsi murni).
 *
 *   DEPARTING  pintu tertutup di A → +8 dtk. Kamera mengukur; di akhir fase
 *              diambil SNAPSHOT kepadatan.
 *   RUNNING    sampai 30 dtk sebelum tiba di B. Saran petugas aktif; layar
 *              peron B menampilkan snapshot.
 *   APPROACH   30 dtk sebelum tiba → kereta berhenti. ZONA DIAM.
 *   DWELL      pintu terbuka → pintu tertutup. ZONA DIAM; LED dibekukan.
 *
 * Waktu tempuh antarstasiun: run = clamp(60 + Δkm × 75, 90, 240) dtk.
 * Rata-rata KAI Commuter Bogor–Jakarta Kota ±85 menit untuk 24 stasiun
 * ≈ 3,7 menit per antarstasiun termasuk berhenti; rumus ini menghasilkan
 * rentang yang sama (1,5–4 menit berjalan + 40–60 dtk berhenti).
 */
export type JourneyPhase = "DEPARTING" | "RUNNING" | "APPROACH" | "DWELL";
export type JourneyEvent = "doors-closed" | "snapshot" | "approach" | "arrived" | "doors-open";

export interface JourneyState {
  fromIndex: number;
  toIndex: number;
  phase: JourneyPhase;
  phaseElapsed: number;
  /** Detik simulasi sampai kereta berhenti di stasiun tujuan (0 saat DWELL). */
  timeToArrival: number;
  /** Lama perjalanan antarstasiun ini (dari pintu tertutup sampai tiba). */
  segmentRun: number;
  snapshotAt: number | null;
  snapshotStation: string | null;
  /** Arah: +1 menuju Bogor (indeks naik), −1 menuju Jakarta Kota. */
  direction: 1 | -1;
  /** Jam simulasi (detik) sejak mulai. */
  clock: number;
  /** Lama berhenti di stasiun saat ini (diisi saat tiba). */
  dwellTarget: number;
  /** Penghitung kedatangan (untuk variasi waktu berhenti yang deterministik). */
  stops: number;
}

export const DEPART_SEC = 8;
export const APPROACH_SEC = 30;
export const DWELL_BASE = 40;
export const DWELL_BIG = 60;
/** Stasiun besar/transit: waktu berhenti dasar lebih lama. */
export const BIG_STATIONS = new Set(["jakk", "mri", "boo"]);

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function runTime(fromIndex: number, toIndex: number): number {
  const a = STATIONS[fromIndex];
  const b = STATIONS[toIndex];
  if (!a || !b) return 90;
  const dkm = Math.abs(b.distanceKm - a.distanceKm);
  return clamp(60 + dkm * 75, 90, 240);
}

export function dwellBase(index: number): number {
  const st = STATIONS[index];
  return st && BIG_STATIONS.has(st.id) ? DWELL_BIG : DWELL_BASE;
}

/** Variasi kecil (±1,5 dtk) yang deterministik per kedatangan. */
export function dwellJitter(stops: number, index: number): number {
  const x = Math.sin(stops * 12.9898 + index * 78.233) * 43758.5453;
  return ((x - Math.floor(x)) * 2 - 1) * 1.5;
}

export function nextIndex(index: number, direction: 1 | -1): { index: number; direction: 1 | -1 } {
  let dir = direction;
  let n = index + dir;
  if (n < 0 || n >= STATIONS.length) {
    dir = (dir * -1) as 1 | -1;
    n = index + dir;
  }
  return { index: n, direction: dir };
}

/** Keadaan awal: kereta baru berangkat dari `fromIndex` (atau di tengah jalan bila `elapsed` > 0). */
export function initialJourney(fromIndex = 7, direction: 1 | -1 = 1, elapsed = 0): JourneyState {
  const nx = nextIndex(fromIndex, direction);
  const run = runTime(fromIndex, nx.index);
  let s: JourneyState = {
    fromIndex,
    toIndex: nx.index,
    phase: "DEPARTING",
    phaseElapsed: 0,
    timeToArrival: run,
    segmentRun: run,
    snapshotAt: null,
    snapshotStation: null,
    direction: nx.direction,
    clock: 0,
    dwellTarget: dwellBase(nx.index),
    stops: 0,
  };
  if (elapsed > 0) s = advance(s, elapsed, 1).state;
  return s;
}

/**
 * Majukan mesin `dtSec` detik nyata × `speed`. Bisa melewati beberapa fase
 * dalam satu panggilan; semua event dikembalikan berurutan.
 */
export function advance(
  s: JourneyState,
  dtSec: number,
  speed: number,
): { state: JourneyState; events: JourneyEvent[] } {
  let left = Math.max(0, dtSec * speed);
  const st: JourneyState = { ...s };
  const events: JourneyEvent[] = [];
  let guard = 0;
  while (left > 1e-9 && guard++ < 64) {
    if (st.phase === "DWELL") {
      const rem = st.dwellTarget - st.phaseElapsed;
      const step = Math.min(left, rem);
      st.phaseElapsed += step;
      st.clock += step;
      left -= step;
      if (st.phaseElapsed >= st.dwellTarget - 1e-9) {
        // pintu tertutup → antarstasiun berikutnya
        const nx = nextIndex(st.toIndex, st.direction);
        st.fromIndex = st.toIndex;
        st.toIndex = nx.index;
        st.direction = nx.direction;
        st.segmentRun = runTime(st.fromIndex, st.toIndex);
        st.timeToArrival = st.segmentRun;
        st.phase = "DEPARTING";
        st.phaseElapsed = 0;
        events.push("doors-closed");
      }
      continue;
    }
    // fase berjalan: DEPARTING / RUNNING / APPROACH
    let boundary: number;
    if (st.phase === "DEPARTING") boundary = Math.min(DEPART_SEC - st.phaseElapsed, st.timeToArrival);
    else if (st.phase === "RUNNING") boundary = st.timeToArrival - APPROACH_SEC;
    else boundary = st.timeToArrival;
    boundary = Math.max(0, boundary);
    const step = Math.min(left, boundary);
    st.phaseElapsed += step;
    st.timeToArrival -= step;
    st.clock += step;
    left -= step;
    if (step < boundary - 1e-9) break;
    if (st.phase === "DEPARTING") {
      st.phase = st.timeToArrival > APPROACH_SEC ? "RUNNING" : "APPROACH";
      st.phaseElapsed = 0;
      st.snapshotAt = st.clock;
      st.snapshotStation = STATIONS[st.fromIndex]?.name ?? null;
      events.push("snapshot");
      if (st.phase === "APPROACH") events.push("approach");
    } else if (st.phase === "RUNNING") {
      st.phase = "APPROACH";
      st.phaseElapsed = 0;
      events.push("approach");
    } else {
      st.phase = "DWELL";
      st.phaseElapsed = 0;
      st.timeToArrival = 0;
      st.stops += 1;
      st.dwellTarget = dwellBase(st.toIndex) + dwellJitter(st.stops, st.toIndex);
      events.push("arrived", "doors-open");
    }
  }
  return { state: st, events };
}

/** Saran petugas hanya boleh saat kereta berjalan dan masih > 30 dtk dari stasiun. */
export function adviceAllowed(s: JourneyState): boolean {
  return s.phase === "RUNNING" && s.timeToArrival > APPROACH_SEC;
}

/** Zona diam: mendekati stasiun atau pintu terbuka. */
export function isQuiet(s: JourneyState): boolean {
  return s.phase === "APPROACH" || s.phase === "DWELL";
}

/** Data kepadatan dianggap "perkiraan" setelah melewati satu antarstasiun. */
export function isStale(snapshotAt: number, now: number, segmentRun: number): boolean {
  return now - snapshotAt > segmentRun;
}

/** Detik simulasi sampai saran aktif lagi (0 bila sudah aktif). */
export function adviceResumesIn(s: JourneyState): number {
  switch (s.phase) {
    case "RUNNING":
      return 0;
    case "DEPARTING":
      return Math.max(0, DEPART_SEC - s.phaseElapsed);
    case "APPROACH":
      return s.timeToArrival + dwellBase(s.toIndex) + DEPART_SEC;
    case "DWELL":
      return Math.max(0, s.dwellTarget - s.phaseElapsed) + DEPART_SEC;
  }
}

/** Kemajuan antarstasiun 0..1 (0 = baru berangkat dari A, 1 = tiba di B). */
export function segmentProgress(s: JourneyState): number {
  if (s.phase === "DWELL") return 1;
  return clamp(1 - s.timeToArrival / s.segmentRun, 0, 1);
}

export const PHASE_LABEL: Record<JourneyPhase, string> = {
  DEPARTING: "Mengukur",
  RUNNING: "Saran aktif",
  APPROACH: "Mendekati stasiun · diam",
  DWELL: "Pintu terbuka · diam",
};
