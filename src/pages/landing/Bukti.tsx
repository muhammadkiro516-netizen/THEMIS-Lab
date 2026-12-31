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
        <ul className="mx-auto mt-8 grid max-w-3xl gap-3 text-left text-[16px] text-muted sm:grid-cols-2">
          <li>{tt("Survei kami: 98% dari 63 penumpang pernah naik, lalu menemukan gerbong yang lebih lega (sampel aksidental).", "Our survey: 98% of 63 riders had boarded, then found a roomier car (convenience sample).")}</li>
          <li>{tt("Simulasi kereta 10 gerbong: waktu di gerbong terlalu sesak turun 80% saat 3 dari 10 ikut; saran di peron saja 73%.", "Simulated 10-car trains: time in dangerously packed cars falls 80% when 3 in 10 follow; platform advice alone 73%.")}</li>
          <li>{tt("Uji otomatis 20.000 kereta acak: aturan di dalam kereta tidak pernah membuat gerbong terpenuh makin penuh.", "Automatic test of 20,000 random trains: the in-train rule never made the fullest car fuller.")}</li>
          <li>{tt("Berikutnya, Jan–Mar 2027: prediksi dikunci sebelum minimal 60 kereta di Pondok Cina, Universitas Indonesia dan Universitas Pancasila. Jul–Sep, dengan izin operator: minimal 140 kereta dengan saran dan 140 tanpa.", "Next, Jan–Mar 2027: predictions locked before at least 60 trains at Pondok Cina, Universitas Indonesia and Universitas Pancasila. Jul–Sep, with the operator’s consent: at least 140 trains with advice and 140 without.")}</li>
        </ul>
        <p className="mt-4 text-[14px] text-muted">{tt("Juara pertama AI4SDGs Lab Indonesia 2026. Tema: Layanan Publik Digital, Inklusi Disabilitas.", "First prize, AI4SDGs Lab Indonesia 2026. Themes: Digital Public Services, Disability Inclusion.")}</p>
        <a href="#/cara-kerja" className="mt-8 inline-flex min-h-13 items-center gap-2 rounded-full bg-primary px-7 py-3 text-[17px] font-bold text-white transition hover:brightness-110">
          {tt("Lihat cara kerjanya", "See how it works")} <ArrowRight size={18} aria-hidden />
        </a>
      </div>
    </section>
  );
}
