import type * as THREE from "three";
import { Crowd } from "@/cabin/crowd";
import type { Lighting } from "@/cabin/useCabinLab";

/** Lapisan 1 = alat bantu visual (kerucut scan, heatmap, kubah kamera).
 *  Kamera fisheye hanya merender lapisan 0, jadi alat bantu tidak ikut
 *  "terlihat" oleh pipeline visi. */
export const HELPER_LAYER = 1;

/** Satu instans kerumunan per sesi lab (dibuat ulang saat ganti gerbong). */
export const crowdRef: { current: Crowd } = { current: new Crowd() };

/** Grup mesh penumpang — disembunyikan saat merekam bingkai acuan gerbong kosong. */
export const crowdGroupRef: { current: THREE.Group | null } = { current: null };

/** Grup koper/kursi roda uji generalisasi — ikut disembunyikan saat merekam acuan. */
export const genPropsRef: { current: THREE.Group | null } = { current: null };

export const LIGHT_PRESET: Record<
  "day" | "night" | "blackout",
  { amb: number; hemi: number; dir: number; strip: number; warm: string; window: number }
> = {
  day: { amb: 0.75, hemi: 0.7, dir: 1.1, strip: 1.6, warm: "#ffffff", window: 1 },
  night: { amb: 0.2, hemi: 0.16, dir: 0.18, strip: 0.75, warm: "#ffe3c2", window: 0.12 },
  blackout: { amb: 0.006, hemi: 0.004, dir: 0.0, strip: 0.02, warm: "#ffffff", window: 0.03 },
};

export function lightKey(l: Lighting): "day" | "night" | "blackout" {
  if (l === "night") return "night";
  if (l === "blackout") return "blackout";
  return "day";
}

/** Label "CAM n" di atas kubah kamera: elemen DOM biasa yang posisinya
 *  diperbarui tiap bingkai oleh CameraRigs (tanpa root React terpisah). */
export const camLabelRefs: (HTMLSpanElement | null)[] = [null, null, null, null];
