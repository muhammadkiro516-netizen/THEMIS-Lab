import { useEffect } from "react";
import { sileo } from "sileo";
import { useThemisStore } from "@/store/useThemisStore";
import { usePeron } from "@/three/peron/usePeron";
import { tt } from "@/lib/lang";
import { EN } from "@/lib/en";
import { SCENARIOS } from "@/engine/scenarios";
import { isShotMode } from "@/lib/shot";

/**
 * Notifikasi hanya saat pengguna sendiri mengganti kondisi kereta. Saran dan gerbong
 * padat sudah tampil di layar, jadi tidak diulang di atas panel lain.
 */
export function useDashboardToasts() {
  useEffect(() => {
    if (isShotMode()) return;
    return useThemisStore.subscribe((s, prev) => {
      if (s.tourStep != null || usePeron.getState().on) return;

      if (s.scenario !== prev.scenario) {
        const def = SCENARIOS[s.scenario];
        sileo.info({ title: tt(`Kondisi: ${def.label}`, `Now: ${EN[def.label] ?? def.label}`), description: tt(def.description, EN[def.description] ?? def.description), duration: 3500 });
        return;
      }

    });
  }, []);
}
