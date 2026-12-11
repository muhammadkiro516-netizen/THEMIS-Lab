import { Accessibility, Bell, Gauge, Info, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { CarDetailPanel } from "@/components/panels/CarDetailPanel";
import { RecommendationPanel } from "@/components/panels/RecommendationPanel";
import { AlertsPanel } from "@/components/panels/AlertsPanel";
import { TimelinePanel } from "@/components/panels/TimelinePanel";
import { SystemHealthPanel } from "@/components/panels/SystemHealthPanel";
import { DwellPanel } from "@/components/panels/DwellPanel";
import { AssistQueue } from "@/components/assist/AssistQueue";
import { useAssist } from "@/store/useAssist";
import { StatusContent } from "@/components/layout/LeftPanel";
import { Panel } from "@/components/ui/Panel";
import { useThemisStore, type PanelTab } from "@/store/useThemisStore";
import { cn } from "@/lib/cn";

const TABS: { id: PanelTab; label: string; icon: typeof Sparkles; mobileOnly?: boolean }[] = [
  { id: "status", label: "Ringkasan", icon: Gauge, mobileOnly: true },
  { id: "reko", label: "Saran", icon: Sparkles },
  { id: "detail", label: "Detail", icon: Info },
  { id: "bantuan", label: "Bantuan", icon: Accessibility },
  { id: "sistem", label: "Sistem", icon: Bell },
];

/**
 * Panel kanan bertab — menggantikan 6 panel yang dulu ditumpuk sekaligus.
 * Di mobile (`withStatus`) ringkasan kondisi ikut menjadi tab pertama
 * sehingga halaman tidak memanjang.
 */
export function RightPanel({ className, withStatus = false }: { className?: string; withStatus?: boolean }) {
  const stored = useThemisStore((s) => s.panelTab);
  const setTab = useThemisStore((s) => s.setPanelTab);
  const warnings = useThemisStore((s) => s.warnings.length);
  const selectedCarId = useThemisStore((s) => s.selectedCarId);
  const newAssist = useAssist((s) => s.requests.filter((r) => r.status === "Baru").length);
  const tabs = TABS.filter((t) => withStatus || !t.mobileOnly);
  const tab = !withStatus && stored === "status" ? "reko" : stored;

  return (
    <aside className={cn("scrollbar-slim flex w-full shrink-0 flex-col gap-2.5 lg:w-[340px] lg:overflow-y-auto lg:pb-3 lg:pl-1", className)}>
      <div className="card sticky top-0 z-10 flex gap-1 rounded-xl p-1.5" role="tablist" data-tour="tabs">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={cn(
                "relative flex flex-1 items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-label font-semibold transition-colors",
                active ? "text-white" : "text-muted hover:bg-tint hover:text-ink",
              )}
            >
              {active && <motion.span layoutId="panel-tab" className="absolute inset-0 rounded-xl bg-primary" />}
              <t.icon size={14} className="relative" />
              <span className="relative">{t.label}</span>
              {t.id === "sistem" && warnings > 0 && (
                <span className="relative rounded-full bg-high px-1.5 font-mono text-label text-on-accent">{warnings}</span>
              )}
              {t.id === "bantuan" && newAssist > 0 && (
                <span className="relative rounded-full bg-high px-1.5 font-mono text-label text-on-accent">{newAssist}</span>
              )}
              {t.id === "detail" && selectedCarId != null && (
                <span className="relative font-mono text-label opacity-80">G{selectedCarId}</span>
              )}
            </button>
          );
        })}
      </div>

      {tab === "status" && <StatusContent />}
      {tab === "reko" && (
        <Panel title="Saran perpindahan" icon={<Sparkles size={16} />}>
          <RecommendationPanel />
        </Panel>
      )}
      {tab === "detail" && <CarDetailPanel />}
      {tab === "bantuan" && <AssistQueue />}
      {tab === "sistem" && (
        <>
          <DwellPanel />
          <AlertsPanel />
          <TimelinePanel />
          <SystemHealthPanel />
        </>
      )}
    </aside>
  );
}
