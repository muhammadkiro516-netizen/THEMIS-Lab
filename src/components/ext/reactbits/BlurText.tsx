import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";

/**
 * React Bits — Blur Text (https://reactbits.dev/text-animations/blur-text)
 * Versi TS ringkas: kata muncul berurutan dari blur → tajam, sekali saja
 * ketika masuk viewport.
 */
interface BlurTextProps {
  text: string;
  className?: string;
  delay?: number;
  direction?: "top" | "bottom";
  /** Kata (indeks) yang diberi gaya khusus, mis. warna aksen. */
  highlight?: { from: number; className: string };
}

export function BlurText({ text, className, delay = 90, direction = "top", highlight }: BlurTextProps) {
  const words = text.split(" ");
  const ref = useRef<HTMLParagraphElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const y = direction === "top" ? -24 : 24;

  return (
    <p ref={ref} className={cn("flex flex-wrap", className)}>
      {words.map((w, i) => (
        <motion.span
          key={i}
          className={cn("mr-[0.25em] inline-block will-change-[transform,filter,opacity]", highlight && i >= highlight.from && highlight.className)}
          initial={{ filter: "blur(10px)", opacity: 0, y }}
          animate={inView ? { filter: "blur(0px)", opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.55, delay: (i * delay) / 1000, ease: "easeOut" }}
        >
          {w}
        </motion.span>
      ))}
    </p>
  );
}
