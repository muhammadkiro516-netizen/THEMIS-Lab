import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { RotateCcw } from "lucide-react";
import { ARRIVAL_WINDOW_SEC, simulatePlatform, stairPositions, type PlatformSimResult, type SimAgent, type StairsPreset } from "@/engine/platformSim";
import { useJourney } from "@/store/useJourney";
import { APPROACH_SEC } from "@/engine/journey";
import { MAX_SHIFT } from "@/engine/platformCue";
import { levelFor } from "@/engine/platformCue";
import { levelColor } from "@/components/ui/StatusGlyph";
import { CUE } from "@/lib/theme";
import { isShotMode } from "@/lib/shot";
import { cn } from "@/lib/cn";

const AGENTS = 600;
const ANIM_MS = 20000; // 3 menit dipercepat ±20 dtk

const STAIRS: { id: StairsPreset; label: string }[] = [
  { id: "3-4", label: "Tangga di gerbong 3–4" },
  { id: "6-7", label: "Tangga di gerbong 6–7" },
  { id: "ends", label: "Tangga di kedua ujung" },
];

/**
 * Simulasi peron "tanpa vs dengan Isyarat Peron". Asumsi selalu terlihat,
 * angka adalah indeks simulasi, bukan detik nyata.
 */
export function PlatformSimTab() {
  const snap = useJourney((s) => s.snapshot);
  const [seed, setSeed] = useState(12);
  const [aware, setAware] = useState(0.25);
  const [stairs, setStairs] = useState<StairsPreset>(() => (window.location.hash.includes("stairs=67") ? "6-7" : "3-4"));
  const [runId, setRunId] = useState(0);
  // Isi kereta saat tiba = snapshot, diskalakan (sebagian penumpang turun di stasiun ini).
  const trainLoad = useMemo(() => (snap?.ratios ?? new Array(10).fill(0.5)).map((r) => Math.min(1, r) * 0.6), [snap?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const cueLoad = useMemo(() => snap?.ratios ?? new Array(10).fill(0.5), [snap?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const res = useMemo(
    () => simulatePlatform({ seed, agents: AGENTS, stairs, aware, trainLoad, cueLoad }),
    [seed, stairs, aware, trainLoad, cueLoad],
  );

  return (
    <main className="mx-auto max-w-[1600px] px-4 pb-8 pt-4 lg:px-6">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-[14px] bg-white/[0.05] p-4">
        <label className="flex flex-col gap-1 text-[13px] text-white/75">
          Titik masuk peron
          <select
            value={stairs}
            onChange={(e) => setStairs(e.target.value as StairsPreset)}
            className="rounded-[8px] bg-[#151B2C] px-2.5 py-1.5 text-[14px] font-semibold text-white"
          >
            {STAIRS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-[260px] flex-1 flex-col gap-1 text-[13px] text-white/75">
          <span>
            Penumpang yang memperhatikan layar: <b className="tnum text-white">{Math.round(aware * 100)}%</b>
          </span>
          <input
            type="range"
            min={0}
            max={60}
            value={Math.round(aware * 100)}
            onChange={(e) => setAware(Number(e.target.value) / 100)}
            className="accent-accent"
            aria-label="Porsi penumpang yang memperhatikan layar"
          />
          <span className="text-[12.5px] text-white/60">
            25% = porsi penumpang yang memperhatikan info pada uji coba metro Stockholm.
          </span>
        </label>
        <button
          onClick={() => {
            setSeed((s) => s + 1);
            setRunId((r) => r + 1);
          }}
          className="btn-cr inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-[14px] font-semibold"
        >
          <RotateCcw size={14} /> Ulangi
        </button>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <SimPanel title="Tanpa isyarat" agents={res.agentsWithout} board={res.boardWithout} load={res.loadWithout} res={res} which="without" stairs={stairs} runId={runId} trainLoad={trainLoad} cueLoad={cueLoad} />
        <SimPanel title="Dengan Isyarat Peron THEMIS" agents={res.agentsWith} board={res.boardWith} load={res.loadWith} res={res} which="with" stairs={stairs} runId={runId} trainLoad={trainLoad} cueLoad={cueLoad} />
      </div>

      <WhySame res={res} cueLoad={cueLoad} />

      <p className="mt-4 rounded-[12px] bg-white/[0.04] px-4 py-3 text-[13.5px] leading-relaxed text-white/75">
        <b className="text-white">Asumsi simulasi:</b> {AGENTS} penumpang tiba dalam 3 menit lewat titik masuk peron, sebaran normal
        σ = 1 posisi gerbong di sekitar titik masuk. {Math.round(aware * 100)}% memperhatikan layar dan bergeser ke gerbong yang lebih
        lega menurut layar peron, paling jauh 2 gerbong; bila semua gerbong dekatnya sama padat, mereka tetap di tempat. Yang tiba
        di {APPROACH_SEC} detik terakhir (zona diam, layar "tetap di posisi") tidak bergeser. Isi kereta = snapshot terakhir × 0,6 (sebagian penumpang turun). Penumpang turun tidak
        dimodelkan. 3 pintu per sisi gerbong. Seed {seed}. Data simulasi.
      </p>
    </main>
  );
}

const SimPanel = memo(function SimPanel({
  title,
  agents,
  board,
  load,
  res,
  which,
  stairs,
  runId,
  trainLoad,
  cueLoad,
}: {
  title: string;
  agents: SimAgent[];
  board: number[];
  load: number[];
  res: PlatformSimResult;
  which: "with" | "without";
  stairs: StairsPreset;
  runId: number;
  trainLoad: number[];
  cueLoad: number[];
}) {
  const m = which === "with" ? res.metricsWith : res.metricsWithout;
  const other = which === "with" ? res.metricsWithout : res.metricsWith;
  const data = load.map((l, i) => ({ car: `${i + 1}`, load: Math.round(l * 100), board: board[i] }));
  return (
    <section className="rounded-[14px] p-4" style={{ background: CUE.pidBg }} aria-label={title}>
      <h2 className="text-[17px] font-bold">{title}</h2>
      <PlatformCanvas agents={agents} stairs={stairs} runId={runId} trainLoad={trainLoad} cueLoad={cueLoad} />
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Metric label="Gerbong terpadat" value={`G${m.worstCar} · ${Math.round(m.worstLoad * 100)}%`} />
        <Metric label="Selisih terpadat–terlega" value={`${m.gap} poin`} better={which === "with" && m.gap < other.gap} />
        <Metric label="Indeks waktu naik" value={`${m.boardIndex}`} better={which === "with" && m.boardIndex < other.boardIndex} note="indeks simulasi, bukan detik nyata" />
      </div>
      <div className="mt-3 h-[170px]" aria-label="Beban akhir per gerbong">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -18 }}>
            <XAxis dataKey="car" tick={{ fill: "rgba(255,255,255,0.7)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis domain={[0, 120]} ticks={[0, 40, 70, 100]} tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <ReferenceLine y={70} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 3" />
            <Bar dataKey="load" radius={[3, 3, 0, 0]} isAnimationActive={!isShotMode()} animationDuration={300}>
              {data.map((d) => (
                <Cell key={d.car} fill={levelColor(levelFor(d.load / 100), "cue")} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-[12.5px] text-white/60">Beban akhir per gerbong (% kapasitas) = isi kereta + penumpang yang naik.</p>
    </section>
  );
});

function Metric({ label, value, better, note }: { label: string; value: string; better?: boolean; note?: string }) {
  return (
    <div className="rounded-[10px] px-3 py-2" style={{ background: CUE.pidTile }}>
      <div className="text-[12.5px] text-white/70">{label}</div>
      <div className={cn("num text-[22px] leading-tight", better ? "text-[#2BB3A3]" : "text-white")}>{value}</div>
      {note && <div className="text-[11.5px] text-white/55">{note}</div>}
    </div>
  );
}

/** Tampak atas 2D: rel + peron 10 posisi gerbong, penumpang (titik) tiba dan menunggu. */
function PlatformCanvas({ agents, stairs, runId, trainLoad, cueLoad }: { agents: SimAgent[]; stairs: StairsPreset; runId: number; trainLoad: number[]; cueLoad: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const W = c.width;
    const H = c.height;
    const n = 10;
    const cw = W / n;
    const stairX = stairPositions(stairs, n);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || isShotMode();
    const t0 = performance.now();
    let raf = 0;
    // posisi y acak tetap per agen
    const ys = agents.map((_, i) => 0.5 + ((Math.sin(i * 91.7) * 43758.5) % 1 + 1) % 1 * 0.42);
    const draw = (now: number) => {
      const p = reduced ? 1 : Math.min(1, (now - t0) / ANIM_MS);
      ctx.clearRect(0, 0, W, H);
      // kereta (isi dari snapshot)
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = CUE.pidTile;
        ctx.fillRect(i * cw + 3, 6, cw - 6, H * 0.22);
        ctx.fillStyle = levelColor(levelFor(cueLoad[i]), "cue");
        ctx.globalAlpha = 0.85;
        ctx.fillRect(i * cw + 3, 6 + H * 0.22 - 5, (cw - 6) * Math.min(1, trainLoad[i]), 5);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.font = "600 13px 'Barlow', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), i * cw + cw / 2, 6 + H * 0.13);
      }
      // tepi peron (garis kuning)
      ctx.fillStyle = "rgba(255,212,0,0.55)";
      ctx.fillRect(0, H * 0.3, W, 2);
      // tangga
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      for (const sx of stairX) ctx.fillRect((sx - 0.5) * cw - 14, H - 18, 28, 16);
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = "500 11px 'Barlow', sans-serif";
      for (const sx of stairX) ctx.fillText("tangga", (sx - 0.5) * cw, H - 6);
      // penumpang
      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        if (a.t > p) continue;
        const k = Math.min(1, (p - a.t) / 0.08); // waktu berjalan dari tangga
        const e = 1 - Math.pow(1 - k, 2);
        const x = ((a.from + (a.to - a.from) * e) - 0.5) * cw;
        const y = (H - 20) + (ys[i] * H - (H - 20)) * e;
        ctx.fillStyle = a.moved ? "#FFFFFF" : "rgba(170,180,205,0.75)";
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
      if (p < 1) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [agents, stairs, runId, trainLoad, cueLoad]);
  return (
    <div className="mt-2">
      <canvas ref={ref} width={720} height={200} className="block h-auto w-full rounded-[10px] bg-[#0A0F1C]" aria-label="Tampak atas peron: titik = penumpang menunggu" />
      <div className="mt-1 flex gap-4 text-[12.5px] text-white/65">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 bg-[#AAB4CD]" /> menunggu dekat titik masuk
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 bg-white" /> bergeser karena layar (maks 2 gerbong)
        </span>
      </div>
    </div>
  );
}

/** Penjelasan bila ukuran ringkasan tanpa vs dengan sama persis — dihitung dari hasil simulasi, bukan teks tetap. */
function WhySame({ res, cueLoad }: { res: PlatformSimResult; cueLoad: number[] }) {
  const a = res.metricsWithout;
  const b = res.metricsWith;
  if (a.worstLoad !== b.worstLoad || a.gap !== b.gap || a.boardIndex !== b.boardIndex) return null;
  const lv = cueLoad.map((r) => levelFor(r));
  const w = a.worstCar;
  const near: number[] = [];
  for (let k = Math.max(1, w - MAX_SHIFT); k <= Math.min(lv.length, w + MAX_SHIFT); k++) if (k !== w && lv[k - 1] < lv[w - 1]) near.push(k);
  return (
    <p className="mt-4 rounded-[12px] border border-[#F2C14E]/50 bg-[#F2C14E]/10 px-4 py-3 text-[14px] leading-relaxed text-white/90">
      <b>Kenapa angkanya sama?</b> Dari {res.counts.aware} penumpang yang memperhatikan layar, {res.counts.awareInQuiet} tiba di zona
      diam ({APPROACH_SEC} dtk terakhir dari {ARRIVAL_WINDOW_SEC / 60} menit) sehingga tidak bergeser, dan {res.counts.moved} bergeser — tetapi
      tidak ada yang berasal dari gerbong {w}, gerbong terpadat.{" "}
      {near.length === 0
        ? `Dalam ${MAX_SHIFT} gerbong dari gerbong ${w} tidak ada gerbong yang statusnya lebih lega, jadi layar tidak punya tujuan untuk mereka.`
        : `Gerbong yang lebih lega di dekatnya: ${near.join(", ")}.`}{" "}
      Gerbong terlega ({a.bestCar}) dan antrean pintu terpanjang juga tidak berubah.
    </p>
  );
}
