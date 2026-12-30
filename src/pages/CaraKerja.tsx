import { useEffect, useRef, useState } from "react";
import { Kepala } from "@/pages/landing/Kepala";
import { Kaki } from "@/pages/landing/Kaki";
import { Rata } from "@/pages/landing/Rata";
import { Palsu } from "@/pages/landing/Palsu";
import { Kamera } from "@/pages/landing/Kamera";
import { Banding } from "@/pages/landing/Banding";
import { Langsung } from "@/pages/landing/Langsung";
import { Alur } from "@/pages/landing/Alur";
import { Hubungan } from "@/pages/landing/Hubungan";
import { WhySure } from "@/pages/landing/WhySure";
import { Privacy } from "@/pages/landing/Privacy";
import { Integration } from "@/pages/landing/Integration";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/** Semua penjelasan, dibagi enam bab pendek. Orang membuka bab yang ia perlukan, bukan menggulir semuanya. */
const read = () => new URLSearchParams(location.hash.split("?")[1] ?? "").get("bab") ?? "rata";

export function CaraKerja() {
  useLang();
  const [bab, setBab] = useState(read);
  useEffect(() => {
    const f = () => setBab(read());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  const tabs: [string, string, React.ReactNode][] = [
    ["rata", tt("Meratakan isi kereta", "Evening out the train"), <Rata />],
    ["jadwal", tt("Jadwal KRL asli", "Real timetable"), <Langsung />],
    ["sistem", tt("Satu sistem", "One system"), <><Alur /><Hubungan /></>],
    ["kamera", tt("Kamera di gerbong", "Cameras in the car"), <Kamera />],
    ["palsu", tt("Laporan palsu", "False reports"), <Palsu />],
    ["bukti", tt("Bukti dan privasi", "Proof and privacy"), <><Banding /><WhySure /><Privacy /><Integration /></>],
  ];
  const tab = useRef<HTMLElement>(null);
  useEffect(() => { tab.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [bab]);
  const cur = tabs.find((t) => t[0] === bab) ?? tabs[0];
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <Kepala page="how" />
      <div className="mx-auto max-w-6xl px-4 pt-28" data-no-i18n>
        <h1 className="font-display text-display font-extrabold">{tt("Cara kerja THEMIS", "How THEMIS works")}</h1>
        <nav ref={tab} aria-label={tt("Bab", "Chapters")} className="scrollbar-slim -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-4">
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
