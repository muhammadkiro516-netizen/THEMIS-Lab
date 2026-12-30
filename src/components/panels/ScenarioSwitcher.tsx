import { motion } from "motion/react";
import { SCENARIO_ORDER, SCENARIOS } from "@/engine/scenarios";
import { useThemisStore } from "@/store/useThemisStore";
import { DENSITY_COLOR } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * Pemilih kondisi kereta — interaksi utama demo, jadi diletakkan tepat di
 * atas viewport sebagai segmented control (bukan tersembunyi di panel kiri).
 */
export function ScenarioSwitcher({ className }: { className?: string }) {
  const current = useThemisStore((s) => s.scenario);
  const setScenario = useThemisStore((s) => s.setScenario);

  return (
    <div className={cn("card flex items-center gap-2 rounded-xl p-1.5", className)} data-tour="scenario">
      <span className="hidden shrink-0 pl-2.5 pr-1 text-label font-semibold text-muted xl:block">Kondisi kereta</span>
      <div className="scrollbar-slim flex min-w-0 flex-1 gap-1 overflow-x-auto">
        {SCENARIO_ORDER.map((name) => {
          const s = SCENARIOS[name];
          const active = name === current;
          return (
            <button
              key={name}
              onClick={() => setScenario(name)}
              title={s.description}
              aria-pressed={active}
              className={cn(
                "relative flex shrink-0 min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-label font-semibold transition",
                active ? "text-white" : "text-muted hover:bg-tint hover:text-ink",
              )}
            >
              {active && (
                <motion.span
                  layoutId="scenario-pill"
                  className="absolute inset-0 rounded-xl bg-primary"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative h-2 w-2 rounded-full ring-2 ring-white" style={{ background: DENSITY_COLOR[s.level] }} />
              <span className="relative">{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
