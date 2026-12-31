import { GlBoundary, NoGl } from "@/components/ui/GlBoundary";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, EyeOff, Info, Microscope, Moon, Play, PowerOff, RotateCcw, Square, Sun, SunDim } from "lucide-react";
import { CabinCanvas, CamLabels } from "@/cabin/CabinScene";
import { FisheyeFeed, trackerRef } from "@/cabin/FisheyeFeed";
import { Bedah } from "@/cabin/Bedah";
import { FloorMap, type FloorView } from "@/cabin/FloorMap";
import { CAMERAS, CAM_PRESET_LABEL, CAM_PRESET_NOTE, CAPACITY, MAX_PASSENGERS, type CamPresetId } from "@/cabin/layout";
import { LIGHTING_META, useCabinLab, type FeedLayer, type Lighting } from "@/cabin/useCabinLab";
import { crowdRef } from "@/cabin/shared";
import { SAT_GUARD, calibrate } from "@/cabin/vision";
import { useAutoDemo } from "@/cabin/useAutoDemo";
import { GenButton, GenPanel } from "@/cabin/GenPanel";
import { useThemisStore } from "@/store/useThemisStore";
import { classifyOccupancy } from "@/engine/density";
import { DENSITY_COLOR, DENSITY_LABEL, UNSURE_COLOR, dec, passengersToMove, percent } from "@/lib/format";
import { StatusGlyph } from "@/components/ui/StatusGlyph";
import { isLocked, levelFor } from "@/engine/platformCue";
import { useAdviceGate } from "@/store/useJourney";
import { BRAND, CONTROL } from "@/lib/theme";
import { cn } from "@/lib/cn";
import { FUSION_THRESHOLD } from "@/lib/constants";
import { tt, useLang } from "@/lib/lang";

const LIGHT_ICON: Record<Lighting, typeof Sun> = {
  day: Sun,
  night: Moon,
  glare: SunDim,
  blocked: EyeOff,
  blackout: PowerOff,
};

const LAYERS: { id: FeedLayer; label: string }[] = [
  { id: "scan", label: "Scan" },
  { id: "mask", label: "Lantai" },
  { id: "track", label: "Lacak" },
  { id: "raw", label: "Asli" },
];

/**
 * Lab Kamera & AI — "masuk" ke satu gerbong:
 * kerumunan 3D, 4 kamera fisheye plafon yang benar-benar merender kabin,
 * dan pipeline visi yang menghitung okupansi dari piksel bingkai.
 */
export function CabinLab() {
  useLang();
  const close = useCabinLab((s) => s.close);
  const demo = useAutoDemo();
  const [bedah, setBedah] = useState(false);

  useEffect(() => {
    if (import.meta.env.DEV) {
      // Kait uji/kalibrasi (hanya mode dev).
      (window as unknown as Record<string, unknown>).__lab = {
        agents: () => crowdRef.current.agents, counts: () => ({ boarded: crowdRef.current.boarded, alighted: crowdRef.current.alighted }), tracker: () => trackerRef.current, store: useCabinLab,
        fill: (n: number) => {
          crowdRef.current.fillInstant(n);
          useCabinLab.getState().setManualCount(n);
        },
        stats: () => useCabinLab.getState().stats,
        crowd: () => {
          const a = crowdRef.current.agents;
          return {
            seated: a.filter((x) => x.seat >= 0).length,
            standing: a.filter((x) => x.slot >= 0).length,
            moving: a.filter((x) => x.path.length > 0).length,
          };
        },
        moving: () =>
          crowdRef.current.agents
            .filter((x) => x.path.length > 0)
            .slice(0, 6)
            .map((x) => ({ s: x.state, x: +x.x.toFixed(2), z: +x.z.toFixed(2), seat: x.seat, slot: x.slot, path: x.path })),
        set: (p: Partial<ReturnType<typeof useCabinLab.getState>>) => useCabinLab.setState(p),
      };
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // keluar lab → dasbor kembali ke skenario
      useThemisStore.getState().clearOverrides();
    };
  }, [close]);

  return (
    <div className="fixed inset-0 z-[90] flex flex-col gap-2 overflow-y-auto bg-cr-bg p-2 text-white lg:overflow-hidden">
      <LabHeader onBedah={() => { demo.stop(); setBedah(true); }} />
      {bedah && <Bedah onClose={() => setBedah(false)} />}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="scrollbar-slim flex min-h-0 flex-col gap-2 lg:overflow-y-auto">
          <div className="relative h-[46vh] min-h-[300px] shrink-0 overflow-hidden rounded-[14px] bg-cr-panel lg:h-auto lg:min-h-[240px] lg:flex-1 lg:shrink">
            <GlBoundary fallback={<NoGl />}>
              <CabinCanvas />
            </GlBoundary>
            <CamLabels />
            <SceneOverlay demo={demo} />
          </div>
          <Controls />
          <FloorCard />
        </div>
        <div className="scrollbar-slim flex min-h-0 flex-col gap-2 lg:overflow-y-auto">
          <FeedCard />
          <ResultCard />
          <PipelineCard />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bagian kecil                                                        */
/* ------------------------------------------------------------------ */

/** Judul bagian kecil — huruf kalimat, tanpa kapital berjarak lebar. */
function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("text-[13px] font-semibold leading-tight text-white/70", className)}>{children}</div>;
}

/** Ikon "i": penjelasan panjang dipindah ke tooltip. */
function InfoTip({ text }: { text: string }) {
  return (
    <span tabIndex={0} aria-label={text} className="tip inline-grid h-4 w-4 cursor-help place-items-center rounded-full text-white/55 outline-none hover:text-white focus-visible:text-white">
      <Info size={12} />
      <span className="tip-bubble rounded-[8px] bg-white px-2.5 py-1.5 text-left font-sans text-[11px] font-medium normal-case leading-snug tracking-normal text-cr-bg shadow-xl">
        {text}
      </span>
    </span>
  );
}

/** Angka beranimasi 300 ms saat berubah (menulis langsung ke DOM, tanpa render ulang). */
export function TweenNumber({ value, format, ms = 350 }: { value: number; format: (v: number) => string; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const fmt = useRef(format);
  fmt.current = format;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    const to = value;
    if (Math.abs(to - from) < 1e-4) {
      el.textContent = fmt.current(to);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - p, 3); // ease-out
      shown.current = from + (to - from) * e;
      el.textContent = fmt.current(shown.current);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span ref={ref}>{format(shown.current)}</span>;
}

/** Tab bergaya tombol panel kendali. */
function Seg({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) {
  return (
    <div className="flex gap-0.5 rounded-[9px] bg-cr-bg p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-[7px] px-2.5 py-1 text-[12.5px] font-semibold transition-colors duration-150",
            value === o.id ? "bg-white text-cr-bg" : "text-white/65 hover:text-white",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function LabHeader({ onBedah }: { onBedah: () => void }) {
  const preset = useCabinLab((s) => s.camPreset);
  const setPreset = useCabinLab((s) => s.setCamPreset);
  const close = useCabinLab((s) => s.close);
  const carId = useCabinLab((s) => s.carId);
  const setCar = useCabinLab((s) => s.setCar);
  const cars = useThemisStore((s) => s.cars);
  const overrides = useThemisStore((s) => s.overrides);
  const r = useThemisStore((s) => s.redistribution);
  const satMap = useThemisStore((s) => s.saturated);

  return (
    <header className="relative flex flex-wrap items-center gap-3 px-1 pb-2.5 pt-0.5">
      <span aria-hidden className="safety-line absolute inset-x-0 bottom-0 opacity-80" />
      <button onClick={close} className="btn-cr inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-label font-semibold">
        <ArrowLeft size={14} /> Dasbor
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="flex items-baseline gap-2 font-display text-[19px] font-bold leading-tight">
          Lab Kamera &amp; AI
          <span className="num rounded-[6px] bg-white px-1.5 text-[16px] leading-snug text-cr-bg">G{String(carId).padStart(2, "0")}</span>
        </h1>
        <p className="truncate text-[12.5px] text-white/65" title={CAM_PRESET_NOTE[preset]}>
          {CAM_PRESET_LABEL[preset]} · okupansi dihitung dari piksel
        </p>
      </div>
      <div className="flex rounded-[9px] bg-white/10 p-0.5" role="radiogroup" aria-label="Preset kamera">
        {(Object.keys(CAM_PRESET_LABEL) as CamPresetId[]).map((id) => (
          <button
            key={id}
            role="radio"
            aria-checked={preset === id}
            onClick={() => setPreset(id)}
            title={CAM_PRESET_NOTE[id]}
            className={cn("rounded-[7px] px-2 py-1 text-[12px] font-semibold", preset === id ? "bg-white text-cr-bg" : "text-white/75 hover:text-white")}
          >
            {CAM_PRESET_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Pilih gerbong">
        {cars.map((c) => {
          const active = c.carId === carId;
          const locked = isLocked(satMap[c.carId]);
          const col = locked ? UNSURE_COLOR : DENSITY_COLOR[c.densityIndicator];
          const isFrom = r?.fromCarId === c.carId;
          const isTo = r?.toCarId === c.carId;
          return (
            <button
              key={c.carId}
              onClick={() => setCar(c.carId)}
              title={`Gerbong ${c.carId}: ${locked ? "Tidak pasti · tidak disarankan" : `${percent(c.occupancyRatio)} · ${DENSITY_LABEL[c.densityIndicator]}`}`}
              aria-label={`Gerbong ${c.carId}, ${locked ? "tidak pasti, tidak disarankan" : `${percent(c.occupancyRatio)}, ${DENSITY_LABEL[c.densityIndicator]}`}`}
              aria-pressed={active}
              className={cn(
                "relative flex w-[50px] flex-col items-center overflow-visible rounded-[8px] px-1 pb-1 pt-1.5 transition-[transform,background-color] duration-200 ease-out",
                active ? "-translate-y-0.5 bg-cr-raise shadow-[0_6px_14px_-8px_rgba(255,106,19,0.8)]" : "bg-cr-panel hover:bg-cr-raise",
              )}
            >
              <ChipFlash value={locked ? -1 : Math.round(c.occupancyRatio * 100)} color={col} />
              {active && <span className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-accent" />}
              <span className={cn("font-mono text-[10.5px] font-semibold", active ? "text-white" : "text-white/60")}>G{c.carId}</span>
              <span className="num text-[15px] leading-tight" style={{ color: col }}>
                {locked ? "?" : percent(c.occupancyRatio)}
              </span>
              <span className="mt-0.5 h-[3px] w-full overflow-hidden rounded-full bg-white/10">
                <span className="block h-full rounded-full" style={{ width: locked ? "100%" : `${Math.min(100, c.occupancyRatio * 100)}%`, background: col, opacity: locked ? 0.5 : 1 }} />
              </span>
              {(isFrom || isTo) && (
                <span
                  className="absolute -top-2 rounded-[4px] px-1 text-[10px] font-bold leading-tight text-cr-bg"
                  style={{ background: isFrom ? DENSITY_COLOR.RED : DENSITY_COLOR.GREEN }}
                >
                  {isFrom ? "asal" : "tujuan"}
                </span>
              )}
              {overrides[c.carId] != null && (
                <span className="absolute -bottom-2 rounded-[4px] bg-white px-1 text-[10px] font-bold leading-tight text-cr-bg">
                  kamera
                </span>
              )}
            </button>
          );
        })}
      </div>
      <button onClick={onBedah} className="btn-signal inline-flex items-center gap-2 rounded-[10px] px-4 py-2.5 text-body">
        <Microscope size={16} /> {tt("Bedah satu gambar", "Take a picture apart")}
      </button>
      <span className="hidden rounded-[6px] border border-safety/70 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-safety xl:inline">
        Simulasi
      </span>
    </header>
  );
}

/** Kilat halus satu kali di chip saat nilainya berubah. */
function ChipFlash({ value, color }: { value: number; color: string }) {
  const prev = useRef(value);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      setN((k) => k + 1);
    }
  }, [value]);
  if (n === 0) return null;
  return (
    <span
      key={n}
      aria-hidden
      className="animate-flash-once pointer-events-none absolute inset-0 rounded-[8px]"
      style={{ background: color, opacity: 0 }}
    />
  );
}

/* ------------------------------------------------------------------ */

function SceneOverlay({ demo }: { demo: ReturnType<typeof useAutoDemo> }) {
  const showHeat = useCabinLab((s) => s.showHeat);
  const toggleHeat = useCabinLab((s) => s.toggleHeat);
  const inside = useCabinLab((s) => s.stats?.inside);
  const boarded = useCabinLab((s) => s.stats?.boarded);
  const alighted = useCabinLab((s) => s.stats?.alighted);
  const transferred = useCabinLab((s) => s.stats?.transferred);

  return (
    <>
      <div className="pointer-events-none absolute left-3 top-3 z-[60] flex flex-col items-start gap-1.5">
        <span className="rounded-[6px] bg-cr-bg/85 px-2 py-1 text-[12px] text-white/80">
          Seret untuk memutar · klik kubah untuk memilih kamera
        </span>
        {showHeat && (
          <div className="flex gap-2.5 rounded-[6px] bg-cr-bg/85 px-2 py-1 text-[12px] text-white/85">
            <Legend c={DENSITY_COLOR.GREEN} label="Lantai terlihat" />
            <Legend c={DENSITY_COLOR.RED} label="Tertutup" pattern="hatch" />
            <Legend c={UNSURE_COLOR} label="Tak terbaca" pattern="dots" />
          </div>
        )}
      </div>
      <div className="absolute right-3 top-3 z-[60] flex gap-1.5">
        <button
          onClick={demo.step == null ? demo.start : demo.stop}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-label",
            demo.step == null ? "btn-signal" : "btn-cr font-bold text-white ring-1 ring-high",
          )}
        >
          {demo.step == null ? <Play size={13} fill="currentColor" /> : <Square size={11} fill="currentColor" />}
          {demo.step == null ? "Tur otomatis (70 dtk)" : "Hentikan tur"}
        </button>
        <GenButton disabled={demo.step != null} />
        <button
          onClick={toggleHeat}
          aria-pressed={showHeat}
          className="btn-cr inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-label font-semibold"
        >
          <span className={cn("h-2 w-2 rounded-full", showHeat ? "bg-low" : "bg-white/30")} />
          Peta lantai: {showHeat ? "nyala" : "mati"}
        </button>
      </div>
      {demo.current && <DemoCaption demo={demo} />}
      <GenPanel />
      {inside != null && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[60] flex items-stretch overflow-hidden rounded-[8px] bg-cr-bg/90 text-[12.5px]">
          <span className="flex items-baseline gap-1.5 px-2.5 py-1.5">
            <span className="text-white/65">Di kabin</span>
            <b className="num text-[16px] text-white">
              <TweenNumber value={inside} format={(v) => `${Math.round(v)}`} />
            </b>
            <span className="text-white/65">org</span>
          </span>
          <span className="flex items-baseline gap-1 border-l border-white/10 px-2.5 py-1.5 text-white/80">
            naik <b className="num text-[15px] text-low">+{boarded}</b>
          </span>
          <span className="flex items-baseline gap-1 border-l border-white/10 px-2.5 py-1.5 text-white/80">
            turun <b className="num text-[15px] text-white">−{alighted}</b>
          </span>
          {!!transferred && (
            <span className="flex items-baseline gap-1 border-l border-white/10 px-2.5 py-1.5 text-white/80">
              pindah <b className="num text-[15px] text-accent">{transferred}</b>
            </span>
          )}
        </div>
      )}
    </>
  );
}

function Legend({ c, label, pattern }: { c: string; label: string; pattern?: "hatch" | "dots" }) {
  return (
    <span className="flex items-center gap-1">
      <span className={cn("inline-block h-2.5 w-2.5 rounded-[2px]", pattern)} style={{ backgroundColor: c }} />
      {label}
    </span>
  );
}

function DemoCaption({ demo }: { demo: ReturnType<typeof useAutoDemo> }) {
  const bar = useRef<HTMLDivElement>(null);
  const cur = demo.current!;
  // Bilah kemajuan digerakkan lewat transform (tanpa render ulang React).
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (performance.now() - demo.startedAt.current) / cur.dur);
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cur, demo.startedAt]);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-14 z-[60] flex justify-center px-4">
      <motion.div
        key={cur.title}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="w-full max-w-[640px] overflow-hidden rounded-[12px] bg-cr-bg/95 shadow-2xl"
      >
        <div className="flex">
          <span className="w-1 shrink-0 bg-accent" />
          <div className="flex-1 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display text-[16px] font-bold text-white">{cur.title}</span>
              <span className="tnum font-mono text-[11px] text-white/60">
                langkah {(demo.step ?? 0) + 1}/{demo.total}
              </span>
            </div>
            <p className="mt-1 text-[14px] leading-snug text-white/90">{cur.text}</p>
          </div>
        </div>
        <div className="h-1 bg-white/10">
          <div ref={bar} className="h-full origin-left bg-accent" style={{ transform: "scaleX(0)" }} />
        </div>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Controls() {
  const mode = useCabinLab((s) => s.mode);
  const manualCount = useCabinLab((s) => s.manualCount);
  const setManualCount = useCabinLab((s) => s.setManualCount);
  const setMode = useCabinLab((s) => s.setMode);
  const lighting = useCabinLab((s) => s.lighting);
  const setLighting = useCabinLab((s) => s.setLighting);
  const reset = useCabinLab((s) => s.reset);
  const carId = useCabinLab((s) => s.carId);
  const requestTransfer = useCabinLab((s) => s.requestTransfer);
  const usable = useCabinLab((s) => s.stats?.usable ?? false);
  const r = useThemisStore((s) => s.redistribution);
  const car = useThemisStore((s) => s.cars[carId - 1]);
  const noLega = useThemisStore((s) => s.cars.every((c) => isLocked(s.saturated[c.carId])));

  const followCount = Math.round((car?.occupancyRatio ?? 0) * CAPACITY);
  const count = mode === "manual" ? manualCount : followCount;
  const startManual = (n: number) => {
    const base = mode === "manual" ? manualCount : crowdRef.current.activeCount();
    setManualCount(Math.max(0, Math.min(MAX_PASSENGERS, base + n)));
  };

  const canMove = r != null && r.fromCarId === carId;
  const k = r ? passengersToMove(r.fromOccupancy, r.toOccupancy) : 0;
  const moving = useCabinLab((s) => s.stats?.transferring ?? 0);
  const { allowed, holdText } = useAdviceGate();

  return (
    <div className="grid gap-3 rounded-[12px] bg-cr-panel p-3 xl:grid-cols-[1.1fr_1fr]">
      <div>
        <div className="flex items-end justify-between gap-2">
          <div>
            <Eyebrow>Penumpang di gerbong</Eyebrow>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="num text-[34px] leading-none">
                <TweenNumber value={count} format={(v) => `${Math.round(v)}`} />
              </span>
              <span className="tnum text-[13px] text-white/65">org / 200 · {percent(count / CAPACITY)}</span>
            </div>
          </div>
          {mode === "manual" ? (
            <button onClick={() => setMode("follow")} className="text-[13px] font-semibold text-accent hover:underline">
              Ikuti skenario dasbor
            </button>
          ) : (
            <span className="text-[12.5px] text-white/60">Mengikuti skenario dasbor</span>
          )}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <StepBtn onClick={() => startManual(-10)} label="10 orang turun">
            −10
          </StepBtn>
          <input
            type="range"
            min={0}
            max={MAX_PASSENGERS}
            value={count}
            onChange={(e) => setManualCount(Number(e.target.value))}
            className="mx-1 h-1.5 flex-1 cursor-pointer accent-accent"
            aria-label="Jumlah penumpang"
          />
          <StepBtn onClick={() => startManual(10)} label="10 orang naik">
            +10
          </StepBtn>
          <StepBtn onClick={reset} label="Reset">
            <RotateCcw size={13} />
          </StepBtn>
        </div>
        <p className="mt-1.5 text-[12.5px] leading-snug text-white/65">
          {mode === "manual"
            ? usable
              ? "Angka kamera dikirim ke dasbor tiap detik."
              : "Keyakinan < 0,5: tidak dikirim ke dasbor."
            : "Geser untuk menambah atau mengurangi penumpang."}
        </p>
      </div>

      <div>
        <Eyebrow>Kondisi kamera</Eyebrow>
        <div className="mt-1.5 grid grid-cols-5 gap-1">
          {(Object.keys(LIGHTING_META) as Lighting[]).map((l) => {
            const Icon = LIGHT_ICON[l];
            const active = lighting === l;
            return (
              <button
                key={l}
                onClick={() => setLighting(l)}
                title={LIGHTING_META[l].hint}
                aria-pressed={active}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-[8px] px-1 py-1.5 text-center text-[12px] font-semibold leading-tight transition-[transform,background-color,color] duration-150 ease-out active:translate-y-px",
                  active ? "bg-white text-cr-bg" : "bg-cr-raise text-white/80 hover:text-white",
                )}
              >
                <Icon size={13} />
                <span>{LIGHTING_META[l].label}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <button
            disabled={!canMove || !allowed}
            title={!allowed ? holdText : undefined}
            onClick={() => r && requestTransfer(k, r.toCarId > carId ? 1 : -1, r.toCarId)}
            className="btn-signal inline-flex shrink-0 items-center gap-1.5 rounded-[10px] px-3 py-2 text-label"
          >
            Jalankan saran <ArrowRight size={13} />
          </button>
          <span className="text-[12.5px] leading-snug text-white/75">
            {moving > 0 ? (
              <span className="font-semibold text-accent">
                ±<TweenNumber value={moving} format={(v) => `${Math.round(v)}`} /> org berpindah
              </span>
            ) : !allowed ? (
              holdText
            ) : canMove && r ? (
              `±${k} org → G${r.toCarId} lewat sambungan`
            ) : r ? (
              `Saran: G${r.fromCarId} → G${r.toCarId} (buka G${r.fromCarId})`
            ) : noLega ? (
              "Tidak ada gerbong lega untuk tujuan"
            ) : (
              "Kereta seimbang"
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

function StepBtn({ children, onClick, label }: { children: ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="btn-cr grid h-8 min-w-9 shrink-0 place-items-center rounded-[8px] px-2 font-mono text-[12px] font-bold"
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */

function FloorCard() {
  useCabinLab((s) => s.camPreset);
  const [view, setView] = useState<FloorView>("occ");
  return (
    <div className="rounded-[12px] bg-cr-panel p-3" data-shot="denah">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Eyebrow className="text-white/85">Denah lantai · gabungan {CAMERAS.length} kamera</Eyebrow>
          <InfoTip text="Bingkai fisheye diluruskan ke bidang lantai lewat model lensa, lalu disambung per zona kamera." />
        </div>
        <Seg
          value={view}
          onChange={(v) => setView(v as FloorView)}
          options={[
            { id: "occ", label: "Hasil segmentasi" },
            { id: "rect", label: "Citra diluruskan" },
          ]}
        />
      </div>
      <div className="rounded-[8px] bg-black p-1.5">
        <FloorMap view={view} />
      </div>
      {view === "occ" && (
        <div className="mt-1.5 flex flex-wrap gap-3 text-[12px] text-white/75">
          <Legend c={DENSITY_COLOR.GREEN} label="Lantai terlihat" />
          <Legend c={DENSITY_COLOR.RED} label="Tertutup (arsir)" pattern="hatch" />
          <Legend c={UNSURE_COLOR} label="Tak terbaca (titik)" pattern="dots" />
          <span className="ml-auto text-white/55">Arahkan kursor ke denah untuk detail</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function FeedCard() {
  useCabinLab((s) => s.camPreset);
  const activeCam = useCabinLab((s) => s.activeCam);
  const setActiveCam = useCabinLab((s) => s.setActiveCam);
  const layer = useCabinLab((s) => s.layer);
  const setLayer = useCabinLab((s) => s.setLayer);
  const perCam = useCabinLab((s) => s.stats?.perCam);
  const carId = useCabinLab((s) => s.carId);
  const cam = perCam?.[activeCam];
  const lighting = useCabinLab((s) => s.lighting);
  const clockRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const tick = () => {
      if (clockRef.current) clockRef.current.textContent = new Date().toLocaleTimeString("id-ID");
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Kedip halus sekali saat zona kamera baru terdeteksi padat.
  const wasDense = useRef([false, false, false, false]);
  const [blink, setBlink] = useState([0, 0, 0, 0]);
  useEffect(() => {
    if (!perCam) return;
    const next = [...blink];
    let changed = false;
    perCam.forEach((c, i) => {
      const dense = c.confidence >= 0.5 && classifyOccupancy(calibrate(c.coverage)) === "RED";
      if (dense && !wasDense.current[i]) {
        next[i] = performance.now();
        changed = true;
      }
      wasDense.current[i] = dense;
    });
    if (changed) setBlink(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perCam]);

  return (
    <div className="rounded-[14px] bg-black p-2">
      {/* Monitor utama */}
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="h-2 w-2 animate-pulse rounded-full bg-high" />
          <span>
            Simulasi · <span className="text-accent">CAM {activeCam + 1}</span> · G{String(carId).padStart(2, "0")}
          </span>
        </div>
        <Seg value={layer} onChange={(v) => setLayer(v as FeedLayer)} options={LAYERS} />
      </div>
      {/* Dibatasi tinggi layar: di laptop 1366×768 kartu hasil tetap terlihat tanpa gulir. */}
      <div className="relative mx-auto aspect-square overflow-hidden rounded-[10px] bg-cr-bg" style={{ width: "min(100%, 44vh)" }}>
        <AnimatePresence initial={false}>
          <motion.div
            key={activeCam}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <FisheyeFeed cam={activeCam} />
          </motion.div>
        </AnimatePresence>
        {lighting === "blackout" && (
          <span key="off" aria-hidden className="animate-monitor-off pointer-events-none absolute inset-0 bg-black" style={{ opacity: 0 }} />
        )}
        <span ref={clockRef} className="tnum absolute right-2.5 top-2.5 rounded-[5px] bg-black/70 px-1.5 py-0.5 font-mono text-[11px] text-white/85" />
        {cam && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between gap-2 text-[11.5px]">
            <span className="whitespace-nowrap rounded-[6px] bg-black/75 px-2 py-1 leading-tight">
              Lantai tertutup <b className="num text-[15px] text-white">{percent(cam.coverage)}</b>
              <br />
              <span className="font-mono text-[10.5px] text-white/70">
                terbaca {percent(cam.readable)} · cahaya {dec(cam.meanLuma)}
              </span>
            </span>
            <span
              className="tnum whitespace-nowrap rounded-[6px] px-2 py-1 font-mono font-semibold"
              style={cam.confidence < 0.5 ? { background: UNSURE_COLOR, color: CONTROL.bg } : { background: "rgba(0,0,0,0.75)" }}
            >
              gambar bersih {percent(cam.confidence)}
            </span>
          </div>
        )}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {CAMERAS.map((_, i) => {
          const c = perCam?.[i];
          const unsure = c != null && c.confidence < 0.5;
          const active = i === activeCam;
          return (
            <button
              key={i}
              onClick={() => setActiveCam(i)}
              aria-pressed={active}
              aria-label={`Kamera ${i + 1}`}
              className={cn(
                "relative overflow-hidden rounded-[8px] bg-cr-panel text-left transition-[transform,opacity] duration-200 ease-out active:translate-y-px",
                active ? "ring-active-pulse -translate-y-0.5" : "opacity-80 hover:opacity-100",
              )}
            >
              <FisheyeFeed cam={i} size={110} hud={false} />
              {blink[i] > 0 && (
                <span key={blink[i]} aria-hidden className="animate-blink-once pointer-events-none absolute inset-0 rounded-[8px] bg-high/25 ring-2 ring-inset ring-high" style={{ opacity: 0 }} />
              )}
              <div className="flex items-center justify-between px-1.5 py-1 text-[11px] font-semibold">
                <span className={cn("font-mono", active ? "text-accent" : "text-white/70")}>CAM {i + 1}</span>
                <span className="num text-[13px]" style={{ color: unsure ? UNSURE_COLOR : "#fff" }}>
                  {c ? (unsure ? "?" : percent(c.coverage)) : "…"}
                </span>
              </div>
              <div className="h-[3px] bg-white/10">
                <div
                  className="h-full origin-left"
                  style={{ transform: `scaleX(${c?.confidence ?? 0})`, background: unsure ? UNSURE_COLOR : active ? BRAND.accent : "#fff" }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ResultCard() {
  const stats = useCabinLab((s) => s.stats);
  const history = useCabinLab((s) => s.history);
  if (!stats) {
    return <div className="rounded-[12px] bg-cr-panel p-4 text-[13px] text-white/70">Merekam acuan lantai kosong…</div>;
  }
  const cls = classifyOccupancy(stats.measured);
  // Terkunci pengaman saturasi: JANGAN tampilkan angka; tampilkan status tidak pasti.
  const locked = stats.usable && stats.saturated;
  const col = stats.usable && !locked ? DENSITY_COLOR[cls] : UNSURE_COLOR;
  const err = Math.abs(stats.measured - stats.truth) * 100;

  return (
    <div className="rounded-[12px] bg-cr-panel p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <Eyebrow className="text-white/85">Okupansi terukur kamera</Eyebrow>
            <InfoTip text="Dihitung dari piksel bingkai kamera. Kebenaran simulasi = jumlah penumpang 3D ÷ 200, hanya untuk mengukur selisih." />
          </div>
          {locked ? (
            <div className="mt-1.5" data-testid="lab-locked">
              <StatusGlyph level={null} locked note tone="dark" size="lg" />
            </div>
          ) : (
            <div className="mt-1 flex items-center gap-2">
              <span className="num text-[52px] leading-[0.95]" style={{ color: col }}>
                {!stats.usable ? "—" : <TweenNumber value={stats.measured} format={(v) => percent(v)} />}
              </span>
              <div className="flex flex-col items-start gap-1.5">
                <StatusGlyph level={stats.usable ? levelFor(stats.measured) : null} tone="dark" size="sm" upper />
              </div>
            </div>
          )}
          <p className="mt-1 text-[11.5px] leading-snug text-white/55">Dihitung dari piksel kamera, bukan dari jumlah penumpang simulasi.</p>
        </div>
        <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-2 text-right font-mono text-[11.5px] leading-relaxed">
          <dt className="text-white/60">simulasi</dt>
          <dd className="tnum font-semibold text-white">{percent(stats.truth)}</dd>
          {!stats.usable || locked ? (
            <>
              <dt className="text-white/60">selisih</dt>
              <dd className="font-bold text-white/60">—</dd>
            </>
          ) : (
            <>
              <dt className="text-white/60">selisih</dt>
              <dd className={cn("tnum font-semibold", err <= 10 ? "text-low" : "text-mid")}>
                {dec(err, 1)} <span className="font-normal text-white/50">poin</span>
              </dd>
            </>
          )}
          <dt className="text-white/60">gambar bersih</dt>
          <dd className="tnum font-bold text-white">{percent(stats.confidence)}</dd>
        </dl>
      </div>

      <Spark history={history} />

      <div
        className={cn(
          "mt-2 flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold leading-snug",
          stats.usable && !stats.saturated ? "bg-low/10 text-low" : "bg-unsure/15 text-white/90",
        )}
      >
        <span className="flex-1">
          {!stats.usable
            ? "Tidak pasti → tidak dipakai untuk saran"
            : stats.saturated
              ? "Tidak pasti, jadi tidak pernah menjadi tujuan"
              : "Gambar bersih, dipakai untuk saran"}
        </span>
        <InfoTip
          text={
            !stats.usable
              ? "Keyakinan < 0,5: gerbong ditandai abu-abu dan tidak dipakai untuk saran. Petugas kembali ke cara kerja biasa."
              : stats.saturated
                ? `Uji generalisasi menunjukkan kamera meremehkan gerbong sangat padat. Bila lantai bebas di zona terpadat < ${dec(SAT_GUARD.minFreeFloor, 2)} atau kepadatan terukur ≥ ${dec(SAT_GUARD.maxDensity, 2)} (ambang dari seed kalibrasi), angka tidak ditampilkan. Gerbong ditandai "Tidak pasti · tidak disarankan" dan tidak pernah dijadikan tujuan.`
                : "Angka cukup yakin sehingga boleh dipakai engine saran. Petugas tetap yang memutuskan."
          }
        />
      </div>
      <FusionToggle load={stats.load} fused={stats.fused} />
    </div>
  );
}

/** Sakelar "Fusi beban (simulasi)" — bawaan mati. Sensor beban belum diuji nyata. */
function FusionToggle({ load, fused }: { load: number | null; fused: boolean }) {
  const on = useCabinLab((s) => s.fusion);
  const toggle = useCabinLab((s) => s.toggleFusion);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-white/80">
      <button
        role="switch"
        aria-checked={on}
        onClick={toggle}
        className={cn("inline-flex items-center gap-1.5 rounded-[8px] px-2 py-1 font-semibold", on ? "bg-white text-[#0D1220]" : "bg-white/10")}
      >
        <span className={cn("h-2.5 w-2.5 rounded-full", on ? "bg-low" : "bg-white/40")} aria-hidden />
        Fusi beban (simulasi) · {on ? "NYALA" : "MATI"}
      </button>
      {on && load != null && (
        <span className="font-mono" data-testid="lab-load">
          beban terbaca {dec(load, 0)}% · {fused ? `≥ ${FUSION_THRESHOLD}% → dikunci` : `di bawah ambang ${FUSION_THRESHOLD}%`}
        </span>
      )}
      <span className="w-full text-[11px] text-white/50">
        Simulasi: beban = kebenaran × (1 + derau normal σ = 0,10). Sensor beban nyata di tahap lapangan.
      </span>
    </div>
  );
}

/** Grafik 60 detik: data riwayat bertambah 2×/dtk, jadi hanya digambar ulang saat itu. */
const Spark = memo(function Spark({ history }: { history: { measured: number; truth: number; conf: number }[] }) {
  const W = 400;
  const H = 56;
  if (history.length < 2) return <div className="mt-2 h-[72px]" />;
  const n = history.length;
  const x = (i: number) => (i / Math.max(1, n - 1)) * W;
  const y = (v: number) => H - 4 - (Math.min(1.2, v) / 1.2) * (H - 8);
  const line = (key: "measured" | "truth") => history.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(h[key]).toFixed(1)}`).join(" ");
  return (
    <div className="mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-14 w-full" preserveAspectRatio="none" aria-label="Grafik okupansi 60 detik">
        {[0.4, 0.7].map((t) => (
          <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.14)" strokeDasharray="4 4" />
        ))}
        {history.map((h, i) =>
          h.conf < 0.5 ? <rect key={i} x={x(i) - 2} y={0} width={4} height={H} fill="rgba(138,147,168,0.2)" /> : null,
        )}
        <path d={line("truth")} fill="none" stroke={CONTROL.idle} strokeWidth={1.6} strokeDasharray="5 4" />
        <path d={line("measured")} fill="none" stroke={BRAND.accent} strokeWidth={2.4} />
      </svg>
      <div className="flex gap-3 text-[11.5px] text-white/60">
        <span className="flex items-center gap-1">
          <span className="h-0.5 w-3 bg-accent" /> kamera
        </span>
        <span className="flex items-center gap-1">
          <span className="h-0.5 w-3" style={{ background: CONTROL.idle }} /> simulasi
        </span>
        <span className="ml-auto">60 dtk · batas 40% dan 70%</span>
      </div>
    </div>
  );
});

/* ------------------------------------------------------------------ */

function PipelineCard() {
  const stats = useCabinLab((s) => s.stats);
  const steps: { n: string; title: string; detail: string; value: string }[] = [
    {
      n: "01",
      title: "Tangkap bingkai fisheye",
      detail: "Kamera plafon 180°, 224×224 px, dirender dari kabin 3D",
      value: stats ? `${dec(stats.captureMs, 1)} ms` : "…",
    },
    {
      n: "02",
      title: "Luruskan lensa → lantai",
      detail: "Model equidistant + tabel piksel→lantai (dihitung sekali)",
      value: "tabel",
    },
    {
      n: "03",
      title: "Segmentasi lantai",
      detail: "Banding dengan acuan gerbong kosong, buang derau, tandai piksel jenuh/gelap. Berjalan di Web Worker.",
      value: stats ? `${dec(stats.processMs, 1)} ms` : "…",
    },
    {
      n: "04",
      title: `Fusi ${CAMERAS.length} kamera`,
      detail: "Tiap kamera hanya zonanya; piksel diberi bobot luas lantai",
      value: stats ? `${stats.perCam.filter((c) => c.confidence >= 0.5).length}/4 yakin` : "…",
    },
    {
      n: "05",
      title: "Kalibrasi → okupansi",
      detail: "Lantai tertutup dipetakan ke skala engine (200 org = 100%), plus keyakinan",
      value: stats ? `${percent(stats.coverage)} → ${stats.usable && stats.saturated ? "tidak pasti" : percent(stats.measured)}` : "…",
    },
  ];
  return (
    <div className="rounded-[12px] bg-cr-panel p-3">
      <div className="mb-1.5 flex items-center justify-between">
        <Eyebrow className="text-white/85">Pipeline visi · di browser</Eyebrow>
        {stats && <span className="tnum font-mono text-[11px] text-white/60">{stats.fps.toFixed(0)} fps kamera aktif</span>}
      </div>
      <ol>
        {steps.map((s) => (
          <li key={s.n} title={s.detail} className="flex items-center gap-2.5 border-t border-white/[0.06] py-1 first:border-t-0">
            <span className="font-mono text-[11px] text-white/45">{s.n}</span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-white/90">{s.title}</span>
            <span className="tnum shrink-0 font-mono text-[11.5px] font-medium text-white">{s.value}</span>
          </li>
        ))}
      </ol>
      <p className="mt-1.5 text-[12px] leading-snug text-white/60">
        Tanpa wajah: hanya angka per gerbong. Langkah 03 di produksi: <span className="text-white/85">YOLOv8-seg (masih dilatih)</span>.
      </p>
    </div>
  );
}
