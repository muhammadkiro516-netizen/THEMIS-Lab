import { ArrowRight } from "lucide-react";
import hasil from "@/lib/perjalanan.json";
import { tt, useLang } from "@/lib/lang";

const A = Math.round(hasil.cara.tanpa.terpenuh), B = Math.round(hasil.cara.themis3.terpenuh);

/** Satu angka, satu kalimat, satu jalan ke penjelasannya. Angkanya langsung dari scripts/perjalanan.mjs. */
export function Bukti() {
  useLang();
  return (
    <section className="bg-white py-20 text-center sm:py-28" data-no-i18n>
      <div className="mx-auto max-w-4xl px-4">
        <h2 className="text-[20px] font-bold text-ink">{tt("Isi gerbong yang paling penuh", "How full the fullest car gets")}</h2>
        <p className="mt-4 flex items-center justify-center gap-3 font-display text-[clamp(3.4rem,1rem+11vw,8rem)] font-extrabold leading-none tracking-tighter text-ink sm:gap-8">
          <span className="text-faint">{A}%</span>
          <ArrowRight aria-label={tt("menjadi", "becomes")} className="h-8 w-8 shrink-0 text-ink sm:h-16 sm:w-16" />
          <span className="text-primary">{B}%</span>
        </p>
        <p className="mx-auto mt-6 max-w-xl text-[18px] text-muted">
          {tt("Hasil 2.000 perjalanan simulasi Bogor–Jakarta Kota, saat 3 dari 10 orang mau ikut. 100% berarti gerbong penuh.", "From 2,000 simulated Bogor–Jakarta Kota trips, when 3 in 10 people follow. 100% means a full car.")}
        </p>
        <a href="#/cara-kerja" className="mt-8 inline-flex min-h-13 items-center gap-2 rounded-full bg-primary px-7 py-3 text-[17px] font-bold text-white transition hover:brightness-110">
          {tt("Lihat cara kerjanya", "See how it works")} <ArrowRight size={18} aria-hidden />
        </a>
      </div>
    </section>
  );
}
