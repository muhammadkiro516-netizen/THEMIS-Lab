import { pub } from "@/lib/base";
import { ArrowRight, ChevronDown, Megaphone } from "lucide-react";
import { StickyScroll, type StickyItem } from "@/components/ext/aceternity/StickyScroll";
import { SectionHead } from "@/pages/landing/SectionHead";
import { TrainStrip } from "@/pages/landing/TrainStrip";
import { DENSITY_COLOR, DENSITY_TEXT, DENSITY_LABEL, DENSITY_ORDER, DENSITY_RANGE } from "@/lib/format";

const PIPELINE = [
  ["Kamera fisheye plafon", "Empat kamera per gerbong menangkap seluruh lantai 360°."],
  ["Preprocessing", "Koreksi distorsi lensa, kalibrasi, dan pencahayaan."],
  ["Segmentasi spasial", "Model AI memisahkan lantai dari objek non-penumpang."],
  ["Grid okupansi 4 zona", "Tiap kamera menghasilkan grid okupansi per kuadran."],
  ["Fusion engine", "Empat grid digabung menjadi satu skor ruang."],
  ["Klasifikasi kepadatan", "Skor dipetakan ke Lega / Sedang / Padat."],
  ["AI redistribusi", "Gerbong tujuan dipilih berdasarkan skor & jarak."],
  ["Pintu & pengumuman", "Panel lantai dan pengumuman dua bahasa."],
  ["Output real-time", "State dikirim ke digital twin 3D (WebSocket)."],
];

const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="card flex h-full min-h-[280px] flex-col justify-center overflow-hidden rounded-[14px] p-5">{children}</div>
);

const ITEMS: StickyItem[] = [
  {
    eyebrow: "Langkah 1 · Deteksi",
    title: "Kamera di plafon melihat lantai gerbong",
    description:
      "Empat kamera fisheye di setiap gerbong memotret lantai dari atas. THEMIS mengukur berapa luas lantai yang terisi orang — bukan sekadar menghitung kepala.",
    content: (
      <Frame>
        <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-full bg-black">
          <img src={pub("fisheye-cam1.jpg")} alt="Tangkapan kamera fisheye di plafon gerbong" className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_60px_22px_rgb(0_0_0/0.85)]" />
          <span className="eyebrow absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-2 py-0.5 text-white">
            CAM 01 · Gerbong 1
          </span>
        </div>
      </Frame>
    ),
  },
  {
    eyebrow: "Langkah 2 · Analisis",
    title: "Setiap gerbong diberi warna status",
    description:
      "Persentase lantai terisi diubah menjadi tiga warna yang mudah dibaca siapa pun: hijau berarti lega, kuning sedang, merah padat.",
    content: (
      <Frame>
        <div className="h-44">
          <TrainStrip values={[0.9, 0.86, 0.97, 0.62, 0.55, 0.48, 0.36, 0.3, 0.22, 0.18]} />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {DENSITY_ORDER.map((d) => (
            <div key={d} className="rounded-xl bg-canvas px-3 py-2">
              <div className="flex items-center gap-1.5 text-label font-semibold" style={{ color: DENSITY_TEXT[d] }}>
                <span className="h-2 w-2 rounded-full" style={{ background: DENSITY_COLOR[d] }} />
                {DENSITY_LABEL[d]}
              </div>
              <div className="tnum text-label text-faint">{DENSITY_RANGE[d]}</div>
            </div>
          ))}
        </div>
      </Frame>
    ),
  },
  {
    eyebrow: "Langkah 3 · Arahkan",
    title: "Penumpang diarahkan ke gerbong yang lega",
    description:
      "Saat ada gerbong merah, THEMIS memilih gerbong tujuan yang tetap lega, menyalakan panel lantai, dan menyiarkan pengumuman dalam dua bahasa.",
    content: (
      <Frame>
        <div className="eyebrow text-accent-ink">Rekomendasi #1</div>
        <div className="mt-3 flex items-center gap-3 font-display text-body font-bold text-ink">
          <span className="rounded-xl px-3 py-2 text-on-accent" style={{ background: DENSITY_COLOR.RED }}>
            Gerbong 3 · 84%
          </span>
          <ArrowRight className="text-accent-ink" />
          <span className="rounded-xl px-3 py-2 text-on-accent" style={{ background: DENSITY_COLOR.GREEN }}>
            Gerbong 7 · 36%
          </span>
        </div>
        <div className="mt-5 rounded-xl bg-canvas p-4">
          <div className="flex items-center gap-2 text-label font-semibold text-primary">
            <Megaphone size={14} /> Pengumuman otomatis
          </div>
          <p className="mt-1 text-body text-ink">
            “Bagi yang baru masuk peron, silakan menunggu di gerbong 7. Ruangnya masih ada.”
          </p>
        </div>
      </Frame>
    ),
  },
];

export function HowItWorks() {
  return (
    <section id="cara-kerja" className="scroll-mt-20 bg-canvas py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead eyebrow="Cara kerja" title="Tiga langkah, dari kamera ke arahan penumpang" />
        <div className="mt-6">
          <StickyScroll items={ITEMS} />
        </div>

        <details className="group card mx-auto mt-8 max-w-3xl rounded-xl">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-body font-semibold text-ink">
            Detail teknis: 9 tahap pipeline AI
            <ChevronDown size={18} className="text-faint transition group-open:rotate-180" />
          </summary>
          <ol className="grid gap-2 border-t border-line px-5 py-4 sm:grid-cols-3">
            {PIPELINE.map(([t, d], i) => (
              <li key={t} className="rounded-xl bg-canvas p-3">
                <div className="tnum text-label text-accent-ink">{String(i + 1).padStart(2, "0")}</div>
                <div className="text-label font-semibold text-ink">{t}</div>
                <div className="text-label text-muted">{d}</div>
              </li>
            ))}
          </ol>
        </details>
      </div>
    </section>
  );
}
