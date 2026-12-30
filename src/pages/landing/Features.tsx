import { Activity, DoorOpen, Layers, Radar, Shuffle, TrendingUp } from "lucide-react";
import { BentoGrid, BentoGridItem } from "@/components/ext/aceternity/BentoGrid";
import { SectionHead } from "@/pages/landing/SectionHead";
import { DENSITY_COLOR } from "@/lib/format";

const Icon = ({ i: I }: { i: typeof Radar }) => (
  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tint text-primary">
    <I size={18} />
  </span>
);

const SPARK = [0.2, 0.32, 0.28, 0.5, 0.46, 0.68, 0.84, 0.78];

export function Features() {
  return (
    <section id="fitur" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead eyebrow="Fitur" title="Yang bisa dilakukan THEMIS" />
        <BentoGrid className="mt-12">
          <BentoGridItem
            className="md:col-span-2"
            icon={<Icon i={Radar} />}
            title="Ukur ruang, bukan hitung orang"
            description="Menilai luas lantai yang benar-benar masih bisa dipakai penumpang di tiap gerbong."
            header={
              <div className="flex flex-1 items-end gap-1.5 rounded-xl bg-canvas p-4">
                {[0.3, 0.45, 0.9, 0.62, 0.35, 0.2, 0.55, 0.78, 0.4, 0.25].map((v, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-md"
                    style={{
                      height: `${v * 100}%`,
                      background: v > 0.7 ? DENSITY_COLOR.RED : v >= 0.4 ? DENSITY_COLOR.YELLOW : DENSITY_COLOR.GREEN,
                    }}
                  />
                ))}
              </div>
            }
          />
          <BentoGridItem
            icon={<Icon i={Shuffle} />}
            title="Saran pindah gerbong"
            description="Gerbong tujuan dipilih otomatis, dan tetap di bawah 70% sesudah orangnya tiba."
          />
          <BentoGridItem
            icon={<Icon i={Layers} />}
            title="4 kamera per gerbong"
            description="Gabungan empat sudut pandang membuat estimasi stabil dan tahan gangguan."
          />
          <BentoGridItem
            className="md:col-span-2"
            icon={<Icon i={TrendingUp} />}
            title="Prediksi 15 menit ke depan"
            description="Tren tiap gerbong diproyeksikan agar petugas bisa bertindak lebih dulu."
            header={
              <svg viewBox="0 0 160 40" className="h-20 w-full rounded-xl bg-canvas p-3" preserveAspectRatio="none" aria-hidden>
                <polyline
                  fill="none"
                  stroke="var(--brand-primary)"
                  strokeWidth="2"
                  points={SPARK.map((v, i) => `${(i / (SPARK.length - 1)) * 160},${40 - v * 40}`).join(" ")}
                />
              </svg>
            }
          />
          <BentoGridItem
            icon={<Icon i={DoorOpen} />}
            title="Pintu & pengumuman otomatis"
            description="Panel lantai menyala dan pengumuman dua bahasa diputar, untuk semua orang tanpa HP."
          />
          <BentoGridItem
            className="md:col-span-2"
            icon={<Icon i={Activity} />}
            title="Kesehatan bogie (CALES)"
            description="Skor perawatan roda & suspensi dari beban penumpang, lengkap dengan estimasi sisa umur pakai."
          />
        </BentoGrid>
      </div>
    </section>
  );
}
