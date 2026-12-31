import { Check, Minus } from "lucide-react";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/** Menjawab "kenapa bukan Google Maps?" dengan jujur: apa yang sudah ada, dan apa yang THEMIS tambahkan. */
export function Banding() {
  useLang();
  const cols = ["Google Maps", "LRT Jabodebek", "THEMIS"];
  const rows: [string, boolean, boolean, boolean][] = [
    [tt("Menunjukkan posisi kereta KRL", "Shows where KRL trains are"), true, false, false],
    [tt("Menunjukkan gerbong yang dekat pintu keluar", "Shows the car near your exit"), true, false, false],
    [tt("Menunjukkan seberapa penuh tiap gerbong", "Shows how full each car is"), false, true, true],
    [tt("Membagi orang supaya tidak menumpuk di gerbong yang sama", "Spreads people so they do not pile into the same car"), false, false, true],
    [tt("Mengecek ada pintu atau tidak di tempat Anda berdiri hari ini", "Checks if a door will stop where you stand today"), false, false, true],
    [tt("Tahu kapan harus berhenti menyuruh orang pindah", "Knows when to stop asking people to move"), false, false, true],
  ];
  return (
    <section className="bg-canvas pb-16 pt-8" data-no-i18n>
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="max-w-3xl font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{tt("Kan sudah ada Google Maps?", "Isn’t there Google Maps already?")}</h2>
        <p className="mt-3 max-w-2xl text-[18px] text-muted">{tt("Ada, dan bagus. Tapi kalau semua orang ditunjukkan gerbong yang sama, gerbong itu jadi penuh. Bagian itu yang dikerjakan THEMIS.", "Yes, and it is good. But if everyone is shown the same car, that car fills up. That is the part THEMIS works on.")}</p>
        <div className="mt-7 rounded-[28px] bg-white p-3 shadow-card sm:p-6">
          <table className="w-full table-fixed text-left">
            <thead>
              <tr className="text-[13px] font-bold sm:text-body">
                <th className="w-[40%] p-2 sm:w-[46%]"><span className="sr-only">{tt("Kemampuan", "What it does")}</span></th>
                {cols.map((c, i) => <th key={c} scope="col" className={cn("rounded-t-2xl p-2 text-center align-bottom", i === 2 && "bg-primary text-white")}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map(([t, ...v], r) => (
                <tr key={t} className="border-t border-line">
                  <th scope="row" className="p-2 py-4 text-[15px] font-semibold leading-snug sm:text-[17px]">{t}</th>
                  {v.map((x, i) => (
                    <td key={i} className={cn("p-2 text-center", i === 2 && "bg-primary text-white", i === 2 && r === rows.length - 1 && "rounded-b-2xl")}>
                      {x ? <Check className={cn("mx-auto", i !== 2 && "text-low-ink")} size={26} strokeWidth={3} role="img" aria-label={tt("ya", "yes")} /> : <Minus className={cn("mx-auto", i === 2 ? "text-white/60" : "text-faint/60")} size={22} role="img" aria-label={tt("tidak", "no")} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 max-w-3xl text-label text-muted">{tt("Menurut informasi umum sampai Desember 2026. Kolom THEMIS: kemampuan yang sudah berjalan, dengan isi gerbong simulasi. Posisi kereta langsung masuk begitu data operator dibuka.", "Based on public information up to December 2026. The THEMIS column is what already runs, with simulated crowding. Live train positions plug in once operator data opens.")}</p>
      </div>
    </section>
  );
}
