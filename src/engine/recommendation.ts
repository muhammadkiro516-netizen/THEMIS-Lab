import { rankTargets } from "@/engine/redistribution";
import {
  RECO_CONFIDENCE_CEILING,
  RECO_MAX,
  RECO_MIN_IMBALANCE,
  RECO_MIN_OCCUPANCY_SOURCE,
  WOMEN_CARS,
} from "@/lib/constants";
import { safeMove } from "@/engine/safeMove";
import type { CarOccupancy, Recommendation, RecommendationItem } from "@/types";

/**
 * Daftar saran (pilihan terbaik + alternatif).
 *
 * Skor memakai `targetScore` dari engine redistribusi (satu rumus untuk
 * semua), jadi urutan skor selalu menurun. Nilai ini SKOR, bukan keyakinan
 * kamera; keyakinan kamera ditampilkan terpisah.
 */
export function buildRecommendation(cars: CarOccupancy[]): Recommendation | null {
  if (cars.length < 2) return null;

  const sortedByOcc = [...cars].sort((a, b) => b.occupancyRatio - a.occupancyRatio);
  const source = sortedByOcc[0];
  if (source.occupancyRatio < RECO_MIN_OCCUPANCY_SOURCE) return null;

  const congestionAvg =
    cars.reduce((sum, c) => sum + c.occupancyRatio, 0) / cars.length;

  // Rumus skor yang sama dengan engine redistribusi → peringkat 1 selalu
  // skor tertinggi dan sama dengan saran di 3D, pintu, dan pengumuman.
  const candidates = rankTargets(cars, source)
    .filter(({ car }) => source.occupancyRatio - car.occupancyRatio >= RECO_MIN_IMBALANCE && safeMove(source.occupancyRatio, car.occupancyRatio) > 0)
    .slice(0, RECO_MAX);

  if (candidates.length === 0) return null;

  const recommendations: RecommendationItem[] = candidates.map(({ car, score }, i) => {
    const isWomenPriority = WOMEN_CARS.has(car.carId);
    const confidence = Math.min(RECO_CONFIDENCE_CEILING, Math.max(0, score));
    return {
      action: "REDISTRIBUTION",
      fromCarId: source.carId,
      toCarId: car.carId,
      confidence: round2(confidence),
      reason:
        `Gerbong ${source.carId} ${pct(source.occupancyRatio)} -> Gerbong ${car.carId} ${pct(
          car.occupancyRatio,
        )}.` + (isWomenPriority ? " (Khusus Wanita)" : ""),
      priority: i + 1,
      label: i === 0 ? "#1 Best Choice" : `#${i + 1} Alternative`,
      isWomenPriority,
      score: round4(score),
    };
  });

  return {
    fromCarId: source.carId,
    fromOccupancy: round4(source.occupancyRatio),
    congestionAvg: round4(congestionAvg),
    highestOccupancy: round4(source.occupancyRatio),
    recommendedCars: recommendations.map((r) => r.toCarId),
    recommendations,
    timestamp: new Date().toISOString(),
  };
}

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}
function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}
