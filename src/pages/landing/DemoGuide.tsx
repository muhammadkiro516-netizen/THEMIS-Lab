import { ArrowRight, MousePointerClick, SlidersHorizontal, Sparkles } from "lucide-react";
import { SectionHead } from "@/pages/landing/SectionHead";

const STEPS = [
  {
    icon: SlidersHorizontal,
    title: "Pilih kondisi kereta",
    text: "Di atas tampilan 2D Petugas, pilih kondisi seperti “Jam Sibuk” atau “Tidak Merata”.",
  },
  {
    icon: Sparkles,
    title: "Lihat saran THEMIS",
    text: "Saat kereta berjalan, panah oranye menunjukkan ke mana penumpang sebaiknya pindah. Menjelang stasiun, saran ditahan (zona diam).",
  },
  {
    icon: MousePointerClick,
    title: "Klik gerbong mana pun",
    text: "Panel kanan menampilkan detail gerbong. Coba juga Layar peron, Ruang Kendali, dan 3D Twin.",
  },
];

export function DemoGuide() {
  return (
    <section id="coba" className="scroll-mt-20 bg-canvas py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead
          eyebrow="Coba sendiri"
          title="Cara mencoba demo"
          desc="Saat dashboard pertama kali terbuka, tur singkat akan memandu langkah-langkah ini."
        />
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card rounded-[14px] p-6">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary font-mono text-label font-medium text-white">
                  {i + 1}
                </span>
                <s.icon size={20} className="text-primary" />
              </div>
              <div className="mt-5 font-display text-body font-bold text-ink">{s.title}</div>
              <p className="mt-1 text-body text-muted">{s.text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-12 overflow-hidden rounded-[14px] bg-primary px-6 py-12 text-center sm:px-12">
          <h2 className="font-display text-display font-bold text-white">Siap melihat kereta bekerja?</h2>
          <p className="mx-auto mt-3 max-w-xl text-body text-white/75">
            Digital twin 3D 10 gerbong dengan data simulasi yang diperbarui setiap 4 detik.
          </p>
          <a
            href="#/dashboard"
            className="btn-signal group mt-8 inline-flex items-center gap-2 rounded-full bg-accent py-2 pl-6 pr-2 text-body font-semibold text-on-accent shadow-float"
          >
            Coba Demo Langsung
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 transition group-hover:translate-x-0.5">
              <ArrowRight size={16} />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
