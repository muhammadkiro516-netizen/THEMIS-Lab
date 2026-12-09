import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Cpu,
  EyeOff,
  Minus,
  Play,
  Square,
  Moon,
  Plus,
  PowerOff,
  RotateCcw,
  ScanLine,
  Sun,
  SunDim,
  Users,
} from "lucide-react";
import { CabinCanvas, CamLabels } from "@/cabin/CabinScene";
import { FisheyeFeed } from "@/cabin/FisheyeFeed";
import { FloorMap, type FloorView } from "@/cabin/FloorMap";
import { CAPACITY, MAX_PASSENGERS } from "@/cabin/layout";
import { LIGHTING_META, useCabinLab, type FeedLayer, type Lighting } from "@/cabin/useCabinLab";
import { crowdRef } from "@/cabin/shared";
import { SATURATION_FLOOR } from "@/cabin/vision";
import { useAutoDemo } from "@/cabin/useAutoDemo";
import { useThemisStore } from "@/store/useThemisStore";
import { classifyOccupancy } from "@/engine/density";
import { DENSITY_COLOR, DENSITY_LABEL, passengersToMove, percent } from "@/lib/format";
import { cn } from "@/lib/cn";

const LIGHT_ICON: Record<Lighting, typeof Sun> = {
  day: Sun,
  night: Moon,
  glare: SunDim,
  blocked: EyeOff,
  blackout: PowerOff,
};

const LAYERS: { id: FeedLayer; label: string }[] = [
  { id: "scan", label: "AI scan" },
  { id: "mask", label: "Segmentasi" },
  { id: "raw", label: "Mentah" },
];

/**
 * Lab Kamera & AI — "masuk" ke satu gerbong:
 * kerumunan 3D, 4 kamera fisheye plafon yang benar-benar merender kabin,
 * dan pipeline visi yang menghitung okupansi dari piksel bingkai.
 */
export function CabinLab() {
  const close = useCabinLab((s) => s.close);
  const demo = useAutoDemo();

  useEffect(() => {
    if (import.meta.env.DEV) {
      // Kait uji/kalibrasi (hanya mode dev).
      (window as unknown as Record<string, unknown>).__lab = {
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
    <div className="fixed inset-0 z-[90] flex flex-col gap-2.5 overflow-y-auto bg-[#0b0e1d] p-2.5 text-white lg:overflow-hidden">
      <LabHeader />
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="scrollbar-slim flex min-h-0 flex-col gap-2.5 lg:overflow-y-auto">
          <div className="relative h-[46vh] min-h-[300px] lg:min-h-[240px] shrink-0 lg:shrink overflow-hidden rounded-3xl border border-white/10 lg:h-auto lg:flex-1">
            <CabinCanvas />
            <CamLabels />
            <SceneOverlay demo={demo} />
          </div>
          <Controls />
          <FloorCard />
        </div>
        <div className="scrollbar-slim flex min-h-0 flex-col gap-2.5 lg:overflow-y-auto">
          <FeedCard />
          <ResultCard />
          <PipelineCard />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function LabHeader() {
  const close = useCabinLab((s) => s.close);
  const carId = useCabinLab((s) => s.carId);
  const setCar = useCabinLab((s) => s.setCar);
  const cars = useThemisStore((s) => s.cars);
  const overrides = useThemisStore((s) => s.overrides);
  const r = useThemisStore((s) => s.redistribution);

  return (
    <header className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2">
      <button
        onClick={close}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-label font-semibold text-white/85 transition hover:bg-white/10"
      >
        <ArrowLeft size={14} /> Dasbor
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <ScanLine size={16} className="text-accent" />
          <h1 className="font-display text-[1.05rem] font-bold leading-tight">Lab Kamera &amp; AI · Gerbong {carId}</h1>
        </div>
        <p className="truncate text-label text-white/55">4 kamera fisheye plafon · okupansi dihitung dari piksel bingkai, bukan dari data skenario</p>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {cars.map((c) => {
          const active = c.carId === carId;
          const col = DENSITY_COLOR[c.densityIndicator];
          const isFrom = r?.fromCarId === c.carId;
          const isTo = r?.toCarId === c.carId;
          return (
            <button
              key={c.carId}
              onClick={() => setCar(c.carId)}
              title={`Gerbong ${c.carId}: ${percent(c.occupancyRatio)}`}
              className={cn(
                "relative flex w-[52px] flex-col items-center rounded-lg border px-1 py-1 transition",
                active ? "border-accent bg-accent/15" : "border-white/10 hover:bg-white/10",
              )}
            >
              <span className="font-mono text-[10px] text-white/60">G{c.carId}</span>
              <span className="font-mono text-label font-bold" style={{ color: col }}>
                {percent(c.occupancyRatio)}
              </span>
              <span className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <span className="block h-full rounded-full" style={{ width: `${Math.min(100, c.occupancyRatio * 100)}%`, background: col }} />
              </span>
              {(isFrom || isTo) && (
                <span
                  className="absolute -top-2 rounded-full px-1 text-[10px] font-bold uppercase leading-tight"
                  style={{ background: isFrom ? DENSITY_COLOR.RED : DENSITY_COLOR.GREEN }}
                >
                  {isFrom ? "asal" : "tujuan"}
                </span>
              )}
              {overrides[c.carId] != null && (
                <span className="absolute -bottom-2 rounded-full bg-accent px-1 text-[10px] font-bold uppercase leading-tight">kamera</span>
              )}
            </button>
          );
        })}
      </div>
      <span className="rounded-full border border-accent/50 bg-accent/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-accent">
        Digital twin · data simulasi
      </span>
    </header>
  );
}

/* ------------------------------------------------------------------ */

function SceneOverlay({ demo }: { demo: ReturnType<typeof useAutoDemo> }) {
  const showHeat = useCabinLab((s) => s.showHeat);
  const toggleHeat = useCabinLab((s) => s.toggleHeat);
  const stats = useCabinLab((s) => s.stats);

  return (
    <>
      <div className="pointer-events-none absolute left-3 top-3 z-[60] flex flex-col gap-1.5">
        <span className="rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-white/80 backdrop-blur">
          Seret untuk memutar · klik kubah CAM untuk memilih kamera
        </span>
        {showHeat && (
          <div className="flex gap-2 rounded-full bg-black/55 px-2.5 py-1 text-[10px] text-white/80 backdrop-blur">
            <Dot c={DENSITY_COLOR.GREEN} /> lantai terlihat
            <Dot c={DENSITY_COLOR.RED} /> lantai tertutup
            <Dot c="#9CA3AF" /> tidak terbaca
          </div>
        )}
      </div>
      <div className="absolute right-3 top-3 z-[60] flex gap-1.5">
      <button
        onClick={demo.step == null ? demo.start : demo.stop}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-label font-semibold shadow-lg transition",
          demo.step == null ? "bg-white text-primary hover:brightness-95" : "bg-[#ED242B] text-white",
        )}
      >
        {demo.step == null ? <Play size={13} /> : <Square size={12} />}
        {demo.step == null ? "Demo otomatis (70 dtk)" : "Hentikan demo"}
      </button>
      <button
        onClick={toggleHeat}
        className={cn(
          "rounded-full border px-3 py-1.5 text-label font-semibold backdrop-blur transition",
          showHeat ? "border-accent bg-accent/90 text-white" : "border-white/20 bg-black/50 text-white/80",
        )}
      >
        Peta lantai {showHeat ? "ON" : "OFF"}
      </button>
      </div>
      {demo.current && <DemoCaption demo={demo} />}
      {stats && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[60] flex flex-wrap gap-1.5 font-mono text-[11px]">
          <Chip>
            <Users size={11} /> di kabin {stats.inside} org
          </Chip>
          <Chip>naik +{stats.boarded}</Chip>
          <Chip>turun −{stats.alighted}</Chip>
          {stats.transferred > 0 && <Chip>pindah gerbong {stats.transferred}</Chip>}
        </div>
      )}
    </>
  );
}

function DemoCaption({ demo }: { demo: ReturnType<typeof useAutoDemo> }) {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 100);
    return () => clearInterval(id);
  }, []);
  const cur = demo.current!;
  const p = Math.min(1, (performance.now() - demo.startedAt.current) / cur.dur);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-14 z-[60] flex justify-center px-4">
      <div className="w-full max-w-[640px] overflow-hidden rounded-2xl border border-white/15 bg-[#0b0e1d]/90 shadow-2xl backdrop-blur">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-[15px] font-bold text-white">{cur.title}</span>
            <span className="font-mono text-[10px] text-white/50">
              langkah {(demo.step ?? 0) + 1}/{demo.total}
            </span>
          </div>
          <p className="mt-1 text-[13px] leading-snug text-white/80">{cur.text}</p>
        </div>
        <div className="h-1 bg-white/10">
          <div className="h-full bg-accent" style={{ width: `${p * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

function Dot({ c }: { c: string }) {
  return <span className="mt-[3px] inline-block h-2 w-2 rounded-full" style={{ background: c }} />;
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-white/85 backdrop-blur">{children}</span>;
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
  const stats = useCabinLab((s) => s.stats);
  const r = useThemisStore((s) => s.redistribution);
  const car = useThemisStore((s) => s.cars[carId - 1]);

  const followCount = Math.round((car?.occupancyRatio ?? 0) * CAPACITY);
  const count = mode === "manual" ? manualCount : followCount;
  const startManual = (n: number) => {
    const base = mode === "manual" ? manualCount : crowdRef.current.activeCount();
    setManualCount(Math.max(0, Math.min(MAX_PASSENGERS, base + n)));
  };

  const canMove = r != null && r.fromCarId === carId;
  const k = r ? passengersToMove(r.fromOccupancy, r.toOccupancy) : 0;

  return (
    <div className="grid gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] p-3 xl:grid-cols-[1.15fr_1fr]">
      <div>
        <div className="mb-1.5 flex items-center justify-between text-label">
          <span className="font-semibold text-white/85">
            Penumpang di gerbong · <span className="font-mono text-white">{count}</span>{" "}
            <span className="text-white/50">({percent(count / CAPACITY)} kapasitas 200)</span>
          </span>
          {mode === "manual" ? (
            <button onClick={() => setMode("follow")} className="text-label font-semibold text-accent hover:underline">
              Ikuti skenario dasbor
            </button>
          ) : (
            <span className="text-white/45">mengikuti skenario dasbor</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <IconBtn onClick={() => startManual(-10)} label="10 orang turun">
            <Minus size={14} />
          </IconBtn>
          <input
            type="range"
            min={0}
            max={MAX_PASSENGERS}
            value={count}
            onChange={(e) => setManualCount(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-[#EC6C25]"
            aria-label="Jumlah penumpang"
          />
          <IconBtn onClick={() => startManual(10)} label="10 orang naik">
            <Plus size={14} />
          </IconBtn>
          <IconBtn onClick={reset} label="Reset">
            <RotateCcw size={14} />
          </IconBtn>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-white/50">
          {mode === "manual"
            ? stats?.usable
              ? "Kendali manual: angka kamera gerbong ini dikirim ke dasbor setiap detik, saran ikut berubah."
              : "Kendali manual: keyakinan kamera < 0,5, angka tidak dikirim ke dasbor."
            : "Geser atau tekan +/− untuk menaikkan & menurunkan penumpang. Kamera akan mengukur ulang dari gambar."}
        </p>
      </div>

      <div>
        <div className="mb-1.5 text-label font-semibold text-white/85">Kondisi kamera</div>
        <div className="flex flex-wrap gap-1">
          {(Object.keys(LIGHTING_META) as Lighting[]).map((l) => {
            const Icon = LIGHT_ICON[l];
            const active = lighting === l;
            return (
              <button
                key={l}
                onClick={() => setLighting(l)}
                title={LIGHTING_META[l].hint}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition",
                  active ? "border-accent bg-accent text-white" : "border-white/15 text-white/75 hover:bg-white/10",
                )}
              >
                <Icon size={12} /> {LIGHTING_META[l].label}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button
            disabled={!canMove}
            onClick={() => r && requestTransfer(k, r.toCarId > carId ? 1 : -1, r.toCarId)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-label font-semibold transition",
              canMove ? "bg-white text-primary hover:brightness-95" : "cursor-not-allowed bg-white/10 text-white/40",
            )}
          >
            Jalankan saran <ArrowRight size={13} />
          </button>
          <span className="text-[11px] leading-snug text-white/55">
            {canMove && r
              ? `±${k} orang pindah ke Gerbong ${r.toCarId} lewat sambungan`
              : r
                ? `Saran dasbor: Gerbong ${r.fromCarId} → ${r.toCarId} (buka Gerbong ${r.fromCarId})`
                : "Tidak ada saran: kereta seimbang"}
          </span>
        </div>
      </div>
    </div>
  );
}

function IconBtn({ children, onClick, label }: { children: ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/15 text-white/85 transition hover:bg-white/10"
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */

function FloorCard() {
  const [view, setView] = useState<FloorView>("occ");
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-label font-semibold text-white/85">Lantai gerbong dari atas (gabungan 4 kamera)</div>
          <div className="text-[11px] text-white/50">Bingkai fisheye diluruskan ke bidang lantai lewat model lensa, lalu disambung per zona kamera.</div>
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
      <FloorMap view={view} />
    </div>
  );
}

function Seg({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) {
  return (
    <div className="flex rounded-full border border-white/15 p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
            value === o.id ? "bg-white text-primary" : "text-white/70 hover:text-white",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function FeedCard() {
  const activeCam = useCabinLab((s) => s.activeCam);
  const setActiveCam = useCabinLab((s) => s.setActiveCam);
  const layer = useCabinLab((s) => s.layer);
  const setLayer = useCabinLab((s) => s.setLayer);
  const stats = useCabinLab((s) => s.stats);
  const carId = useCabinLab((s) => s.carId);
  const cam = stats?.perCam[activeCam];
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-label font-semibold">
          <Camera size={14} className="text-accent" /> Umpan kamera fisheye
        </div>
        <Seg value={layer} onChange={(v) => setLayer(v as FeedLayer)} options={LAYERS} />
      </div>
      {/* Dibatasi tinggi layar: di laptop 1366×768 kartu hasil tetap terlihat tanpa gulir. */}
      <div className="relative mx-auto overflow-hidden rounded-2xl bg-black" style={{ width: "min(100%, 44vh)" }}>
        <FisheyeFeed cam={activeCam} />
        <span className="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ED242B]" /> Live · CAM {activeCam + 1} · G{String(carId).padStart(2, "0")}
        </span>
        <span className="absolute right-2.5 top-2.5 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[10px] text-white/80">
          {clock.toLocaleTimeString("id-ID")}
        </span>
        {cam && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between gap-2 font-mono text-[10px]">
            <span className="whitespace-nowrap rounded-lg bg-black/65 px-2 py-1 leading-tight">
              Lantai tertutup <b className="text-white">{percent(cam.coverage)}</b>
              <br />
              terbaca {percent(cam.readable)} · cahaya {cam.meanLuma.toFixed(2)}
            </span>
            <span
              className="whitespace-nowrap rounded-lg px-2 py-1 font-bold"
              style={{ background: cam.confidence < 0.5 ? "#6B7280" : "rgba(0,0,0,0.65)" }}
            >
              keyakinan {cam.confidence.toFixed(2)}
            </span>
          </div>
        )}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((i) => {
          const c = stats?.perCam[i];
          return (
            <button
              key={i}
              onClick={() => setActiveCam(i)}
              className={cn(
                "overflow-hidden rounded-xl border text-left transition",
                i === activeCam ? "border-accent" : "border-white/10 hover:border-white/30",
              )}
            >
              <FisheyeFeed cam={i} size={110} hud={false} />
              <div className="flex items-center justify-between px-1.5 py-1 font-mono text-[10px]">
                <span className="text-white/70">CAM {i + 1}</span>
                <span style={{ color: c && c.confidence < 0.5 ? "#9CA3AF" : "#fff" }}>{c ? percent(c.coverage) : "…"}</span>
              </div>
              <div className="h-0.5 bg-white/10">
                <div
                  className="h-full"
                  style={{
                    width: `${(c?.confidence ?? 0) * 100}%`,
                    background: c && c.confidence < 0.5 ? "#9CA3AF" : "#EC6C25",
                  }}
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
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-label text-white/60">
        Merekam bingkai acuan gerbong kosong & memulai kamera…
      </div>
    );
  }
  const cls = classifyOccupancy(stats.measured);
  const col = stats.usable ? DENSITY_COLOR[cls] : "#9CA3AF";
  const err = Math.abs(stats.measured - stats.truth) * 100;
  const sat = stats.usable && stats.saturated;
  const inRange = stats.truth >= SATURATION_FLOOR - 0.05;

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/55">Okupansi terukur kamera</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-display text-[2.4rem] font-bold leading-none" style={{ color: col }}>
              {sat ? `≥${percent(SATURATION_FLOOR)}` : percent(stats.measured)}
            </span>
            <span className="rounded-full px-2 py-0.5 text-label font-bold" style={{ background: col }}>
              {stats.usable ? DENSITY_LABEL[cls] : "Tidak pasti"}
            </span>
            {sat && (
              <span className="rounded-full border border-white/25 px-2 py-0.5 text-[10px] font-semibold text-white/80" title="Lantai hampir habis tertutup: kelas Padat pasti, angka persis tidak">
                kamera jenuh
              </span>
            )}
          </div>
        </div>
        <div className="text-right font-mono text-[11px] leading-relaxed text-white/70">
          <div>
            kebenaran simulasi <b className="text-white">{percent(stats.truth)}</b>
          </div>
          <div>
            {sat ? (
              <>
                rentang ≥{percent(SATURATION_FLOOR)}{" "}
                <b className={inRange ? "text-[#4ADE80]" : "text-[#FBBF24]"}>{inRange ? "sesuai" : "meleset"}</b>
              </>
            ) : (
              <>
                selisih <b className={err <= 10 ? "text-[#4ADE80]" : "text-[#FBBF24]"}>{err.toFixed(1)} poin</b>{" "}
                <span className="text-white/40">(target ≤10)</span>
              </>
            )}
          </div>
          <div>
            keyakinan <b className="text-white">{stats.confidence.toFixed(2)}</b>
          </div>
        </div>
      </div>

      <Spark history={history} />

      <div
        className={cn(
          "mt-2 rounded-xl px-3 py-2 text-[12px] leading-snug",
          stats.usable ? "bg-[#16A34A]/15 text-[#BBF7D0]" : "bg-white/10 text-white/80",
        )}
      >
        {!stats.usable
          ? "Keyakinan < 0,5 → gerbong ditandai abu-abu dan TIDAK dipakai untuk saran. Petugas kembali ke cara kerja biasa."
          : stats.saturated
            ? "Lantai hampir habis tertutup (kamera jenuh). THEMIS melaporkan batas bawah ≥75% (Padat, pasti) dan tidak mengarang angka persis, sesuai rencana mitigasi di proposal."
            : "Angka cukup yakin → boleh dipakai engine saran. Petugas tetap yang memutuskan."}
      </div>
    </div>
  );
}

function Spark({ history }: { history: { measured: number; truth: number; conf: number }[] }) {
  const W = 400;
  const H = 64;
  if (history.length < 2) return <div className="mt-2 h-16" />;
  const n = history.length;
  const x = (i: number) => (i / Math.max(1, n - 1)) * W;
  const y = (v: number) => H - 4 - (Math.min(1.2, v) / 1.2) * (H - 8);
  const line = (key: "measured" | "truth") => history.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(h[key]).toFixed(1)}`).join(" ");
  return (
    <div className="mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-16 w-full" preserveAspectRatio="none">
        {[0.4, 0.7].map((t) => (
          <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" />
        ))}
        {history.map((h, i) =>
          h.conf < 0.5 ? <rect key={i} x={x(i) - 2} y={0} width={4} height={H} fill="rgba(156,163,175,0.18)" /> : null,
        )}
        <path d={line("truth")} fill="none" stroke="#8B87E8" strokeWidth={1.6} strokeDasharray="5 4" />
        <path d={line("measured")} fill="none" stroke="#EC6C25" strokeWidth={2.2} />
      </svg>
      <div className="flex gap-3 text-[10px] text-white/55">
        <span className="flex items-center gap-1">
          <span className="h-0.5 w-3 bg-accent" /> terukur kamera
        </span>
        <span className="flex items-center gap-1">
          <span className="h-0.5 w-3 bg-[#8B87E8]" /> kebenaran simulasi
        </span>
        <span>garis putus = 40% / 70% · ±60 dtk terakhir</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function PipelineCard() {
  const stats = useCabinLab((s) => s.stats);
  const steps: { n: string; title: string; detail: string; value: string }[] = [
    {
      n: "01",
      title: "Tangkap bingkai fisheye",
      detail: "Kamera plafon 180°, 224×224 px, dirender dari kabin 3D",
      value: stats ? `${stats.captureMs.toFixed(1)} ms` : "…",
    },
    {
      n: "02",
      title: "Luruskan lensa → bidang lantai",
      detail: "Model equidistant + tabel piksel→lantai (dihitung sekali)",
      value: "tabel",
    },
    {
      n: "03",
      title: "Segmentasi lantai",
      detail: "Banding dengan acuan gerbong kosong, buang derau, tandai piksel jenuh/gelap",
      value: stats ? `${stats.processMs.toFixed(1)} ms` : "…",
    },
    {
      n: "04",
      title: "Fusi 4 kamera",
      detail: "Tiap kamera hanya zonanya; piksel diberi bobot luas lantai",
      value: stats ? `${stats.perCam.filter((c) => c.confidence >= 0.5).length}/4 yakin` : "…",
    },
    {
      n: "05",
      title: "Kalibrasi → okupansi + keyakinan",
      detail: "Lantai tertutup dipetakan ke skala engine (200 org = 100%)",
      value: stats ? `${percent(stats.coverage)} → ${percent(stats.measured)}` : "…",
    },
  ];
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-label font-semibold">
          <Cpu size={14} className="text-accent" /> Pipeline visi (berjalan di browser)
        </div>
        {stats && <span className="font-mono text-[10px] text-white/55">{stats.fps.toFixed(0)} fps kamera aktif</span>}
      </div>
      <ol className="space-y-1.5">
        {steps.map((s) => (
          <li key={s.n} className="flex items-start gap-2.5 rounded-xl bg-white/[0.03] px-2.5 py-1.5">
            <span className="mt-0.5 font-mono text-[10px] font-bold text-accent">{s.n}</span>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-semibold text-white/90">{s.title}</div>
              <div className="text-[10.5px] leading-snug text-white/50">{s.detail}</div>
            </div>
            <span className="shrink-0 font-mono text-[11px] text-white/85">{s.value}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[10.5px] leading-snug text-white/45">
        Tanpa wajah, tanpa identitas: yang keluar dari kamera hanya angka per gerbong. Di produksi, langkah 03 diganti model
        YOLOv8-seg yang sedang dilatih pada bingkai sintetis dari digital twin ini.
      </p>
    </div>
  );
}
