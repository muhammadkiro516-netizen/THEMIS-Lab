import { create } from "zustand";

interface ViewPrefs {
  /** Papan peron + bar LED pintu di 3D (bawaan menyala). */
  cues: boolean;
  toggleCues: () => void;
}

export const useViewPrefs = create<ViewPrefs>((set, get) => ({
  cues: true,
  toggleCues: () => set({ cues: !get().cues }),
}));
