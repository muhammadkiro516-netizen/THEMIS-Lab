import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Ban, Headset, Pause, Play, RotateCcw, Scale, TrainFront, Users } from "lucide-react";
import { plan, type Level } from "@/engine/merata";
import hasil from "@/lib/perjalanan.json";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/** Warna isi, sama di semua bagian halaman ini: 100% = penuh, 150% = terlalu sesak. */
const tone = (v: number) => (v > 150 ? "bg-ink" : v >= 100 ? "bg-high" : v >= 70 ? "bg-mid" : "bg-low");
const word = (v: number) => (v > 150 ? tt("Terlalu sesak", "Dangerous") : v >= 100 ? tt("Penuh", "Full") : v >= 70 ? tt("Ramai", "Busy") : tt("Lega", "Roomy"));
const pct = (v: number) => `${Math.round(v)}%`;

export function Rata() {
  useLang();
  return (
    <div data-no-i18n>
      <Coba />
      <Perjalanan />
      <Berapa />
      <Roda />
    </div>
  );
}

/* ── 1. Coba sendiri: apa yang dilakukan THEMIS pada tiap keadaan ─────────── */
const KEADAAN: [() => string, number[]][] = [
  [() => tt("Satu penuh", "One is full"), [70, 75, 80, 78, 118, 80, 72, 65, 60, 55]],
  [() => tt("Beberapa penuh", "Several are full"), [70, 85, 118, 120, 116, 90, 70, 60, 55, 60]],
  [() => tt("Semua penuh", "All are full"), [125, 130, 138, 142, 135, 131, 128, 134, 130, 122]],
  [() => tt("Terlalu sesak", "Dangerously packed"), [100, 130, 175, 185, 160, 120, 100, 95, 90, 80]],
];

const LANGKAH = (): Record<Level, { judul: string; ai: string; orang: string; bilang: string }> => ({
  0: { judul: tt("Sudah cukup rata", "Even enough"), ai: tt("Diam, dan terus mengukur.", "Stays quiet and keeps measuring."), orang: tt("Tidak perlu apa-apa.", "Nothing to do."), bilang: tt("Tidak ada pengumuman.", "No announcement.") },
  1: { judul: tt("Ajak sedikit orang ke gerbong sebelah", "Invite a few people next door"), ai: tt("Menghitung berapa orang yang cukup, supaya sebelahnya tidak ikut penuh.", "Works out how many is enough, so the next car does not fill up too."), orang: tt("Petugas kereta menekan tombol suara.", "The officer on board presses the button to play it."), bilang: tt("Turun masih lama? Gerbong sebelah lebih lega. Pindah kalau aman.", "Going far? The next car has more room. Move if it is safe.") },
  2: { judul: tt("Geser pelan-pelan, mulai dari ujung yang lega", "Shift step by step, from the roomy end"), ai: tt("Mengosongkan ujungnya dulu, supaya tidak ada yang harus menembus gerbong penuh.", "Opens space at the end first, so nobody has to push through a full car."), orang: tt("Petugas berjaga di sambungan gerbong.", "Officers stand at the gangways."), bilang: tt("Yang dekat sambungan, silakan ke gerbong sebelah.", "If you are near the gangway, please step into the next car.") },
  3: { judul: tt("Berhenti mengajak pindah", "Stop asking people to move"), ai: tt("Tidak ada tempat untuk dituju. THEMIS mengecek kereta berikutnya.", "There is nowhere to go. THEMIS checks the next train."), orang: tt("Mengumumkan kereta berikutnya, hanya kalau memang lebih lega.", "Announces the next train, only if it really has more room."), bilang: tt("Semua gerbong penuh. Tetap di tempat, beri jalan yang turun.", "Every car is full. Stay where you are and let people off.") },
  4: { judul: tt("Hentikan semua saran, panggil petugas", "Stop all advice, call the staff"), ai: tt("Memanggil petugas ke gerbong yang paling sesak dan memberi tahu kepala stasiun.", "Calls officers to the worst car and tells the station head."), orang: tt("Kepala stasiun membatasi orang yang masuk peron. PPKA mengatur keretanya.", "The station head slows entry to the platform. Traffic control handles the train."), bilang: tt("Ikuti petugas.", "Follow the staff.") },
});

function Coba() {
  const [load, setLoad] = useState(KEADAAN[0][1]);
  const [pick, setPick] = useState(0);
  const [shut, setShut] = useState<number[]>([]);
  const [round, setRound] = useState(0);
  const [run, setRun] = useState(false);
  const p = useMemo(() => plan(load, shut), [load, shut]);
  const start = round > 0 && p.moves.length === 0 && p.level < 3 ? (0 as Level) : p.level;
  const L = LANGKAH()[start];
  const set = (i: number) => { setPick(i); setLoad(KEADAAN[i][1]); setShut([]); setRound(0); setRun(false); };

  useEffect(() => {
    if (!run) return;
    if (!p.moves.length) return setRun(false);
    const id = window.setTimeout(() => { setLoad(p.after); setRound((r) => r + 1); }, 1150);
    return () => window.clearTimeout(id);
  }, [run, p]);

  return (
    <section className="bg-canvas pb-16 pt-8">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="max-w-3xl font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{tt("Gerbongnya penuh. Lalu bagaimana?", "The car is full. What now?")}</h2>
        <p className="mt-3 max-w-2xl text-[18px] text-muted">{tt("Pilih keadaannya, lalu lihat yang dilakukan THEMIS.", "Pick a situation and see what THEMIS does.")}</p>

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label={tt("Keadaan kereta", "Situation")}>
          {KEADAAN.map(([t], i) => (
            <button key={i} type="button" aria-pressed={pick === i} onClick={() => set(i)} className={cn("min-h-12 rounded-full px-5 text-body font-bold transition", pick === i ? "bg-primary text-white" : "bg-white hover:bg-tint")}>{t()}</button>
          ))}
        </div>

        <div className="mt-4 rounded-[28px] bg-white p-5 shadow-card sm:p-8">
          <Kereta load={load} plan={p} shut={shut} onCar={(i) => { setRun(false); setRound(0); setPick(-1); setLoad(load.map((v, k) => (k === i ? (v >= 190 ? 40 : Math.round(v) + 15) : v))); }} onGate={(i) => { setRun(false); setShut(shut.includes(i) ? shut.filter((x) => x !== i) : [...shut, i]); }} />
          <p className="mt-3 text-label text-muted">{tt("Ketuk gerbong untuk menambah orang. Ketuk sambungannya bila terhalang.", "Tap a car to add people. Tap a gangway if it is blocked.")}</p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
            <div aria-live="polite">
              <p className="font-display text-[24px] font-extrabold leading-tight sm:text-[28px]">{L.judul}</p>
              {round > 0 && <p className="mt-1 text-body font-semibold text-muted">{tt(`Sesudah ${round} kali jalan antarstasiun`, `After ${round} stretches between stations`)}</p>}
            </div>
            {round > 0 && !run ? (
              <button type="button" onClick={() => set(pick < 0 ? 0 : pick)} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-tint px-6 text-body font-bold text-primary"><RotateCcw size={18} aria-hidden /> {tt("Ulangi", "Start over")}</button>
            ) : p.moves.length > 0 ? (
              <button type="button" disabled={run} onClick={() => setRun(true)} className="btn-signal inline-flex min-h-13 items-center gap-2 rounded-full bg-accent px-7 text-[17px] font-bold text-on-accent disabled:opacity-60"><Play size={18} aria-hidden /> {run ? tt("Sedang bergeser", "Moving") : tt("Jalankan", "Run it")}</button>
            ) : null}
          </div>

          <ul className="mt-6 grid gap-3 md:grid-cols-3">
            {([[Users, tt("Yang didengar penumpang", "What riders hear"), L.bilang], [TrainFront, tt("Yang dikerjakan AI", "What the AI does"), L.ai], [Headset, tt("Yang dilakukan orang", "What people do"), L.orang]] as const).map(([I, t, x], i) => (
              <li key={t} className={cn("rounded-2xl p-5", i === 0 ? "bg-primary text-white" : "bg-tint")}>
                <p className={cn("flex items-center gap-2 text-label font-bold", i === 0 ? "text-white/85" : "text-muted")}><I size={18} aria-hidden /> {t}</p>
                <p className="mt-2 text-[18px] font-bold leading-snug">{x}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-label text-muted">{tt("Simulasi. 100% berarti 200 orang per gerbong. Batasnya masih usulan dan perlu disetujui operator. Saat gerbong sudah sesak, lantai tidak terlihat kamera, jadi angkanya dibantu jawaban penumpang, petugas, dan data beban dari kereta bila kereta sudah mencatatnya.", "Simulation. 100% means 200 people per car. The limits are proposals and need the operator’s approval. When a car is packed the camera cannot see the floor, so riders, officers and, if a train already records it, its own load data help with the number.")}</p>
      </div>
    </section>
  );
}

function Kereta({ load, plan: p, shut, onCar, onGate }: { load: number[]; plan: ReturnType<typeof plan>; shut: number[]; onCar: (i: number) => void; onGate: (i: number) => void }) {
  const last = load.length - 1;
  return (
    <div className="scrollbar-slim -mx-2 overflow-x-auto px-2 pb-1" tabIndex={0} role="region" aria-label={tt("Sepuluh gerbong", "Ten cars")}>
      <div className="flex min-w-[820px] items-end pt-9">
        {load.map((v, i) => (
          <div key={i} className="contents">
            <button type="button" onClick={() => onCar(i)} aria-label={tt(`Gerbong ${i + 1}, ${pct(v)}, ${word(v)}. Tambah orang`, `Car ${i + 1}, ${pct(v)}, ${word(v)}. Add people`)} className="group flex flex-1 flex-col items-center gap-1.5">
              <span className="tnum text-[17px] font-extrabold">{pct(v)}</span>
              <span className={cn("relative block h-32 w-full overflow-hidden border-2 border-ink/70 bg-canvas transition group-hover:border-accent", i === 0 ? "rounded-l-[26px] rounded-r-md" : i === last ? "rounded-l-md rounded-r-[26px]" : "rounded-md")}>
                <span className={cn("absolute inset-x-0 bottom-0 transition-all duration-1000", tone(v))} style={{ height: `${Math.min(100, (v / 190) * 100)}%` }} />
                <span className="absolute inset-x-0 border-t-2 border-dashed border-ink/50" style={{ bottom: `${(100 / 190) * 100}%` }} />
              </span>
              <span className="text-label font-bold">{i + 1}{(i === 0 || i === last) && <span className="block font-semibold text-muted">{tt("wanita", "women")}</span>}{i > 0 && i < last && <span className="block font-semibold text-muted">{word(v)}</span>}</span>
            </button>
            {i < last && (
              <button type="button" onClick={() => onGate(i)} aria-pressed={shut.includes(i)} aria-label={tt(`Sambungan ${i + 1} dan ${i + 2}`, `Gangway ${i + 1} to ${i + 2}`)} className="relative mb-[74px] grid h-12 w-7 shrink-0 place-items-center">
                {shut.includes(i) ? <Ban size={22} className="text-high-ink" aria-hidden /> : <span className="h-7 w-full border-y-2 border-ink/50 bg-tint" />}
                {!!p.q[i] && (
                  <span className="absolute -top-10 flex flex-col items-center rounded-xl bg-accent px-2 py-1 text-on-accent">
                    {p.q[i] > 0 ? <ArrowRight size={18} aria-hidden /> : <ArrowLeft size={18} aria-hidden />}
                    <span className="tnum whitespace-nowrap text-label font-extrabold leading-none">{Math.abs(p.q[i])}</span>
                  </span>
                )}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 2. Satu perjalanan, orang yang sama persis ──────────────────────────── */
function Perjalanan() {
  const { tanpa, themis } = hasil.contoh;
  const last = tanpa.length - 1;
  const [s, setS] = useState(12);
  const [run, setRun] = useState(false);
  useEffect(() => {
    if (!run) return;
    if (s >= last) return setRun(false);
    const id = window.setTimeout(() => setS(s + 1), 650);
    return () => window.clearTimeout(id);
  }, [run, s, last]);
  const rows = [[tt("Tanpa THEMIS", "Without THEMIS"), tanpa[s]], [tt("Dengan THEMIS", "With THEMIS"), themis[s]]] as const;
  return (
    <section className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="max-w-3xl font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{tt("Kereta yang sama, orang yang sama", "The same train, the same people")}</h2>
        <p className="mt-3 max-w-2xl text-[18px] text-muted">{tt("Satu perjalanan dari Bogor ke Jakarta Kota. Bedanya hanya di mana orang berdiri.", "One trip from Bogor to Jakarta Kota. Only where people stand is different.")}</p>
        <div className="mt-6 flex items-center gap-4">
          <button type="button" onClick={() => { if (!run && s >= last) setS(0); setRun(!run); }} aria-label={run ? tt("Berhenti", "Pause") : tt("Putar", "Play")} className="btn-signal grid h-14 w-14 shrink-0 place-items-center rounded-full bg-accent text-on-accent">{run ? <Pause aria-hidden /> : <Play aria-hidden />}</button>
          <label className="min-w-0 flex-1">
            <span className="block truncate font-display text-[20px] font-extrabold">{tt("Berangkat dari", "Leaving")} {hasil.stasiun[s]}</span>
            <input type="range" min={0} max={last} value={s} onChange={(e) => { setRun(false); setS(+e.target.value); }} aria-valuetext={hasil.stasiun[s]} className="mt-1 h-8 w-full accent-[var(--brand-accent)]" />
          </label>
        </div>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          {rows.map(([t, r], k) => (
            <figure key={t} className={cn("rounded-[28px] p-5 sm:p-7", k ? "bg-tint" : "bg-canvas")}>
              <figcaption className="flex items-baseline justify-between gap-3">
                <span className="text-[18px] font-bold">{t}</span>
                <span className="tnum text-right text-body font-semibold text-muted">{tt("paling penuh", "fullest")} <b className="text-[26px] font-extrabold text-ink">{Math.max(...r)}%</b></span>
              </figcaption>
              <div className="mt-5 flex h-44 items-end gap-1.5 sm:gap-2" role="img" aria-label={r.map((v, i) => `${i + 1}: ${v}%`).join(", ")}>
                {r.map((v, i) => (
                  <span key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="tnum text-[13px] font-bold">{v}</span>
                    <span className={cn("w-full rounded-t-md transition-all duration-500", tone(v))} style={{ height: `${(v / 135) * 82}%` }} />
                    <span className="text-[13px] font-semibold text-muted">{i + 1}</span>
                  </span>
                ))}
              </div>
            </figure>
          ))}
        </div>
        <p className="mt-4 text-label text-muted">{tt("Angka: persen isi tiap gerbong, saat 3 dari 10 orang mau ikut. Contoh ini dipilih karena paling mirip rata-rata, bukan yang terbaik.", "Numbers: how full each car is, when 3 in 10 people follow. This example is the one closest to the average, not the best one.")}</p>
      </div>
    </section>
  );
}

/* ── 3. Kenapa harus dibagi, bukan dikirim ke gerbong terkosong ──────────── */
function Berapa() {
  const [n, setN] = useState<1 | 3 | 6 | 9>(9);
  const c = hasil.cara as Record<string, { terpenuh: number; sesak: number }>;
  const rows: [string, number, string][] = [
    [tt("Tanpa saran", "No advice"), c.tanpa.terpenuh, "bg-faint"],
    [tt("Semua disuruh ke gerbong terkosong", "Everyone sent to the emptiest car"), c[`kejar${n}`].terpenuh, "bg-high"],
    [tt("Dibagi THEMIS", "Shared out by THEMIS"), c[`themis${n}`].terpenuh, "bg-primary"],
  ];
  const less = Math.round((1 - c[`themis${n}`].sesak / c.tanpa.sesak) * 100);
  const say = {
    1: tt("Baru sedikit yang ikut, hasilnya sudah terasa.", "Only a few follow, and it already helps."),
    3: tt("Tiga dari sepuluh sudah cukup untuk membuat beda.", "Three in ten is enough to make a difference."),
    6: tt("Menyuruh semua ke gerbong terkosong mulai berbalik jadi masalah.", "Sending everyone to the emptiest car starts to backfire."),
    9: tt("Kalau semua disuruh ke gerbong terkosong, gerbong itu jadi yang paling penuh.", "If everyone is sent to the emptiest car, that car becomes the fullest."),
  }[n];
  return (
    <section className="bg-canvas py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="max-w-3xl font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{tt("Dibagi, bukan diserbu", "Shared out, not stampeded")}</h2>
        <p className="mt-3 max-w-2xl text-[18px] text-muted">{tt("Menunjukkan gerbong terkosong itu mudah. Tapi bagaimana kalau semua orang ke sana?", "Pointing at the emptiest car is easy. But what if everyone goes there?")}</p>
        <div className="mt-7 rounded-[28px] bg-white p-5 shadow-card sm:p-8">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tt("Berapa yang ikut", "How many follow")}>
            <span className="mr-2 text-body font-bold">{tt("Yang ikut saran:", "People who follow:")}</span>
            {([1, 3, 6, 9] as const).map((x) => (
              <button key={x} type="button" aria-pressed={n === x} onClick={() => setN(x)} className={cn("min-h-12 rounded-full px-5 text-body font-bold transition", n === x ? "bg-primary text-white" : "bg-tint hover:bg-primary/15")}>{tt(`${x} dari 10`, `${x} in 10`)}</button>
            ))}
          </div>
          <ul className="mt-7 grid gap-5">
            {rows.map(([t, v, bg]) => (
              <li key={t}>
                <p className="flex items-baseline justify-between gap-4 text-[17px] font-bold"><span>{t}</span><span className="tnum text-[24px] font-extrabold">{pct(v)}</span></p>
                <span className="relative mt-1.5 block h-6 rounded-md bg-canvas"><span className={cn("block h-full rounded-md transition-all duration-700", bg)} style={{ width: `${(v / 130) * 100}%` }} /><span className="absolute -inset-y-1.5 border-l-2 border-dashed border-ink" style={{ left: `${(100 / 130) * 100}%` }} aria-hidden /></span>
              </li>
            ))}
          </ul>
          <p className="mt-6 border-l-4 border-accent pl-4 text-[18px] font-bold">{say}</p>
        </div>
        <p className="mt-5 text-[18px]"><b>{tt(`Waktu berdesakan di gerbong yang terlalu sesak turun ${less}% pada kereta 10 gerbong.`, `Time spent in dangerously packed cars falls by ${less}% on 10-car trains.`)}</b> <span className="text-muted">{tt("Rata-rata 2.000 perjalanan simulasi. Batangnya: isi gerbong yang paling penuh. Garis putus-putus: 100%, penuh.", "Average of 2,000 simulated trips. Bars: how full the fullest car gets. Dashed line: 100%, full.")}</span></p>
      </div>
    </section>
  );
}

/* ── 4. Hasil samping: beban antar gerbong ───────────────────────────────── */
function Roda() {
  const a = hasil.cara.tanpa.beban.slice(1, -1), b = hasil.cara.themis3.beban.slice(1, -1);
  const gap = (x: number[]) => Math.max(...x) - Math.min(...x);
  return (
    <section className="bg-white py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 lg:grid-cols-2">
        <div>
          <Scale size={34} className="text-primary" aria-hidden />
          <h2 className="mt-3 font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{tt("Rodanya mungkin ikut terbantu", "The wheels may benefit too")}</h2>
          <p className="mt-3 text-[18px] text-muted">{tt(`Kalau gerbong yang sama terus yang paling penuh, bogie-nya juga yang paling berat bekerja setiap hari. Dalam simulasi, selisih beban penumpang antargerbong turun dari ${gap(a)} menjadi ${gap(b)} poin.`, `If the same car is always the fullest, its bogies work hardest every day. In simulation, the gap in passenger load between cars falls from ${gap(a)} to ${gap(b)} points.`)}</p>
          <p className="mt-4 text-[18px] font-bold">{tt("Beban lebih rata, keausan bisa lebih rata. Seberapa besar, harus diukur di depo.", "More even loads could mean more even wear. How much must be measured at the depot.")}</p>
          <p className="mt-4 text-body text-muted">{tt("THEMIS mencatat beban tiap gerbong selama 30 hari, lalu menyarankan roda mana yang diukur lebih dulu. Jadwal perawatan tidak diubah.", "THEMIS keeps 30 days of load per car, then suggests which wheels to measure first. The maintenance schedule stays the same.")}</p>
        </div>
        <div className="grid gap-4">
          {([[tt("Tanpa THEMIS", "Without THEMIS"), a], [tt("Dengan THEMIS", "With THEMIS"), b]] as const).map(([t, r], k) => (
            <figure key={t} className={cn("rounded-[28px] p-5 sm:p-6", k ? "bg-tint" : "bg-canvas")}>
              <figcaption className="text-body font-bold">{t}</figcaption>
              <div className="mt-3 flex h-24 items-end gap-2" role="img" aria-label={r.map((v, i) => `${i + 2}: ${v}`).join(", ")}>
                {r.map((v, i) => <span key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1"><span className={cn("w-full rounded-t-md", v === Math.max(...r) ? "bg-accent" : "bg-primary/45")} style={{ height: `${(v / 140) * 78}%` }} /><span className="text-[13px] font-semibold text-muted">{i + 2}</span></span>)}
              </div>
            </figure>
          ))}
          <p className="text-label text-muted">{tt("Beban penumpang sepanjang perjalanan, 100 = rata-rata. Gerbong 1 dan 10 (khusus wanita) tidak ikut dibandingkan.", "Passenger load over the whole trip, 100 = average. Cars 1 and 10 (women only) are not compared.")}</p>
        </div>
      </div>
    </section>
  );
}
