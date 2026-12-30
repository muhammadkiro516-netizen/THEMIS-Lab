import { AlertTriangle, Clock, Shuffle } from "lucide-react";
import { Compare } from "@/components/ext/aceternity/Compare";
import { TrainStrip } from "@/pages/landing/TrainStrip";
import { SectionHead } from "@/pages/landing/SectionHead";

/** Contoh pembagian, sama dengan bagian "Satu sistem": jumlah orangnya tetap. */
const BEFORE = [0.88, 0.84, 0.78, 0.52, 0.41, 0.34, 0.27, 0.21, 0.14, 0.11];
const AFTER = [0.7, 0.69, 0.67, 0.64, 0.56, 0.42, 0.34, 0.22, 0.15, 0.11];

const POINTS = [
  {
    icon: AlertTriangle,
    title: "Masalah",
    text: "Penumpang menumpuk di gerbong dekat pintu masuk stasiun, padahal gerbong lain masih lega.",
  },
  {
    icon: Clock,
    title: "Akibatnya",
    text: "Naik-turun penumpang lambat, perjalanan tidak nyaman, dan petugas tidak tahu gerbong mana yang bermasalah.",
  },
  {
    icon: Shuffle,
    title: "Solusi THEMIS",
    text: "Kepadatan tiap gerbong terlihat langsung, dan penumpang diarahkan ke gerbong yang masih lega.",
  },
];

export function ProblemCompare() {
  return (
    <section id="masalah" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead
          eyebrow="Masalahnya"
          title="Satu kereta, kepadatan yang sangat berbeda"
          desc="Geser garis oranye untuk membandingkan kondisi 10 gerbong sebelum dan sesudah THEMIS memberi arahan."
        />

        <Compare
          className="card mt-12 h-[280px] rounded-[14px] sm:h-[340px]"
          firstLabel="Tanpa THEMIS"
          secondLabel="Dengan THEMIS"
          first={
            <div className="h-full bg-white px-4 pb-4 pt-14 sm:px-8">
              <TrainStrip values={BEFORE} />
            </div>
          }
          second={
            <div className="h-full bg-tint px-4 pb-4 pt-14 sm:px-8">
              <TrainStrip values={AFTER} />
            </div>
          }
        />
        <p className="mt-3 text-center text-label text-faint">Contoh: persen isi tiap gerbong, jumlah orang sama. Rata-rata 200 kereta simulasi: gerbong terpenuh 97% menjadi 87%.</p>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {POINTS.map((p, i) => (
            <div key={p.title} className={i === 2 ? "card rounded-[14px] border-primary/20 bg-primary p-6 text-white" : "card rounded-[14px] p-6"}>
              <p.icon size={20} className={i === 2 ? "text-white" : "text-primary"} />
              <div className="mt-4 font-display text-body font-bold">{p.title}</div>
              <p className={i === 2 ? "mt-1 text-body text-white/80" : "mt-1 text-body text-muted"}>{p.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
