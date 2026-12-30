import { useEffect, useState } from "react";
import { Kepala } from "@/pages/landing/Kepala";
import { Kaki } from "@/pages/landing/Kaki";
import { ProblemCompare } from "@/pages/landing/ProblemCompare";
import { HowItWorks } from "@/pages/landing/HowItWorks";
import { Langsung } from "@/pages/landing/Langsung";
import { Alur } from "@/pages/landing/Alur";
import { Hubungan } from "@/pages/landing/Hubungan";
import { Features } from "@/pages/landing/Features";
import { DemoGuide } from "@/pages/landing/DemoGuide";
import { WhySure } from "@/pages/landing/WhySure";
import { Privacy } from "@/pages/landing/Privacy";
import { Integration } from "@/pages/landing/Integration";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/** Semua penjelasan, dibagi empat bab. Orang membuka bab yang ia perlukan, bukan menggulir semuanya. */
const read = () => new URLSearchParams(location.hash.split("?")[1] ?? "").get("bab") ?? "kamera";

export function CaraKerja() {
  useLang();
  const [bab, setBab] = useState(read);
  useEffect(() => {
    const f = () => setBab(read());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  const tabs: [string, string, React.ReactNode][] = [
    ["kamera", tt("Dari kamera ke saran", "From camera to advice"), <><ProblemCompare /><HowItWorks /></>],
    ["jadwal", tt("Jadwal KRL asli", "Real timetable"), <Langsung />],
    ["sistem", tt("Website dan aplikasi", "Website and app"), <><Alur /><Hubungan /></>],
    ["bukti", tt("Bukti dan privasi", "Proof and privacy"), <><WhySure /><Privacy /><Integration /></>],
    ["fitur", tt("Fitur dan demo", "Features and demo"), <><Features /><DemoGuide /></>],
  ];
  const cur = tabs.find((t) => t[0] === bab) ?? tabs[0];
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <Kepala page="how" />
      <div className="mx-auto max-w-6xl px-4 pt-28" data-no-i18n>
        <h1 className="font-display text-display font-extrabold">{tt("Cara kerja THEMIS", "How THEMIS works")}</h1>
        <nav aria-label={tt("Bab", "Chapters")} className="scrollbar-slim -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-4">
          {tabs.map(([k, t]) => (
            <a
              key={k}
              href={`#/cara-kerja?bab=${k}`}
              aria-current={k === cur[0] ? "page" : undefined}
              className={cn("inline-flex min-h-12 shrink-0 items-center rounded-full px-5 text-body font-bold transition", k === cur[0] ? "bg-primary text-white" : "bg-white text-ink hover:bg-tint")}
            >
              {t}
            </a>
          ))}
        </nav>
      </div>
      <main key={cur[0]}>{cur[2]}</main>
      <Kaki />
    </div>
  );
}
