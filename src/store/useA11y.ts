import { create } from "zustand";

export type CvdMode = "normal" | "protan" | "deutan" | "gray";

export const CVD_LABEL: Record<CvdMode, string> = {
  normal: "Normal",
  protan: "Protanopia",
  deutan: "Deuteranopia",
  gray: "Hitam-putih",
};

interface A11yStore {
  cvd: CvdMode;
  setCvd: (m: CvdMode) => void;
}

/** Simulasi buta warna global (diterapkan ke root aplikasi, termasuk kanvas WebGL). */
export const useA11y = create<A11yStore>((set) => ({
  cvd: "normal",
  setCvd: (cvd) => set({ cvd }),
}));
