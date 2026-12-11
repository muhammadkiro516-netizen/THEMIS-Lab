import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowRight, Megaphone, MousePointerClick, ScanLine } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Spotlight } from "@/components/ext/aceternity/Spotlight";
import { BlurText } from "@/components/ext/reactbits/BlurText";
import { CountUp } from "@/components/ext/reactbits/CountUp";
import { DENSITY_COLOR } from "@/lib/format";
import { STORY_MS, type StoryPhase } from "@/three/story";
import { cn } from "@/lib/cn";

// 3D dimuat malas agar chunk three.js tidak menahan paint pertama.
const LandingTrain = lazy(() => import("@/three/LandingTrain").then((m) => ({ default: m.LandingTrain })));

const STEPS = [
  { icon: ScanLine, title: "Deteksi", text: "Gerbong 3 terdeteksi padat — 84% lantai terisi." },
  { icon: Megaphone, title: "Sarankan", text: "THEMIS menyarankan penumpang pindah ke Gerbong 7." },
  { icon: MousePointerClick, title: "Seimbang", text: "Kepadatan jadi lebih merata: 60% dan 52%." },
] as const;

const STATS = [
  { to: 10, suffix: "", label: "gerbong dipantau" },
  { to: 40, suffix: "", label: "kamera plafon" },
  { to: 4, suffix: " dtk", label: "pembaruan data" },
  { to: 15, suffix: " mnt", label: "prediksi ke depan" },
];

export function Hero() {
  const [phase, setPhase] = useState<StoryPhase>(0);

  useEffect(() => {
    const id = window.setTimeout(() => setPhase((p) => ((p + 1) % 3) as StoryPhase), STORY_MS[phase]);
    return () => window.clearTimeout(id);
  }, [phase]);

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-tint via-canvas to-canvas pt-28 pb-16 sm:pt-32">
      <Spotlight className="-top-40 left-0 md:-top-20 md:left-60" />

      <div className="relative z-10 mx-auto max-w-5xl px-4 text-center">
        <span className="eyebrow inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-primary">
          <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-accent" />
          Pemantau kepadatan gerbong KRL
        </span>

        <h1 className="sr-only">Tahu gerbong mana yang penuh, sebelum penumpang berdesakan.</h1>
        <BlurText
          text="Tahu gerbong mana yang penuh, sebelum penumpang berdesakan."
          className="mx-auto mt-6 max-w-4xl justify-center font-display text-display font-bold text-ink"
          highlight={{ from: 5, className: "text-primary/55" }}
        />

        <p className="mx-auto mt-4 text-[18px] font-semibold text-primary">
          Penumpang bergeser sebelum kereta datang, bukan saat pintu terbuka.
        </p>
        <p className="mx-auto mt-3 max-w-2xl text-body text-muted">
          THEMIS membaca kamera di plafon setiap gerbong, menandai gerbong yang padat dengan warna,
          lalu menyarankan ke gerbong mana penumpang sebaiknya pindah.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href="#/dashboard"
            className="btn-signal group inline-flex items-center gap-2 rounded-full bg-accent py-2 pl-6 pr-2 text-body font-semibold text-on-accent shadow-float"
          >
            Coba Demo Langsung
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 transition group-hover:translate-x-0.5">
              <ArrowRight size={16} />
            </span>
          </a>
          <a
            href="#cara-kerja"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("cara-kerja")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="inline-flex items-center rounded-full border border-line bg-white px-6 py-3 text-body font-semibold text-primary transition hover:border-primary/30"
          >
            Lihat cara kerja
          </a>
        </div>
        <p className="mt-3 text-label text-faint">Tanpa login · data simulasi · cukup 2 menit</p>
      </div>

      {/* Panggung 3D bercerita */}
      <div className="relative z-10 mx-auto mt-12 max-w-6xl px-4">
        <div className="card relative overflow-hidden rounded-[14px] bg-gradient-to-b from-white to-tint">
          <div className="relative h-[300px] sm:h-[400px] lg:h-[460px]">
            <Suspense fallback={<div className="skeleton-shimmer absolute inset-0" />}>
              <LandingTrain phase={phase} />
            </Suspense>
          </div>

          {/* Narasi langkah — sinkron dengan animasi 3D */}
          <div className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:left-1/2 sm:w-[30rem] sm:-translate-x-1/2">
            <div className="glass rounded-xl p-3 text-left shadow-float">
              <div className="flex gap-1.5">
                {STEPS.map((s, i) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => setPhase(i as StoryPhase)}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-label font-semibold transition",
                      phase === i ? "bg-primary text-white" : "text-muted hover:bg-tint",
                    )}
                  >
                    <s.icon size={13} className="hidden sm:block" />
                    <span>
                      {i + 1}. {s.title}
                    </span>
                  </button>
                ))}
              </div>
              <AnimatePresence mode="wait">
                <motion.p
                  key={phase}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="mt-2 px-1 text-body text-ink"
                >
                  {STEPS[phase].text}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>

          {/* Kartu mengambang ala referensi */}
          <FloatCard className="left-5 top-5" show={phase !== 2} color={DENSITY_COLOR.RED} title="Gerbong 3" value="Padat · 84%" />
          <FloatCard
            className="right-5 top-5"
            show={phase === 1}
            color={DENSITY_COLOR.GREEN}
            title="Saran THEMIS"
            value="Pindah ke Gerbong 7"
          />
          <FloatCard className="right-5 top-5" show={phase === 2} color={DENSITY_COLOR.YELLOW} title="Hasil" value="Lebih merata" />
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="card rounded-xl px-4 py-4 text-center">
              <dt className="sr-only">{s.label}</dt>
              <dd className="font-display text-display font-bold text-primary">
                <CountUp to={s.to} suffix={s.suffix} duration={1.4} />
              </dd>
              <div className="mt-1 text-label text-muted">{s.label}</div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function FloatCard({
  className,
  show,
  color,
  title,
  value,
}: {
  className: string;
  show: boolean;
  color: string;
  title: string;
  value: string;
}) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6 }}
          className={cn("absolute hidden rounded-xl border border-line bg-white px-4 py-3 text-left shadow-float sm:block", className)}
        >
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
            <span className="eyebrow">{title}</span>
          </div>
          <div className="mt-1 font-display text-body font-bold text-ink">{value}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
