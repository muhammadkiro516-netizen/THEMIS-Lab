import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, HandHelping, X } from "lucide-react";
import { NEED_LABEL, useAssist, type AssistNeed } from "@/store/useAssist";
import { TOTAL_CARS } from "@/lib/constants";
import { cn } from "@/lib/cn";

const NEEDS = Object.keys(NEED_LABEL) as AssistNeed[];

/** Tombol + modal "Saya butuh bantuan pindah gerbong". Tanpa nama, tanpa nomor HP. */
export function AssistButton({ className, dark = false }: { className?: string; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        data-assist-open
        className={cn(
          "inline-flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-[14px] font-bold transition-[transform,box-shadow] duration-150 ease-out hover:-translate-y-px active:translate-y-px",
          dark ? "bg-white text-[#0D1220]" : "bg-primary text-white",
          className,
        )}
      >
        <HandHelping size={16} /> Saya butuh bantuan pindah gerbong
      </button>
      {open && <AssistModal onClose={() => setOpen(false)} />}
    </>
  );
}

function AssistModal({ onClose }: { onClose: () => void }) {
  const add = useAssist((s) => s.add);
  const [need, setNeed] = useState<AssistNeed | null>(null);
  const [car, setCar] = useState<number | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[300] grid place-items-center bg-[#070B1A]/70 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="assist-title"
        className="w-full max-w-[520px] rounded-[14px] bg-white p-5 text-[#121833] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="assist-title" className="text-[20px] font-bold">
            Bantuan pindah gerbong
          </h2>
          <button onClick={onClose} aria-label="Tutup" className="rounded-[8px] p-1 hover:bg-black/5">
            <X size={18} />
          </button>
        </div>
        {done ? (
          <div className="mt-4 flex items-start gap-3 rounded-[12px] bg-[#E8F8F1] p-4" role="status">
            <CheckCircle2 className="mt-0.5 shrink-0 text-[#087A45]" />
            <div>
              <div className="text-[16px] font-bold">Permintaan {done} terkirim ke petugas peron.</div>
              <p className="mt-1 text-[14px]">Tetap di posisi gerbong {car}. Petugas akan menghampiri Anda. (simulasi)</p>
              <button onClick={onClose} className="mt-3 rounded-[8px] bg-[#121833] px-3 py-1.5 text-[14px] font-semibold text-white">
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-1 text-[14px] text-[#4A5170]">Tanpa nama, tanpa nomor HP. Petugas peron datang ke posisi Anda.</p>
            <fieldset className="mt-4">
              <legend className="text-[14px] font-bold">1. Kebutuhan</legend>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {NEEDS.map((n, i) => (
                  <button
                    key={n}
                    ref={i === 0 ? first : undefined}
                    onClick={() => setNeed(n)}
                    aria-pressed={need === n}
                    className={cn(
                      "rounded-[10px] px-3 py-2 text-left text-[14px] font-semibold transition-colors",
                      need === n ? "bg-[#2D2A70] text-white" : "bg-[#F1F1F8] hover:bg-[#E6E6F2]",
                    )}
                  >
                    {NEED_LABEL[n]}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-4">
              <legend className="text-[14px] font-bold">2. Posisi gerbong tempat Anda menunggu</legend>
              <div className="mt-2 grid grid-cols-10 gap-1">
                {Array.from({ length: TOTAL_CARS }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    onClick={() => setCar(n)}
                    aria-pressed={car === n}
                    aria-label={`Posisi gerbong ${n}`}
                    className={cn(
                      "rounded-[8px] py-2 text-[15px] font-bold tabular-nums transition-colors",
                      car === n ? "bg-[#2D2A70] text-white" : "bg-[#F1F1F8] hover:bg-[#E6E6F2]",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <button
              disabled={!need || !car}
              onClick={() => {
                if (!need || !car) return;
                setDone(add(need, car).id);
              }}
              className="btn-signal mt-5 w-full rounded-[10px] px-4 py-2.5 text-[15px]"
            >
              Kirim ke petugas peron
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
