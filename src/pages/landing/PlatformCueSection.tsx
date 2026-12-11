import { ArrowRight, BellRing, MonitorSmartphone, Lightbulb } from "lucide-react";
import { SectionHead } from "@/pages/landing/SectionHead";
import { PidRow, PidLegend } from "@/components/peron/Pid";
import { QrCode } from "@/components/ui/QrCode";
import { bestCar, cueFor } from "@/engine/platformCue";
import { SCENARIOS } from "@/engine/scenarios";
import { CUE } from "@/lib/theme";

// Contoh tampilan memakai skenario "Tidak Merata" (data simulasi).
const SAMPLE = SCENARIOS.imbalanced.cars.map((r, i) => cueFor(r, 0.92, { carId: i + 1 }));

const LAYERS = [
  { icon: MonitorSmartphone, title: "Layar peron", text: "Deret 10 gerbong di atas peron: segmen, ikon orang, tulisan, dan warna. Terbaca tanpa membedakan warna." },
  { icon: Lightbulb, title: "LED di atas pintu", text: "Bar 3 segmen di tiap pintu, terlihat saat kereta masuk. Dibekukan saat pintu terbuka." },
  { icon: BellRing, title: "Petugas & pengumuman", text: "Petugas peron memutuskan pengumuman, atau mode otomatis sekali per antarstasiun. Diam di zona diam." },
];

export function PlatformCueSection() {
  const url = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}#/peron` : "/#/peron";
  return (
    <section id="isyarat-peron" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead
          eyebrow="Isyarat Peron"
          title="Penumpang bergeser sebelum kereta datang"
          desc="Data diukur saat pintu tertutup di stasiun sebelumnya. Layar di peron berikutnya memberi tahu gerbong mana yang lega, jadi penumpang memilih posisi selagi menunggu, bukan saat pintu terbuka."
        />
        <div className="mt-10 rounded-[18px] p-4 sm:p-6" style={{ background: CUE.pidBg }}>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-white">
            <span className="text-[24px] font-bold">Bogor</span>
            <span className="font-mono text-[13px] text-white/70">contoh · data simulasi</span>
          </div>
          <div className="overflow-x-auto pt-3">
            <div className="min-w-[760px]">
              <PidRow cues={SAMPLE} best={bestCar(SAMPLE)} />
            </div>
          </div>
          <div className="mt-3">
            <PidLegend />
          </div>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {LAYERS.map((l) => (
            <div key={l.title} className="card rounded-[14px] p-5">
              <l.icon size={20} className="text-primary" />
              <div className="mt-3 font-display text-body font-bold text-ink">{l.title}</div>
              <p className="mt-1 text-[15px] leading-relaxed text-muted">{l.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-col items-center justify-center gap-5 sm:flex-row">
          <a href="#/peron" className="btn-signal inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-body font-semibold text-on-accent">
            Buka layar peron <ArrowRight size={16} />
          </a>
          <div className="flex items-center gap-3">
            <QrCode text={url} size={112} className="rounded-[10px] border border-line" label="Kode QR ke layar peron" />
            <span className="max-w-[180px] text-[14px] text-muted">Pindai untuk membuka layar peron di HP.</span>
          </div>
        </div>
      </div>
    </section>
  );
}
