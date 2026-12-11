import type { DensityIndicator } from "@/types";
import { CAPACITY_PER_CAR } from "@/lib/constants";

/** Warna status untuk isian & teks di latar gelap. Selalu disertai label. */
export const DENSITY_COLOR: Record<DensityIndicator, string> = {
  GREEN: "#19D27C",
  YELLOW: "#FFB020",
  RED: "#FF3B30",
};

/** Varian gelap untuk TEKS status di latar terang (kontras ≥ 5:1). */
export const DENSITY_TEXT: Record<DensityIndicator, string> = {
  GREEN: "#087A45",
  YELLOW: "#9A5800",
  RED: "#D0180F",
};

/** Keyakinan < 0,5: "Tidak pasti". */
export const UNSURE_COLOR = "#8A93A8";
export const UNSURE_HEX_INT = 0x8a93a8;

/** Satu-satunya label kepadatan yang dipakai di seluruh UI. */
export const DENSITY_LABEL: Record<DensityIndicator, string> = {
  GREEN: "Lega",
  YELLOW: "Sedang",
  RED: "Padat",
};

export const DENSITY_RANGE: Record<DensityIndicator, string> = {
  GREEN: "< 40%",
  YELLOW: "40–70%",
  RED: "> 70%",
};

export const DENSITY_ORDER: DensityIndicator[] = ["GREEN", "YELLOW", "RED"];

/** "Gerbong 3" — penamaan gerbong yang konsisten untuk audiens awam. */
export const carName = (carId: number) => `Gerbong ${carId}`;

export const DENSITY_HEX_INT: Record<DensityIndicator, number> = {
  GREEN: 0x19d27c,
  YELLOW: 0xffb020,
  RED: 0xff3b30,
};

export function percent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function ratio(value: number, digits = 2): string {
  return value.toFixed(digits);
}

export function formatClock(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatIdr(value: number): string {
  if (value >= 1_000_000_000) return `Rp ${(value / 1_000_000_000).toFixed(2)} M`;
  if (value >= 1_000_000) return `Rp ${(value / 1_000_000).toFixed(1)} jt`;
  if (value >= 1_000) return `Rp ${(value / 1_000).toFixed(0)} rb`;
  return `Rp ${value.toFixed(0)}`;
}

export function carCode(carId: number): string {
  return `car_${String(carId).padStart(2, "0")}`;
}

/** Perkiraan jumlah penumpang yang perlu pindah agar dua gerbong seimbang. */
export function passengersToMove(fromOcc: number, toOcc: number): number {
  return Math.max(1, Math.round(((fromOcc - toOcc) / 2) * CAPACITY_PER_CAR));
}

/** Angka desimal gaya Indonesia: 0.97 → "0,97". */
export function dec(value: number, digits = 2): string {
  return value.toFixed(digits).replace(".", ",");
}

/** Persen gaya Indonesia dengan koma desimal: 0.627 → "62,7%". */
export function pctId(value: number, digits = 0): string {
  return `${dec(value * 100, digits)}%`;
}

/** "1:05" — hitung mundur menit:detik. */
export function mmss(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
