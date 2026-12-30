import { ArrowRight, FlaskConical, Gauge, Globe2 } from "lucide-react";
import { SectionHead } from "@/pages/landing/SectionHead";

const CARDS = [
  {
    icon: FlaskConical,
    title: "Kamera diuji di keadaan sulit",
    text: "Ratusan keadaan acak di kembaran digital: gelap, kamera miring, orang membawa barang. Hasilnya ditampilkan apa adanya.",
    href: "#/dashboard?lab=3",
    cta: "Buka Lab Kamera",
  },
  {
    icon: Gauge,
    title: "Uji tampilan, terbuka untuk siapa saja",
    text: "Mengukur seberapa cepat dan tepat orang menemukan gerbong yang lega. Uji bersama penumpang mulai Januari 2027; Anda bisa mencobanya sekarang.",
    href: "#/uji",
    cta: "Ikut uji",
  },
  {
    icon: Globe2,
    title: "Sudah ada di kota lain",
    text: "Layar isi per gerbong sudah dipakai di Sydney dan diuji di metro Stockholm. THEMIS menambahkan cara membaginya.",
    href: "#/peron",
    cta: "Lihat layar peron",
  },
];

export function WhySure() {
  return (
    <section id="kenapa-yakin" className="scroll-mt-20 bg-canvas py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead eyebrow="Kenapa kami yakin" title="Bisa Anda cek sendiri" />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {CARDS.map((c) => (
            <div key={c.title} className="card flex flex-col rounded-[14px] p-6">
              <c.icon size={22} className="text-primary" />
              <div className="mt-4 font-display text-body font-bold text-ink">{c.title}</div>
              <p className="mt-2 flex-1 text-[15px] leading-relaxed text-muted">{c.text}</p>
              <a href={c.href} className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-semibold text-primary hover:underline">
                {c.cta} <ArrowRight size={15} />
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
