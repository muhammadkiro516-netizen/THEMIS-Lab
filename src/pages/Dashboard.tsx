import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { Toaster } from "sileo";
import { tt, useLang } from "@/lib/lang";
import "sileo/styles.css";
import { Header } from "@/components/layout/Header";
import { LeftPanel } from "@/components/layout/LeftPanel";
import { RightPanel } from "@/components/layout/RightPanel";
import { Scene } from "@/three/Scene";
import { TrainDiagram2D } from "@/components/view/TrainDiagram2D";
import { ViewToggle } from "@/components/view/ViewToggle";
import { Legend3D } from "@/components/view/Legend3D";
import { CarStrip } from "@/components/panels/CarStrip";
import { PeronCard } from "@/components/panels/PeronCard";
import { usePeron } from "@/three/peron/usePeron";
import { InsightBar } from "@/components/panels/InsightBar";
import { ScenarioSwitcher } from "@/components/panels/ScenarioSwitcher";
import { CabinCameraPanel } from "@/components/panels/CabinCameraPanel";
import { LoadingOverlay, useSceneReady } from "@/components/ui/LoadingOverlay";
import { Tour, TOUR_KEY } from "@/components/onboarding/Tour";
import { useThemisStore } from "@/store/useThemisStore";
import { useDashboardToasts } from "@/hooks/useDashboardToasts";
import { useIsNarrow, useIsSmall } from "@/lib/useIsSmall";
import { BRAND } from "@/lib/theme";
import { SIMULATION_TICK_MS } from "@/lib/constants";
import { useJourneyDriver } from "@/store/useJourney";
import { useAutoAnnouncer } from "@/store/useVoice";
import { isDemoMode, isShotMode, markReady } from "@/lib/shot";
import { useShotParams } from "@/lib/shotParams";
import { prefetchVariants } from "@/three/models";
import { CabinLab } from "@/cabin/CabinLab";
import { GlBoundary, NoGl } from "@/components/ui/GlBoundary";
import { hasWebGL } from "@/lib/gl";
import { useCabinLab } from "@/cabin/useCabinLab";
import { SiteNav } from "@/components/layout/SiteNav";
import { UjiExplainer } from "@/components/panels/UjiExplainer";

/**
 * Alur baca dashboard (atas → bawah):
 *   1. Pilih kondisi kereta   (ScenarioSwitcher)
 *   2. Apa yang harus dilakukan (InsightBar)
 *   3. Lihat di 3D            (viewport + legenda)
 *   4. Pilih gerbong          (CarStrip) → detail di panel kanan
 */
export function Dashboard() {
  const [firstRun] = useState(() => !isShotMode() && !isDemoMode() && !localStorage.getItem(TOUR_KEY));
  const step = useThemisStore((s) => s.step);
  const isLive = useThemisStore((s) => s.isLive);
  const viewMode = useThemisStore((s) => s.viewMode);
  const setTourStep = useThemisStore((s) => s.setTourStep);
  const tourOpen = useThemisStore((s) => s.tourStep != null);
  const small = useIsSmall();
  const narrow = useIsNarrow();
  const sceneReady = useSceneReady();
  const labOpen = useCabinLab((s) => s.open);
  const focusKind = useThemisStore((s) => s.cameraFocus.kind);

  const peron = usePeron((s) => s.on);

  useDashboardToasts();

  // Simulasi dummy tick — dijeda selama tur agar penjelasan tidak "bergerak".
  useEffect(() => {
    if (!isLive || tourOpen || peron) return;
    const id = setInterval(() => step(), SIMULATION_TICK_MS);
    return () => clearInterval(id);
  }, [isLive, tourOpen, peron, step]);

  // Prefetch varian GLB (medium/high) setelah load awal — jaga TTI tetap cepat.
  useEffect(() => {
    if (isDemoMode()) return; // demo 2D: jangan unduh model 3D
    const id = setTimeout(() => prefetchVariants(), 2500);
    return () => clearTimeout(id);
  }, []);

  // Kunjungan pertama: langsung putar satu kedatangan kereta. Panduan hanya muncul bila diminta.
  useEffect(() => {
    // Tanpa WebGL: jangan putar kedatangan 3D otomatis; pesan dan tombol 2D yang tampil.
    if (!firstRun || !sceneReady || !hasWebGL()) return;
    const id = setTimeout(() => {
      localStorage.setItem(TOUR_KEY, "1");
      usePeron.getState().start();
    }, 600);
    return () => clearTimeout(id);
  }, [firstRun, sceneReady]);

  // Mesin fase perjalanan (zona diam) + pengumuman suara mode Otomatis.
  useJourneyDriver(!isLive);
  useAutoAnnouncer();

  // Parameter URL demo/screenshot: phase, scenario, view, focus, cvd, lab, labn.
  useShotParams();

  // Penanda siap untuk skrip screenshot.
  useEffect(() => {
    markReady(viewMode === "2d" || sceneReady);
    return () => markReady(false);
  }, [viewMode, sceneReady]);

  return (
    <div className="flex min-h-dvh flex-col gap-2.5 bg-canvas p-2.5 lg:h-dvh lg:overflow-hidden">
      {!isShotMode() && <SiteNav active="uji" mode="bar" />}
      <Header onHelp={() => setTourStep(0)} underNav={!isShotMode()} />
      {!isShotMode() && <UjiExplainer />}

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 lg:flex-row">
        {!narrow && !peron && <LeftPanel />}

        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5">
          {!peron && <ScenarioSwitcher />}
          {peron ? <PeronCard /> : <InsightBar />}

          <div
            className="relative isolate h-[58vh] min-h-[320px] overflow-hidden rounded-[14px] border border-line bg-tint lg:h-auto lg:flex-1"
            data-tour="viewport"
          >
            {viewMode === "3d" ? (
              <>
                {/* Saat Lab Kamera terbuka, kanvas 3D utama dijeda (lihat Scene). */}
                <div className="absolute inset-0" style={{ visibility: labOpen ? "hidden" : "visible" }}>
                  <GlBoundary
                    fallback={<NoGl onTwoD={() => { usePeron.getState().stop(); useThemisStore.getState().setViewMode("2d"); }} />}
                  >
                    <Scene />
                  </GlBoundary>
                </div>
                <LoadingOverlay />
                {!peron && <Legend3D />}
              </>
            ) : (
              <TrainDiagram2D />
            )}
            {!peron && <ViewToggle />}
            {!peron && focusKind !== "peron" && <PeronButton flat={viewMode === "2d"} />}
            {viewMode === "3d" && !peron && focusKind !== "peron" && (
              <div className="absolute right-3 top-3 z-50 hidden sm:block">
                <CabinCameraPanel />
              </div>
            )}
          </div>

          {!peron && viewMode === "3d" && <CarStrip />}
        </main>

        {!peron && <RightPanel withStatus={narrow} />}
      </div>

      {!isShotMode() && <Toaster position={small ? "top-center" : "bottom-right"} theme="light" options={{ fill: BRAND.ink }} />}
      <Tour firstRun={false} />
      {labOpen && <CabinLab />}
    </div>
  );
}

/** Tombol utama di atas 3D: putar satu kedatangan kereta. */
function PeronButton({ flat }: { flat: boolean }) {
  useLang();
  const start = usePeron((s) => s.start);
  return (
    <button
      onClick={() => start()}
      className={`btn-signal pointer-events-auto absolute z-50 inline-flex min-h-12 items-center gap-2 rounded-full px-5 py-2.5 text-body font-bold shadow-float ${flat ? "bottom-3 right-3" : "left-3 top-[76px] 2xl:left-1/2 2xl:top-3 2xl:-translate-x-1/2"}`}
    >
      <Play size={16} /> {tt("Putar: kereta datang", "Play: a train arrives")}
    </button>
  );
}

