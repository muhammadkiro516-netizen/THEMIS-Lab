import { useEffect } from "react";
import { create } from "zustand";
import { createFleet, dismissCard, logDecision, sendCard, stepFleet, type FleetState } from "@/engine/fleet";
import { useJourney } from "@/store/useJourney";
import { DASH_TRAIN, useOps } from "@/store/useOps";
import { isQuiet } from "@/engine/journey";

export type KendaliRole = "operator" | "peron" | "pkd" | "teknisi";
export type WorkStatus = "Baru" | "Dijadwalkan" | "Selesai";

interface FleetStore {
  f: FleetState;
  role: KendaliRole;
  workOrders: Record<string, WorkStatus>;
  /** Keputusan PKD per rangkaian per antarstasiun: `${id}:${stops}` → teks. */
  pkdDone: Record<string, string>;
  setRole: (r: KendaliRole) => void;
  tick: (dtSim: number) => void;
  send: (id: string) => void;
  dismiss: (id: string, reason: string) => void;
  pkdDecide: (trainsetId: string, stops: number, tripNo: number, accepted: boolean) => void;
  advanceWork: (key: string) => void;
  /** Catat keputusan petugas di log audit. */
  note: (who: string, text: string) => void;
}

/** Armada mulai sudah berjalan 5 menit simulasi agar antrean tidak kosong saat dibuka. */
function warmFleet(): FleetState {
  let f = createFleet();
  for (let i = 0; i < 300; i++) f = stepFleet(f, 1);
  return f;
}

function roleFromHash(): KendaliRole {
  if (typeof window === "undefined") return "operator";
  const m = window.location.hash.match(/role=(operator|peron|pkd|teknisi)/);
  return (m?.[1] as KendaliRole) ?? "operator";
}

export const useFleet = create<FleetStore>((set, get) => ({
  f: warmFleet(),
  role: roleFromHash(),
  workOrders: {},
  pkdDone: {},
  setRole: (role) => set({ role }),
  tick: (dtSim) => {
    const f = stepFleet(get().f, dtSim);
    set({ f });
    // Persetujuan saran per kereta kedaluwarsa saat zona diam atau saat kereta sudah lewat stasiun itu.
    const ops = useOps.getState();
    for (const [key, rec] of Object.entries(ops.approvals)) {
      if (key === DASH_TRAIN) continue;
      const t = f.trains.find((x) => x.id === key);
      if (!t) continue;
      if (isQuiet(t.j)) ops.expire(key, `KA ${t.tripNo}`, "zona diam");
      else if (t.j.toIndex !== rec.stop) ops.expire(key, `KA ${t.tripNo}`, "kereta sudah berangkat");
    }
  },
  note: (who, text) => set({ f: logDecision(get().f, who, text) }),
  send: (id) => set({ f: sendCard(get().f, id) }),
  dismiss: (id, reason) => set({ f: dismissCard(get().f, id, reason) }),
  pkdDecide: (trainsetId, stops, tripNo, accepted) => {
    const text = accepted ? "Sudah diumumkan" : "Tidak memungkinkan";
    set({
      pkdDone: { ...get().pkdDone, [`${trainsetId}:${stops}`]: text },
      f: logDecision(get().f, "PKD", `KA ${tripNo} · ${trainsetId}: ${text} (${accepted ? "diterima" : "ditolak"}).`),
    });
  },
  advanceWork: (key) => {
    const cur = get().workOrders[key] ?? "Baru";
    const next: WorkStatus = cur === "Baru" ? "Dijadwalkan" : "Selesai";
    set({ workOrders: { ...get().workOrders, [key]: next } });
  },
}));

/** Penggerak armada: 2× per detik, mengikuti kecepatan simulasi dasbor (1×/6×/20×). */
export function useFleetDriver(paused = false) {
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (document.hidden) return;
      acc += dt;
      if (acc >= 0.5) {
        useFleet.getState().tick(acc * useJourney.getState().speed);
        acc = 0;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paused]);
}

/** Jam simulasi: mulai 06.30. */
export function simClock(sec: number): string {
  const t = 6.5 * 3600 + sec;
  const h = Math.floor(t / 3600) % 24;
  const m = Math.floor((t % 3600) / 60);
  const s = Math.floor(t % 60);
  return `${String(h).padStart(2, "0")}.${String(m).padStart(2, "0")}.${String(s).padStart(2, "0")}`;
}
