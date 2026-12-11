import { useEffect, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Hero } from "@/pages/landing/Hero";
import { ProblemCompare } from "@/pages/landing/ProblemCompare";
import { HowItWorks } from "@/pages/landing/HowItWorks";
import { Features } from "@/pages/landing/Features";
import { DemoGuide } from "@/pages/landing/DemoGuide";
import { PlatformCueSection } from "@/pages/landing/PlatformCueSection";
import { WhySure } from "@/pages/landing/WhySure";
import { Privacy } from "@/pages/landing/Privacy";
import { Integration } from "@/pages/landing/Integration";

const SECTIONS = [
  { id: "masalah", label: "Masalah" },
  { id: "cara-kerja", label: "Cara Kerja" },
  { id: "isyarat-peron", label: "Isyarat Peron" },
  { id: "fitur", label: "Fitur" },
  { id: "kenapa-yakin", label: "Kenapa yakin" },
  { id: "privasi", label: "Privasi" },
  { id: "coba", label: "Cara Mencoba" },
];

/**
 * Landing: alur cerita untuk juri / investor.
 *   Hero (apa & klik apa) → Masalah vs Solusi → Cara kerja 3 langkah →
 *   Fitur → Cara mencoba demo + CTA. Satu CTA utama: "Coba Demo Langsung".
 */
export function Landing() {
  const [active, setActive] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Smooth scroll ke section tanpa mengubah hash (hash dipakai router).
  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const obs = new IntersectionObserver(
      (entries) => {
        for (const en of entries) if (en.isIntersecting) setActive(en.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3">
        <div
          className={cn(
            "mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 rounded-full border px-3 pl-5 transition",
            scrolled ? "glass border-line shadow-card" : "border-transparent bg-transparent",
          )}
        >
          <a href="#/" className="flex items-center" aria-label="THEMIS beranda">
            <img src="/themis-logo.png" alt="THEMIS" className="h-7 w-auto" />
          </a>

          <nav className="hidden items-center gap-1 md:flex">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                onClick={go(s.id)}
                className={cn(
                  "eyebrow rounded-full px-3 py-2 transition",
                  active === s.id ? "bg-tint text-primary" : "hover:text-ink",
                )}
              >
                {s.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="#/dashboard"
              className="btn-signal hidden items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-label font-semibold text-on-accent sm:inline-flex"
            >
              Coba Demo
              <ArrowRight size={14} />
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Buka menu"
              aria-expanded={menuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-ink md:hidden"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="card mx-auto mt-2 max-w-6xl rounded-[14px] p-2 md:hidden">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} onClick={go(s.id)} className="block rounded-xl px-4 py-3 text-body text-ink hover:bg-tint">
                {s.label}
              </a>
            ))}
            <a
              href="#/dashboard"
              className="btn-signal mt-1 flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-body font-semibold text-on-accent"
            >
              Coba Demo Langsung <ArrowRight size={16} />
            </a>
          </div>
        )}
      </header>

      <main>
        <Hero />
        <ProblemCompare />
        <HowItWorks />
        <PlatformCueSection />
        <Features />
        <WhySure />
        <Privacy />
        <Integration />
        <DemoGuide />
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 sm:flex-row">
          <img src="/themis-logo.png" alt="THEMIS" className="h-6 w-auto" />
          <p className="text-label text-faint">PROJECT THEMIS · Spatial Occupancy Intelligence untuk KRL · Prototipe dengan data simulasi</p>
        </div>
      </footer>
    </div>
  );
}
