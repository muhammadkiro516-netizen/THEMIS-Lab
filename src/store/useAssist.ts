import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useJourney } from "@/store/useJourney";
import { stationAt } from "@/engine/stations";

export type AssistNeed = "kursi-roda" | "netra" | "tuli" | "lansia" | "lainnya";
export type AssistStatus = "Baru" | "Ditangani" | "Selesai";

export const NEED_LABEL: Record<AssistNeed, string> = {
  "kursi-roda": "Kursi roda",
  netra: "Netra / low vision",
  tuli: "Tuli / sulit mendengar",
  lansia: "Lansia / ibu hamil",
  lainnya: "Lainnya",
};

/** Permintaan bantuan pindah gerbong (simulasi). Tanpa nama, tanpa nomor HP. */
export interface AssistRequest {
  id: string;
  need: AssistNeed;
  /** Posisi gerbong tempat penumpang menunggu di peron (1..10). */
  waitCar: number;
  stationId: string;
  stationName: string;
  status: AssistStatus;
  createdAt: number;
  /** Masuk saat kereta sudah di peron → tangani saat kereta berikutnya. */
  nextTrain: boolean;
}

interface AssistStore {
  requests: AssistRequest[];
  add: (need: AssistNeed, waitCar: number) => AssistRequest;
  advance: (id: string) => void;
}

const ASSIST_KEY = "themis-assist";
/** Permintaan lebih tua dari 2 jam dibuang saat halaman dibuka. */
const ASSIST_MAX_AGE_MS = 2 * 3600 * 1000;

/** Disimpan di browser ini (localStorage) agar muncul juga di /#/kendali, termasuk di tab lain. */
export const useAssist = create<AssistStore>()(
  persist(
    (set, get) => ({
      requests: [],
      add: (need, waitCar) => {
        const j = useJourney.getState().j;
        const st = stationAt(j.toIndex);
        const req: AssistRequest = {
          id: `B-${String(Math.max(0, ...get().requests.map((r) => Number(r.id.slice(2)) || 0)) + 1).padStart(3, "0")}`,
          need,
          waitCar,
          stationId: st.id,
          stationName: st.name,
          status: "Baru",
          createdAt: Date.now(),
          nextTrain: j.phase === "DWELL",
        };
        set({ requests: [req, ...get().requests] });
        return req;
      },
      advance: (id) =>
        set({
          requests: get().requests.map((r) =>
            r.id === id
              ? { ...r, status: r.status === "Baru" ? "Ditangani" : "Selesai" }
              : r,
          ),
        }),
    }),
    {
      name: ASSIST_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ requests: s.requests }),
      onRehydrateStorage: () => (s) => {
        if (!s) return;
        const now = Date.now();
        useAssist.setState({
          requests: s.requests.filter(
            (r) => now - r.createdAt < ASSIST_MAX_AGE_MS,
          ),
        });
      },
    },
  ),
);
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === ASSIST_KEY) void useAssist.persist.rehydrate();
  });
}

/** Instruksi singkat untuk petugas sesuai kebutuhan. */
export function assistInstruction(need: AssistNeed, toCar: number): string {
  switch (need) {
    case "netra":
      return `Dampingi ke pintu gerbong ${toCar}. Sebutkan nomor gerbong dengan suara.`;
    case "tuli":
      return `Tunjukkan arah ke gerbong ${toCar} dengan isyarat tangan dan layar HP petugas.`;
    case "kursi-roda":
      return `Antar ke pintu gerbong ${toCar} yang dekat lift; siapkan ramp.`;
    case "lansia":
      return `Antar ke gerbong ${toCar} dan bantu mendapat tempat duduk prioritas.`;
    default:
      return `Temui penumpang di posisi gerbong tunggu, arahkan ke gerbong ${toCar}.`;
  }
}
