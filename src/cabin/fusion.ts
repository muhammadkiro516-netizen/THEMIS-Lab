import { seeded } from "@/lib/shot";
import { FUSION_SIGMA, FUSION_THRESHOLD } from "@/lib/constants";

/**
 * Fusi sensor beban — SIMULASI "bagaimana jika" (sensor beban belum diuji nyata).
 *
 * Asumsi: beban terbaca = kebenaran × (1 + ε), ε ~ normal(0; σ = FUSION_SIGMA = 0,10),
 * jadi pada gerbong penuh (100% kapasitas) simpangan bakunya 10% kapasitas.
 * Derau diundi dari seed skenario (deterministik, terpisah dari derau kamera).
 * Aturan: beban ≥ ambang → gerbong dikunci minimal Padat dan tidak pernah disarankan.
 * Ambang dipilih HANYA di seed kalibrasi (scripts/gen-fusion.mjs), mulai dari 75%.
 */
export function loadReading(seed: number, truthPct: number): number {
  const rnd = seeded((seed * 2654435761) ^ 0x10ad);
  const u = Math.max(1e-9, rnd());
  const v = rnd();
  const eps = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return Math.max(0, truthPct * (1 + FUSION_SIGMA * eps));
}

export function fusionTrips(loadPct: number, threshold: number = FUSION_THRESHOLD): boolean {
  return loadPct >= threshold;
}
