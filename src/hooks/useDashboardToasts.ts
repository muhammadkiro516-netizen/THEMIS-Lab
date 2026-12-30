import { useEffect } from "react";
import { sileo } from "sileo";
import { useThemisStore } from "@/store/useThemisStore";
import { usePeron } from "@/three/peron/usePeron";
import { tt } from "@/lib/lang";
import { EN } from "@/lib/en";
import { SCENARIOS } from "@/engine/scenarios";
import { countByDensity } from "@/engine/simulation";
import { useJourney } from "@/store/useJourney";
import { adviceAllowed } from "@/engine/journey";
import { isShotMode } from "@/lib/shot";

const THROTTLE_MS = 16000;

/**
 * Notifikasi (Sileo) hanya untuk kejadian yang perlu diperhatikan:
 *  - kondisi kereta diganti user
 *  - jumlah gerbong padat bertambah
 * Dibatasi maks. 1 per 8 detik (kecuali ganti kondisi) dan diam selama tur.
 */
export function useDashboardToasts() {
  useEffect(() => {
    let last = 0;
    const canFire = () => Date.now() - last > THROTTLE_MS;

    if (isShotMode()) return;
    return useThemisStore.subscribe((s, prev) => {
      if (s.tourStep != null || usePeron.getState().on) return;
      // Zona diam: tidak ada toast saran (antrean dibuang, bukan ditunda).
      const quiet = !adviceAllowed(useJourney.getState().j);

      if (s.scenario !== prev.scenario) {
        const def = SCENARIOS[s.scenario];
        last = Date.now();
        sileo.info({ title: tt(`Kondisi: ${def.label}`, `Now: ${EN[def.label] ?? def.label}`), description: tt(def.description, EN[def.description] ?? def.description), duration: 3500 });
        return;
      }

      const r = s.redistribution;
      const pr = prev.redistribution;
      if (!quiet && r && (r.fromCarId !== pr?.fromCarId || r.toCarId !== pr?.toCarId) && canFire()) {
        last = Date.now();
        sileo.action({
          title: tt("Saran baru", "New advice"),
          description: tt(`Arahkan penumpang Gerbong ${r.fromCarId} ke Gerbong ${r.toCarId}.`, `Guide riders from car ${r.fromCarId} to car ${r.toCarId}.`),
          duration: 4500,
          button: { title: tt("Lihat di 3D", "See it in 3D"), onClick: () => useThemisStore.getState().focusRecommendation() },
        });
        return;
      }

      const red = countByDensity(s.cars).RED;
      const prevRed = countByDensity(prev.cars).RED;
      if (red > prevRed && canFire()) {
        last = Date.now();
        sileo.warning({ title: tt(`${red} gerbong padat`, `${red} cars are full`), description: tt("Ada gerbong baru yang melewati 70%.", "Another car has passed 70%."), duration: 3500 });
      }
    });
  }, []);
}
