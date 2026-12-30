import { pub } from "@/lib/base";
import { ArrowRight, Headset, ScanEye, Smartphone } from "lucide-react";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/** Pintu masuk: orang memilih berdasarkan siapa dirinya, bukan nama fitur. */
export function Pintu() {
  useLang();
  const doors = [
    { href: pub("app/index.html"), icon: Smartphone, who: tt("Penumpang", "A rider"), name: tt("Aplikasi", "The app"), text: tt("Tahu harus berdiri di mana sebelum kereta datang.", "Know where to stand before your train arrives."), look: "bg-accent text-on-accent", tile: "bg-white text-accent-ink" },
    { href: pub("pusat/index.html"), icon: Headset, who: tt("Petugas", "Station staff"), name: tt("Pusat Operasi", "Operations Centre"), text: tt("AI bekerja, Anda yang memutuskan.", "AI does the work, you decide."), look: "bg-primary text-white", tile: "bg-white/15 text-white" },
    { href: "#/dashboard", icon: ScanEye, who: tt("Mau lihat dulu", "Just looking"), name: tt("Simulasi 3D", "3D simulation"), text: tt("Lihat isi keretanya jadi rata.", "Watch the train even out."), look: "bg-white text-ink", tile: "bg-tint text-primary" },
  ];
  return (
    <section className="bg-canvas py-16 sm:py-24" data-no-i18n>
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="text-center font-display text-[30px] font-extrabold tracking-tight text-ink sm:text-[40px]">{tt("Masuk sebagai", "Come in as")}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {doors.map((d) => (
            <a key={d.href} href={d.href} className={cn("group flex min-h-[250px] flex-col justify-between gap-10 rounded-[28px] p-7 shadow-card transition duration-200 hover:-translate-y-1 hover:shadow-float", d.look)}>
              <span className="flex items-center justify-between">
                <span className={cn("grid h-14 w-14 place-items-center rounded-2xl", d.tile)}>
                  <d.icon size={28} aria-hidden />
                </span>
                <ArrowRight size={24} aria-hidden className="transition group-hover:translate-x-1" />
              </span>
              <span>
                <span className="block text-[16px] font-semibold">{d.who}</span>
                <span className="mt-1 block font-display text-[32px] font-extrabold leading-tight tracking-tight">{d.name}</span>
                <span className="mt-2 block text-[17px]">{d.text}</span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
