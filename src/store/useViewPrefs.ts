import { create } from "zustand";

interface ViewPrefs {
  /** Papan peron + bar LED pintu di 3D (bawaan menyala). */
  cues: boolean;
  toggleCues: () => void;
  /** Halaman /#/uji: sembunyikan semua petunjuk jawaban (saran, papan peron, sapuan kamera). */
  testMode: boolean;
  setTestMode: (on: boolean) => void;
}

export const useViewPrefs = create<ViewPrefs>((set, get) => ({
  cues: true,
  toggleCues: () => set({ cues: !get().cues }),
  testMode: false,
  setTestMode: (testMode) => set({ testMode }),
}));
