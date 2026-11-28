import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Aceternity UI — Bento Grid (https://ui.aceternity.com/components/bento-grid) */
export function BentoGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto grid grid-cols-1 gap-4 md:auto-rows-[15rem] md:grid-cols-3", className)}>{children}</div>;
}

export function BentoGridItem({
  className,
  title,
  description,
  header,
  icon,
}: {
  className?: string;
  title: ReactNode;
  description: ReactNode;
  header?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "group/bento card flex flex-col justify-between gap-4 p-5 transition duration-200 hover:shadow-float",
        className,
      )}
    >
      {header}
      <div className="transition duration-200 group-hover/bento:translate-x-1">
        {icon}
        <div className="mt-3 font-display text-body font-bold text-ink">{title}</div>
        <div className="mt-1 text-label text-muted">{description}</div>
      </div>
    </div>
  );
}
