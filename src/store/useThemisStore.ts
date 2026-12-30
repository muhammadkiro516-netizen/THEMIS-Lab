import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { SIMULATION_JITTER, SIMULATION_TICK_MS, TRAIN_ID, FORMATION } from "@/lib/constants";
import { SCENARIOS, DEFAULT_SCENARIO, jitter } from "@/engine/scenarios";
import { buildCars, averageOccupancy, countByDensity, totalPassengers } from "@/engine/simulation";
import { buildRecommendation } from "@/engine/recommendation";
import { analyzeFleet } from "@/engine/redistribution";
import { evaluateDoor } from "@/engine/door";
import { generateAnnouncement } from "@/engine/announcement";
import { generateWarnings } from "@/engine/warning";
import { computeCales } from "@/engine/cales";
import { stationAt, DEFAULT_STATION_INDEX } from "@/engine/stations";
import { isDemoMode, isShotMode, seeded } from "@/lib/shot";
import type {
  Announcement,
  CalesMetrics,
  CarOccupancy,
  DoorState,
  Recommendation,
  RedistributionResult,
  ScenarioName,
  TimelineEvent,
  Warning,
} from "@/types";

export interface HistoryPoint {
  t: string;
  avg: number;
  red: number;
  yellow: number;
  green: number;
  cars: number[];
}

/** Permintaan arah kamera 3D. `nonce` memastikan permintaan sama tetap dieksekusi. */
export type CameraFocus =
  | { kind: "default" }
  | { kind: "sweep" }
  | { kind: "shot"; pos: [number, number, number]; target: [number, number, number]; dur?: number }
  | { kind: "car"; carId: number }
  | { kind: "pair"; from: number; to: number }
  | { kind: "peron" };

export type PanelTab = "status" | "reko" | "detail" | "bantuan" | "sistem";

interface ThemisState {
  scenario: ScenarioName;
  cars: CarOccupancy[];
  warnings: Warning[];
  recommendation: Recommendation | null;
  redistribution: RedistributionResult | null;
  doorStates: Record<number, DoorState>;
  announcement: Announcement | null;
  cales: Record<number, CalesMetrics>;
  calesHistory: Record<number, number[]>;
  history: HistoryPoint[];
  eventLog: TimelineEvent[];
  selectedCarId: number | null;
  hoveredCarId: number | null;
  isLive: boolean;
  tick: number;
  tickMs: number;
  stationIndex: number;
  viewMode: "2d" | "3d";
  cameraFocus: CameraFocus & { nonce: number };
  panelTab: PanelTab;
  tourStep: number | null;
  /** Okupansi yang ditimpa hasil kamera di Lab Kamera (carId → rasio). */
  overrides: Record<number, number>;
  /** Keyakinan kamera per gerbong (dari Lab Kamera; bawaan simulasi 0,92). */
  confidence: Record<number, number>;
  /** Kamera jenuh / pengaman saturasi per gerbong (ditampilkan "Tidak pasti · tidak disarankan"). */
  saturated: Record<number, boolean>;

  setScenario: (s: ScenarioName) => void;
  selectCar: (carId: number | null) => void;
  hoverCar: (carId: number | null) => void;
  toggleLive: () => void;
  step: () => void;
  /** Hitung ulang saran dari keadaan sekarang (mis. setelah posisi "akses penuh" berubah). */
  refreshAdvice: () => void;
  nextStation: () => void;
  setViewMode: (m: "2d" | "3d") => void;
  focusCamera: (f: CameraFocus) => void;
  focusRecommendation: () => void;
  setPanelTab: (t: PanelTab) => void;
  setTourStep: (n: number | null) => void;
  setOverride: (carId: number, ratio: number | null) => void;
  setCameraMeta: (carId: number, confidence: number | null, saturated?: boolean) => void;
  clearOverrides: () => void;
  /** Ganti isi 10 gerbong langsung (halaman uji). */
  loadRatios: (ratios: number[]) => void;
  /** Isi seluruh rangkaian langsung (dipakai Peron Hidup); saran antar gerbong didiamkan. */
  setFleet: (ratios: number[]) => void;
}

const initialCars = buildCars(SCENARIOS[DEFAULT_SCENARIO].cars);

const VIEW_KEY = "themis-view";
/** Petugas memakai 2D (paling cepat dibaca) → bawaan "2d". 3D = alat rekayasa. */
function loadView(): "2d" | "3d" {
  if (isDemoMode()) return "2d";
  try {
    const v = localStorage.getItem(VIEW_KEY);
    if (v === "3d" || v === "2d") return v;
  } catch {
    /* abaikan */
  }
  return "2d";
}

// Mode screenshot: jitter memakai seed tetap agar hasil sama tiap kali.
const rng = isShotMode() ? seeded(37) : Math.random;

function initialLog(): TimelineEvent[] {
  return [
    {
      id: "boot-1",
      timestamp: new Date().toISOString(),
      type: "SYSTEM",
      message: `Digital twin ${TRAIN_ID} (${FORMATION}) siap — mode simulasi dummy.`,
      severity: "success",
    },
  ];
}

export const useThemisStore = create<ThemisState>((set, get) => ({
  scenario: DEFAULT_SCENARIO,
  cars: initialCars,
  warnings: generateWarnings(initialCars, TRAIN_ID),
  recommendation: buildRecommendation(initialCars),
  redistribution: analyzeFleet(initialCars),
  doorStates: buildDoorStates(initialCars, analyzeFleet(initialCars)),
  announcement: generateAnnouncement(analyzeFleet(initialCars)),
  cales: buildCales(initialCars, {}, {}),
  calesHistory: {},
  history: seedHistory(SCENARIOS[DEFAULT_SCENARIO].cars),
  eventLog: initialLog(),
  selectedCarId: null,
  hoveredCarId: null,
  isLive: true,
  tick: 0,
  tickMs: SIMULATION_TICK_MS,
  stationIndex: DEFAULT_STATION_INDEX,
  viewMode: loadView(),
  cameraFocus: { kind: "sweep", nonce: 0 },
  panelTab: "reko",
  tourStep: null,
  overrides: {},
  confidence: {},
  saturated: {},

  setScenario: (scenario) => {
    const def = SCENARIOS[scenario];
    const cars = buildCars(def.cars);
    const redistribution = analyzeFleet(cars);
    const event: TimelineEvent = {
      id: `scn-${Date.now()}`,
      timestamp: new Date().toISOString(),
      type: "SCENARIO",
      message: `Skenario "${def.label}" — ${def.tagline}. ${def.description}`,
      severity: def.level === "RED" ? "warning" : "info",
    };
    set({
      scenario,
      overrides: {},
      confidence: {},
      saturated: {},
      cars,
      warnings: generateWarnings(cars, TRAIN_ID),
      recommendation: buildRecommendation(cars),
      redistribution,
      doorStates: buildDoorStates(cars, redistribution),
      announcement: generateAnnouncement(redistribution),
      cales: buildCales(cars, get().calesHistory, {}),
      calesHistory: {},
      history: seedHistory(def.cars),
      tick: 0,
      eventLog: [event, ...get().eventLog].slice(0, 40),
      selectedCarId: null,
      panelTab: "reko",
      // Setelah ganti kondisi, kamera langsung membingkai inti cerita:
      // pasangan gerbong sumber → tujuan (atau tampilan penuh bila seimbang).
      cameraFocus: redistribution
        ? { kind: "pair", from: redistribution.fromCarId, to: redistribution.toCarId, nonce: Date.now() }
        : { kind: "default", nonce: Date.now() },
    });
  },

  selectCar: (selectedCarId) =>
    set(
      selectedCarId == null
        ? { selectedCarId, panelTab: get().panelTab === "detail" ? "reko" : get().panelTab }
        : {
            selectedCarId,
            panelTab: "detail",
            cameraFocus: { kind: "car", carId: selectedCarId, nonce: Date.now() },
          },
    ),
  focusCamera: (f) => set({ cameraFocus: { ...f, nonce: Date.now() } }),
  focusRecommendation: () => {
    const r = get().redistribution;
    set({
      cameraFocus: r
        ? { kind: "pair", from: r.fromCarId, to: r.toCarId, nonce: Date.now() }
        : { kind: "default", nonce: Date.now() },
    });
  },
  setPanelTab: (panelTab) => set({ panelTab }),
  setTourStep: (tourStep) => set({ tourStep }),
  setOverride: (carId, ratio) => {
    const overrides = { ...get().overrides };
    if (ratio == null) delete overrides[carId];
    else overrides[carId] = ratio;
    // Hitung ulang turunan (saran, peringatan, pengumuman) tanpa memajukan waktu.
    const cars = buildCars(get().cars.map((c) => overrides[c.carId] ?? c.occupancyRatio));
    const redistribution = analyzeFleet(cars);
    set({
      overrides,
      cars,
      warnings: generateWarnings(cars, TRAIN_ID),
      recommendation: buildRecommendation(cars),
      redistribution,
      announcement: generateAnnouncement(redistribution, get().saturated),
      doorStates: buildDoorStates(cars, redistribution),
    });
  },
  setCameraMeta: (carId, conf, sat = false) => {
    const confidence = { ...get().confidence };
    const saturated = { ...get().saturated };
    if (conf == null) {
      delete confidence[carId];
      delete saturated[carId];
    } else {
      if (Math.abs((confidence[carId] ?? -1) - conf) < 0.02 && (saturated[carId] ?? false) === sat) return;
      confidence[carId] = conf;
      saturated[carId] = sat;
    }
    set({ confidence, saturated, announcement: generateAnnouncement(get().redistribution, saturated) });
  },
  clearOverrides: () => {
    if (Object.keys(get().overrides).length === 0 && Object.keys(get().confidence).length === 0) return;
    set({ overrides: {}, confidence: {}, saturated: {} });
  },
  loadRatios: (ratios) => {
    // Tanpa saran: label "Tujuan pindah" akan membocorkan jawaban uji.
    const cars = buildCars(ratios);
    set({
      overrides: {},
      cars,
      selectedCarId: null,
      hoveredCarId: null,
      redistribution: null,
      doorStates: buildDoorStates(cars, null),
    });
  },
  setFleet: (ratios) => {
    const cars = buildCars(ratios);
    set({
      overrides: {},
      cars,
      warnings: generateWarnings(cars, TRAIN_ID),
      recommendation: null,
      redistribution: null,
      announcement: null,
      doorStates: buildDoorStates(cars, null),
      selectedCarId: null,
    });
  },
  hoverCar: (hoveredCarId) => set({ hoveredCarId }),
  toggleLive: () => set({ isLive: !get().isLive }),
  setViewMode: (viewMode) => {
    try {
      localStorage.setItem(VIEW_KEY, viewMode);
    } catch {
      /* abaikan */
    }
    set({ viewMode });
  },

  nextStation: () =>
    set((s) => ({ stationIndex: Math.min(15, s.stationIndex + 1) })),

  refreshAdvice: () => {
    const { cars, saturated } = get();
    const redistribution = analyzeFleet(cars);
    set({
      redistribution,
      recommendation: buildRecommendation(cars),
      doorStates: buildDoorStates(cars, redistribution),
      announcement: generateAnnouncement(redistribution, saturated),
    });
  },
  step: () => {
    const state = get();
    const base = SCENARIOS[state.scenario].cars;
    const tick = state.tick + 1;

    const ratios = state.cars.map((_, i) => {
      const ov = state.overrides[i + 1];
      if (ov != null) return ov;
      // Dua gelombang berbeda fase + jitter → okupansi bergerak natural,
      // tidak monoton, sehingga grafik & indikator terlihat dinamis.
      const drift =
        Math.sin((tick + i * 3) / 5) * 0.02 + Math.sin((tick + i * 7) / 11) * 0.015;
      return jitter(base[i] + drift, SIMULATION_JITTER, rng);
    });

    const cars = buildCars(ratios);
    const warnings = generateWarnings(cars, TRAIN_ID);
    const redistribution = analyzeFleet(cars);
    const recommendation = buildRecommendation(cars);
    const announcement = generateAnnouncement(redistribution, state.saturated);
    const calesHistory = { ...state.calesHistory };
    for (const car of cars) {
      const hist = [...(calesHistory[car.carId] ?? []), car.spatialOccupancyScore];
      calesHistory[car.carId] = hist.slice(-24);
    }
    const cales = buildCales(cars, calesHistory, {});
    const doorStates = buildDoorStates(cars, redistribution);
    const history = [...state.history, toHistoryPoint(cars, Date.now())].slice(-HISTORY_LEN);

    const events: TimelineEvent[] = [];
    const prevRed = countByDensity(state.cars).RED;
    const nowRed = countByDensity(cars).RED;
    if (nowRed > prevRed) {
      events.push({
        id: `evt-red-${tick}`,
        timestamp: cars[0].timestamp,
        type: "WARNING",
        message: `Eskalasi: ${nowRed} gerbong memasuki zona padat (RED).`,
        severity: "warning",
      });
    } else if (nowRed < prevRed) {
      events.push({
        id: `evt-ok-${tick}`,
        timestamp: cars[0].timestamp,
        type: "RECOVERY",
        message: `Redistribusi berdampak — sisa ${nowRed} gerbong padat.`,
        severity: "success",
      });
    }
    if (redistribution && tick % 5 === 0) {
      events.push({
        id: `evt-reco-${tick}`,
        timestamp: cars[0].timestamp,
        type: "RECOMMENDATION",
        message: `Rekomendasi: pindah dari gerbong ${redistribution.fromCarId} ke gerbong ${redistribution.toCarId} (selisih ${Math.round(redistribution.occupancyDiff * 100)}%).`,
        severity: "info",
      });
    }

    set({
      cars,
      warnings,
      redistribution,
      recommendation,
      announcement,
      cales,
      calesHistory,
      doorStates,
      history,
      tick,
      eventLog: [...events.reverse(), ...state.eventLog].slice(0, 40),
    });
  },
}));

function buildDoorStates(
  cars: CarOccupancy[],
  redistribution: RedistributionResult | null,
): Record<number, DoorState> {
  const map: Record<number, DoorState> = {};
  for (const car of cars) {
    map[car.carId] = evaluateDoor(car, redistribution);
  }
  return map;
}

function buildCales(
  cars: CarOccupancy[],
  history: Record<number, number[]>,
  _fleetAvg: Record<number, number>,
): Record<number, CalesMetrics> {
  const avgOccupancy = averageOccupancy(cars);
  const map: Record<number, CalesMetrics> = {};
  for (const car of cars) {
    map[car.carId] = computeCales(car, history[car.carId] ?? [], avgOccupancy);
  }
  return map;
}

const HISTORY_LEN = 30;

function clockLabel(ms: number): string {
  return new Date(ms).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/** Riwayat awal (12 titik, 4 dtk sekali) dari pola skenario, agar grafik tidak kosong saat dibuka. */
function seedHistory(base: number[]): HistoryPoint[] {
  const now = Date.now();
  const n = 12;
  const r = seeded(base.reduce((a, b) => a + Math.round(b * 100), 7));
  return Array.from({ length: n }, (_, k) => {
    const ratios = base.map((b, i) => Math.max(0, Math.min(1, b + Math.sin((k + i * 3) / 5) * 0.02 + (r() * 2 - 1) * 0.02)));
    return toHistoryPoint(buildCars(ratios), now - (n - k) * SIMULATION_TICK_MS);
  });
}

function toHistoryPoint(cars: CarOccupancy[], atMs: number): HistoryPoint {
  const counts = countByDensity(cars);
  return {
    t: clockLabel(atMs),
    avg: averageOccupancy(cars),
    red: counts.RED,
    yellow: counts.YELLOW,
    green: counts.GREEN,
    cars: cars.map((c) => c.occupancyRatio),
  };
}

export function useStation() {
  return useThemisStore((s) => stationAt(s.stationIndex));
}

export function useSelectedCar(): CarOccupancy | null {
  return useThemisStore((s) =>
    s.selectedCarId == null ? null : (s.cars.find((c) => c.carId === s.selectedCarId) ?? null),
  );
}

export function useTrainSummary() {
  return useThemisStore(
    useShallow((s) => {
      const counts = countByDensity(s.cars);
      return {
        avgOccupancy: averageOccupancy(s.cars),
        totalPassengers: totalPassengers(s.cars),
        greenCars: counts.GREEN,
        yellowCars: counts.YELLOW,
        redCars: counts.RED,
        activeWarnings: s.warnings.length,
        camerasOnline: s.cars.length * 4,
      };
    }),
  );
}
