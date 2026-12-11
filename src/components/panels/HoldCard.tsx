import { Hand } from "lucide-react";
import { useAdviceGate } from "@/store/useJourney";
import { mmss } from "@/lib/format";
import { cn } from "@/lib/cn";

/** Kartu abu tenang saat zona diam: tidak ada saran baru, tidak ada pengumuman. */
export function HoldCard({ className, dark = false }: { className?: string; dark?: boolean }) {
  const g = useAdviceGate();
  if (g.allowed) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-start gap-3 rounded-[12px] px-3.5 py-3",
        dark ? "bg-white/[0.06] text-white" : "bg-canvas text-ink",
        className,
      )}
    >
      <span className={cn("mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full", dark ? "bg-white/10" : "bg-white")}>
        <Hand size={15} aria-hidden />
      </span>
      <div className="min-w-0">
        <div className="text-[15px] font-bold leading-snug">{g.holdText}</div>
        <div className={cn("mt-0.5 text-[13px]", dark ? "text-white/65" : "text-muted")}>
          Aktif lagi dalam <span className="tnum font-mono font-semibold">{mmss(g.resumeIn)}</span>
          {g.phase !== "DEPARTING" && " · penumpang tidak diminta pindah di peron"}
        </div>
      </div>
    </div>
  );
}
