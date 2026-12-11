import type { JourneyPhase } from "@/engine/journey";
import { bestCar, signAdvice, signTarget, type CarCue } from "@/engine/platformCue";

/**
 * Persetujuan petugas peron untuk saran "geser ke gerbong X" di layar peron dan papan 3D.
 * Status per gerbong selalu tampil; saran pindah baru tampil setelah petugas menekan "Setujui".
 * Persetujuan berlaku untuk satu kedatangan (stasiun `stop`) dan kedaluwarsa otomatis saat zona diam
 * (APPROACH/DWELL) atau saat kereta sudah berangkat ke stasiun lain.
 */
export type Decision = "setuju" | "tahan";
export interface ApprovalRec {
  decision: Decision;
  /** Indeks stasiun tujuan saat diputuskan. */
  stop: number;
  /** Waktu keputusan (ms, jam dinding). */
  at: number;
}
export type ApprovalState = "menunggu" | "disetujui" | "ditahan";

export const WAITING_TEXT = "Menunggu konfirmasi petugas";
export const HELD_TEXT = "Saran pindah ditahan petugas. Tetap di posisi Anda.";

export function isQuietPhase(phase: JourneyPhase): boolean {
  return phase === "APPROACH" || phase === "DWELL";
}

export function approvalState(rec: ApprovalRec | undefined, toIndex: number, phase: JourneyPhase): ApprovalState {
  if (!rec || rec.stop !== toIndex || isQuietPhase(phase)) return "menunggu";
  return rec.decision === "setuju" ? "disetujui" : "ditahan";
}

/** Gerbong yang disorot "paling lega" di layar peron: hanya setelah disetujui. */
export function approvedBest(cues: CarCue[], state: ApprovalState): number | null {
  return state === "disetujui" ? bestCar(cues) : null;
}

/** Kalimat papan per posisi: saran pindah diganti teks tunggu/tahan bila belum disetujui. */
export function approvedAdvice(cues: CarCue[], carId: number, state: ApprovalState): string {
  if (state !== "disetujui" && signTarget(cues, carId) != null) return state === "ditahan" ? HELD_TEXT : WAITING_TEXT + ".";
  return signAdvice(cues, carId);
}
