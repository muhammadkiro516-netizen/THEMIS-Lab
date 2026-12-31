import { useEffect, useRef, useState } from "react";
import { CalendarClock, Camera, MapPin, Radio, Smartphone } from "lucide-react";
import { pub } from "@/lib/base";
import { sendLive, useFeed, useNow, wib, type Arrival, type LiveTrain } from "@/lib/feed";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/**
 * Bab "Kereta sungguhan": bagaimana jadwal, posisi langsung, dan isi gerbong menjadi satu jawaban.
 * Jadwalnya nyata (GAPEKA 2026). Kabar langsungnya dikirim halaman ini sebagai contoh,
 * dengan isian yang sama dengan GTFS-Realtime, dan aplikasi di kanan benar-benar membacanya.
 */
type Mode = "jadwal" | "telat" | "pendek" | "putus";

export function Langsung() {
  const lang = useLang();
  const F = useFeed();
  const now = useNow();
  const [key, setKey] = useState("bogor");
  const [stn, setStn] = useState(8);
  const [dir, setDir] = useState<0 | 1>(0);
  const [mode, setMode] = useState<Mode>("jadwal");
  const [pick, setPick] = useState("");
  const phone = useRef<HTMLIFrameElement>(null);

  const N = F?.LINES[key];
  const names = (N?.stops ?? []).map((i) => F!.STN[i].name);
  const ends = N ? [N.order[0][N.last], N.order[1][N.last]] : [23, 0];
  const line = (k: string) => { if (!F) return; const m = F.LINES[k]; setKey(k); setDir(0); setPick(""); setStn(k === "bogor" ? 8 : m.stops[Math.floor(m.last / 2)]); };
  const list = F && N ? F.next(stn, dir, now + 120, 4, N) : [];
  const a: Arrival | undefined = list.find((x) => x.id === pick) ?? list[0];
  // Kereta yang dipilih tetap sama saat jamnya mundur.
  useEffect(() => { if (!pick && list[0]) setPick(list[0].id); }, [pick, list]);
  const id = a?.id ?? "";

  // Kabar contoh berlaku untuk satu kereta, lalu hilang saat pindah stasiun atau menutup halaman.
  useEffect(() => {
    if (!id) return;
    sendLive(mode === "putus" ? null : { [id]: { delay: mode === "telat" ? 240 : 0, n: mode === "pendek" ? 8 : 12 } });
    return () => sendLive(null);
  }, [mode, id]);
  useEffect(() => {
    if (mode === "putus") return;
    const t = window.setInterval(() => id && sendLive({ [id]: { delay: mode === "telat" ? 240 : 0, n: mode === "pendek" ? 8 : 12 } }), 60_000);
    return () => window.clearInterval(t);
  }, [mode, id]);
  const show = () => phone.current?.contentWindow?.postMessage({ themis: 1, line: key, stn, dir, you: 4, trip: id, v: "answer", lang }, "*");
  useEffect(show, [key, stn, dir, id, lang]);

  const plan = a ? (a.T[a.k] ?? a.at) - a.late : 0;
  const modes: [Mode, string][] = [
    ["jadwal", tt("Sesuai jadwal", "On time")],
    ["telat", tt("Telat 4 menit", "4 minutes late")],
    ["pendek", tt("Datang 8 gerbong", "Only 8 cars")],
    ["putus", tt("Data langsung putus", "Live data lost")],
  ];
  const so = {
    jadwal: tt("Jam di HP sama dengan jadwal resmi.", "The time on the phone matches the timetable."),
    telat: tt("Jam di HP mundur 4 menit. Penumpang tahu tidak perlu lari.", "The time on the phone moves 4 minutes. Riders know there is no need to run."),
    pendek: tt("Pintu tidak sampai ke ujung peron. Tempat berdirinya langsung pindah.", "The doors will not reach the end of the platform. The place to stand moves at once."),
    putus: tt("THEMIS kembali memakai jadwal, dan menulis “Menurut jadwal”. Tidak menebak.", "THEMIS falls back to the timetable and says “By timetable”. It does not guess."),
  }[mode];

  const feeds = [
    { icon: CalendarClock, name: tt("Jadwal", "Timetable"), text: tt("Nomor, jam, dan tujuan 1.168 perjalanan di 84 stasiun.", "Numbers, times and destinations of 1,168 trips at 84 stations."), tag: tt("Asli, GAPEKA 2026", "Real, 2026"), real: true },
    { icon: Radio, name: tt("Posisi langsung", "Live position"), text: tt("Telat berapa menit, datang berapa gerbong. Siap tersambung ke data posisi operator.", "How late, how many cars. Ready to plug into the operator’s position feed."), tag: tt("Siap · data contoh", "Ready · sample data") },
    { icon: Camera, name: tt("Isi gerbong", "Crowding"), text: tt("Kamera membaca lantai, penumpang ikut menjawab.", "Cameras read the floor, riders answer too."), tag: tt("Simulasi", "Simulated") },
    { icon: MapPin, name: tt("Peta peron", "Platform map"), text: tt("Letak tangga dan lift di sepanjang peron. Dipetakan sambil jalan, dicek dua orang.", "Where stairs and lifts are along the platform. Mapped on foot, checked by two people."), tag: tt("Alatnya jadi, mulai dipetakan", "Tool ready, mapping starts") },
  ];

  return (
    <section className="bg-canvas pb-20 pt-8" data-no-i18n>
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="max-w-3xl font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">
          {tt("Semua KRL, menurut jadwal yang asli.", "Every KRL train, by the real timetable.")}
        </h2>
        <p className="mt-3 max-w-2xl text-[17px] text-muted">
          {tt("Pilih stasiun, lalu ubah keadaan keretanya. Aplikasi THEMIS di bawah ini ikut berubah.", "Pick a station, then change what happens to the train. The THEMIS app below follows.")}
        </p>

        <div className="mt-8 rounded-[28px] bg-white p-5 shadow-card sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-[20px] font-extrabold">{tt("Kereta KRL sekarang", "KRL trains now")}</h3>
            <p className="tnum text-body font-semibold text-muted">
              {wib(now, true)} WIB, {F && N ? F.trains(now, N).length : "…"} {tt("kereta menurut jadwal", "trains by timetable")}
            </p>
          </div>
          <div className="scrollbar-slim -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-2" role="group" aria-label={tt("Lintas", "Line")}>
            {F && Object.values(F.LINES).map((l) => (
              <button key={l.key} type="button" aria-pressed={l.key === key} onClick={() => line(l.key)} className={cn("flex min-h-12 shrink-0 items-center gap-2 rounded-full px-4 text-body font-bold transition", l.key === key ? "bg-primary text-white" : "bg-tint hover:bg-primary/15")}>
                <span aria-hidden className="h-3 w-3 rounded-full ring-2 ring-white" style={{ background: l.color }} /> {l.name}
              </button>
            ))}
          </div>
          {F && N && <Peta trains={F.trains(now, N)} stops={N.stops} names={names} stn={stn} sel={id} onStn={(i) => { if (i === ends[dir]) return; setStn(i); setPick(""); }} />}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_380px]">
          <div className="grid content-start gap-5">
            <div className="rounded-[28px] bg-white p-5 shadow-card sm:p-7">
              <label className="block text-body font-bold">
                {tt("Berangkat dari", "Leaving from")}
                <select value={stn} onChange={(e) => { setStn(+e.target.value); setPick(""); }} className="mt-2 block min-h-12 w-full rounded-2xl bg-tint px-4 text-[17px] font-bold">
                  {N?.stops.map((i, q) => i !== ends[dir] && <option key={i} value={i}>{names[q]}</option>)}
                </select>
              </label>
              <div className="mt-3 flex gap-2" role="group" aria-label={tt("Arah", "Direction")}>
                {([0, 1] as const).map((d) => (
                  <button key={d} type="button" aria-pressed={dir === d} onClick={() => { setDir(d); setPick(""); if (N && stn === ends[d]) setStn(N.stops[Math.floor(N.last / 2)]); }} className={cn("min-h-12 flex-1 rounded-2xl px-3 text-body font-bold transition", dir === d ? "bg-primary text-white" : "bg-tint hover:bg-primary/15")}>
                    {tt("ke", "to")} {F?.STN[ends[d]].name}
                  </button>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {list.map((x) => (
                  <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setPick(x.id)} className={cn("rounded-2xl p-4 text-left transition", x.id === id ? "bg-primary text-white" : "bg-tint hover:bg-primary/15")}>
                    <span className="tnum block font-display text-[24px] font-extrabold leading-none">{wib(x.at)}</span>
                    <span className="mt-2 block text-body font-semibold">{x.to}</span>
                    <span className="block text-label">KA {x.no}</span>
                  </button>
                ))}
              </div>

              <p className="mt-7 text-body font-bold">{tt("Apa yang terjadi pada kereta ini?", "What happens to this train?")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {modes.map(([k, t]) => (
                  <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={cn("min-h-12 rounded-full px-5 text-body font-bold transition", mode === k ? "bg-accent text-on-accent" : "bg-tint hover:bg-primary/15")}>
                    {t}
                  </button>
                ))}
              </div>

              {a && (
                <div className="mt-5 rounded-2xl bg-cr-bg p-5 text-white" aria-live="polite">
                  <p className="text-label font-semibold text-white/80">{tt("Format kabar yang dibaca THEMIS", "The update format THEMIS reads")}</p>
                  <p className="tnum mt-2 text-[19px] font-bold">
                    {mode === "putus" ? tt("Tidak ada kabar dari kereta.", "No update from the train.") : (
                      <>KA {a.no}: {mode === "telat" ? <><s className="font-medium text-white/70">{wib(plan)}</s> {wib(plan + 240)}</> : wib(plan)}{mode === "pendek" ? tt(", 8 gerbong", ", 8 cars") : mode === "telat" ? tt(", telat 4 menit", ", 4 minutes late") : tt(", tepat waktu", ", on time")}</>
                    )}
                  </p>
                </div>
              )}
              <p className="mt-5 border-l-4 border-accent pl-4 text-[18px] font-semibold"><span className="text-muted">{tt("Akibatnya: ", "So: ")}</span>{so}</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-[36px] border-[10px] border-ink bg-white shadow-float">
            <iframe ref={phone} title={tt("Aplikasi penumpang THEMIS", "THEMIS rider app")} src={pub(`app/index.html?embed=1&line=${key}&stn=${stn}&dir=${dir}&you=4&lang=${lang}`)} onLoad={show} className="h-[690px] w-full" />
          </div>
        </div>

        <h3 className="mt-16 font-display text-[26px] font-extrabold">{tt("Empat sumber, satu jawaban", "Four sources, one answer")}</h3>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {feeds.map((f) => (
            <li key={f.name} className="flex flex-col gap-3 rounded-[24px] bg-white p-6 shadow-card">
              <f.icon size={28} className="text-primary" aria-hidden />
              <p className="font-display text-[20px] font-extrabold">{f.name}</p>
              <p className="flex-1 text-body text-muted">{f.text}</p>
              <span className={cn("self-start rounded-full px-3 py-1.5 text-label font-bold", f.real ? "bg-low-ink text-white" : "bg-tint text-primary")}>{f.tag}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 rounded-[28px] bg-primary p-6 text-white sm:p-9">
          <h3 className="font-display text-[24px] font-extrabold">{tt("Google Maps memberi posisi kereta. THEMIS membagi orangnya.", "Google Maps shows the train. THEMIS spreads the people.")}</h3>
          <p className="mt-2 max-w-3xl text-[17px]">
            {tt("Google Maps menampilkan KRL lewat kerja sama dengan KAI Commuter. THEMIS disiapkan membaca kabar yang sama, lalu menambah isi gerbong.", "Google Maps shows KRL trains by working with KAI Commuter. THEMIS is built to read the same updates, then adds how full each car is.")}
          </p>
          <ol className="mt-6 grid items-stretch gap-3 text-body font-bold md:grid-cols-3">
            <li className="flex items-center gap-3 rounded-2xl bg-white/10 p-4"><Radio aria-hidden /> {tt("Operator mengirim posisi kereta", "The operator sends train positions")}</li>
            <li className="flex items-center gap-3 rounded-2xl bg-white/10 p-4"><Camera aria-hidden /> {tt("THEMIS menambah isi gerbong dan peta peron", "THEMIS adds crowding and the platform map")}</li>
            <li className="flex items-center gap-3 rounded-2xl bg-accent p-4 text-on-accent"><Smartphone aria-hidden /> {tt("Isi gerbong jadi lebih rata", "Every car fills more evenly")}</li>
          </ol>
        </div>
      </div>
    </section>
  );
}

function Peta({ trains, stops, names, stn, sel, onStn }: { trains: LiveTrain[]; stops: number[]; names: string[]; stn: number; sel: string; onStn: (i: number) => void }) {
  const last = stops.length - 1;
  const X = (q: number) => 40 + (q / last) * 1090;
  const at = (i: number) => X(stops.indexOf(i));
  return (
    <div className="scrollbar-slim relative mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label={tt("Peta kereta", "Train map")}>
      <svg viewBox="0 0 1250 262" className="min-w-[980px]" role="img" aria-label={tt(`${trains.length} kereta sedang berjalan menurut jadwal`, `${trains.length} trains running by timetable`)}>
        {[66, 108].map((y) => <path key={y} d={`M40 ${y}H1130`} stroke="#c3c7de" strokeWidth={5} strokeLinecap="round" />)}
        <text x={40} y={22} className="fill-ink text-[16px] font-bold">← {tt("ke", "to")} {names[0]}</text>
        <text x={1130} y={22} textAnchor="end" className="fill-ink text-[16px] font-bold">{tt("ke", "to")} {names[last]} →</text>
        {names.map((n, q) => { const i = stops[q]; return (
          <g key={n} transform={`translate(${X(q)} 0)`} onClick={() => onStn(i)} className="cursor-pointer">
            {[66, 108].map((y) => <circle key={y} cy={y} r={i === stn ? 8 : 5} fill={i === stn ? "#ff6a13" : "#fff"} stroke={i === stn ? "#ff6a13" : "#59608a"} strokeWidth={2.5} />)}
            <text transform="translate(2 132) rotate(42)" className={cn("text-[15px]", i === stn ? "fill-ink font-extrabold" : "fill-muted font-semibold")}>{n}</text>
          </g>
        ); })}
        {trains.map((t) => {
          const a = at(t.here), b = at(t.next), x = t.stop ? a : a + (b - a) * t.prog, on = t.id === sel;
          return (
            <g key={t.id} style={{ transform: `translate(${x}px, ${t.dir ? 66 : 108}px)`, transition: "transform 1s linear" }}>
              <title>{`KA ${t.no}, ${t.to}`}</title>
              <rect x={-17} y={-10} width={34} height={20} rx={7} fill={on ? "#ff6a13" : "#2d2a70"} />
              <path d={t.dir ? "M-5 0h10M-1-4l-4 4 4 4" : "M5 0h-10M1-4l4 4-4 4"} stroke={on ? "#070b1a" : "#fff"} strokeWidth={2.4} fill="none" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
