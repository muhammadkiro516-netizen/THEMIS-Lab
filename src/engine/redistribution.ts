import { REDISTRIBUTION_ENABLED, REDISTRIBUTION_MIN_DIFF } from "@/lib/constants";
import { safeMove } from "@/engine/safeMove";
import { WOMEN_CARS } from "@/lib/constants";
import type { CarOccupancy, RedistributionResult } from "@/types";

interface CarLike {
  carId: number;
  occupancyRatio: number;
  densityIndicator: string;
}

/**
 * Redistribution engine — mirror `backend/app/ai/redistribution_engine.py`.
 *
 * Pemilihan gerbong tujuan: BUKAN yang paling lengang secara global, melainkan
 * gerbong TERDEKAT (selisih nomor gerbong terkecil) yang cukup lebih lengang
 * (`REDISTRIBUTION_MIN_DIFF`). Ini menghindari rekomendasi memindahkan
 * penumpang ke ujung rangkaian saat ada gerbong dekat yang memadai.
 *
 * Syarat tujuan (lihat `safeMove`): sesudah penumpang tiba, gerbong tujuan
 * tetap di bawah 70% dan tidak lebih penuh daripada gerbong asal. Bila tidak
 * ada yang memenuhi, engine diam dan layar mengatakan "tetap di tempat".
 * Gerbong umum didahulukan; gerbong khusus wanita hanya bila tak ada lainnya.
 */
export function analyze(
  allCarData: CarLike[],
  currentCarId?: number,
): RedistributionResult | null {
  if (!REDISTRIBUTION_ENABLED || allCarData.length === 0) return null;

  if (currentCarId != null) {
    const current = allCarData.find((c) => c.carId === currentCarId);
    if (!current) return null;
    if (current.densityIndicator !== "RED" && current.densityIndicator !== "YELLOW") {
      return null;
    }

    const target = pickNearestTarget(allCarData, current);
    if (!target) return null;

    return buildRecommendation(current, target);
  }

  return globalAnalysis(allCarData);
}

/** Gerbong terdekat yang masih lega sesudah menerima tambahan penumpang. */
function pickNearestTarget(cars: CarLike[], source: CarLike): CarLike | null {
  const emptier = cars.filter(
    (c) =>
      c.carId !== source.carId &&
      source.occupancyRatio - c.occupancyRatio >= REDISTRIBUTION_MIN_DIFF,
  );
  if (emptier.length === 0) return null;

  const roomy = emptier.filter((c) => safeMove(source.occupancyRatio, c.occupancyRatio) > 0);
  if (roomy.length === 0) return null;
  const general = roomy.filter((c) => !WOMEN_CARS.has(c.carId));
  const pool = general.length > 0 ? general : roomy;

  pool.sort((a, b) => {
    const da = Math.abs(a.carId - source.carId);
    const db = Math.abs(b.carId - source.carId);
    if (da !== db) return da - db; // terdekat lebih dulu
    return a.occupancyRatio - b.occupancyRatio; // lalu paling sepi
  });
  return pool[0];
}

function buildRecommendation(from: CarLike, to: CarLike): RedistributionResult {
  const diff = from.occupancyRatio - to.occupancyRatio;
  return {
    action: "REDISTRIBUTION",
    fromCarId: from.carId,
    toCarId: to.carId,
    fromOccupancy: round4(from.occupancyRatio),
    toOccupancy: round4(to.occupancyRatio),
    occupancyDiff: round4(diff),
    confidence: round4(Math.min(0.95, diff)),
    reason: `Gerbong ${from.carId} (${pct(from.occupancyRatio)}) -> gerbong ${to.carId} (${pct(
      to.occupancyRatio,
    )}, terdekat & <70%)`,
  };
}

function globalAnalysis(cars: CarLike[]): RedistributionResult | null {
  if (cars.length < 2) return null;

  const most = [...cars].sort((a, b) => b.occupancyRatio - a.occupancyRatio)[0];
  if (most.occupancyRatio <= 0.6) return null;

  const target = pickNearestTarget(cars, most);
  if (!target) return null;

  const diff = most.occupancyRatio - target.occupancyRatio;
  if (diff < REDISTRIBUTION_MIN_DIFF) return null;

  return {
    action: "GLOBAL_REDISTRIBUTION",
    fromCarId: most.carId,
    toCarId: target.carId,
    fromOccupancy: round4(most.occupancyRatio),
    toOccupancy: round4(target.occupancyRatio),
    occupancyDiff: round4(diff),
    confidence: round4(Math.min(0.95, diff)),
    reason: `Ketimpangan terdeteksi: gerbong ${most.carId} (${pct(
      most.occupancyRatio,
    )}) -> gerbong terdekat ${target.carId} (${pct(target.occupancyRatio)}, <70%)`,
  };
}

export function analyzeFleet(cars: CarOccupancy[]): RedistributionResult | null {
  return analyze(
    cars.map((c) => ({
      carId: c.carId,
      occupancyRatio: c.occupancyRatio,
      densityIndicator: c.densityIndicator,
    })),
  );
}

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}
