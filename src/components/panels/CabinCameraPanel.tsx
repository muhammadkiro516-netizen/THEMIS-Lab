import { tt } from "@/lib/lang";
import { useEffect, useRef, useState } from "react";
import { Camera, ChevronDown, ChevronUp, ScanLine } from "lucide-react";
import { useCabinLab } from "@/cabin/useCabinLab";
import { useThemisStore } from "@/store/useThemisStore";
import { useJourney, gateOf } from "@/store/useJourney";
import { DENSITY_COLOR, DENSITY_LABEL, UNSURE_COLOR, percent } from "@/lib/format";
import { isLocked } from "@/engine/platformCue";
import { CAMERAS } from "@/cabin/layout";
import { CabinPreviewSim } from "@/cabin/previewSim";
import { PREVIEW_PX, SCAN_PERIOD_S, drawFrame, newScan } from "@/cabin/previewRender";

/**
 * Pratinjau kamera kabin di dasbor — realtime, VISUAL SAJA.
 *
 * Penumpang mengikuti okupansi gerbong di dasbor (× kapasitas), naik/turun lewat
 * pintu saat DWELL, bergoyang saat berjalan, dan sebagian bergeser ke sambungan saat
 * saran aktif. Proyeksi fisheye equidistant sama dengan Lab Kamera. Kanvas 2D kecil
 * pada 15 fps, terpisah dari loop 3D; berhenti saat tab tersembunyi, Lab terbuka,
 * atau panel diciutkan. Angka persen/status = angka dasbor, diperbarui tiap putaran scan.
 */
const FPS = 15;
const CAM_SWITCH_S = 6;
const FADE_S = 0.5;

const reducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

interface Latched {
  ratio: number;
  density: keyof typeof DENSITY_LABEL;
  locked: boolean;
  people: number;
}

export function CabinCameraPanel({ className }: { className?: string }) {
  const focusId = useThemisStore((s) => s.selectedCarId ?? s.redistribution?.fromCarId ?? 1);
  const car = useThemisStore((s) => s.cars[focusId - 1]);
  const sat = useThemisStore((s) => s.saturated[focusId] ?? false);
  const openLab = useCabinLab((s) => s.openLab);
  const labOpen = useCabinLab((s) => s.open);
  const phase = useJourney((s) => s.j.phase);
  const [collapsed, setCollapsed] = useState(false);
  const [cam, setCam] = useState(0);
  const [shown, setShown] = useState<Latched | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<{ id: number; sim: CabinPreviewSim } | null>(null);
  const camRef = useRef(0);
  const camTRef = useRef(0);
  const fadeRef = useRef(FADE_S);
  camRef.current = cam;

  // Ganti gerbong fokus → kerumunan baru, langsung terisi sesuai angka dasbor.
  if (car && (!simRef.current || simRef.current.id !== car.carId)) {
    simRef.current = { id: car.carId, sim: new CabinPreviewSim(car.occupancyRatio) };
  }

  const running = !collapsed && !labOpen;

  useEffect(() => {
    if (!running) return;
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const still = reducedMotion();
    const scan = newScan(0);
    let t = 0;
    let last = performance.now();
    let lastCycle = -1;
    let timer = 0;

    const latch = () => {
      const s = useThemisStore.getState();
      const c = s.cars[(simRef.current?.id ?? 1) - 1];
      if (!c || !simRef.current) return;
      setShown({
        ratio: c.occupancyRatio,
        density: c.densityIndicator,
        locked: isLocked(s.saturated[c.carId] ?? false),
        people: simRef.current.sim.inside(),
      });
    };

    const frame = () => {
      const now = performance.now();
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const ref = simRef.current;
      if (!ref) return;
      const s = useThemisStore.getState();
      const c = s.cars[ref.id - 1];
      if (!c) return;
      const jr = useJourney.getState().j;
      t += dt;
      ref.sim.step(dt, c.occupancyRatio, jr.phase);

      // Saran aktif (di luar zona diam): sebagian penumpang bergeser ke sambungan.
      const r = s.redistribution;
      if (r && r.fromCarId === ref.id && gateOf(jr).allowed) {
        ref.sim.leanToward(r.toCarId > ref.id ? 1 : -1, `${r.fromCarId}>${r.toCarId}:${useJourney.getState().segmentNo}`);
      }

      // Kamera berganti otomatis tiap ±6 dtk (jeda lebih lama setelah klik manual).
      camTRef.current += dt;
      if (!still && camTRef.current >= CAM_SWITCH_S) {
        camTRef.current = 0;
        fadeRef.current = 0;
        setCam((k) => (k + 1) % CAMERAS.length);
      }
      fadeRef.current += dt;
      const fadeT = fadeRef.current;

      const locked = isLocked(s.saturated[ref.id] ?? false);
      drawFrame(ctx, {
        cam: camRef.current % CAMERAS.length,
        t,
        agents: ref.sim.crowd.agents,
        scan,
        lighting: useCabinLab.getState().lighting,
        locked,
        running: jr.phase === "RUNNING" || jr.phase === "DEPARTING",
        sweep: !still,
      });
      if (!still && fadeT < FADE_S) {
        ctx.fillStyle = `rgba(0,0,0,${1 - fadeT / FADE_S})`;
        ctx.fillRect(0, 0, PREVIEW_PX, PREVIEW_PX);
      }
      const cycle = Math.floor(t / SCAN_PERIOD_S);
      if (cycle !== lastCycle) {
        lastCycle = cycle;
        latch();
      }
    };

    const loop = () => {
      if (document.hidden) return;
      frame();
    };
    // reduced-motion: diam, satu pembaruan per putaran scan.
    const start = () => {
      window.clearInterval(timer);
      last = performance.now();
      if (document.hidden) return;
      if (still) {
        frame();
        timer = window.setInterval(() => {
          t += SCAN_PERIOD_S - 1 / FPS;
          frame();
        }, SCAN_PERIOD_S * 1000);
      } else timer = window.setInterval(loop, 1000 / FPS);
    };
    const onVis = () => (document.hidden ? window.clearInterval(timer) : start());
    latch();
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [running]);

  if (!car) return null;

  const view = shown ?? {
    ratio: car.occupancyRatio,
    density: car.densityIndicator,
    locked: isLocked(sat),
    people: simRef.current?.sim.inside() ?? 0,
  };
  const color = view.locked ? UNSURE_COLOR : DENSITY_COLOR[view.density];
  const camLabel = `CAM ${String((cam % CAMERAS.length) + 1).padStart(2, "0")} · G${String(car.carId).padStart(2, "0")}`;
  const nextCam = () => {
    // Ganti manual: mulai hitung ulang 6 dtk dari klik ini.
    camTRef.current = 0;
    fadeRef.current = 0;
    setCam((k) => (k + 1) % CAMERAS.length);
  };

  return (
    <div
      data-tour="cabin-lab"
      data-preview="cabin"
      className={`pointer-events-auto w-44 overflow-hidden rounded-xl border border-white/10 bg-ink text-left shadow-[0_12px_30px_-12px_rgba(10,13,26,0.8)] sm:w-48 ${className ?? ""}`}
    >
      <div className="flex items-center justify-between gap-1 px-2 py-1">
        <span className="flex min-w-0 items-center gap-1 whitespace-nowrap font-mono text-[10px] uppercase tracking-wide text-white/75">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full bg-high ${running ? "animate-pulse-dot" : ""}`} />
          Live <Camera size={10} className="shrink-0" /> <span data-cam-label>{camLabel}</span>
        </span>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Buka pratinjau kamera" : "Ciutkan pratinjau kamera"}
          aria-expanded={!collapsed}
          className="rounded p-0.5 text-white/60 hover:bg-white/10 hover:text-white"
        >
          {collapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
        </button>
      </div>

      {!collapsed && (
        <div className="relative aspect-square overflow-hidden bg-black">
          <button
            type="button"
            onClick={nextCam}
            title="Klik untuk ganti kamera"
            aria-label={`Pratinjau kamera fisheye gerbong ${car.carId}, ${camLabel}. Klik untuk ganti kamera.`}
            className="absolute inset-0 block h-full w-full cursor-pointer"
          >
            <canvas ref={canvasRef} width={PREVIEW_PX} height={PREVIEW_PX} className="h-full w-full" />
          </button>
          {phase === "DWELL" && (
            <span className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-1.5 py-0.5 font-mono text-[9px] text-white/90">
              {tt("pintu terbuka, saran berhenti", "doors open, advice off")}
            </span>
          )}
          <button
            type="button"
            onClick={() => openLab(car.carId)}
            title="Buka Lab Kamera & AI gerbong ini"
            className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1 rounded-full bg-accent px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-on-accent shadow-lg transition hover:brightness-110"
          >
            <ScanLine size={11} /> Buka Lab Kamera AI
          </button>
        </div>
      )}

      <div className="px-2 py-1.5">
        <span
          data-preview-status
          className="flex items-center gap-1 font-mono text-label font-bold transition-colors duration-700"
          style={{ color }}
        >
          <span className="h-1.5 w-1.5 rounded-full transition-colors duration-700" style={{ background: color }} />
          <span key={`${view.locked}-${view.density}-${Math.round(view.ratio * 100)}`} className="animate-fade-in">
            {view.locked ? "Tidak pasti · tidak disarankan" : `${percent(view.ratio)} ${DENSITY_LABEL[view.density]}`}
          </span>
        </span>
        <span data-preview-people className="mt-0.5 block font-mono text-[9px] text-white/55">
          {tt(`sekitar ${view.people} orang, simulasi`, `about ${view.people} people, simulated`)}
        </span>
      </div>
    </div>
  );
}
