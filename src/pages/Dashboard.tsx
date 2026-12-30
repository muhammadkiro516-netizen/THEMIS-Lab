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
import { SIMULATION_TICK_MS, ANNOUNCE_MIN_GAP_MS } from "@/lib/constants";
import { prefetchVariants } from "@/three/models";
import { CabinLab } from "@/cabin/CabinLab";
import { useCabinLab } from "@/cabin/useCabinLab";
import type { Announcement } from "@/types";

/**
 * Alur baca dashboard (atas → bawah):
 *   1. Pilih kondisi kereta   (ScenarioSwitcher)
 *   2. Apa yang harus dilakukan (InsightBar)
 *   3. Lihat di 3D            (viewport + legenda)
 *   4. Pilih gerbong          (CarStrip) → detail di panel kanan
 */
export function Dashboard() {
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [firstRun] = useState(() => !localStorage.getItem(TOUR_KEY));
  const step = useThemisStore((s) => s.step);
  const isLive = useThemisStore((s) => s.isLive);
  const viewMode = useThemisStore((s) => s.viewMode);
  const setTourStep = useThemisStore((s) => s.setTourStep);
  const tourOpen = useThemisStore((s) => s.tourStep != null);
  const small = useIsSmall();
  const narrow = useIsNarrow();
  const sceneReady = useSceneReady();
  const labOpen = useCabinLab((s) => s.open);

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
    const id = setTimeout(() => prefetchVariants(), 2500);
    return () => clearTimeout(id);
  }, []);

  // Tur otomatis pada kunjungan pertama, setelah model 3D siap.
  useEffect(() => {
    if (!firstRun || !sceneReady) return;
    const id = setTimeout(() => setTourStep(0), 500);
    return () => clearTimeout(id);
  }, [firstRun, sceneReady, setTourStep]);

  // Voice announcement: dipisah dari laju data. Dicek berkala, tetapi hanya
  // diucapkan bila isi pengumuman berubah DAN sudah lewat jeda minimum.
  useEffect(() => {
    if (!voiceEnabled) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    let lastKey = "";
    let lastAt = 0;

    const tryAnnounce = () => {
      const current = useThemisStore.getState().announcement;
      if (!current) return;
      const key = `${current.fromCarId}>${current.toCarId}:${current.textId}`;
      if (key === lastKey) return;
      const now = Date.now();
      if (lastAt !== 0 && now - lastAt < ANNOUNCE_MIN_GAP_MS) return;
      lastKey = key;
      lastAt = now;
      speakAnnouncement(synth, current);
    };

    tryAnnounce();
    const id = window.setInterval(tryAnnounce, 1500);
    return () => {
      window.clearInterval(id);
      synth.cancel();
    };
  }, [voiceEnabled]);

  return (
    <div className="flex min-h-dvh flex-col gap-2.5 bg-canvas p-2.5 lg:h-dvh lg:overflow-hidden">
      <Header
        voiceEnabled={voiceEnabled}
        onToggleVoice={() => setVoiceEnabled((v) => !v)}
        onHelp={() => setTourStep(0)}
      />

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
                  <Scene />
                </div>
                <LoadingOverlay />
                {!peron && <Legend3D />}
              </>
            ) : (
              <TrainDiagram2D />
            )}
            {!peron && <ViewToggle />}
            {viewMode === "3d" && !peron && <PeronButton />}
            {viewMode === "3d" && !peron && (
              <div className="absolute right-3 top-3 z-50 hidden sm:block">
                <CabinCameraPanel />
              </div>
            )}
          </div>

          {!peron && <CarStrip />}
        </main>

        {!peron && <RightPanel withStatus={narrow} />}
      </div>

      <Toaster position={small ? "top-center" : "bottom-right"} theme="light" options={{ fill: BRAND.ink }} />
      <Tour firstRun={firstRun} />
      {labOpen && <CabinLab />}
    </div>
  );
}

/** Tombol utama di atas 3D: putar satu kedatangan kereta. */
function PeronButton() {
  useLang();
  const start = usePeron((s) => s.start);
  return (
    <button
      onClick={() => start()}
      className="btn-signal pointer-events-auto absolute left-3 top-[76px] z-50 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-body font-bold shadow-float 2xl:left-1/2 2xl:top-3 2xl:-translate-x-1/2"
    >
      <Play size={16} /> {tt("Putar: kereta datang", "Play: a train arrives")}
    </button>
  );
}

/** Ucapkan pengumuman dua bahasa: chime, Indonesia, lalu Inggris. */
function speakAnnouncement(synth: SpeechSynthesis, current: Announcement) {
  synth.cancel();

  const pickVoice = (prefix: string) =>
    synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith(prefix)) ?? null;

  const idU = new SpeechSynthesisUtterance(current.textId ?? current.text);
  idU.lang = "id-ID";
  idU.rate = 1;
  const idVoice = pickVoice("id");
  if (idVoice) idU.voice = idVoice;

  const enU = new SpeechSynthesisUtterance(current.textEn ?? current.text);
  enU.lang = "en-US";
  enU.rate = 0.98;
  const enVoice = pickVoice("en");
  if (enVoice) enU.voice = enVoice;

  // Ucapkan versi Inggris setelah versi Indonesia selesai.
  idU.onend = () => synth.speak(enU);

  playTrainChime();
  window.setTimeout(() => synth.speak(idU), 900);
}

/** Chime dua nada menjelang pengumuman — meniru pengeras suara KRL. */
function playTrainChime() {
  if (typeof window === "undefined") return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  try {
    const ctx = new AC();
    const now = ctx.currentTime;
    [587.33, 440].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = now + i * 0.42;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.55);
    });
    setTimeout(() => ctx.close(), 1600);
  } catch {
    /* AudioContext diblokir — abaikan. */
  }
}
