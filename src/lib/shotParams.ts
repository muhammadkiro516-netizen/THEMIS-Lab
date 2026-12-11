import { useEffect } from "react";
import { takeSnapshot, useJourney } from "@/store/useJourney";
import { useThemisStore } from "@/store/useThemisStore";
import { useA11y, type CvdMode } from "@/store/useA11y";
import { useCabinLab } from "@/cabin/useCabinLab";
import type { JourneyPhase } from "@/engine/journey";
import type { ScenarioName } from "@/types";
import { SCENARIOS } from "@/engine/scenarios";
import { isDemoMode, isShotMode } from "@/lib/shot";
import { DASH_TRAIN, useOps } from "@/store/useOps";

function param(name: string): string | null {
  const m = window.location.hash.match(new RegExp(`[?&]${name}=([^&]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Parameter URL untuk demo dan skrip screenshot (dibaca sekali saat halaman dibuka):
 *   phase=RUNNING|APPROACH|DWELL   scenario=peak_hour   view=2d|3d   focus=peron
 *   cvd=protan|deutan|gray         lab=3  labn=120
 *   ok=1 (hanya mode shot) → saran layar peron sudah disetujui petugas
 *   demo=1  → Jam Sibuk, 2D, 6×, saran aktif (RUNNING), tur mati
 * Mode `?shot=1` juga menyetel kecepatan 1× agar fase tidak cepat berganti.
 */
export function useShotParams() {
  useEffect(() => {
    if (isShotMode()) {
      useJourney.getState().setSpeed(1);
      // Kendali kecil untuk skrip video demo (hanya mode shot).
      (window as unknown as Record<string, unknown>).__themis = {
        jumpTo: (p: JourneyPhase) => useJourney.getState().jumpTo(p),
      };
    }
    if (isDemoMode()) {
      useThemisStore.getState().setScenario("peak_hour");
      useJourney.setState({ snapshot: takeSnapshot(useJourney.getState().j), speed: 6 }); // tidak menimpa kecepatan tersimpan
      useJourney.getState().jumpTo("RUNNING");
    }
    const sc = param("scenario");
    if (sc && sc in SCENARIOS) {
      useThemisStore.getState().setScenario(sc as ScenarioName);
      // Isyarat peron memakai snapshot ukur: ambil ulang agar sama dengan skenario yang diminta.
      const js = useJourney.getState();
      useJourney.setState({ snapshot: takeSnapshot(js.j) });
    }
    const view = param("view");
    if (view === "2d" || view === "3d") useThemisStore.getState().setViewMode(view);
    const ph = param("phase");
    if (ph === "RUNNING" || ph === "APPROACH" || ph === "DWELL") useJourney.getState().jumpTo(ph as JourneyPhase);
    const cvd = param("cvd");
    if (cvd === "protan" || cvd === "deutan" || cvd === "gray") useA11y.getState().setCvd(cvd as CvdMode);
    const focus = param("focus");
    if (focus === "peron") window.setTimeout(() => useThemisStore.getState().focusCamera({ kind: "peron" }), 600);
    if (isShotMode() && param("ok") === "1") {
      const j = useJourney.getState().j;
      useOps.getState().decide(DASH_TRAIN, "kereta di layar peron", j.toIndex, "setuju");
    }
    const lab = param("lab");
    if (lab) {
      useCabinLab.getState().openLab(Math.min(10, Math.max(1, Number(lab) || 1)));
      const cams = param("cams");
      if (cams === "cli125_2" || cams === "themis4") useCabinLab.getState().setCamPreset(cams);
      const n = Number(param("labn"));
      if (n > 0) window.setTimeout(() => useCabinLab.getState().setManualCount(Math.min(260, n)), 300);
    }
  }, []);
}
