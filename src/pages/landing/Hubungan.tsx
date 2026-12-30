import { useState } from "react";
import { Check, Headset, PanelsTopLeft, Smartphone } from "lucide-react";
import { SectionHead } from "@/pages/landing/SectionHead";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/**
 * Hubungan website dan aplikasi, diceritakan lewat satu pagi yang sama.
 * Tiap saat: apa yang didapat orang tanpa aplikasi, orang dengan aplikasi,
 * dan petugas, lalu akibatnya ke saat berikutnya.
 */
type Row = { time: string; name: string; none: string; app: string; ops: string; so: string };

function moments(): Row[] {
  return [
    {
      time: "06.20",
      name: tt("Di rumah", "At home"),
      none: tt("Berangkat seperti biasa.", "Leaves as usual."),
      app: tt("Tahu kereta mana yang lega, jadi bisa berangkat lebih awal.", "Sees which train has room, and can leave earlier."),
      ops: tt("Melihat perkiraan jam sibuk dan menempatkan petugas.", "Sees the rush coming and places staff."),
      so: tt("Sebagian orang sudah tersebar sebelum sampai di stasiun.", "Some people are spread out before they reach the station."),
    },
    {
      time: "06.50",
      name: tt("Masuk peron", "On the platform"),
      none: tt("Layar peron menulis: kereta berikutnya 10 gerbong.", "The platform screen says: next train, 10 cars."),
      app: tt("Menekan “dekat lift”. Lokasinya tidak dilacak.", "Taps “near the lift”. Location is never tracked."),
      ops: tt("AI menyiapkan panel dan pengumuman rutin. Petugas cukup melihat.", "The AI prepares panels and routine announcements. Staff just look on."),
      so: tt("Semua orang tahu di mana pintu tidak akan berhenti.", "Everyone knows where no door will stop."),
    },
    {
      time: "06.53",
      name: tt("Menunggu", "Waiting"),
      none: tt("Panel lantai menyala hijau: “Ke sini”.", "A floor panel turns green: “Go here”."),
      app: tt("Mendapat jawaban untuk dirinya, dan bisa langsung meminta papan landai untuk kursi roda.", "Gets a personal answer, and can ask for a wheelchair ramp right away."),
      ops: tt("Memutuskan yang berisiko, misalnya meminta kepala stasiun membatasi masuk.", "Decides what is risky, such as asking the station head to slow entry."),
      so: tt("Orang pindah pelan-pelan sebelum kereta datang, bukan lari sesudahnya.", "People walk calmly before the train, not run after it."),
    },
    {
      time: "06.56",
      name: tt("Kereta tiba", "Train arrives"),
      none: tt("Naik dari pintu di depannya. Butuh bantuan? Panggil petugas peron.", "Boards at the door in front. Need help? Call a platform officer."),
      app: tt("HP sudah disimpan, mata melihat kereta.", "Phone is away, eyes on the train."),
      ops: tt("Petugas yang diminta sudah di tempat, membawa papan landai.", "The officer asked for is already there with a ramp."),
      so: tt("Yang butuh bantuan ditemukan, tidak dicari.", "People who need help are found, not searched for."),
    },
    {
      time: "07.05",
      name: tt("Di dalam kereta", "On the train"),
      none: tt("Mendengar petugas: gerbong sebelah lebih lega.", "Hears the officer: the next car has more room."),
      app: tt("Diajak ke gerbong sebelah kalau lebih lega, lalu diingatkan saat harus turun.", "Is invited next door if there is more room, then told when to get off."),
      ops: tt("Petugas kereta tahu gerbong mana yang perlu digeser, dan berapa orang.", "The officer on board knows which car to ease, and by how many people."),
      so: tt("Isi gerbong makin rata sebelum stasiun berikutnya.", "The cars even out before the next station."),
    },
    {
      time: "07.40",
      name: tt("Sesudahnya", "Afterwards"),
      none: tt("Besok panel yang sama tetap membantu.", "Tomorrow the same panel still helps."),
      app: tt("Menjawab: pintunya pas di depan Anda?", "Answers: did a door stop in front of you?"),
      ops: tt("Melihat nilai AI. Haknya naik atau dicabut.", "Sees the AI’s score. Its rights grow or are taken away."),
      so: tt("Kepercayaan dibangun dari catatan, bukan janji.", "Trust is built on a record, not a promise."),
    },
  ];
}

export function Hubungan() {
  useLang();
  const [i, setI] = useState(2);
  const M = moments();
  const m = M[i];
  const lanes = [
    { icon: PanelsTopLeft, who: tt("Tanpa aplikasi", "Without the app"), via: tt("panel, layar, pengumuman", "panels, screens, announcements"), text: m.none, look: "bg-white text-ink" },
    { icon: Smartphone, who: tt("Dengan aplikasi", "With the app"), via: tt("HP penumpang", "the rider’s phone"), text: m.app, look: "bg-accent text-on-accent" },
    { icon: Headset, who: tt("Petugas", "Staff"), via: tt("website, Pusat Operasi", "website, Operations Centre"), text: m.ops, look: "bg-primary text-white" },
  ];
  const own: [string, 0 | 1, 0 | 1, 0 | 1][] = [
    [tt("Melihat dan menguji kamera", "Watch and test the cameras"), 1, 0, 0],
    [tt("Memutuskan dan menghentikan saran", "Decide, and stop the advice"), 0, 1, 0],
    [tt("Arahan umum: panel, layar, pengeras suara", "General guidance: panels, screen, loudspeaker"), 0, 1, 0],
    [tt("Mengatur petugas dan memeriksa nilai AI", "Direct staff and check the AI’s score"), 0, 1, 0],
    [tt("Menjawab permintaan bantuan", "Answer calls for help"), 0, 1, 0],
    [tt("Meminta bantuan", "Ask for help"), 0, 0, 1],
    [tt("Jawaban untuk diri sendiri: berdiri di mana", "A personal answer: where to stand"), 0, 0, 1],
    [tt("Rencana, pengingat, dan paket Plus", "Plans, reminders and Plus"), 0, 0, 1],
  ];

  return (
    <section id="hubungan" className="scroll-mt-20 bg-white py-20 sm:py-28" data-no-i18n>
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead
          eyebrow={tt("Siapa pakai apa", "Who uses what")}
          title={tt("Satu pagi, tiga orang, satu keputusan", "One morning, three people, one decision")}
          desc={tt("Pilih waktunya. Lihat apa yang didapat tiap orang, dan apa akibatnya.", "Pick a moment. See what each person gets, and what it leads to.")}
        />

        <div className="mt-10 rounded-[28px] bg-canvas p-4 sm:p-7">
          <ol className="scrollbar-slim -mx-1 flex gap-1 overflow-x-auto px-1 pb-2">
            {M.map((x, k) => (
              <li key={k} className="min-w-[116px] flex-1">
                <button type="button" onClick={() => setI(k)} aria-pressed={k === i} className="group w-full rounded-2xl p-2 text-left">
                  <span className="flex items-center">
                    <span className={cn("h-4 w-4 shrink-0 rounded-full border-[3px] transition", k === i ? "scale-125 border-accent bg-accent" : k < i ? "border-primary bg-primary" : "border-primary/30 bg-white")} />
                    <span className={cn("h-[3px] flex-1", k < i ? "bg-primary" : "bg-primary/20", k === M.length - 1 && "opacity-0")} />
                  </span>
                  <span className="mt-2 block text-label font-semibold text-muted tabular-nums">{x.time}</span>
                  <span className={cn("block text-body font-bold", k === i ? "text-ink" : "text-muted group-hover:text-ink")}>{x.name}</span>
                </button>
              </li>
            ))}
          </ol>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {lanes.map((l) => (
              <article key={l.who} className={cn("flex flex-col md:min-h-[190px] gap-3 rounded-[22px] p-5 shadow-card", l.look)}>
                <div className="flex items-center gap-3">
                  <l.icon size={26} aria-hidden />
                  <div>
                    <h3 className="font-display text-[17px] font-extrabold leading-tight">{l.who}</h3>
                    <p className="text-label font-semibold">{l.via}</p>
                  </div>
                </div>
                <p key={i} className="animate-fade-in text-[17px] font-semibold leading-snug">{l.text}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 border-l-4 border-accent pl-4 text-[17px] text-ink" aria-live="polite">
            <b>{tt("Akibatnya:", "So:")}</b> {m.so}
          </p>
        </div>

        <div className="relative mt-6 overflow-x-auto rounded-[22px] bg-canvas p-5 sm:p-7" tabIndex={0} role="region" aria-label={tt("Pembagian fitur", "Who has which feature")}>
          <table className="w-full min-w-[560px] text-left text-body text-ink">
            <caption className="mb-3 text-left font-display text-[19px] font-extrabold">{tt("Tiap fitur punya satu tempat", "Every feature has one home")}</caption>
            <thead>
              <tr className="text-label text-muted">
                <th className="py-2 pr-3 font-semibold"><span className="sr-only">{tt("Fitur", "Feature")}</span></th>
                <th className="w-[19%] px-2 text-center font-semibold">{tt("Website: Simulasi", "Website: simulation")}</th>
                <th className="w-[19%] px-2 text-center font-semibold">{tt("Website: Pusat Operasi", "Website: operations")}</th>
                <th className="w-[19%] px-2 text-center font-semibold">{tt("Aplikasi", "App")}</th>
              </tr>
            </thead>
            <tbody>
              {own.map(([t, ...c]) => (
                <tr key={t} className="border-t border-line">
                  <th scope="row" className="py-3 pr-3 font-semibold">{t}</th>
                  {c.map((v, k) => (
                    <td key={k} className="px-2 text-center">
                      {v ? <Check size={20} strokeWidth={3} className="mx-auto text-low-ink" aria-label={tt("ada di sini", "here")} /> : <span className="sr-only">{tt("tidak", "no")}</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
