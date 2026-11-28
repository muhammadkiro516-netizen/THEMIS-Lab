import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface KpiCardProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  /** Warna nilai — default ink. Pakai warna status hanya bila nilai = status. */
  color?: string;
}

export function KpiCard({ label, value, sub, icon, color }: KpiCardProps) {
  return (
    <div className="rounded-xl bg-canvas px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-label text-muted">{label}</span>
        {icon && <span className="text-faint">{icon}</span>}
      </div>
      <div className="mt-0.5 font-display text-body font-bold text-ink" style={color ? { color } : undefined}>
        {value}
      </div>
      {sub && <div className="text-label text-faint">{sub}</div>}
    </div>
  );
}

export function MiniBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-tint">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.max(2, Math.min(100, value * 100))}%`, background: color }}
      />
    </div>
  );
}

export function StatusPill({
  label,
  color,
  pulse,
  className,
}: {
  label: string;
  color: string;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-label font-semibold", className)}
      style={{ color, background: `color-mix(in oklab, ${color} 12%, white)` }}
    >
      <span className={cn("inline-block h-1.5 w-1.5 rounded-full", pulse && "animate-pulse-dot")} style={{ background: color }} />
      {label}
    </span>
  );
}
