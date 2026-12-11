import { useEffect } from "react";
import { sileo } from "sileo";
import { useThemisStore } from "@/store/useThemisStore";
import { SCENARIOS } from "@/engine/scenarios";
import { countByDensity } from "@/engine/simulation";
import { useJourney } from "@/store/useJourney";
import { adviceAllowed } from "@/engine/journey";
import { isShotMode } from "@/lib/shot";

const THROTTLE_MS = 8000;

/**
 * Notifikasi (Sileo) hanya untuk kejadian yang perlu diperhatikan:
 *  - kondisi kereta diganti user
 *  - saran perpindahan berubah
 *  - jumlah gerbong padat bertambah
 * Dibatasi maks. 1 per 8 detik (kecuali ganti kondisi) dan diam selama tur.
 */
export function useDashboardToasts() {
  useEffect(() => {
    let last = 0;
    const canFire = () => Date.now() - last > THROTTLE_MS;

    if (isShotMode()) return;
    return useThemisStore.subscribe((s, prev) => {
      if (s.tourStep != null) return;
      // Zona diam: tidak ada toast saran (antrean dibuang, bukan ditunda).
      const quiet = !adviceAllowed(useJourney.getState().j);

      if (s.scenario !== prev.scenario) {
        const def = SCENARIOS[s.scenario];
        last = Date.now();
        sileo.info({ title: `Kondisi: ${def.label}`, description: def.description, duration: 3500 });
        return;
      }

      const r = s.redistribution;
      const pr = prev.redistribution;
      if (!quiet && r && (r.fromCarId !== pr?.fromCarId || r.toCarId !== pr?.toCarId) && canFire()) {
        last = Date.now();
        sileo.action({
          title: "Saran baru",
          description: `Arahkan penumpang Gerbong ${r.fromCarId} ke Gerbong ${r.toCarId}.`,
          duration: 4500,
          button: { title: "Lihat di 3D", onClick: () => useThemisStore.getState().focusRecommendation() },
        });
        return;
      }

      const red = countByDensity(s.cars).RED;
      const prevRed = countByDensity(prev.cars).RED;
      if (red > prevRed && canFire()) {
        last = Date.now();
        sileo.warning({ title: `${red} gerbong padat`, description: "Ada gerbong baru yang melewati 70%.", duration: 3500 });
      }
    });
  }, []);
}
