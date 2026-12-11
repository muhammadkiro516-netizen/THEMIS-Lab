import { Timer } from "lucide-react";
import { useJourney } from "@/store/useJourney";
import { stationAt } from "@/engine/stations";
import { dec } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * Waktu berhenti per stasiun (dari mesin fase, data simulasi) dan pengaman:
 * bila rata-rata 5 berhenti terakhir > dasar + 5%, info gerbong di peron itu
 * dimatikan sementara.
 */
export function DwellPanel() {
  const log = useJourney((s) => s.dwellLog);
  const disabled = useJourney((s) => s.cueDisabled);
  const safetyTest = useJourney((s) => s.safetyTest);
  const setSafetyTest = useJourney((s) => s.setSafetyTest);
  const toId = useJourney((s) => stationAt(s.j.toIndex).id);
  const off = Object.entries(disabled).filter(([, v]) => v).map(([k]) => k);

  return (
    <div className="card rounded-xl p-3">
      <div className="flex items-center gap-2">
        <Timer size={16} className="text-primary" />
        <h2 className="text-[15px] font-semibold text-ink">Waktu berhenti</h2>
        <span className="ml-auto rounded-[6px] bg-tint px-1.5 text-[12px] font-semibold text-muted">data simulasi</span>
      </div>
      {log.length === 0 ? (
        <p className="mt-2 text-[14px] text-muted">Belum ada pintu yang tertutup sejak halaman dibuka.</p>
      ) : (
        <table className="mt-2 w-full text-[13.5px]">
          <thead>
            <tr className="text-left text-[12.5px] text-muted">
              <th className="font-semibold">Stasiun</th>
              <th className="text-right font-semibold">Berhenti</th>
              <th className="text-right font-semibold">Dasar</th>
            </tr>
          </thead>
          <tbody>
            {log.slice(0, 6).map((d) => (
              <tr key={d.at} className="border-t border-line">
                <td className="py-1 text-ink">{d.station}</td>
                <td className={cn("tnum py-1 text-right font-mono", d.dwell > d.baseline * 1.05 ? "font-bold text-high-ink" : "text-ink")}>
                  {dec(d.dwell, 1)} dtk
                </td>
                <td className="tnum py-1 text-right font-mono text-muted">{d.baseline} dtk</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-2 text-[13px] leading-snug text-muted">
        Pengaman: bila rata-rata 5 berhenti terakhir di satu stasiun lebih dari dasar + 5%, layar peron stasiun itu menampilkan
        “Info gerbong dinonaktifkan sementara”.
        {off.length > 0 && (
          <b className="mt-1 block text-high-ink">Dinonaktifkan: {off.map((id) => id.toUpperCase()).join(", ")}</b>
        )}
      </div>
      <label className="mt-2 flex items-center gap-2 text-[14px] font-semibold text-ink">
        <input type="checkbox" checked={safetyTest} onChange={(e) => setSafetyTest(e.target.checked)} className="h-4 w-4 accent-[#FF6A13]" />
        Uji pengaman (tambah 6 dtk tiap berhenti)
      </label>
      {safetyTest && <p className="mt-1 text-[12.5px] text-muted">Stasiun tujuan saat ini: {toId.toUpperCase()}. Uji hanya untuk demo.</p>}
    </div>
  );
}
