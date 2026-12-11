import { useEffect } from "react";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import {
  adviceAllowed,
  adviceResumesIn,
  advance,
  dwellBase,
  initialJourney,
  isStale,
  type JourneyEvent,
  type JourneyPhase,
  type JourneyState,
} from "@/engine/journey";
import { STATIONS, stationAt } from "@/engine/stations";
import { cueFor, type CarCue } from "@/engine/platformCue";
import { useThemisStore } from "@/store/useThemisStore";
import { isShotMode } from "@/lib/shot";

export type Speed = 1 | 6 | 20;

/** Kepadatan yang diukur kamera saat pintu tertutup (+8 dtk). Dipakai Isyarat Peron & saran. */
export interface DensitySnapshot {
  ratios: number[];
  confidence: number[];
  saturated: boolean[];
  /** Jam simulasi (detik) saat diambil. */
  at: number;
  /** Jam dinding saat diambil (untuk ditampilkan). */
  wallAt: number;
  station: string;
  fromIndex: number;
  toIndex: number;
}

export interface DwellRecord {
  station: string;
  stationId: string;
  dwell: number;
  baseline: number;
  /** Indeks waktu naik dari model peron (spec 01 §4), bila ada. */
  boardIndex: number | null;
  at: number;
}

interface JourneyStore {
  j: JourneyState;
  speed: Speed;
  snapshot: DensitySnapshot | null;
  /** Snapshot sebelumnya (untuk stasiun yang baru dilewati). */
  dwellLog: DwellRecord[];
  cueDisabled: Record<string, boolean>;
  /** Sakelar debug: tambah waktu berhenti agar pengaman terpicu. */
  safetyTest: boolean;
  /** Nomor urut antarstasiun (berganti tiap pintu tertutup) — kunci pengumuman. */
  segmentNo: number;
  setSpeed: (s: Speed) => void;
  tick: (dtSec: number) => void;
  nextStation: () => void;
  setSafetyTest: (on: boolean) => void;
  /** Untuk skrip screenshot/uji: lompat ke fase tertentu. */
  jumpTo: (phase: JourneyPhase) => void;
}

const SPEED_KEY = "themis-speed";

function loadSpeed(): Speed {
  try {
    const v = Number(localStorage.getItem(SPEED_KEY));
    if (v === 1 || v === 6 || v === 20) return v;
  } catch {
    /* localStorage tidak tersedia */
  }
  return 6;
}

/** Ambil snapshot dari okupansi dasbor saat ini (termasuk override Lab Kamera). */
export function takeSnapshot(j: JourneyState): DensitySnapshot {
  const ts = useThemisStore.getState();
  const ratios = ts.cars.map((c) => c.occupancyRatio);
  const confidence = ts.cars.map((c) => ts.confidence[c.carId] ?? 0.92);
  const saturated = ts.cars.map((c) => ts.saturated[c.carId] ?? false);
  return {
    ratios,
    confidence,
    saturated,
    at: j.clock,
    wallAt: Date.now(),
    station: STATIONS[j.fromIndex]?.name ?? "",
    fromIndex: j.fromIndex,
    toIndex: j.toIndex,
  };
}

const START = initialJourney(7, 1, 20);

export const useJourney = create<JourneyStore>((set, get) => ({
  j: START,
  speed: isShotMode() ? 6 : loadSpeed(),
  snapshot: null,
  dwellLog: [],
  cueDisabled: {},
  safetyTest: false,
  segmentNo: 1,

  setSpeed: (speed) => {
    try {
      localStorage.setItem(SPEED_KEY, String(speed));
    } catch {
      /* abaikan */
    }
    set({ speed });
  },

  setSafetyTest: (safetyTest) => set({ safetyTest }),

  tick: (dtSec) => {
    const st = get();
    const { state, events } = advance(st.j, dtSec, st.speed);
    let next: JourneyState = state;
    const patch: Partial<JourneyStore> = {};
    for (const ev of events) handleEvent(ev, next, st, patch);
    if (st.safetyTest && events.includes("doors-open")) {
      next = { ...next, dwellTarget: next.dwellTarget + 6 };
    }
    set({ j: next, ...patch });
  },

  nextStation: () => {
    // Lompat ke DEPARTING di stasiun berikutnya (tombol "Berikutnya").
    const st = get();
    const from = st.j.toIndex;
    const fresh = initialJourney(from, st.j.direction, 0);
    const j = { ...fresh, clock: st.j.clock, stops: st.j.stops };
    useThemisStore.setState({ stationIndex: from });
    set({ j, segmentNo: st.segmentNo + 1 });
  },

  jumpTo: (phase) => {
    const st = get();
    const j = { ...st.j };
    if (phase === "RUNNING") {
      j.phase = "RUNNING";
      j.timeToArrival = Math.max(j.segmentRun * 0.6, 70);
      j.phaseElapsed = 10;
    } else if (phase === "APPROACH") {
      j.phase = "APPROACH";
      j.timeToArrival = 24;
      j.phaseElapsed = 6;
    } else if (phase === "DWELL") {
      j.phase = "DWELL";
      j.timeToArrival = 0;
      j.phaseElapsed = 4;
      j.dwellTarget = dwellBase(j.toIndex);
    } else {
      j.phase = "DEPARTING";
      j.phaseElapsed = 0;
      j.timeToArrival = j.segmentRun;
    }
    set({ j });
  },
}));

function handleEvent(ev: JourneyEvent, j: JourneyState, st: JourneyStore, patch: Partial<JourneyStore>) {
  switch (ev) {
    case "snapshot":
      patch.snapshot = takeSnapshot(j);
      break;
    case "approach":
      // Zona diam: buang pengumuman yang tertunda, hentikan suara yang sedang diputar.
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
      break;
    case "arrived":
      useThemisStore.setState({ stationIndex: j.toIndex });
      break;
    case "doors-closed": {
      const stIdx = j.fromIndex; // stasiun yang baru ditinggalkan
      const station = stationAt(stIdx);
      const prevLog = patch.dwellLog ?? st.dwellLog;
      const rec: DwellRecord = {
        station: station.name,
        stationId: station.id,
        dwell: st.j.dwellTarget,
        baseline: dwellBase(stIdx),
        boardIndex: null,
        at: j.clock,
      };
      const dwellLog = [rec, ...prevLog].slice(0, 40);
      patch.dwellLog = dwellLog;
      // Pengaman: rata-rata 5 waktu berhenti terakhir > baseline + 5% → matikan info gerbong sementara.
      const last5 = dwellLog.filter((d) => d.stationId === station.id).slice(0, 5);
      const avg = last5.reduce((a, d) => a + d.dwell, 0) / Math.max(1, last5.length);
      const disabled = { ...(patch.cueDisabled ?? st.cueDisabled) };
      disabled[station.id] = avg > rec.baseline * 1.05;
      patch.cueDisabled = disabled;
      patch.segmentNo = (patch.segmentNo ?? st.segmentNo) + 1;
      break;
    }
    default:
      break;
  }
}

// Snapshot awal (kereta sudah berjalan saat aplikasi dibuka).
useJourney.setState({ snapshot: takeSnapshot(START) });

/**
 * Penggerak mesin fase: satu requestAnimationFrame ringan, store diperbarui
 * 4×/dtk (cukup untuk hitung mundur), berhenti saat tab tidak terlihat.
 */
export function useJourneyDriver(paused = false) {
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (document.hidden) return;
      acc += dt;
      if (acc >= 0.25) {
        useJourney.getState().tick(acc);
        acc = 0;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paused]);
}

export interface AdviceGate {
  allowed: boolean;
  phase: JourneyPhase;
  /** "Saran ditahan · kereta mendekati Tebet" dst. */
  holdText: string;
  /** Detik simulasi sampai saran aktif lagi. */
  resumeIn: number;
  toName: string;
  fromName: string;
}

export function gateOf(j: JourneyState): AdviceGate {
  const allowed = adviceAllowed(j);
  const toName = stationAt(j.toIndex).name;
  const fromName = stationAt(j.fromIndex).name;
  const holdText =
    j.phase === "DWELL"
      ? `Saran ditahan · pintu terbuka di ${toName}`
      : j.phase === "APPROACH"
        ? `Saran ditahan · kereta mendekati ${toName}`
        : j.phase === "DEPARTING"
          ? `Kamera mengukur · saran aktif sebentar lagi`
          : "";
  return { allowed, phase: j.phase, holdText, resumeIn: adviceResumesIn(j), toName, fromName };
}

/** Gerbang saran: dipakai panel saran, suara, toast, dan tombol Jalankan saran. */
export function useAdviceGate(): AdviceGate {
  return useJourney(
    useShallow((s) => {
      const g = gateOf(s.j);
      return { ...g, resumeIn: Math.ceil(g.resumeIn) };
    }),
  );
}

/** Cue per gerbong dari snapshot (bukan angka yang bergoyang tiap tick). */
export function cuesFromSnapshot(snap: DensitySnapshot | null, now: number, segmentRun: number): CarCue[] {
  if (!snap) return [];
  const stale = isStale(snap.at, now, segmentRun);
  return snap.ratios.map((r, i) =>
    cueFor(r, snap.confidence[i], { carId: i + 1, saturated: snap.saturated[i], stale }),
  );
}

export function useSnapshotCues(): CarCue[] {
  const snap = useJourney((s) => s.snapshot);
  const segmentRun = useJourney((s) => s.j.segmentRun);
  const staleNow = useJourney((s) => (s.snapshot ? isStale(s.snapshot.at, s.j.clock, s.j.segmentRun) : false));
  // `staleNow` ikut sebagai dependensi agar label "perkiraan" muncul tepat waktu.
  void staleNow;
  return cuesFromSnapshot(snap, snap ? snap.at + (staleNow ? segmentRun + 1 : 0) : 0, segmentRun);
}
