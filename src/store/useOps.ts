import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { setAccessBlocked } from "@/engine/access";
import { isQuietPhase, type ApprovalRec, type Decision } from "@/engine/approval";
import { useJourney } from "@/store/useJourney";
import { stationAt } from "@/engine/stations";
import { useThemisStore } from "@/store/useThemisStore";

/** Kunci persetujuan untuk kereta yang dipantau dasbor dan tampil di /#/peron. */
export const DASH_TRAIN = "dasbor";
const KEY = "themis-ops";
/** Persetujuan lama dari kunjungan sebelumnya tidak dipakai lagi. */
const MAX_AGE_MS = 15 * 60 * 1000;

export interface OpsLog {
  at: number;
  who: string;
  text: string;
}

interface OpsStore {
  approvals: Record<string, ApprovalRec>;
  blocked: number[];
  log: OpsLog[];
  decide: (key: string, label: string, stop: number, decision: Decision) => void;
  expire: (key: string, label: string, why: string) => void;
  toggleBlocked: (car: number) => void;
}

const WHO = "Petugas peron & pengamanan";

export const useOps = create<OpsStore>()(
  persist(
    (set, get) => ({
      approvals: {},
      blocked: [],
      log: [],
      decide: (key, label, stop, decision) =>
        set({
          approvals: { ...get().approvals, [key]: { decision, stop, at: Date.now() } },
          log: [
            { at: Date.now(), who: WHO, text: `${decision === "setuju" ? "Setujui" : "Tahan"} saran layar peron: ${label}, menuju ${stationAt(stop).name}.` },
            ...get().log,
          ].slice(0, 60),
        }),
      expire: (key, label, why) => {
        if (!get().approvals[key]) return;
        const approvals = { ...get().approvals };
        delete approvals[key];
        set({ approvals, log: [{ at: Date.now(), who: "Sistem", text: `Persetujuan ${label} kedaluwarsa (${why}).` }, ...get().log].slice(0, 60) });
      },
      toggleBlocked: (car) => {
        const on = !get().blocked.includes(car);
        const blocked = on ? [...get().blocked, car].sort((a, b) => a - b) : get().blocked.filter((c) => c !== car);
        setAccessBlocked(blocked);
        set({
          blocked,
          log: [
            { at: Date.now(), who: WHO, text: on ? `Akses penuh di posisi gerbong ${car}: tidak dijadikan tujuan saran.` : `Posisi gerbong ${car} dibuka lagi.` },
            ...get().log,
          ].slice(0, 60),
        });
      },
    }),
    {
      name: KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ approvals: s.approvals, blocked: s.blocked, log: s.log }),
      onRehydrateStorage: () => (s) => {
        if (!s) return;
        const now = Date.now();
        const approvals = Object.fromEntries(Object.entries(s.approvals).filter(([, r]) => now - r.at < MAX_AGE_MS));
        setAccessBlocked(s.blocked);
        useOps.setState({ approvals });
      },
    },
  ),
);
setAccessBlocked(useOps.getState().blocked);

if (typeof window !== "undefined") {
  // Tab lain di browser yang sama mengubah keputusan → ikut diperbarui.
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) void useOps.persist.rehydrate();
  });
  // Daftar "akses penuh" berubah (di tab ini atau tab lain) → saran dasbor dihitung ulang.
  useOps.subscribe((s, p) => {
    if (s.blocked === p.blocked) return;
    setAccessBlocked(s.blocked);
    useThemisStore.getState().refreshAdvice();
  });
  // Kedaluwarsa otomatis saat kereta dasbor masuk zona diam.
  useJourney.subscribe((s, p) => {
    if (isQuietPhase(s.j.phase) && !isQuietPhase(p.j.phase)) useOps.getState().expire(DASH_TRAIN, "kereta di layar peron", "zona diam");
  });
}

/** Label hh.mm.ss untuk log petugas. */
export function wallClock(ms: number): string {
  return new Date(ms).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
