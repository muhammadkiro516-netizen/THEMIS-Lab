import { useMemo } from "react";
import { Pause, Play, RotateCcw, X } from "lucide-react";
import { manyArrivals, usePeron, type Phase } from "@/three/peron/usePeron";
import { RIDERS } from "@/three/peron/sim";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

const TITLE: Record<Phase, () => string> = {
  tunggu: () => tt(`Dua menit lagi kereta tiba. ${RIDERS} orang menunggu.`, `Two minutes to the train. ${RIDERS} people are waiting.`),
  isyarat: () => tt("THEMIS memberi tahu tempat berdiri, sebelum kereta datang.", "THEMIS says where to stand, before the train arrives."),
  jalan: () => tt("Sebagian orang pindah beberapa langkah. Tidak ada yang lari.", "Some people walk a few steps. Nobody runs."),
  datang: () => tt("Kereta 10 gerbong masuk ke peron untuk 12 gerbong.", "A 10-car train enters a platform built for 12."),
  naik: () => tt("Pintu terbuka. Semua naik dari tempatnya berdiri.", "Doors open. Everyone boards from where they stood."),
  hasil: () => tt("Lihat gerbong yang paling penuh.", "Look at the fullest car."),
  banding: () => tt("Peron sama, kereta sama, orang sama.", "Same platform, same train, same people."),
};

/** Pemandu "Peron Hidup". Menggantikan baris saran selama diputar. */
export function PeronCard() {
  useLang();
  const { act, phase, paused, out, stop, again, start, togglePause } = usePeron();
  const many = useMemo(() => manyArrivals(), []);
  const done = phase === "banding";
  const pct = (v: number) => `${v.toFixed(0)}%`;

  return (
    <div className="card rounded-xl border-accent/40 px-4 py-3" data-tour="insight" aria-live="polite">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex rounded-full bg-tint p-1" role="group" aria-label={tt("Pilih babak", "Choose the act")}>
          {(["tanpa", "dengan"] as const).map((a) => (
            <button
              key={a}
              onClick={() => start(a)}
              aria-pressed={act === a}
              className={cn(
                "min-h-11 rounded-full px-4 text-label font-semibold transition",
                act === a ? (a === "dengan" ? "bg-[#087a45] text-white" : "bg-primary text-white") : "text-muted hover:text-ink",
              )}
            >
              {a === "tanpa" ? tt("Tanpa THEMIS", "Without THEMIS") : tt("Dengan THEMIS", "With THEMIS")}
            </button>
          ))}
        </div>
        <p className="min-w-0 flex-1 basis-60 text-body font-semibold text-ink">{TITLE[phase]()}</p>
        <div className="flex gap-1.5">
          {!done && (
            <IconBtn label={paused ? tt("Lanjut", "Resume") : tt("Jeda", "Pause")} onClick={togglePause}>
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </IconBtn>
          )}
          {done && (
            <button onClick={again} className="btn-signal inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-label">
              <RotateCcw size={14} /> {tt("Kereta berikutnya", "Next train")}
            </button>
          )}
          {done ? (
            <button onClick={stop} className="inline-flex min-h-11 items-center rounded-[10px] bg-tint px-4 text-label font-bold text-primary">{tt("Coba sendiri", "Explore it yourself")}</button>
          ) : (
            <IconBtn label={tt("Lewati", "Skip")} onClick={stop}>
              <X size={16} />
            </IconBtn>
          )}
        </div>
      </div>
      {done && (
        <div className="mt-3 grid gap-x-6 gap-y-3 border-t border-line pt-3 sm:grid-cols-3">
          <Pair label={tt("Gerbong terpenuh", "Fullest car")} a={out.tanpa.fullest} b={out.dengan.fullest} unit="%" />
          <Pair label={tt("Berdiri di tempat tanpa pintu", "Waiting where no door stops")} a={out.tanpa.noDoor} b={out.dengan.noDoor} unit={tt(" orang", " people")} />
          <p className="text-label text-muted">
            <b className="text-ink">{tt(`${many.n} kedatangan acak di satu stasiun`, `${many.n} random arrivals at one station`)}</b>
            {": "}
            {tt("rata-rata gerbong terpenuh", "average fullest car")} {pct(many.a)} → <b className="text-low-ink">{pct(many.b)}</b>
            {many.worse === 0
              ? tt(", tidak ada kereta yang jadi lebih penuh.", ", and no train ended up fuller.")
              : tt(`, ${many.worse} kereta lebih penuh.`, `, ${many.worse} trains fuller.`)}{" "}
            {tt("Simulasi, 3 dari 10 orang ikut.", "Simulation, 3 in 10 people follow.")}{" "}
            <a href="#/cara-kerja" className="font-bold text-primary underline underline-offset-2">{tt("Lalu di dalam kereta?", "And inside the train?")}</a>
          </p>
        </div>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="grid h-11 w-11 place-items-center rounded-[10px] bg-tint text-primary transition hover:bg-line">
      {children}
    </button>
  );
}

function Pair({ label, a, b, unit }: { label: string; a: number; b: number; unit: string }) {
  const max = Math.max(a, b, 1);
  return (
    <div>
      <p className="text-label font-semibold text-ink">{label}</p>
      {[
        { v: a, c: "#c4281c", t: tt("Tanpa", "Without") },
        { v: b, c: "#0b9a59", t: tt("Dengan", "With") },
      ].map((r) => (
        <div key={r.t} className="mt-1 flex items-center gap-2 text-label">
          <span className="w-12 shrink-0 text-muted">{r.t}</span>
          <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-tint">
            <span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${(r.v / max) * 100}%`, background: r.c }} />
          </span>
          <b className="tnum shrink-0 text-ink">
            {r.v}
            {unit}
          </b>
        </div>
      ))}
    </div>
  );
}
