import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, BookOpen, Compass, FlaskConical, Headset, Menu, Smartphone, X } from "lucide-react";
import { LangSwitch } from "@/components/ui/LangSwitch";
import { pub } from "@/lib/base";
import { getLang, tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/** Halaman mana yang sedang dibuka. "home" berarti tidak ada tautan yang aktif. */
export type NavActive = "home" | "app" | "pusat" | "uji" | "cara" | "none";

/** Buka "Tur 3 menit" dari halaman mana pun (komponen Tur3 mendengarkan peristiwa ini). */
export const TOUR_EVENT = "themis:tur";
export const openTour = () => window.dispatchEvent(new Event(TOUR_EVENT));

/** Tiga layar + penjelasan. Urutannya sama di situs dan di Pusat Operasi (public/pusat/index.html). */
export function navItems() {
  return [
    { k: "app" as const, href: pub("app/index.html"), icon: Smartphone, label: tt("Aplikasi Penumpang", "Rider App"), hint: tt("Untuk penumpang: berdiri di mana", "For riders: where to stand") },
    { k: "pusat" as const, href: pub(`pusat/index.html?lang=${getLang()}`), icon: Headset, label: tt("Pusat Operasi", "Operations Centre"), hint: tt("Untuk petugas: tugas dan keputusan", "For staff: tasks and decisions") },
    { k: "uji" as const, href: "#/dashboard", icon: FlaskConical, label: tt("Uji Coba Digital", "Digital Test"), hint: tt("Simulasi 3D: AI diuji dulu", "3D simulation: the AI is tested first") },
    { k: "cara" as const, href: "#/cara-kerja", icon: BookOpen, label: tt("Cara Kerja", "How It Works"), hint: tt("Penjelasan bab demi bab", "Explained chapter by chapter") },
  ];
}

interface Props {
  active: NavActive;
  /** fixed: melayang di atas halaman (Beranda, Cara kerja). bar: baris biasa di atas halaman aplikasi (Uji Coba Digital, Isyarat Peron, Uji). */
  mode?: "fixed" | "bar";
  /** Tombol oranye "Coba aplikasinya" sesudah digulir (Beranda), hanya di layar lebar. */
  cta?: boolean;
}

/** Navigasi atas yang sama di setiap halaman: logo · tiga layar · Cara Kerja · Tur · bahasa. */
export function SiteNav({ active, mode = "fixed", cta = false }: Props) {
  useLang();
  const [open, setOpen] = useState(false);
  const [down, setDown] = useState(mode === "bar");
  const panelId = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mode !== "fixed") return;
    const f = () => setDown(window.scrollY > 8);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    panel.current?.querySelector<HTMLElement>("a,button")?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const items = navItems();
  const tourLabel = tt("Tur 3 menit", "3-minute tour");

  return (
    <header
      className={cn(mode === "fixed" ? "fixed inset-x-0 top-0 z-50 px-3 pt-3" : "relative z-[60] shrink-0")}
      data-no-i18n
      data-sitenav
    >
      <div
        className={cn(
          "relative mx-auto flex items-center justify-between gap-2 transition-[background-color,box-shadow] duration-300",
          mode === "fixed" ? "h-14 max-w-6xl rounded-full px-2 pl-4 sm:pl-5" : "card h-14 rounded-xl px-2 pl-3 sm:pl-4",
          mode === "fixed" && (down || open) && "bg-white/95 shadow-card backdrop-blur",
        )}
      >
        <a href="#/" className="flex min-h-11 shrink-0 items-center" aria-label={tt("THEMIS, beranda", "THEMIS, home")}>
          <img src={pub("themis-logo.png")} alt="" className="h-7 w-auto" />
        </a>

        <nav aria-label={tt("Navigasi utama", "Main navigation")} className="hidden min-w-0 items-center gap-0.5 lg:flex">
          {items.map((it) => (
            <a
              key={it.k}
              href={it.href}
              aria-current={active === it.k ? "page" : undefined}
              title={it.hint}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[15px] font-bold transition",
                active === it.k ? "bg-primary text-white" : "text-ink hover:bg-tint",
              )}
            >
              <it.icon size={16} aria-hidden className={active === it.k ? "" : "text-primary"} />
              {it.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={openTour}
            className="hidden min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[15px] font-bold text-accent-ink transition hover:bg-tint lg:inline-flex"
          >
            <Compass size={16} aria-hidden /> {tourLabel}
          </button>
          <LangSwitch />
          {cta && down && (
            <a href={pub("app/index.html?coba=1")} className="btn-signal hidden min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-accent px-4 text-body font-bold text-on-accent 2xl:inline-flex">
              {tt("Coba aplikasinya", "Try the app")} <ArrowRight size={16} aria-hidden />
            </a>
          )}
          <button
            ref={btn}
            type="button"
            className="grid h-11 w-11 place-items-center rounded-full bg-tint text-primary lg:hidden"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? tt("Tutup menu", "Close menu") : tt("Buka menu", "Open menu")}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          </button>
        </div>

        <div
          ref={panel}
          id={panelId}
          hidden={!open}
          className="nav-drop absolute inset-x-0 top-[calc(100%+8px)] rounded-[22px] bg-white p-2 shadow-float lg:hidden"
        >
          <ul className="grid gap-1">
            {items.map((it) => (
              <li key={it.k}>
                <a
                  href={it.href}
                  aria-current={active === it.k ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex min-h-14 items-center gap-3 rounded-2xl px-3 py-2 transition",
                    active === it.k ? "bg-primary text-white" : "text-ink hover:bg-tint",
                  )}
                >
                  <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", active === it.k ? "bg-white/15" : "bg-tint text-primary")}>
                    <it.icon size={20} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[16px] font-bold leading-tight">{it.label}</span>
                    <span className={cn("block text-[14px] leading-snug", active === it.k ? "text-white/85" : "text-muted")}>{it.hint}</span>
                  </span>
                </a>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openTour();
                }}
                className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-ink transition hover:bg-tint"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent-ink">
                  <Compass size={20} aria-hidden />
                </span>
                <span>
                  <span className="block text-[16px] font-bold leading-tight">{tourLabel}</span>
                  <span className="block text-[14px] leading-snug text-muted">{tt("Masalah → aplikasi → pusat → uji → bukti", "Problem → app → centre → test → proof")}</span>
                </span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </header>
  );
}
