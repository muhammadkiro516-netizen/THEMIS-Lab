import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { LangSwitch } from "@/components/ui/LangSwitch";
import { pub } from "@/lib/base";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/** Kepala halaman. Tombol simulasi baru muncul sesudah digulir, supaya layar pertama hanya punya satu tombol utama. */
export function Kepala({ page }: { page: "home" | "how" }) {
  useLang();
  const [down, setDown] = useState(false);
  useEffect(() => {
    const f = () => setDown(window.scrollY > (page === "home" ? 420 : 8));
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, [page]);
  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3" data-no-i18n>
      <div className={cn("mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full px-3 pl-5 transition", down && "bg-white/95 shadow-card")}>
        <a href="#/" className="flex min-h-11 items-center" aria-label={tt("THEMIS beranda", "THEMIS home")}>
          <img src={pub("themis-logo.png")} alt="" className="h-7 w-auto" />
        </a>
        <div className="flex items-center gap-2">
          {page === "home" ? (
            <a href="#/cara-kerja" className="hidden min-h-11 items-center rounded-full px-4 text-body font-bold text-ink hover:bg-tint sm:inline-flex">
              {tt("Cara kerja", "How it works")}
            </a>
          ) : (
            <a href="#/" className="hidden min-h-11 items-center rounded-full px-4 text-body font-bold text-ink hover:bg-tint sm:inline-flex">
              {tt("Beranda", "Home")}
            </a>
          )}
          <LangSwitch />
          {(down || page === "how") && (
            <a href={pub("app/index.html?coba=1")} className="btn-signal hidden min-h-11 items-center gap-1.5 rounded-full bg-accent px-5 text-body font-bold text-on-accent sm:inline-flex">
              {tt("Coba aplikasinya", "Try the app")} <ArrowRight size={16} aria-hidden />
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
