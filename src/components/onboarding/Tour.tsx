import { useEffect, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { DENSITY_COLOR, DENSITY_TEXT, DENSITY_LABEL, DENSITY_ORDER } from "@/lib/format";
import { cn } from "@/lib/cn";
import { tt, useLang } from "@/lib/lang";

export const TOUR_KEY = "themis-tour-done";

interface Step {
  target: string;
  title: string;
  body: React.ReactNode;
  onEnter?: (firstRun: boolean) => void;
}

const store = () => useThemisStore.getState();

const STEPS: Step[] = [
  {
    target: "viewport",
    get title() { return tt("Satu kereta, sepuluh gerbong", "One train, ten cars"); },
    get body() {
      return (
        <>
          {tt("Warnanya menunjukkan seberapa penuh tiap gerbong.", "Colours show how full each car is.")}
          <span className="mt-2 flex flex-wrap gap-2">
            {DENSITY_ORDER.map((d) => (
              <span key={d} className="flex items-center gap-1.5 rounded-full bg-canvas px-2 py-0.5 text-label font-semibold" style={{ color: DENSITY_TEXT[d] }}>
                <span className="h-2 w-2 rounded-full" style={{ background: DENSITY_COLOR[d] }} />
                {DENSITY_LABEL[d]}
              </span>
            ))}
          </span>
        </>
      );
    },
    onEnter: () => {
      store().setViewMode("3d");
      store().focusCamera({ kind: "default" });
    },
  },
  {
    target: "scenario",
    get title() { return tt("Ganti keadaannya", "Change the situation"); },
    get body() { return tt("Pilih jam sibuk atau kereta yang tidak merata. Sarannya ikut berubah.", "Pick rush hour or an uneven train. The advice changes too."); },
  },
  {
    target: "insight",
    get title() { return tt("Satu saran saja", "Just one piece of advice"); },
    get body() { return tt("Berapa orang, dan ke gerbong mana. Saran berhenti 30 detik sebelum kereta tiba, supaya tidak ada yang lari.", "How many people, and to which car. Advice stops 30 seconds before the train arrives, so nobody runs."); },
    onEnter: () => {
      if (!store().redistribution) store().setScenario("peak_hour");
    },
  },
  {
    target: "cabin-lab",
    get title() { return tt("Lihat dari kameranya", "See what the camera sees"); },
    get body() { return tt("Buka gerbongnya. Kamera di plafon membaca lantai yang tertutup, bukan wajah.", "Open the car. The ceiling camera reads covered floor, not faces."); },
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function Tour({ firstRun }: { firstRun: boolean }) {
  useLang();
  const step = useThemisStore((s) => s.tourStep);
  const setStep = useThemisStore((s) => s.setTourStep);
  const [rect, setRect] = useState<Rect | null>(null);
  const current = step == null ? null : STEPS[step];

  useEffect(() => {
    if (step == null) return;
    STEPS[step].onEnter?.(firstRun && step === 0);
    const el = document.querySelector(`[data-tour="${STEPS[step].target}"]`);
    if (el && window.innerWidth < 1024) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [step, firstRun]);

  // Ikuti posisi elemen target (resize, scroll, animasi layout).
  useLayoutEffect(() => {
    if (!current) return;
    let raf = 0;
    const update = () => {
      const el = document.querySelector(`[data-tour="${current.target}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        setRect((p) =>
          p && p.top === r.top && p.left === r.left && p.width === r.width && p.height === r.height
            ? p
            : { top: r.top, left: r.left, width: r.width, height: r.height },
        );
      }
      raf = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(raf);
  }, [current]);

  const close = () => {
    localStorage.setItem(TOUR_KEY, "1");
    setStep(null);
  };

  useEffect(() => {
    if (step == null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (step == null || !current || !rect) return null;

  const pad = 6;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(360, vw - 24);
  const spaceBelow = vh - (rect.top + rect.height);
  const below = spaceBelow > 230 || spaceBelow > rect.top;
  const cardTop = below ? Math.min(vh - 220, rect.top + rect.height + 14) : Math.max(12, rect.top - 14);
  const cardLeft = Math.min(vw - cardW - 12, Math.max(12, rect.left + rect.width / 2 - cardW / 2));
  // Target sangat besar (viewport 3D): letakkan kartu di dalamnya.
  const inside = rect.height > vh * 0.45;

  return (
    <div data-no-i18n className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={current.title}>
      <motion.div
        className="absolute rounded-xl ring-2 ring-accent"
        animate={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
        transition={{ type: "spring", stiffness: 300, damping: 32 }}
        style={{ boxShadow: "0 0 0 9999px rgb(31 41 55 / 0.55)" }}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="absolute rounded-xl bg-white p-5 shadow-float"
          style={
            inside
              ? { width: cardW, left: cardLeft, top: rect.top + 16 }
              : { width: cardW, left: cardLeft, top: below ? cardTop : undefined, bottom: below ? undefined : vh - cardTop }
          }
        >
          <div className="flex items-start justify-between gap-3">
            <div className="eyebrow text-accent-ink">
              {tt("Panduan", "Guide")} {step + 1}/{STEPS.length}
            </div>
            <button onClick={close} aria-label={tt("Tutup panduan", "Close the guide")} className="-m-1 rounded-full p-1 text-faint hover:bg-tint hover:text-ink">
              <X size={16} />
            </button>
          </div>
          <h2 className="mt-2 font-display text-body font-bold text-ink">{current.title}</h2>
          <div className="mt-1 text-body text-muted">{current.body}</div>

          <div className="mt-4 flex items-center justify-between">
            <div className="flex gap-1">
              {STEPS.map((_, i) => (
                <span key={i} className={cn("h-1.5 rounded-full transition-all", i === step ? "w-5 bg-primary" : "w-1.5 bg-line")} />
              ))}
            </div>
            <div className="flex gap-2">
              {step > 0 ? (
                <button onClick={() => setStep(step - 1)} className="rounded-full px-3 py-2 text-label font-semibold text-muted hover:text-ink">
                  {tt("Kembali", "Back")}
                </button>
              ) : (
                <button onClick={close} className="rounded-full px-3 py-2 text-label font-semibold text-muted hover:text-ink">
                  {tt("Lewati", "Skip")}
                </button>
              )}
              <button
                onClick={() => (step === STEPS.length - 1 ? close() : setStep(step + 1))}
                className="rounded-full bg-primary px-4 py-2 text-label font-semibold text-white transition hover:brightness-110"
              >
                {step === STEPS.length - 1 ? tt("Selesai", "Done") : tt("Lanjut", "Next")}
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
