import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { BlurText } from "@/components/ext/reactbits/BlurText";
import { DENSITY_COLOR } from "@/lib/format";
import { STORY_MS, type StoryPhase } from "@/three/story";
import { pub } from "@/lib/base";
import { tt, useLang } from "@/lib/lang";

// 3D dimuat malas agar chunk three.js tidak menahan paint pertama.
const LandingTrain = lazy(() => import("@/three/LandingTrain").then((m) => ({ default: m.LandingTrain })));

/** Layar pertama: satu janji, satu tombol, satu gambar yang bercerita sendiri. */
export function Hero() {
  useLang();
  const title = tt("Tahu harus berdiri di mana, sebelum kereta datang.", "Know where to stand, before your train arrives.");
  const [phase, setPhase] = useState<StoryPhase>(0);

  useEffect(() => {
    const id = window.setTimeout(() => setPhase((p) => ((p + 1) % 3) as StoryPhase), STORY_MS[phase]);
    return () => window.clearTimeout(id);
  }, [phase]);

  const story = [
    [DENSITY_COLOR.RED, tt("Gerbong 3 penuh.", "Car 3 is full.")],
    [DENSITY_COLOR.GREEN, tt("Yang menunggu diarahkan ke Gerbong 7.", "People waiting are sent to car 7.")],
    [DENSITY_COLOR.GREEN, tt("Isinya jadi lebih merata.", "Both cars even out.")],
  ] as const;

  return (
    <section className="flex min-h-[100svh] flex-col bg-gradient-to-b from-tint to-canvas pt-24 sm:pt-28" data-no-i18n>
      <div className="mx-auto max-w-5xl px-4 text-center">
        <h1 className="sr-only">{title}</h1>
        <BlurText
          key={title}
          text={title}
          className="mx-auto max-w-4xl justify-center font-display text-display font-extrabold text-ink"
          highlight={{ from: tt("5", "4") === "4" ? 4 : 5, className: "text-primary/55" }}
        />
        <p className="mx-auto mt-4 max-w-xl text-[18px] leading-relaxed text-muted">
          {tt("THEMIS membaca isi tiap gerbong KRL, lalu menunjukkan tempat berdiri yang paling lega.", "THEMIS reads how full each train car is, then shows the best place to stand.")}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a href="#/dashboard" className="btn-signal inline-flex min-h-13 items-center gap-2 rounded-full bg-accent px-7 py-3.5 text-[17px] font-bold text-on-accent">
            {tt("Lihat simulasinya", "See it work")} <ArrowRight size={18} aria-hidden />
          </a>
          <a href={pub("app/index.html")} className="inline-flex min-h-13 items-center rounded-full bg-white px-7 py-3.5 text-[17px] font-bold text-primary shadow-card transition hover:shadow-float">
            {tt("Coba aplikasinya", "Try the app")}
          </a>
        </div>
      </div>

      <div className="relative mt-4 min-h-[300px] flex-1 sm:min-h-[380px]">
        <div className="absolute inset-0">
          <Suspense fallback={null}>
            <LandingTrain phase={phase} />
          </Suspense>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center px-4">
          <AnimatePresence mode="wait">
            <motion.p
              key={phase}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              className="flex items-center gap-3 rounded-full bg-white px-6 py-3 text-[17px] font-bold text-ink shadow-float"
            >
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: story[phase][0] }} aria-hidden />
              {story[phase][1]}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
