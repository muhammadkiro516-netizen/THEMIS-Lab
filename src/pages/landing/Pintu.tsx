import { pub } from "@/lib/base";
import { ArrowRight, Compass, FlaskConical, Headset, Smartphone } from "lucide-react";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";
import { openTour } from "@/components/layout/SiteNav";

/** Nama peran persis seperti di public/pusat/pusat.js (ROLE). */
export function pusatRoles() {
  return [
    { k: "op", name: tt("Operator pusat", "Control operator") },
    { k: "sh", name: tt("Kepala shift", "Shift lead") },
    { k: "pl", name: tt("Petugas peron", "Platform officer") },
    { k: "tr", name: tt("Petugas di kereta", "Officer on board") },
    { k: "te", name: tt("Teknisi", "Technician") },
  ];
}

/**
 * Satu sistem, tiga layar. Bagian ini menggabungkan "pintu masuk" lama (siapa Anda → layar mana)
 * dengan gambar sederhana tentang bagaimana ketiganya tersambung.
 */
export function Pintu() {
  useLang();
  const doors = [
    {
      k: "app",
      href: pub("app/index.html"),
      icon: Smartphone,
      who: tt("Penumpang", "A rider"),
      name: tt("Aplikasi Penumpang", "Rider App"),
      text: tt("Tahu harus berdiri di mana sebelum kereta datang.", "Know where to stand before your train arrives."),
      more: tt("Di HP, tanpa pasang. Menjawab satu pertanyaan, mendapat saran pintu.", "On the phone, no install. Answer one question, get a door to stand at."),
      go: tt("Buka aplikasinya", "Open the app"),
      look: "bg-accent text-on-accent",
      tile: "bg-white text-accent-ink",
    },
    {
      k: "pusat",
      href: pub("pusat/index.html"),
      icon: Headset,
      who: tt("Petugas", "Station staff"),
      name: tt("Pusat Operasi", "Operations Centre"),
      text: tt("AI bekerja, Anda yang memutuskan.", "AI does the work, you decide."),
      more: tt("Rancangan layar untuk petugas KAI Commuter nanti, dengan izin operator. Lima peran:", "A screen designed for KAI Commuter staff later, with the operator’s consent. Five roles:"),
      go: tt("Masuk Pusat Operasi", "Enter the Operations Centre"),
      look: "bg-primary text-white",
      tile: "bg-white/15 text-white",
    },
    {
      k: "uji",
      href: "#/dashboard",
      icon: FlaskConical,
      who: tt("Mau lihat dulu", "Just looking"),
      name: tt("Uji Coba Digital", "Digital Test"),
      text: tt("Lihat isi keretanya jadi rata.", "Watch the train even out."),
      more: tt("Simulasi 3D: AI diuji pada jadwal KRL 2026 asli dengan kepadatan simulasi, sebelum uji lapangan. Dari sinilah angka-angkanya.", "A 3D simulation: the AI is tested on the real 2026 KRL timetable with simulated crowding, before any field test. This is where the numbers come from."),
      go: tt("Buka Uji Coba Digital", "Open the Digital Test"),
      look: "bg-white text-ink",
      tile: "bg-tint text-primary",
    },
  ];
  return (
    <section id="tiga-layar" className="scroll-mt-20 bg-canvas py-16 sm:py-24" data-no-i18n>
      <div className="mx-auto max-w-6xl px-4">
        <p className="text-center text-label font-bold uppercase tracking-[0.14em] text-accent-ink">{tt("Satu sistem, tiga layar", "One system, three screens")}</p>
        <h2 className="mx-auto mt-2 max-w-3xl text-center font-display text-[30px] font-extrabold leading-tight tracking-tight text-ink sm:text-[40px]">
          {tt("Penumpang menjawab, AI membagi, petugas memutuskan.", "Riders answer, the AI shares out, staff decide.")}
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-[17px] leading-relaxed text-muted sm:text-[18px]">
          {tt(
            "Ketiga layar memakai data dan AI yang sama. Sebelum dipakai di stasiun, AI-nya diuji dulu di Uji Coba Digital.",
            "All three screens share the same data and the same AI. Before it is used at a station, the AI is tested first in the Digital Test.",
          )}
        </p>

        <figure className="mt-8 rounded-[28px] bg-white p-4 shadow-card sm:p-6">
          <SistemDiagram />
          <figcaption className="mt-3 text-center text-label text-muted">
            {tt("Prototipe. Isi kereta adalah simulasi.", "Prototype. Crowding is simulated.")}{" "}
            <a className="font-bold text-primary underline underline-offset-2" href="#/cara-kerja?bab=sistem">
              {tt("Baca bab Satu sistem", "Read the One system chapter")}
            </a>
          </figcaption>
        </figure>

        <h3 className="mt-14 text-center font-display text-[26px] font-extrabold tracking-tight text-ink sm:text-[32px]">{tt("Masuk sebagai", "Come in as")}</h3>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {doors.map((d) => (
            <div key={d.k} className={cn("group relative flex min-h-[300px] flex-col justify-between gap-8 rounded-[28px] p-7 shadow-card transition duration-200 hover:-translate-y-1 hover:shadow-float motion-reduce:hover:translate-y-0", d.look)}>
              <span className="flex items-center justify-between">
                <span className={cn("grid h-14 w-14 place-items-center rounded-2xl", d.tile)}>
                  <d.icon size={28} aria-hidden />
                </span>
                <ArrowRight size={24} aria-hidden className="transition group-hover:translate-x-1" />
              </span>
              <span className="block">
                <span className="block text-[16px] font-semibold">{d.who}</span>
                <a href={d.href} className="mt-1 block font-display text-[30px] font-extrabold leading-tight tracking-tight after:absolute after:inset-0 after:rounded-[28px] after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent">
                  {d.name}
                </a>
                <span className="mt-2 block text-[17px] font-semibold">{d.text}</span>
                <span className={cn("mt-2 block text-[15px] leading-snug", d.k === "uji" ? "text-muted" : "opacity-90")}>{d.more}</span>
                {d.k === "pusat" && (
                  <span className="relative z-10 mt-3 flex flex-wrap gap-1.5">
                    {pusatRoles().map((r) => (
                      <a key={r.k} href={pub(`pusat/index.html?role=${r.k}`)} className="inline-flex min-h-9 items-center rounded-full bg-white/15 px-3 text-[14px] font-bold transition hover:bg-white/25">
                        {r.name}
                      </a>
                    ))}
                  </span>
                )}
                <span className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-bold underline underline-offset-4">{d.go}</span>
              </span>
            </div>
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <button type="button" onClick={openTour} className="inline-flex min-h-13 items-center gap-2 rounded-full bg-white px-6 py-3 text-[17px] font-bold text-primary shadow-card transition hover:shadow-float">
            <Compass size={18} aria-hidden className="text-accent-ink" /> {tt("Belum yakin? Ikuti tur 3 menit", "Not sure yet? Take the 3-minute tour")}
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------- Gambar: penumpang → AI THEMIS → saran + tugas; Uji Coba Digital menguji AI dulu ---------- */

type Tone = "rider" | "ai" | "app" | "pusat" | "uji";
const FILL: Record<Tone, [string, string, string]> = {
  // isi, garis, tulisan
  rider: ["#ffffff", "#c9c8e6", "#121833"],
  ai: ["#2d2a70", "#2d2a70", "#ffffff"],
  app: ["#fff1e8", "#ff6a13", "#121833"],
  pusat: ["#ecebf8", "#2d2a70", "#121833"],
  uji: ["#ffffff", "#2d2a70", "#121833"],
};

function Node({ x, y, w, h, tone, title, lines, small }: { x: number; y: number; w: number; h: number; tone: Tone; title: string; lines: string[]; small?: boolean }) {
  const [f, s, t] = FILL[tone];
  const fs = small ? 13 : 15;
  const top = y + h / 2 - ((lines.length + 1) * (fs + 4)) / 2 + fs;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={18} fill={f} stroke={s} strokeWidth={tone === "uji" ? 2 : 1.5} strokeDasharray={tone === "uji" ? "6 4" : undefined} />
      <text x={x + w / 2} y={top} textAnchor="middle" fill={t} fontWeight={800} fontSize={fs + 2}>
        {title}
      </text>
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={top + (i + 1) * (fs + 4) + 2} textAnchor="middle" fill={t} fontWeight={500} fontSize={fs} opacity={0.92}>
          {l}
        </text>
      ))}
    </g>
  );
}

function Arrow({ d, label, lx, ly, color = "#2d2a70", anchor = "middle" }: { d: string; label?: string; lx?: number; ly?: number; color?: string; anchor?: "middle" | "start" | "end" }) {
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={2.5} className="flow-line" markerEnd={`url(#hd-${color.slice(1)})`} />
      {label && (
        <text x={lx} y={ly} textAnchor={anchor} fontSize={13} fontWeight={700} fill="#4a4f6e">
          {label}
        </text>
      )}
    </g>
  );
}

function Heads() {
  return (
    <defs>
      {["2d2a70", "ff6a13"].map((c) => (
        <marker key={c} id={`hd-${c}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill={`#${c}`} />
        </marker>
      ))}
    </defs>
  );
}

export function SistemDiagram() {
  useLang();
  const T = {
    rider: tt("Penumpang", "Riders"),
    riderL: [tt("menjawab di HP:", "answer on the phone:"), tt("“gerbong saya penuh”", "“my car is full”")],
    ai: "THEMIS AI",
    aiL: [tt("membagi orang ke", "shares people out"), tt("gerbong yang lega", "to roomier cars")],
    app: tt("Aplikasi Penumpang", "Rider App"),
    appL: [tt("saran: berdiri di", "advice: stand at"), tt("pintu yang lega", "a roomier door")],
    pusat: tt("Pusat Operasi", "Operations Centre"),
    pusatL: [tt("tugas untuk petugas;", "tasks for staff;"), tt("yang berisiko, manusia", "risky calls are made"), tt("yang memutuskan", "by a person")],
    uji: tt("Uji Coba Digital", "Digital Test"),
    ujiL: [tt("jadwal KRL 2026 asli,", "real 2026 timetable,"), tt("kepadatan simulasi", "simulated crowding")],
    a1: tt("jawaban", "answers"),
    a2: tt("saran", "advice"),
    a3: tt("tugas", "tasks"),
    a4: tt("menguji AI dulu", "tests the AI first"),
    a5: tt("petugas datang membantu", "staff come to help"),
  };
  const desc = tt(
    "Penumpang menjawab di HP. THEMIS AI membagi orang ke gerbong yang lega, lalu mengirim saran ke Aplikasi Penumpang dan tugas ke petugas di Pusat Operasi. Uji Coba Digital menguji AI itu dulu dengan jadwal KRL 2026 asli dan kepadatan simulasi.",
    "Riders answer on the phone. THEMIS AI shares people out to roomier cars, then sends advice to the Rider App and tasks to staff in the Operations Centre. The Digital Test checks that AI first on the real 2026 KRL timetable with simulated crowding.",
  );
  return (
    <div>
      <p id="sistem-desc" className="sr-only">{desc}</p>
      {/* Layar lebar: kiri ke kanan */}
      <svg viewBox="0 0 1000 445" className="hidden h-auto w-full sm:block" role="img" aria-labelledby="sistem-desc" style={{ fontFamily: "inherit" }}>
        <Heads />
        <Node x={20} y={70} w={210} h={110} tone="rider" title={T.rider} lines={T.riderL} />
        <Node x={395} y={55} w={210} h={140} tone="ai" title={T.ai} lines={T.aiL} />
        <Node x={770} y={10} w={210} h={110} tone="app" title={T.app} lines={T.appL} />
        <Node x={770} y={175} w={210} h={130} tone="pusat" title={T.pusat} lines={T.pusatL} />
        <Node x={395} y={285} w={210} h={100} tone="uji" title={T.uji} lines={T.ujiL} />
        <Arrow d="M232 125 L388 125" label={T.a1} lx={310} ly={115} />
        <Arrow d="M607 105 C680 105 690 65 763 65" label={T.a2} lx={685} ly={70} color="#ff6a13" />
        <Arrow d="M607 150 C680 150 690 240 763 240" label={T.a3} lx={655} ly={207} anchor="end" />
        <Arrow d="M500 283 L500 202" label={T.a4} lx={512} ly={250} anchor="start" />
        <Arrow d="M875 308 C875 470 125 470 125 186" label={T.a5} lx={700} ly={438} />
      </svg>
      {/* HP: atas ke bawah */}
      <svg viewBox="0 0 360 600" className="h-auto w-full sm:hidden" role="img" aria-labelledby="sistem-desc" style={{ fontFamily: "inherit" }}>
        <Heads />
        <Node x={50} y={6} w={260} h={84} tone="rider" title={T.rider} lines={T.riderL} small />
        <Node x={50} y={148} w={260} h={96} tone="ai" title={T.ai} lines={T.aiL} small />
        <Node x={4} y={312} w={166} h={110} tone="app" title={T.app} lines={T.appL} small />
        <Node x={190} y={312} w={166} h={110} tone="pusat" title={T.pusat} lines={T.pusatL} small />
        <Node x={70} y={500} w={220} h={92} tone="uji" title={T.uji} lines={T.ujiL} small />
        <Arrow d="M180 92 L180 141" label={T.a1} lx={190} ly={122} anchor="start" />
        <Arrow d="M130 246 L95 305" label={T.a2} lx={104} ly={276} anchor="end" color="#ff6a13" />
        <Arrow d="M230 246 L265 305" label={T.a3} lx={256} ly={276} anchor="start" />
        <Arrow d="M180 497 L180 251" label={T.a4} lx={188} ly={470} anchor="start" />
      </svg>
    </div>
  );
}
