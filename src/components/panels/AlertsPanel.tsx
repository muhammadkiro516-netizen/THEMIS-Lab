import { tt } from "@/lib/lang";
import { AlertTriangle, ShieldAlert, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Panel } from "@/components/ui/Panel";
import { useThemisStore } from "@/store/useThemisStore";
import { formatClock } from "@/lib/format";
import { DENSITY_COLOR } from "@/lib/format";
import { BRAND } from "@/lib/theme";

const SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: DENSITY_COLOR.RED,
  WARNING: DENSITY_COLOR.YELLOW,
  INFO: BRAND.primary,
};

export function AlertsPanel() {
  const warnings = useThemisStore((s) => s.warnings);
  const selectCar = useThemisStore((s) => s.selectCar);

  const sorted = [...warnings].sort((a, b) => {
    const rank = { CRITICAL: 0, WARNING: 1, INFO: 2 } as const;
    return rank[a.severity] - rank[b.severity] || a.carId - b.carId;
  });

  return (
    <Panel
      title={`${tt("Peringatan", "Warnings")} (${warnings.length})`}
      icon={<ShieldAlert size={13} />}
      action={
        warnings.length === 0 ? (
          <span className="flex items-center gap-1 text-label font-semibold text-low-ink">
            <ShieldCheck size={12} /> {tt("Aman", "Clear")}
          </span>
        ) : null
      }
      bodyClassName="px-2.5 py-2.5"
    >
      {sorted.length === 0 ? (
        <p className="px-1.5 py-2 text-label text-muted">
          {tt("Tidak ada peringatan aktif. Seluruh gerbong berada di zona lega.", "No active warnings. Every car has room.")}
        </p>
      ) : (
        <ul className="scrollbar-slim max-h-[168px] space-y-1.5 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {sorted.map((w) => {
              const color = SEVERITY_COLOR[w.severity];
              return (
                <motion.li
                  key={w.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  onClick={() => selectCar(w.carId)}
                  className="cursor-pointer rounded-xl border px-3 py-2 transition hover:bg-canvas"
                  style={{ borderColor: `${color}33`, background: `${color}0a` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-label font-bold" style={{ color }}>
                      <AlertTriangle size={11} />
                      {w.warningType.replace("_", " ")}
                    </span>
                    <span className="font-mono text-label text-faint">G{String(w.carId).padStart(2, "0")}</span>
                  </div>
                  <p className="mt-0.5 text-label leading-snug text-muted">
                    {tt("Gerbong", "Car")} {w.carId} {w.warningType === "RED_DENSITY" ? tt("padat (Penuh)", "packed (full)") : tt("sedang", "busy")} · {tt("okupansi", "occupancy")}{" "}
                    {w.message.split("occupancy:")[1]?.trim() ?? "-"}
                  </p>
                  <span className="font-mono text-label text-faint">{formatClock(w.timestamp)}</span>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </Panel>
  );
}
