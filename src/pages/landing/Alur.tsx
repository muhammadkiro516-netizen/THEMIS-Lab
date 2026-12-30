import { pub } from "@/lib/base";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BrainCircuit, Cctv, Headset, Smartphone } from "lucide-react";
import { SectionHead } from "@/pages/landing/SectionHead";
import { DENSITY_COLOR } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/**
 * Alur satu kejadian: kamera → AI → operator → HP penumpang.
 * Langkah 3 dan 4 memuat halaman aslinya (bukan gambar): /pusat/ dan /app/.
 * Keduanya memakai mesin kereta yang sama (/app/feed.js), jadi menekan tombol
 * di Pusat Operasi langsung mengubah layar HP di browser yang sama.
 */
const T = {
  id: {
    eyebrow: "Satu sistem",
    title: "Dari kamera sampai ke HP penumpang",
    desc: "Tekan tiap langkah. Langkah ketiga dan keempat adalah aplikasinya langsung, bukan gambar.",
    steps: [
      ["Kamera melihat lantai", "Fisheye di plafon membaca lantai yang tertutup dan titik yang bergerak. Gambarnya dibuang di kereta.", "Buka Lab Kamera"],
      ["AI membagi penumpang", "Tiap kelompok kecil mendapat tempat berbeda, dan hanya diminta pindah bila orangnya sendiri akan lebih longgar.", "Buka simulasi 3D"],
      ["Operator memutuskan yang berisiko", "Yang rutin dikerjakan AI dan bisa ditarik kembali. Yang bisa melukai orang selalu menunggu manusia.", "Buka Pusat Operasi"],
      ["Penumpang tahu berdiri di mana", "Satu jawaban di HP, sebelum kereta tiba. Permintaan bantuan kembali ke operator.", "Buka aplikasi penumpang"],
    ],
    bars: "Isi tiap gerbong, dari depan ke belakang (data simulasi)",
    before: "Sebelum",
    after: "Sesudah dibagi",
    barsNote: "Gerbong tersesak turun dari 88% ke 70%. Garis putus-putus: sebelum dibagi. Rata-rata kereta tetap 45%.",
    known: "Sudah dikenal",
    knownText: "Menampilkan seberapa penuh tiap gerbong.",
    fresh: "Yang ditambahkan THEMIS",
    freshList: ["AI harus membuktikan diri per jenis pekerjaan, dan haknya hilang begitu keliru.", "Jawaban dikunci sebelum kereta tiba, jadi siapa pun bisa mengeceknya.", "Penumpang ditanya, bukan dilacak lokasinya."],
    floor: "Lantai",
    track: "Lacak",
    floorNote: "Hijau: lantai terlihat. Merah: lantai tertutup. Itu yang menjadi angka isi gerbong.",
    trackNote: "Garis kuning: ambang pintu. Putih: diikuti. Hijau: naik. Oranye: turun. Titik tanpa nama menghitung naik dan turun, lalu terhapus kurang dari satu detik setelah orangnya diam.",
    trackAlt: "Lapisan Lacak di Lab Kamera: titik bergerak melewati ambang pintu, dihitung naik dan turun (simulasi 3D)",
    cam: "Pandangan kamera fisheye di Lab Kamera: hijau lantai terlihat, merah lantai tertutup (simulasi 3D)",
  },
  en: {
    eyebrow: "One system",
    title: "From the camera to the rider’s phone",
    desc: "Press each step. Steps three and four are the real apps, not pictures.",
    steps: [
      ["The camera sees the floor", "A ceiling fisheye reads covered floor and moving points. The picture is thrown away on the train.", "Open the camera lab"],
      ["The AI shares riders out", "Each small group gets a different place, and is asked to move only if that person should get more room.", "Open the 3D simulation"],
      ["The operator decides what is risky", "The AI does routine work, and it can be taken back. Anything that could hurt someone waits for a person.", "Open the Operations Centre"],
      ["Riders know where to stand", "One answer on the phone, before the train comes. A call for help goes back to the operator.", "Open the rider app"],
    ],
    bars: "How full each car is, front to back (simulated)",
    before: "Before",
    after: "After sharing",
    barsNote: "The fullest car falls from 88% to 70%. Dashed line: before sharing. The train average stays at 45%.",
    known: "Already known",
    knownText: "Showing how full each car is.",
    fresh: "What THEMIS adds",
    freshList: ["The AI earns its rights per kind of work, and loses them after a mistake.", "The answer is locked before the train comes, so anyone can check it.", "Riders are asked, never tracked."],
    floor: "Floor",
    track: "Track",
    floorNote: "Green: visible floor. Red: covered floor. That becomes how full the car is.",
    trackNote: "Yellow line: the doorway. White: followed. Green: got on (naik). Orange: got off (turun). Nameless points count who gets on and off, and are forgotten less than a second after the person stands still.",
    trackAlt: "Track layer in the camera lab: moving points crossing the doorway, counted as on and off (3D simulation)",
    cam: "Fisheye view in the camera lab: green is visible floor, red is covered floor (3D simulation)",
  },
} as const;
const ICONS = [Cctv, BrainCircuit, Headset, Smartphone];
const LINKS = ["#/dashboard", "#/dashboard", pub("pusat/index.html"), pub("app/index.html")];
/** Contoh pembagian: jumlahnya sama (450). */
const BEFORE = [88, 84, 78, 52, 41, 34, 27, 21, 14, 11];
const AFTER = [70, 69, 67, 64, 56, 42, 34, 22, 15, 11];

export function Alur() {
  const [step, setStep] = useState(0);
  const [after, setAfter] = useState(false);
  const [track, setTrack] = useState(false);
  const lang = useLang();
  const t = T[lang];
  const bars = after ? AFTER : BEFORE;
  return (
    <section id="alur" lang={lang} className="scroll-mt-20 bg-canvas py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead eyebrow={t.eyebrow} title={t.title} desc={t.desc} />
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[360px_1fr]">
          <ol className="grid gap-2">
            {t.steps.map(([title, desc, cta], i) => {
              const Icon = ICONS[i];
              return (
                <li key={i} className="grid gap-2">
                  <button
                    type="button"
                    aria-pressed={i === step}
                    onClick={() => setStep(i)}
                    className={cn("flex w-full items-start gap-3 rounded-2xl p-4 text-left transition", i === step ? "bg-primary text-white" : "bg-white text-ink hover:bg-tint")}
                  >
                    <Icon size={26} className="mt-0.5 shrink-0" aria-hidden />
                    <span>
                      <span className="block text-body font-bold">{title}</span>
                      {i === step && <span className="mt-1 block text-body text-white/90">{desc}</span>}
                    </span>
                  </button>
                  {i === step && (
                    <a href={LINKS[i]} className="btn-signal mb-2 inline-flex items-center gap-2 justify-self-start rounded-full bg-accent px-5 py-3 text-body font-semibold text-on-accent">
                      {cta} <ArrowRight size={16} aria-hidden />
                    </a>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="relative overflow-hidden rounded-3xl bg-white" style={{ height: 640 }}>
            {step === 0 && (
              <div className="flex h-full flex-col items-center justify-between gap-4 bg-cr-bg p-5">
                <div className="flex gap-1 rounded-full bg-white/10 p-1">
                  {[false, true].map((v) => (
                    <button key={String(v)} type="button" aria-pressed={track === v} onClick={() => setTrack(v)} className={cn("min-h-11 rounded-full px-4 text-body font-semibold", track === v ? "bg-white text-ink" : "text-white")}>
                      {v ? t.track : t.floor}
                    </button>
                  ))}
                </div>
                <img src={track ? pub("fisheye-lacak.jpg") : pub("fisheye-lantai.jpg")} alt={track ? t.trackAlt : t.cam} className="aspect-square min-h-0 max-w-full flex-1 rounded-full object-contain" />
                <p className="max-w-xl text-center text-body text-white">{track ? t.trackNote : t.floorNote}</p>
              </div>
            )}
            {step === 1 && (
              <div className="flex h-full flex-col justify-between gap-6 p-6 sm:p-10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-body font-semibold text-ink">{t.bars}</p>
                  <div className="flex gap-1 rounded-full bg-tint p-1">
                    {[false, true].map((v) => (
                      <button key={String(v)} type="button" aria-pressed={after === v} onClick={() => setAfter(v)} className={cn("min-h-11 rounded-full px-4 text-body font-semibold", after === v ? "bg-primary text-white" : "text-ink")}>
                        {v ? t.after : t.before}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex h-[380px] items-end gap-2">
                  {bars.map((v, i) => (
                    <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-2 text-label font-semibold">
                      <span>{v}%</span>
                      <span className="relative w-full rounded-t-lg transition-all duration-700" style={{ height: `${v * 0.86}%`, background: v > 70 ? DENSITY_COLOR.RED : v >= 40 ? DENSITY_COLOR.YELLOW : DENSITY_COLOR.GREEN }}>
                        {after && <span aria-hidden className="absolute inset-x-0 bottom-0 rounded-t-lg border-2 border-b-0 border-dashed border-ink/60" style={{ height: `${(BEFORE[i] / v) * 100}%` }} />}
                      </span>
                      <span>{i + 1}</span>
                    </div>
                  ))}
                </div>
                <p className="text-body text-muted">{t.barsNote}</p>
              </div>
            )}
            {step === 2 && <Live key={lang} src={pub(`pusat/index.html?role=op&lang=${lang}`)} title="THEMIS Pusat Operasi" width={1120} />}
            {step === 3 && (
              <div className="grid h-full place-items-center bg-tint">
                <iframe key={lang} src={pub(`app/index.html?embed=1&stn=8&dir=0&you=4&lang=${lang}`)} title="THEMIS app" className="h-[610px] w-[340px] max-w-full rounded-[28px] border-8 border-ink bg-white" />
              </div>
            )}
          </div>
        </div>
        <div className="mt-6 grid gap-6 rounded-3xl bg-white p-6 sm:p-8 lg:grid-cols-[360px_1fr]">
          <div>
            <h3 className="text-body font-bold text-ink">{t.known}</h3>
            <p className="mt-2 text-body text-muted">{t.knownText}</p>
          </div>
          <div>
            <h3 className="text-body font-bold text-ink">{t.fresh}</h3>
            <ul className="mt-2 grid gap-2 text-body font-medium text-ink">
              {t.freshList.map((x) => (
                <li key={x} className="border-l-4 border-accent pl-3">{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Halaman lebar yang dikecilkan agar pas di kotak, tetap bisa ditekan. */
function Live({ src, title, width }: { src: string; title: string; width: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.6);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setK(el.clientWidth < 700 ? 1 : el.clientWidth / width);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={box} className="h-full w-full overflow-hidden rounded-3xl" style={{ background: "#f1f1f8", colorScheme: "light" }}>
      <iframe src={src} title={title} style={{ width: `${100 / k}%`, height: `${100 / k}%`, border: 0, colorScheme: "light", transform: `scale(${k})`, transformOrigin: "0 0" }} />
    </div>
  );
}
