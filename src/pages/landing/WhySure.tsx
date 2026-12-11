import { ArrowRight, FlaskConical, Gauge, Globe2 } from "lucide-react";
import { SectionHead } from "@/pages/landing/SectionHead";

const CARDS = [
  {
    icon: FlaskConical,
    title: "Uji generalisasi",
    text: "Lab Kamera menguji pipeline visi di ratusan skenario acak: tata letak, tinggi dan kemiringan kamera, cahaya, pakaian, barang bawaan. Hasil dilaporkan apa adanya, termasuk kelemahannya.",
    href: "#/dashboard?lab=3",
    cta: "Buka Lab Kamera",
  },
  {
    icon: Gauge,
    title: "Uji 2D lawan 3D",
    text: "Halaman uji mengukur waktu dan ketepatan orang memilih gerbong paling lega di tampilan 2D dan 3D. Data dikumpulkan dari peserta sungguhan.",
    href: "#/uji",
    cta: "Ikut uji",
  },
  {
    icon: Globe2,
    title: "Contoh nyata",
    text: "Layar kepadatan per gerbong sudah dipakai di Sydney dan diuji coba di metro Stockholm. THEMIS membawa ide yang sama ke KRL, dengan pengukuran dari kamera plafon.",
    href: "#/peron",
    cta: "Lihat layar peron",
  },
];

export function WhySure() {
  return (
    <section id="kenapa-yakin" className="scroll-mt-20 bg-canvas py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead eyebrow="Kenapa kami yakin" title="Diuji, bukan hanya diklaim" />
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
