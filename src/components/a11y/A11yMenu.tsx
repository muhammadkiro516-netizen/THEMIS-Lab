import { useEffect, useRef, useState } from "react";
import { Accessibility, Check } from "lucide-react";
import { CVD_LABEL, useA11y, type CvdMode } from "@/store/useA11y";
import { cn } from "@/lib/cn";

const MODES: CvdMode[] = ["normal", "protan", "deutan", "gray"];

/** Menu "Aksesibilitas": simulasi buta warna Normal / Protanopia / Deuteranopia / Hitam-putih. */
export function A11yMenu({ dark = false, label = false }: { dark?: boolean; label?: boolean }) {
  const cvd = useA11y((s) => s.cvd);
  const setCvd = useA11y((s) => s.setCvd);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Aksesibilitas: simulasi buta warna"
        title="Aksesibilitas"
        className={cn(
          "inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold transition-[transform,color,background-color] duration-150 ease-out hover:-translate-y-px active:translate-y-px",
          dark ? "bg-white/10 text-white hover:bg-white/20" : "bg-canvas text-muted hover:bg-tint hover:text-ink",
          cvd !== "normal" && (dark ? "ring-2 ring-white/70" : "ring-2 ring-primary"),
        )}
      >
        <Accessibility size={15} />
        {label && <span>Aksesibilitas</span>}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+6px)] z-[120] w-56 rounded-[12px] bg-white p-1.5 text-ink shadow-float"
        >
          <div className="px-2 pb-1 pt-0.5 text-[12px] font-semibold text-faint">Simulasi buta warna</div>
          {MODES.map((m) => (
            <button
              key={m}
              role="menuitemradio"
              aria-checked={cvd === m}
              onClick={() => {
                setCvd(m);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[14px] font-medium hover:bg-tint"
            >
              {CVD_LABEL[m]}
              {cvd === m && <Check size={14} className="text-primary" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
