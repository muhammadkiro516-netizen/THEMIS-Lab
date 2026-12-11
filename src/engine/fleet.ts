import { STATIONS, stationAt } from "@/engine/stations";
import {
  advance,
  dwellBase,
  initialJourney,
  isQuiet,
  runTime,
  type JourneyState,
} from "@/engine/journey";
import { rankTargets } from "@/engine/redistribution";
import { isAccessBlocked } from "@/engine/access";
import { passengersToMove } from "@/lib/format";
import { TOTAL_CARS } from "@/lib/constants";

/**
 * Armada simulasi untuk Ruang Kendali (fungsi murni).
 *
 * - Rangkaian (`trainsetId`, SF10-001) = benda fisik; kamera melekat di sini.
 * - Perjalanan (`tripNo`, KA 1157) = jadwal; berganti saat rangkaian berbalik
 *   arah di stasiun akhir (Jakarta Kota / Bogor).
 * - Satu pembaruan kepadatan per rangkaian per stasiun (event snapshot),
 *   bukan tiap detik — seperti sistem nyata (±100 byte per gerbong per stasiun).
 *
 * THEMIS TIDAK PERNAH memberi perintah soal pergerakan kereta (berangkat,
 * tahan, wesel, sinyal). Keputusan perjalanan tetap pada PPKA dan pengendali
 * perjalanan. Semua kartu di sini hanya saran sebaran penumpang.
 */
export const AUTHORITY_TEXT =
  "THEMIS adalah alat bantu informasi. Keputusan perjalanan tetap pada PPKA dan pengendali perjalanan.";

export const FLEET_SIZE = 24;
export const CAMS_PER_CAR = 4;
export const MAX_VISIBLE = 5;
export const MAX_NEW_PER_MIN = 6;
export const DISMISS_STOPS = 3;
/** Ambang pemicu kartu. */
export const TRIGGER_MAX = 0.85;
export const TRIGGER_GAP = 30; // poin persen
export const TRIGGER_MIN_TIME = 60; // dtk sebelum stasiun berikutnya
export const MIN_CONF = 0.5;

export type CamState = "ok" | "low" | "blocked" | "off";

export interface Camera {
  car: number;
  cam: number;
  state: CamState;
}

export interface Trainset {
  id: string;
  tripNo: number;
  j: JourneyState;
  /** Snapshot kepadatan terakhir per gerbong (0..1). */
  ratios: number[];
  /** Keyakinan kamera per gerbong. */
  conf: number[];
  cameras: Camera[];
  /** Jam simulasi kalibrasi ulang terakhir (dtk). */
  calibratedAt: number;
  /** Ada permintaan bantuan prioritas di kereta ini (simulasi). */
  assist: boolean;
  /** Snapshot ke-n (untuk variasi deterministik). */
  snaps: number;
}

export type CardStatus = "open" | "sent" | "dismissed" | "expired" | "closed";

export interface ActionCard {
  id: string;
  trainsetId: string;
  tripNo: number;
  toStation: string;
  fromCar: number;
  fromPct: number;
  toCar: number;
  toPct: number;
  move: number;
  assist: boolean;
  createdAt: number;
  score: number;
  status: CardStatus;
  reason?: string;
}

export type LogKind = "trip" | "calibration" | "card" | "decision";

export interface FleetLog {
  at: number;
  kind: LogKind;
  who: string;
  text: string;
}

export interface FleetState {
  clock: number;
  trains: Trainset[];
  cards: ActionCard[];
  /** Jam pembuatan kartu baru (untuk pembatas 6/menit). */
  created: number[];
  /** Kereta yang kartunya diabaikan: trainsetId → nilai `j.stops` saat itu. */
  dismissed: Record<string, number>;
  /** Jumlah kereta yang kartunya sedang tertahan pembatas beban kerja (langkah terakhir). */
  throttled: number;
  log: FleetLog[];
  nextTrip: number;
  cardSeq: number;
}

// ── variasi deterministik ───────────────────────────────────────────────
function hash(...n: number[]): number {
  let h = 2166136261;
  for (const v of n) {
    h ^= Math.floor(v * 1000) | 0;
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/** Kesehatan kamera tetap (deterministik): 2 rangkaian 1 kamera terhalang, 1 rangkaian 2 kamera padam di gerbong yang sama. */
export function camerasFor(index: number): Camera[] {
  const cams: Camera[] = [];
  for (let car = 1; car <= TOTAL_CARS; car++)
    for (let cam = 1; cam <= CAMS_PER_CAR; cam++) cams.push({ car, cam, state: "ok" });
  const set = (car: number, cam: number, state: CamState) => {
    const c = cams.find((x) => x.car === car && x.cam === cam);
    if (c) c.state = state;
  };
  if (index === 3) set(4, 2, "blocked");
  if (index === 11) set(7, 1, "blocked");
  if (index === 17) {
    set(5, 1, "off");
    set(5, 3, "off");
  }
  if (index === 20) set(2, 4, "low");
  return cams;
}

/** Keyakinan per gerbong dari kesehatan kamera: 0 masalah 0,92 · 1 masalah 0,78 · ≥2 masalah 0,45 (tidak pasti). */
export function confidenceFor(cams: Camera[]): number[] {
  return Array.from({ length: TOTAL_CARS }, (_, i) => {
    const bad = cams.filter((c) => c.car === i + 1 && c.state !== "ok").length;
    return bad === 0 ? 0.92 : bad === 1 ? 0.78 : 0.45;
  });
}

/** Pola kepadatan: menuju Jakarta (arah −1) pagi padat, arah sebaliknya longgar; makin dekat pusat kota makin padat. */
export function densityFor(trainIdx: number, fromIndex: number, direction: 1 | -1, snaps: number): number[] {
  const last = STATIONS.length - 1;
  const towardCity = direction === -1;
  const progress = towardCity ? 1 - fromIndex / last : fromIndex / last; // 0 awal .. 1 akhir perjalanan
  const base = towardCity ? 0.45 + 0.45 * Math.sin(Math.PI * Math.min(1, progress * 0.9 + 0.1)) : 0.25 + 0.2 * (1 - progress);
  // pola tidak merata: tangga dekat gerbong tertentu → gerbong itu lebih padat
  const hot = 1 + Math.floor(hash(trainIdx, 7) * 6);
  const skew = 0.15 + hash(trainIdx, snaps, 3) * 0.35;
  return Array.from({ length: TOTAL_CARS }, (_, i) => {
    const car = i + 1;
    const near = Math.max(0, 1 - Math.abs(car - hot - 1) / 3);
    const noise = (hash(trainIdx, fromIndex, car, snaps) - 0.5) * 0.12;
    const v = base * (0.75 + 0.1 * (car / TOTAL_CARS)) + near * skew + noise;
    return Math.round(Math.max(0.02, Math.min(1, v)) * 100) / 100;
  });
}

const EMPTY = () => new Array(TOTAL_CARS).fill(0.02);

export function createFleet(): FleetState {
  const segs = (STATIONS.length - 1) * 2; // putaran penuh bolak-balik
  const trains: Trainset[] = [];
  for (let i = 0; i < FLEET_SIZE; i++) {
    const p = Math.floor((i * segs) / FLEET_SIZE);
    const forward = p < STATIONS.length - 1;
    const fromIndex = forward ? p : segs - p;
    const direction: 1 | -1 = forward ? 1 : -1;
    // offset ±5 menit headway → mulai di tengah antarstasiun yang berbeda-beda
    const elapsed = Math.round(hash(i, 1) * 150);
    const j = initialJourney(fromIndex, direction, elapsed);
    const cameras = camerasFor(i);
    trains.push({
      id: `SF10-${String(i + 1).padStart(3, "0")}`,
      tripNo: 1100 + i * 2 + (direction === 1 ? 1 : 0),
      j: { ...j, clock: 0 },
      ratios: densityFor(i, j.fromIndex, j.direction, 0),
      conf: confidenceFor(cameras),
      cameras,
      calibratedAt: -Math.round(hash(i, 9) * 3 * 3600),
      assist: i === 6,
      snaps: 0,
    });
  }
  return { clock: 0, trains, cards: [], created: [], dismissed: {}, throttled: 0, log: [], nextTrip: 1200, cardSeq: 0 };
}

/** Rencana saran untuk satu rangkaian (null bila tidak ada). */
export function advicePlan(t: Trainset): { fromCar: number; toCar: number; fromPct: number; toPct: number; move: number } | null {
  const cars = t.ratios.map((r, i) => ({
    carId: i + 1,
    occupancyRatio: r,
    densityIndicator: r >= 0.7 ? "RED" : r >= 0.4 ? "YELLOW" : "GREEN",
  }));
  const usable = cars.filter((c) => t.conf[c.carId - 1] >= MIN_CONF);
  if (usable.length < 2) return null;
  const src = usable.reduce((a, b) => (b.occupancyRatio > a.occupancyRatio ? b : a));
  const target = rankTargets(usable, src)[0]?.car;
  if (!target) return null;
  return {
    fromCar: src.carId,
    toCar: target.carId,
    fromPct: Math.round(src.occupancyRatio * 100),
    toPct: Math.round(target.occupancyRatio * 100),
    move: passengersToMove(src.occupancyRatio, target.occupancyRatio),
  };
}

/** Kondisi kepadatan pemicu (tanpa syarat waktu). */
export function densityTrigger(t: Trainset): boolean {
  const usable = t.ratios.filter((_, i) => t.conf[i] >= MIN_CONF);
  if (usable.length === 0) return t.assist;
  const max = Math.max(...usable);
  const min = Math.min(...usable);
  return (max >= TRIGGER_MAX && (max - min) * 100 >= TRIGGER_GAP) || t.assist;
}

/** Semua syarat pemicu kartu terpenuhi. */
export function triggers(t: Trainset): boolean {
  return densityTrigger(t) && t.j.phase === "RUNNING" && t.j.timeToArrival >= TRIGGER_MIN_TIME;
}

/** Waktu (dtk simulasi) sampai rangkaian tiba di stasiun `idx` dengan arah `dir`; null bila tidak menuju ke sana dalam satu arah. */
export function etaTo(t: Trainset, idx: number, dir: 1 | -1): number | null {
  const j = t.j;
  if (j.direction !== dir) return null;
  if (j.phase === "DWELL") {
    if (j.toIndex === idx) return 0;
  }
  const ahead = dir === 1 ? idx >= j.toIndex : idx <= j.toIndex;
  if (!ahead) return null;
  let eta = j.phase === "DWELL" ? Math.max(0, j.dwellTarget - j.phaseElapsed) : j.timeToArrival;
  let at = j.toIndex;
  if (j.phase === "DWELL") {
    if (at === idx) return 0;
    eta += runTime(at, at + dir);
    at += dir;
  }
  while (at !== idx) {
    eta += dwellBase(at) + runTime(at, at + dir);
    at += dir;
  }
  return eta;
}

function log(s: FleetState, kind: LogKind, who: string, text: string) {
  s.log = [{ at: s.clock, kind, who, text }, ...s.log].slice(0, 200);
}

/** Majukan armada `dtSim` detik simulasi. Mengembalikan state baru. */
export function stepFleet(prev: FleetState, dtSim: number): FleetState {
  const s: FleetState = { ...prev, trains: [...prev.trains], cards: [...prev.cards], created: [...prev.created], dismissed: { ...prev.dismissed } };
  s.clock = prev.clock + dtSim;
  const last = STATIONS.length - 1;

  s.trains = s.trains.map((t0, idx) => {
    const t: Trainset = { ...t0 };
    const { state, events } = advance(t.j, dtSim, 1);
    t.j = { ...state, clock: s.clock };
    for (const ev of events) {
      if (ev === "arrived" && (t.j.toIndex === 0 || t.j.toIndex === last)) {
        // stasiun akhir: penumpang turun semua → snapshot direset
        t.ratios = EMPTY();
        t.assist = false;
        const terminal = stationAt(t.j.toIndex).name;
        // kalibrasi ulang otomatis: semua gerbong kosong, keyakinan tinggi, lantai terlihat > 95%
        const allEmpty = t.ratios.every((r) => r < 0.05);
        if (allEmpty) {
          t.calibratedAt = s.clock;
          const okCams = t.cameras.filter((c) => c.state === "ok").length;
          log(s, "calibration", "sistem", `${t.id}: kalibrasi ulang ${okCams} kamera di ${terminal} (gerbong kosong, lantai terlihat > 95%).`);
        }
        // kartu perjalanan lama ditutup
        s.cards = s.cards.map((c) =>
          c.trainsetId === t.id && c.tripNo === t.tripNo && (c.status === "open" || c.status === "sent")
            ? { ...c, status: "closed", reason: "perjalanan selesai" }
            : c,
        );
      }
      if (ev === "doors-closed" && (t.j.fromIndex === 0 || t.j.fromIndex === last)) {
        const old = t.tripNo;
        t.tripNo = s.nextTrip;
        s.nextTrip += 1;
        log(s, "trip", "sistem", `${t.id}: KA ${old} selesai, berganti menjadi KA ${t.tripNo} menuju ${stationAt(t.j.direction === 1 ? last : 0).name}.`);
      }
      if (ev === "snapshot") {
        t.snaps += 1;
        t.ratios = densityFor(idx, t.j.fromIndex, t.j.direction, t.snaps);
        t.assist = hash(idx, t.snaps, 5) < 0.04;
      }
    }
    return t;
  });

  // kedaluwarsa: zona diam atau kondisi hilang
  const byId = new Map(s.trains.map((t) => [t.id, t]));
  s.cards = s.cards.map((c) => {
    if (c.status !== "open") return c;
    const t = byId.get(c.trainsetId);
    if (!t || isQuiet(t.j) || t.j.phase === "DEPARTING" || !densityTrigger(t)) return { ...c, status: "expired" };
    // Tujuan jadi "akses penuh" → hitung ulang tujuan (atau tutup kartu bila tidak ada tujuan lain).
    if (c.toCar > 0 && isAccessBlocked(c.toCar)) {
      const plan = advicePlan(t);
      if (!plan && !c.assist) return { ...c, status: "expired" };
      return { ...c, fromCar: plan?.fromCar ?? 0, fromPct: plan?.fromPct ?? 0, toCar: plan?.toCar ?? 0, toPct: plan?.toPct ?? 0, move: plan?.move ?? 0 };
    }
    return c;
  });

  // kartu baru (pembatas: 6 per menit, kereta yang diabaikan diam 3 stasiun)
  s.created = s.created.filter((at) => s.clock - at < 60);
  s.throttled = 0;
  for (const t of s.trains) {
    if (!triggers(t)) continue;
    if (s.cards.some((c) => c.trainsetId === t.id && c.tripNo === t.tripNo && (c.status === "open" || c.status === "sent") )) continue;
    if (s.cards.some((c) => c.trainsetId === t.id && c.status === "expired" && c.createdAt >= t.j.clock - (t.j.segmentRun - t.j.timeToArrival) - 1e-6))
      continue; // satu kartu per antarstasiun
    const d = s.dismissed[t.id];
    if (d != null && t.j.stops - d < DISMISS_STOPS) continue;
    const plan = advicePlan(t);
    if (!plan && !t.assist) continue;
    if (s.created.length >= MAX_NEW_PER_MIN) {
      s.throttled += 1;
      continue;
    }
    const move = plan?.move ?? 1;
    const score = Math.round(move * (1 / Math.max(1, t.j.timeToArrival)) * (t.assist ? 2 : 1) * 1000) / 1000;
    s.cardSeq += 1;
    s.cards.push({
      id: `K-${String(s.cardSeq).padStart(4, "0")}`,
      trainsetId: t.id,
      tripNo: t.tripNo,
      toStation: stationAt(t.j.toIndex).name,
      fromCar: plan?.fromCar ?? 0,
      fromPct: plan?.fromPct ?? 0,
      toCar: plan?.toCar ?? 0,
      toPct: plan?.toPct ?? 0,
      move: plan?.move ?? 0,
      assist: t.assist,
      createdAt: s.clock,
      score,
      status: "open",
    });
    s.created.push(s.clock);
  }
  // simpan kartu terbaru saja (tidak menumpuk)
  if (s.cards.length > 120) s.cards = s.cards.slice(-120);
  return s;
}

/** Kartu terbuka diurutkan skor; hanya `MAX_VISIBLE` terlihat. */
export function queue(s: FleetState): { visible: ActionCard[]; more: number } {
  const open = s.cards.filter((c) => c.status === "open").sort((a, b) => b.score - a.score);
  return { visible: open.slice(0, MAX_VISIBLE), more: Math.max(0, open.length - MAX_VISIBLE) };
}

export function sendCard(prev: FleetState, id: string, who = "Operator THEMIS"): FleetState {
  const s = { ...prev, cards: prev.cards.map((c) => (c.id === id ? { ...c, status: "sent" as const } : c)) };
  const c = s.cards.find((x) => x.id === id);
  if (c) log(s, "decision", who, `Kirim ke PKD: KA ${c.tripNo} · G${c.fromCar} → G${c.toCar} · ±${c.move} org (diterima).`);
  return s;
}

export function dismissCard(prev: FleetState, id: string, reason: string, who = "Operator THEMIS"): FleetState {
  const c = prev.cards.find((x) => x.id === id);
  if (!c || !reason) return prev;
  const t = prev.trains.find((x) => x.id === c.trainsetId);
  const s = {
    ...prev,
    cards: prev.cards.map((x) => (x.id === id ? { ...x, status: "dismissed" as const, reason } : x)),
    dismissed: { ...prev.dismissed, [c.trainsetId]: t?.j.stops ?? 0 },
  };
  log(s, "decision", who, `Abaikan: KA ${c.tripNo} · alasan: ${reason} (ditolak).`);
  return s;
}

export function logDecision(prev: FleetState, who: string, text: string): FleetState {
  const s = { ...prev };
  log(s, "decision", who, text);
  return s;
}

/** Warna penanda di diagram lintas = gerbong terpadat yang terukur. */
export function worstRatio(t: Trainset): number {
  const usable = t.ratios.filter((_, i) => t.conf[i] >= MIN_CONF);
  return usable.length ? Math.max(...usable) : 0;
}

export function cameraIssues(t: Trainset): { car: number; bad: number }[] {
  const out: { car: number; bad: number }[] = [];
  for (let car = 1; car <= TOTAL_CARS; car++) {
    const bad = t.cameras.filter((c) => c.car === car && c.state !== "ok").length;
    if (bad > 0) out.push({ car, bad });
  }
  return out;
}

/** Aturan prioritas perbaikan kamera. */
export function repairPriority(bad: number): string {
  return bad >= 2
    ? "Periksa saat rangkaian tiba di stasiun akhir berikutnya. Gerbong ini ditandai “tidak pasti” dan tidak dipakai untuk saran."
    : "Jadwalkan di depo malam ini. Gerbong tetap terukur oleh 3 kamera lain, keyakinan turun.";
}

/** "24 rangkaian aktif · 3 perlu tindakan · 19 normal · 2 kamera bermasalah" (kelompok saling lepas). */
export function fleetSummary(s: FleetState) {
  const needIds = new Set(s.cards.filter((c) => c.status === "open").map((c) => c.trainsetId));
  const camIds = new Set(s.trains.filter((t) => cameraIssues(t).length > 0 && !needIds.has(t.id)).map((t) => t.id));
  return {
    active: s.trains.length,
    need: needIds.size,
    camProblem: camIds.size,
    normal: s.trains.length - needIds.size - camIds.size,
  };
}
