import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Expand, Volume2 } from "lucide-react";
import { useJourney, useJourneyDriver, useSnapshotCues } from "@/store/useJourney";
import { destinationOf, playChime } from "@/store/useVoice";
import { LOCKED_NOTE, bestCar, type CarCue } from "@/engine/platformCue";
import { HELD_TEXT, WAITING_TEXT, approvalState, approvedAdvice, approvedBest, type ApprovalState } from "@/engine/approval";
import { DASH_TRAIN, useOps } from "@/store/useOps";
import { stationAt } from "@/engine/stations";
import { CUE } from "@/lib/theme";
import { PidLegend, PidRow, LedStrip } from "@/components/peron/Pid";
import { StatusGlyph } from "@/components/ui/StatusGlyph";
import { A11yMenu } from "@/components/a11y/A11yMenu";
import { AssistButton } from "@/components/assist/AssistModal";
import { isShotMode, markReady } from "@/lib/shot";
import { cn } from "@/lib/cn";
import { useShotParams } from "@/lib/shotParams";
import { SiteNav } from "@/components/layout/SiteNav";

const PlatformSimTab = lazy(() => import("@/components/peron/PlatformSimTab").then((m) => ({ default: m.PlatformSimTab })));

const NUM_WORD = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh"];

function partOf(carId: number): string {
  if (carId <= 3) return "bagian depan";
  if (carId <= 7) return "bagian tengah";
  return "bagian belakang";
}

/** Rentang gerbong berurutan: [1,2,3,4] → "gerbong satu sampai empat". */
function rangesText(ids: number[]): string {
  if (ids.length === 0) return "";
  const parts: string[] = [];
  let a = ids[0];
  let b = ids[0];
  const flush = () => parts.push(a === b ? NUM_WORD[a] : b === a + 1 ? `${NUM_WORD[a]} dan ${NUM_WORD[b]}` : `${NUM_WORD[a]} sampai ${NUM_WORD[b]}`);
  for (let i = 1; i < ids.length; i++) {
    if (ids[i] === b + 1) b = ids[i];
    else {
      flush();
      a = b = ids[i];
    }
  }
  flush();
  return `Gerbong ${parts.join(", ")}`;
}

export function spokenSummary(dest: string, minutes: number, cues: CarCue[], best: number | null = bestCar(cues)): string {
  const padat = cues.filter((c) => c.level === 3).map((c) => c.carId);
  const locked = cues.filter((c) => c.locked).map((c) => c.carId);
  const m = Math.max(1, minutes);
  let t = `Kereta tujuan ${dest} tiba ${m <= 10 ? NUM_WORD[m] : m} menit lagi.`;
  if (best != null) t += ` Gerbong paling lega: gerbong ${NUM_WORD[best]}, di ${partOf(best)}.`;
  if (padat.length > 0) t += ` ${rangesText(padat)} padat.`;
  if (locked.length > 0) t += ` ${rangesText(locked)} tidak disarankan: lantai tertutup, kamera tidak bisa memastikan.`;
  return t;
}

/**
 * Layar peron penuh (gaya PID gelap) — Isyarat Peron.
 * Penumpang bergeser SEBELUM kereta datang, bukan saat pintu terbuka.
 */
export function Peron() {
  useJourneyDriver(false);
  useShotParams();
  const [tab, setTab] = useState<"layar" | "sim">(() =>
    window.location.hash.includes("tab=sim") ? "sim" : "layar",
  );
  const [tv, setTv] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    markReady(true);
    return () => markReady(false);
  }, []);

  // Mode TV: Fullscreen API + tombol F.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "f" || e.key === "F") && !(e.target instanceof HTMLInputElement)) toggleTv();
      if (e.key === "Escape") setTv(false);
    };
    const onFs = () => {
      if (!document.fullscreenElement) setTv(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
    };
  });
  const toggleTv = () => {
    const next = !tv;
    setTv(next);
    try {
      if (next) root.current?.requestFullscreen?.().catch(() => undefined);
      else if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    } catch {
      /* Fullscreen API tidak tersedia */
    }
  };

  return (
    <div ref={root} className="min-h-dvh text-white" style={{ background: "#070B1A" }}>
      {!tv && !isShotMode() && (
        <div className="mx-auto max-w-[1600px] px-3 pt-3 text-ink lg:px-5">
          <SiteNav active="none" mode="bar" />
        </div>
      )}
      {!tv && (
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2 px-4 pt-3 lg:px-6">
          <a href="#/dashboard" className="btn-cr inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-[14px] font-semibold">
            <ArrowLeft size={15} /> Dasbor
          </a>
          <div className="mr-auto pl-1">
            <h1 className="text-[18px] font-bold leading-tight">Isyarat Peron</h1>
            <p className="text-[13px] text-white/60">Layar per posisi gerbong · data simulasi</p>
          </div>
          <div className="flex rounded-[10px] bg-white/[0.06] p-0.5" role="tablist">
            {(
              [
                { id: "layar", label: "Layar peron" },
                { id: "sim", label: "Simulasi tanpa vs dengan" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "rounded-[8px] px-3 py-1.5 text-[14px] font-semibold transition-colors",
                  tab === t.id ? "bg-white text-[#0D1220]" : "text-white/70 hover:text-white",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <A11yMenu dark label />
          {tab === "layar" && (
            <button onClick={toggleTv} className="btn-cr inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-[14px] font-semibold" title="Layar penuh (F)">
              <Expand size={15} /> Layar penuh
            </button>
          )}
        </div>
      )}
      {tab === "layar" ? (
        <PidScreen tv={tv} />
      ) : (
        <Suspense fallback={<div className="p-6 text-white/60">Memuat simulasi…</div>}>
          <PlatformSimTab />
        </Suspense>
      )}
    </div>
  );
}

function PidScreen({ tv }: { tv: boolean }) {
  const cues = useSnapshotCues();
  const snap = useJourney((s) => s.snapshot);
  const phase = useJourney((s) => s.j.phase);
  const toIndex = useJourney((s) => s.j.toIndex);
  const minutes = useJourney((s) => Math.max(1, Math.ceil(s.j.timeToArrival / 60)));
  const dest = useJourney((s) => destinationOf(s.j));
  const disabled = useJourney((s) => !!s.cueDisabled[stationAt(s.j.toIndex).id]);
  const rec = useOps((s) => s.approvals[DASH_TRAIN]);
  const approval = approvalState(rec, toIndex, phase);
  // Saran pindah ("paling lega", "geser ke gerbong X") hanya setelah petugas peron menyetujui.
  const best = approvedBest(cues, approval);
  const hasAdvice = bestCar(cues) != null;
  const [sel, setSel] = useState(() => {
    const m = window.location.hash.match(/[?&]pos=(\d+)/);
    const n = m ? Number(m[1]) : 8;
    return n >= 1 && n <= 10 ? n : 8;
  });
  const station = stationAt(toIndex);
  const frozen = phase === "APPROACH" || phase === "DWELL";

  // Saat APPROACH / DWELL deret dibekukan: simpan cue terakhir.
  const frozenCues = useRef<CarCue[]>(cues);
  if (!frozen) frozenCues.current = cues;
  const shown = frozen ? frozenCues.current : cues;

  const clock = snap ? new Date(snap.wallAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";
  const shownBest = frozen ? null : best;
  const summary = useMemo(() => spokenSummary(dest, minutes, shown, shownBest), [dest, minutes, shown, shownBest]);
  // Ringkasan untuk pembaca layar hanya diperbarui saat snapshot berganti.
  const [live, setLive] = useState(summary);
  useEffect(() => {
    setLive(spokenSummary(dest, minutes, cues, best));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap?.at]);

  const speak = () => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (synth.speaking) return;
    const u = new SpeechSynthesisUtterance(summary);
    u.lang = "id-ID";
    u.rate = 0.95;
    const v = synth.getVoices().find((x) => x.lang?.toLowerCase().startsWith("id"));
    if (v) u.voice = v;
    playChime();
    window.setTimeout(() => synth.speak(u), 700);
  };

  const headline =
    phase === "APPROACH"
      ? "Kereta segera tiba · tetap di posisi Anda"
      : phase === "DWELL"
        ? "Kereta di peron · naik lewat pintu terdekat"
        : null;

  return (
    <main className={cn("mx-auto max-w-[1600px] px-4 pb-8 lg:px-6", tv ? "pt-6" : "pt-4")}>
      <p className="sr-only" aria-live="polite">
        {live}
      </p>
      {/* Lapis 1 · layar peron */}
      <section className="rounded-[16px] p-4 lg:p-6" style={{ background: CUE.pidBg }} aria-label="Layar peron">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-[clamp(28px,3.2vw,44px)] font-bold leading-none">{dest}</span>
              <span className="font-mono text-[clamp(13px,1.1vw,16px)] text-white/75">
                KRL 10 gerbong · diukur saat pintu tertutup di {snap?.station ?? "—"}, {clock}
              </span>
            </div>
            <div className="mt-1 text-[15px] text-white/70">Peron {station.name} · data simulasi</div>
          </div>
          <div className="text-right" role="timer">
            {headline ? (
              <span className="inline-block rounded-[10px] bg-white px-3 py-1.5 text-[clamp(16px,1.6vw,22px)] font-bold text-[#0D1220]">
                {headline}
              </span>
            ) : (
              <span className="whitespace-nowrap">
                <span className="num text-[clamp(32px,3.6vw,52px)] leading-none">{minutes} mnt</span>
                <span className="ml-1.5 text-[16px] text-white/75">lagi tiba</span>
              </span>
            )}
          </div>
        </div>

        {disabled ? (
          <div className="mt-5 rounded-[12px] px-5 py-8 text-center text-[20px] font-semibold" style={{ background: CUE.pidTile }}>
            Info gerbong dinonaktifkan sementara di stasiun ini. Silakan naik seperti biasa.
          </div>
        ) : (
          <PidRow cues={shown} best={frozen ? null : best} className="mt-5" selected={sel} onSelect={setSel} />
        )}
        {!disabled && !frozen && hasAdvice && approval !== "disetujui" && (
          <div
            className="mt-3 inline-flex items-center gap-2 rounded-[10px] bg-white/[0.08] px-3.5 py-2 text-[clamp(15px,1.4vw,19px)] font-semibold"
            role="status"
            data-approval={approval}
          >
            <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-white/70" />
            {approval === "ditahan" ? HELD_TEXT : WAITING_TEXT}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <PidLegend />
          <span className="text-[14px] text-white/80">Butuh bantuan pindah? Tekan tombol bantuan atau hubungi petugas peron.</span>
        </div>
      </section>

      {!tv && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <section aria-label="Papan per posisi gerbong">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold">Papan di posisi gerbong {sel}</h2>
              <div className="flex flex-wrap gap-0.5" role="group" aria-label="Pilih posisi gerbong">
                {shown.map((c) => (
                  <button
                    key={c.carId}
                    onClick={() => setSel(c.carId)}
                    aria-pressed={sel === c.carId}
                    className={cn(
                      "h-7 w-7 rounded-[6px] text-[13px] font-bold tabular-nums",
                      sel === c.carId ? "bg-white text-[#0D1220]" : "bg-white/[0.08] text-white/80 hover:bg-white/15",
                    )}
                  >
                    {c.carId}
                  </button>
                ))}
              </div>
            </div>
            <SignBoard cues={shown} carId={sel} disabled={disabled} approval={frozen ? "menunggu" : approval} />
          </section>
          <section aria-label="Bar LED di atas pintu">
            <h2 className="mb-2 text-[15px] font-bold">Bar LED di atas pintu · terlihat saat kereta masuk</h2>
            <div className="rounded-[14px] bg-white p-3">
              <LedStrip cues={shown} around={sel} frozen={phase === "DWELL"} pulse={!isShotMode()} />
              <p className="mt-2 text-[14px] leading-snug text-[#3A4160]">
                Jumlah segmen yang menyala terbaca tanpa membedakan warna. Lampu tidak berkedip saat pintu terbuka, supaya
                orang memilih pintu terdekat, bukan berlari mengejar warna.
              </p>
            </div>
          </section>
        </div>
      )}

      {!tv && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button onClick={speak} className="btn-cr inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-[14px] font-semibold">
            <Volume2 size={15} /> Bacakan
          </button>
          <AssistButton dark />
          <p className="ml-1 text-[13px] text-white/60">Setelah kereta berangkat, layar beralih ke kereta berikutnya.</p>
        </div>
      )}
    </main>
  );
}

function SignBoard({ cues, carId, disabled, approval }: { cues: CarCue[]; carId: number; disabled: boolean; approval: ApprovalState }) {
  const cue = cues[carId - 1];
  if (!cue) return null;
  return (
    <div className="flex items-center gap-5 rounded-[14px] p-5" style={{ background: CUE.pidBg }}>
      <div className="w-[90px] shrink-0 text-center">
        <div className="num text-[84px] leading-none">{carId}</div>
        <div className="font-mono text-[12px] tracking-widest text-white/70">GERBONG</div>
      </div>
      <div className="min-w-0">
        {disabled ? (
          <p className="text-[18px] font-semibold">Info gerbong dinonaktifkan sementara.</p>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <StatusGlyph level={cue.level} locked={cue.locked} palette="cue" tone="dark" size="lg" upper />
            </div>
            <div className="mt-1 font-mono text-[15px] text-white/80">
              {cue.locked ? LOCKED_NOTE : cue.percent == null ? "tidak terukur" : `${cue.percent}% terisi`}
              {cue.stale && " · perkiraan"}
            </div>
            <p className="mt-2 text-[16px] leading-snug">{approvedAdvice(cues, carId, approval)}</p>
          </>
        )}
      </div>
    </div>
  );
}
