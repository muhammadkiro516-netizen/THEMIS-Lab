import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { STORY_MS, type StoryPhase } from "@/three/story";
import { pub } from "@/lib/base";
import { tt, useLang } from "@/lib/lang";
import { GlBoundary } from "@/components/ui/GlBoundary";

// 3D dimuat malas supaya tulisan dan tombol tampil lebih dulu.
const LandingTrain = lazy(() => import("@/three/LandingTrain").then((m) => ({ default: m.LandingTrain })));
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Layar pertama: satu janji, dua tombol, satu gambar yang menunjukkan isinya jadi rata. */
export function Hero() {
  useLang();
  const [run, setRun] = useState(() => !calm());
  const [phase, setPhase] = useState<StoryPhase>(0);

  useEffect(() => {
    if (!run) return;
    const id = window.setTimeout(() => setPhase((p) => ((p + 1) % 3) as StoryPhase), STORY_MS[phase]);
    return () => window.clearTimeout(id);
  }, [phase, run]);

  const story = [
    tt("Satu sesak, sebelahnya lega.", "One packed, the next has room."),
    tt("THEMIS membagi orangnya.", "THEMIS spreads people out."),
    tt("Isinya jadi rata.", "Every car fills evenly."),
  ];

  return (
    <section className="flex min-h-[100svh] flex-col bg-gradient-to-b from-tint to-canvas pt-20 sm:pt-24" data-no-i18n>
      <div className="mx-auto max-w-5xl px-4 text-center">
        <h1 className="font-display text-[clamp(2.6rem,1.2rem+5.2vw,5.6rem)] font-extrabold leading-[1.0] tracking-[-0.04em] text-ink">
          {tt("Ratakan isi", "Fill every car")}
          <span className="block text-accent-ink">{tt("setiap gerbong.", "evenly.")}</span>
        </h1>
        <p className="mx-auto mt-4 max-w-[34rem] text-[18px] leading-relaxed text-muted sm:text-[19px]">
          {tt("Satu gerbong sesak, sebelahnya masih lega. THEMIS membagi penumpangnya, di peron dan di dalam kereta.", "One car is packed while the next still has room. THEMIS spreads riders out, on the platform and inside the train.")}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a href={pub("app/index.html?coba=1")} className="btn-signal inline-flex min-h-13 items-center gap-2 rounded-full bg-accent px-7 py-3.5 text-[17px] font-bold text-on-accent">
            {tt("Coba aplikasinya", "Try the app")} <ArrowRight size={18} aria-hidden />
          </a>
          <a href="#/dashboard" className="inline-flex min-h-13 items-center rounded-full bg-white px-7 py-3.5 text-[17px] font-bold text-primary shadow-card transition hover:shadow-float">
            {tt("Lihat simulasi 3D", "See it in 3D")}
          </a>
        </div>
      </div>

      <div className="relative min-h-[320px] flex-1 sm:min-h-[400px]">
        <div className="absolute inset-0">
          {/* Tanpa WebGL kotak ini kosong saja; judul, tombol, dan cerita di bawah tetap tampil. */}
          <GlBoundary fallback={null}>
            <Suspense fallback={null}>
              <LandingTrain phase={phase} still={!run} />
            </Suspense>
          </GlBoundary>
        </div>
        <div className="absolute inset-x-0 bottom-5 flex justify-center px-4">
          <p className="flex min-h-13 items-center gap-2 rounded-full bg-white py-1.5 pl-6 pr-1.5 text-[17px] font-bold text-ink shadow-float">
            <span>{story[phase]}</span>
            <button
              type="button"
              onClick={() => (run ? setRun(false) : calm() ? setPhase((p) => ((p + 1) % 3) as StoryPhase) : setRun(true))}
              aria-label={run ? tt("Hentikan gambar", "Pause the picture") : tt("Lanjutkan gambar", "Play the picture")}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tint text-primary"
            >
              {run ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
            </button>
          </p>
        </div>
      </div>
    </section>
  );
}
