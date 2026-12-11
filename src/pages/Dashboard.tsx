import { useEffect, useState } from "react";
import { Toaster } from "sileo";
import "sileo/styles.css";
import { Header } from "@/components/layout/Header";
import { LeftPanel } from "@/components/layout/LeftPanel";
import { RightPanel } from "@/components/layout/RightPanel";
import { Scene } from "@/three/Scene";
import { TrainDiagram2D } from "@/components/view/TrainDiagram2D";
import { ViewToggle } from "@/components/view/ViewToggle";
import { Legend3D } from "@/components/view/Legend3D";
import { CarStrip } from "@/components/panels/CarStrip";
import { InsightBar } from "@/components/panels/InsightBar";
import { ScenarioSwitcher } from "@/components/panels/ScenarioSwitcher";
import { CabinCameraPanel } from "@/components/panels/CabinCameraPanel";
import { LoadingOverlay, useSceneReady } from "@/components/ui/LoadingOverlay";
import { Tour, TOUR_KEY } from "@/components/onboarding/Tour";
import { useThemisStore } from "@/store/useThemisStore";
import { useDashboardToasts } from "@/hooks/useDashboardToasts";
import { useIsSmall } from "@/lib/useIsSmall";
import { BRAND } from "@/lib/theme";
import { SIMULATION_TICK_MS } from "@/lib/constants";
import { useJourneyDriver } from "@/store/useJourney";
import { useAutoAnnouncer } from "@/store/useVoice";
import { isShotMode, markReady } from "@/lib/shot";
import { prefetchVariants } from "@/three/models";
import { CabinLab } from "@/cabin/CabinLab";
import { useCabinLab } from "@/cabin/useCabinLab";

/**
 * Alur baca dashboard (atas → bawah):
 *   1. Pilih kondisi kereta   (ScenarioSwitcher)
 *   2. Apa yang harus dilakukan (InsightBar)
 *   3. Lihat di 3D            (viewport + legenda)
 *   4. Pilih gerbong          (CarStrip) → detail di panel kanan
 */
export function Dashboard() {
  const [firstRun] = useState(() => !isShotMode() && !localStorage.getItem(TOUR_KEY));
  const step = useThemisStore((s) => s.step);
  const isLive = useThemisStore((s) => s.isLive);
  const viewMode = useThemisStore((s) => s.viewMode);
  const setTourStep = useThemisStore((s) => s.setTourStep);
  const tourOpen = useThemisStore((s) => s.tourStep != null);
  const small = useIsSmall();
  const sceneReady = useSceneReady();
  const labOpen = useCabinLab((s) => s.open);
  const focusKind = useThemisStore((s) => s.cameraFocus.kind);

  useDashboardToasts();

  // Simulasi dummy tick — dijeda selama tur agar penjelasan tidak "bergerak".
  useEffect(() => {
    if (!isLive || tourOpen) return;
    const id = setInterval(() => step(), SIMULATION_TICK_MS);
    return () => clearInterval(id);
  }, [isLive, tourOpen, step]);

  // Prefetch varian GLB (medium/high) setelah load awal — jaga TTI tetap cepat.
  useEffect(() => {
    const id = setTimeout(() => prefetchVariants(), 2500);
    return () => clearTimeout(id);
  }, []);

  // Tur otomatis pada kunjungan pertama, setelah model 3D siap.
  useEffect(() => {
    if (!firstRun || !sceneReady) return;
    const id = setTimeout(() => setTourStep(0), 500);
    return () => clearTimeout(id);
  }, [firstRun, sceneReady, setTourStep]);

  // Mesin fase perjalanan (zona diam) + pengumuman suara mode Otomatis.
  useJourneyDriver(!isLive);
  useAutoAnnouncer();

  // Tautan langsung ke Lab Kamera: #/dashboard?lab=3 (dipakai skrip screenshot).
  useEffect(() => {
    const m = window.location.hash.match(/[?&]lab=(\d+)/);
    if (m) useCabinLab.getState().openLab(Math.min(10, Math.max(1, Number(m[1]))));
  }, []);

  // Penanda siap untuk skrip screenshot.
  useEffect(() => {
    markReady(viewMode === "2d" || sceneReady);
    return () => markReady(false);
  }, [viewMode, sceneReady]);

  return (
    <div className="flex min-h-dvh flex-col gap-2.5 bg-canvas p-2.5 lg:h-dvh lg:overflow-hidden">
      <Header onHelp={() => setTourStep(0)} />

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 lg:flex-row">
        {!small && <LeftPanel />}

        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5">
          <ScenarioSwitcher />
          <InsightBar />

          <div
            className="relative isolate h-[52vh] min-h-[320px] overflow-hidden rounded-[14px] border border-line bg-tint lg:h-auto lg:flex-1"
            data-tour="viewport"
          >
            {viewMode === "3d" ? (
              <>
                {/* Saat Lab Kamera terbuka, kanvas 3D utama dijeda (lihat Scene). */}
                <div className="absolute inset-0" style={{ visibility: labOpen ? "hidden" : "visible" }}>
                  <Scene />
                </div>
                <LoadingOverlay />
                <Legend3D />
              </>
            ) : (
              <TrainDiagram2D />
            )}
            <ViewToggle />
            {viewMode === "3d" && focusKind !== "peron" && (
              <div className="absolute right-3 top-3 z-50 hidden sm:block">
                <CabinCameraPanel />
              </div>
            )}
          </div>

          {viewMode === "3d" && <CarStrip />}
        </main>

        <RightPanel withStatus={small} />
      </div>

      {!isShotMode() && <Toaster position={small ? "top-center" : "bottom-right"} theme="light" options={{ fill: BRAND.ink }} />}
      <Tour firstRun={firstRun} />
      {labOpen && <CabinLab />}
    </div>
  );
}

