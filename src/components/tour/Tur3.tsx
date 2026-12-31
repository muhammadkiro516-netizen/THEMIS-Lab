import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BarChart3, FlaskConical, Headset, Smartphone, TrainFront, X } from "lucide-react";
import hasil from "@/lib/perjalanan.json";
import { pub } from "@/lib/base";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";
import { TOUR_EVENT } from "@/components/layout/SiteNav";
import { pusatRoles } from "@/pages/landing/Pintu";

const A = Math.round(hasil.cara.tanpa.terpenuh), B = Math.round(hasil.cara.themis3.terpenuh);

/** Gambar kecil: lima gerbong, satu sesak (masalah) atau rata (sesudah THEMIS). */
function Cars({ even }: { even: boolean }) {
  const fill = even ? [70, 72, 74, 71, 73] : [40, 55, 125, 60, 35];
  return (
    <svg viewBox="0 0 300 90" className="h-auto w-full max-w-[320px]" aria-hidden>
      {fill.map((f, i) => {
        const h = Math.min(f, 100) * 0.6;
        const c = f > 100 ? "#d0180f" : f > 80 ? "#ff6a13" : "#1d8f5a";
        return (
          <g key={i} transform={`translate(${8 + i * 58} 8)`}>
            <rect width="52" height="66" rx="9" fill="#ecebf8" stroke="#2d2a70" strokeWidth="1.5" />
            <rect x="4" y={62 - h} width="44" height={h} rx="5" fill={c} className="transition-all duration-700" />
            <text x="26" y="84" textAnchor="middle" fontSize="12" fontWeight="700" fill="#121833">{f}%</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Tur 3 menit: masalah → aplikasi → Pusat Operasi → Uji Coba Digital → bukti. Bisa dibuka dari setiap halaman. */
export function Tur3() {
  useLang();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(null);

  const show = useCallback(() => {
    back.current = document.activeElement;
    setI(0);
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    (back.current as HTMLElement | null)?.focus?.();
  }, []);

  useEffect(() => {
    window.addEventListener(TOUR_EVENT, show);
    if (/[?&]tur=1/.test(location.hash) || /[?&]tur=1/.test(location.search)) show();
    return () => window.removeEventListener(TOUR_EVENT, show);
  }, [show]);

  const steps = [
    {
      icon: TrainFront,
      kicker: tt("1 · Masalahnya", "1 · The problem"),
      title: tt("Satu gerbong sesak, sebelahnya masih lega.", "One car is packed while the next has room."),
      body: tt(
        "Di KRL Jabodetabek orang sering menumpuk di gerbong dekat tangga. Menunjuk gerbong paling kosong saja tidak cukup: gerbong itu jadi sesak berikutnya. THEMIS membagi orangnya.",
        "On Jakarta’s KRL people often pile into the car nearest the stairs. Pointing at the emptiest car is not enough: it becomes the next crush. THEMIS shares people out.",
      ),
      art: <Cars even={false} />,
      link: { href: "#/cara-kerja?bab=rata", label: tt("Baca: meratakan isi", "Read: evening out") },
    },
    {
      icon: Smartphone,
      kicker: tt("2 · Untuk penumpang", "2 · For riders"),
      title: tt("Aplikasi Penumpang: berdiri di mana.", "Rider App: where to stand."),
      body: tt(
        "Sebelum kereta datang, aplikasi memberi tahu pintu yang lebih lega. Di dalam kereta, hanya sebagian orang diajak pindah ke gerbong sebelah. Tanpa pasang, tiga bahasa, suara dan huruf besar.",
        "Before the train arrives, the app names a roomier door. Inside the train, only some people are invited into the next car. No install, three languages, voice and large text.",
      ),
      art: <Cars even />,
      link: { href: pub("app/index.html"), label: tt("Buka Aplikasi Penumpang", "Open the Rider App") },
    },
    {
      icon: Headset,
      kicker: tt("3 · Untuk petugas", "3 · For staff"),
      title: tt("Pusat Operasi: AI bekerja, manusia memutuskan.", "Operations Centre: AI works, people decide."),
      body: tt(
        "Rancangan layar untuk petugas KAI Commuter nanti, dengan izin operator. Yang rutin dikerjakan AI; yang bisa melukai orang diputuskan manusia. AI baru boleh bertindak sendiri setelah benar 48 dari 50 kali terakhir. Bila semua gerbong penuh, THEMIS berhenti mengajak dan memanggil petugas.",
        "A screen designed for KAI Commuter staff later, with the operator’s consent. The AI does the routine; anything that could hurt someone is decided by a person. The AI may act alone only after being right 48 of the last 50 times. When every car is full, THEMIS stops asking and calls a person.",
      ),
      art: (
        <ul className="flex flex-wrap justify-center gap-1.5">
          {pusatRoles().map((r) => (
            <li key={r.k} className="rounded-full bg-tint px-3 py-1.5 text-[14px] font-bold text-primary">{r.name}</li>
          ))}
        </ul>
      ),
      link: { href: pub("pusat/index.html"), label: tt("Masuk Pusat Operasi", "Enter the Operations Centre") },
    },
    {
      icon: FlaskConical,
      kicker: tt("4 · Uji dulu", "4 · Test first"),
      title: tt("Uji Coba Digital: tempat latihan AI.", "Digital Test: the AI’s practice ground."),
      body: tt(
        "Simulasi 3D dengan jadwal KRL 2026 asli dan kepadatan simulasi. Di sini AI diuji sebelum turun ke stasiun. Angka % berarti seberapa penuh gerbong; 100% = 200 orang.",
        "A 3D simulation on the real 2026 KRL timetable with simulated crowding. The AI is tested here before it goes to stations. A % means how full a car is; 100% = 200 people.",
      ),
      art: (
        <p className="text-center font-display text-[44px] font-extrabold leading-none tracking-tight text-ink">
          100% <span className="text-[20px] font-bold text-muted">= 200 {tt("orang", "people")}</span>
        </p>
      ),
      link: { href: "#/dashboard", label: tt("Buka Uji Coba Digital", "Open the Digital Test") },
    },
    {
      icon: BarChart3,
      kicker: tt("5 · Buktinya sejauh ini", "5 · The evidence so far"),
      title: tt(`Gerbong terpenuh: ${A}% → ${B}% (simulasi).`, `Fullest car: ${A}% → ${B}% (simulation).`),
      body: tt(
        "Dari 2.000 perjalanan simulasi Bogor–Jakarta Kota, saat 3 dari 10 orang ikut. Survei kami: 98% dari 63 penumpang pernah menemukan gerbong lebih lega setelah naik (sampel aksidental). Berikutnya, Jan–Mar 2027, kami mengukur di stasiun dan menerbitkan setiap hasilnya.",
        "From 2,000 simulated Bogor–Jakarta Kota trips, when 3 in 10 people follow. Our survey: 98% of 63 riders had found a roomier car after boarding (convenience sample). Next, Jan–Mar 2027, we measure at stations and publish every result.",
      ),
      art: (
        <p className="flex items-center justify-center gap-4 font-display text-[44px] font-extrabold leading-none tracking-tight">
          <span className="text-faint">{A}%</span>
          <ArrowRight aria-hidden className="h-8 w-8 text-ink" />
          <span className="text-primary">{B}%</span>
        </p>
      ),
      link: { href: "#/cara-kerja?bab=bukti", label: tt("Baca: bukti dan privasi", "Read: proof and privacy") },
    },
  ];
  const last = steps.length - 1;
  const s = steps[Math.min(i, last)];

  useEffect(() => {
    if (!open) return;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") setI((x) => Math.min(last, x + 1));
      else if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
      else if (e.key === "Tab" && box.current) {
        const f = [...box.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled])")];
        if (!f.length) return;
        const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = o;
    };
  }, [open, close, last]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-[#0c0b2a]/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && close()} data-no-i18n>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tur-title"
        tabIndex={-1}
        style={{ outline: "none" }}
        className="rise-in flex max-h-[92dvh] w-full max-w-xl flex-col overflow-y-auto rounded-t-[28px] bg-white text-ink shadow-float outline-none sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-7">
          <p className="text-label font-bold uppercase tracking-[0.14em] text-accent-ink">{tt("Tur 3 menit", "3-minute tour")}</p>
          <button type="button" onClick={close} className="grid h-11 w-11 place-items-center rounded-full bg-tint text-primary" aria-label={tt("Tutup tur", "Close the tour")}>
            <X size={20} aria-hidden />
          </button>
        </div>
        <ol className="flex gap-1.5 px-5 pt-3 sm:px-7" aria-label={tt("Langkah", "Steps")}>
          {steps.map((x, k) => (
            <li key={k} className="flex-1">
              <button
                type="button"
                onClick={() => setI(k)}
                aria-current={k === i ? "step" : undefined}
                aria-label={x.kicker}
                className="flex h-6 w-full items-center"
              >
                <span className={cn("block h-1.5 w-full rounded-full transition-colors", k <= i ? "bg-primary" : "bg-line")} />
              </button>
            </li>
          ))}
        </ol>
        <div key={i} className="rise-in px-5 pb-2 pt-4 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-tint text-primary">
              <s.icon size={24} aria-hidden />
            </span>
            <p className="text-[15px] font-bold text-muted">{s.kicker}</p>
          </div>
          <h2 id="tur-title" className="mt-3 font-display text-[26px] font-extrabold leading-tight tracking-tight sm:text-[30px]">{s.title}</h2>
          <div className="mt-4 flex min-h-[96px] items-center justify-center rounded-2xl bg-canvas p-4">{s.art}</div>
          <p className="mt-4 text-[16px] leading-relaxed text-muted sm:text-[17px]">{s.body}</p>
          <a href={s.link.href} onClick={() => setOpen(false)} className="mt-3 inline-flex min-h-11 items-center gap-1.5 font-bold text-primary underline underline-offset-4">
            {s.link.label} <ArrowRight size={16} aria-hidden />
          </a>
        </div>
        <div className="sticky bottom-0 mt-2 flex items-center justify-between gap-3 border-t border-line bg-white px-5 py-4 sm:px-7">
          <button
            type="button"
            onClick={() => setI((x) => Math.max(0, x - 1))}
            disabled={i === 0}
            className="inline-flex min-h-12 items-center gap-1.5 rounded-full px-4 font-bold text-primary disabled:opacity-40"
          >
            <ArrowLeft size={18} aria-hidden /> {tt("Kembali", "Back")}
          </button>
          <span className="text-label font-semibold text-muted" aria-live="polite">{i + 1} / {steps.length}</span>
          {i < last ? (
            <button type="button" onClick={() => setI((x) => Math.min(last, x + 1))} className="btn-signal inline-flex min-h-12 items-center gap-1.5 rounded-full px-5 font-bold">
              {tt("Lanjut", "Next")} <ArrowRight size={18} aria-hidden />
            </button>
          ) : (
            <button type="button" onClick={close} className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 font-bold text-white">
              {tt("Selesai", "Done")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
