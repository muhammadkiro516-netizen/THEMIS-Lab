import { ArrowRight } from "lucide-react";
import { tt, useLang } from "@/lib/lang";

/** Satu angka, satu kalimat, satu jalan ke penjelasannya. */
export function Bukti() {
  useLang();
  return (
    <section className="bg-white py-20 text-center sm:py-28" data-no-i18n>
      <div className="mx-auto max-w-4xl px-4">
        <h2 className="text-[18px] font-bold text-muted">{tt("Gerbong yang paling penuh", "The fullest car")}</h2>
        <p className="mt-3 flex items-center justify-center gap-4 font-display text-[64px] font-extrabold leading-none tracking-tighter sm:gap-8 sm:text-[128px]">
          <span className="text-high-ink">97%</span>
          <ArrowRight aria-label={tt("menjadi", "becomes")} className="h-9 w-9 text-faint sm:h-16 sm:w-16" />
          <span className="text-low-ink">87%</span>
        </p>
        <p className="mx-auto mt-6 max-w-lg text-[18px] text-muted">
          {tt("Rata-rata 200 kereta simulasi, saat 3 dari 10 orang mengikuti saran. Tidak ada kereta yang jadi lebih penuh.", "Average of 200 simulated trains, when 3 in 10 people follow the advice. No train got fuller.")}
        </p>
        <a href="#/cara-kerja" className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-tint px-7 py-3 text-[17px] font-bold text-primary transition hover:bg-primary hover:text-white">
          {tt("Lihat cara kerjanya", "See how it works")} <ArrowRight size={18} aria-hidden />
        </a>
      </div>
    </section>
  );
}
