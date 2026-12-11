import { useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { cn } from "@/lib/cn";

/**
 * Aceternity UI — Sticky Scroll Reveal
 * (https://ui.aceternity.com/components/sticky-scroll-reveal)
 * Diadaptasi ke scroll halaman (bukan kontainer ber-scroll sendiri) agar
 * tidak ada "scroll di dalam scroll" yang membingungkan.
 */
export interface StickyItem {
  eyebrow: string;
  title: string;
  description: string;
  content: ReactNode;
}

export function StickyScroll({ items }: { items: StickyItem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 60%", "end 60%"] });

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const idx = Math.min(items.length - 1, Math.max(0, Math.floor(p * items.length)));
    setActive(idx);
  });

  return (
    <div ref={ref} className="relative grid gap-10 lg:grid-cols-2 lg:gap-16">
      <div>
        {items.map((it, i) => (
          <div key={it.title} className="flex min-h-[46vh] flex-col justify-center py-8 lg:min-h-[60vh]">
            <motion.div animate={{ opacity: active === i ? 1 : 0.3 }} transition={{ duration: 0.3 }}>
              <div className="eyebrow text-accent-ink">{it.eyebrow}</div>
              <h3 className="mt-3 font-display text-display font-bold text-ink">{it.title}</h3>
              <p className="mt-4 max-w-md text-body text-muted">{it.description}</p>
            </motion.div>
            {/* Mobile: visual tampil langsung di bawah teks */}
            <div className="mt-6 lg:hidden">{it.content}</div>
          </div>
        ))}
      </div>
      <div className="hidden lg:block">
        <div className="sticky top-[18vh] h-[64vh]">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
              className={cn("h-full")}
            >
              {items[active].content}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
