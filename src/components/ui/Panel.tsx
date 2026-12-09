import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface PanelProps {
  title?: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Panel({ title, icon, action, children, className, bodyClassName }: PanelProps) {
  return (
    <section className={cn("card rounded-xl", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-2 px-4 pb-1 pt-3">
          <div className="flex items-center gap-2 font-display text-[13px] font-bold uppercase tracking-[0.06em] text-ink">
            {icon && <span className="text-primary">{icon}</span>}
            <span>{title}</span>
          </div>
          {action}
        </header>
      )}
      <div className={cn("px-4 py-3", bodyClassName)}>{children}</div>
    </section>
  );
}
