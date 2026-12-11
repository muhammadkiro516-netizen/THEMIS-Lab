import { Accessibility } from "lucide-react";
import { useAssist, NEED_LABEL, assistInstruction, type AssistRequest } from "@/store/useAssist";
import { useSnapshotCues } from "@/store/useJourney";
import { stationAt, STATIONS } from "@/engine/stations";
import { levelFor, type CarCue } from "@/engine/platformCue";
import { StatusGlyph } from "@/components/ui/StatusGlyph";
import { cn } from "@/lib/cn";

/** Gerbong lega terdekat dari posisi tunggu; kursi roda → utamakan yang dekat lift (anggap = tangga/akses). */
export function assistTarget(req: AssistRequest, cues: CarCue[]): number {
  const st = STATIONS.find((s) => s.id === req.stationId) ?? stationAt(0);
  const lifts = new Set(st.stairsAt ?? []);
  let best = req.waitCar;
  let bestScore = Infinity;
  for (const c of cues) {
    if (c.level == null) continue;
    const dist = Math.abs(c.carId - req.waitCar);
    let score = c.level * 10 + dist;
    if (req.need === "kursi-roda") score += lifts.has(c.carId) ? -6 : 0;
    if (score < bestScore) {
      bestScore = score;
      best = c.carId;
    }
  }
  return best;
}

const STATUS_STYLE: Record<AssistRequest["status"], string> = {
  Baru: "bg-high text-on-accent",
  Ditangani: "bg-accent text-on-accent",
  Selesai: "bg-low text-on-accent",
};

/** Antrean permintaan bantuan untuk petugas peron (data simulasi). */
export function AssistQueue({ stationId }: { stationId?: string } = {}) {
  const all = useAssist((s) => s.requests);
  const requests = stationId ? all.filter((r) => r.stationId === stationId) : all;
  const advance = useAssist((s) => s.advance);
  const cues = useSnapshotCues();

  return (
    <div className="card rounded-xl p-3">
      <div className="flex items-center gap-2">
        <Accessibility size={16} className="text-primary" />
        <h2 className="text-[15px] font-semibold text-ink">Permintaan bantuan</h2>
        <span className="ml-auto rounded-[6px] bg-tint px-1.5 text-[12px] font-semibold text-muted">simulasi</span>
      </div>
      {requests.length === 0 ? (
        <p className="mt-2 text-[14px] leading-snug text-muted">
          Belum ada permintaan. Penumpang mengirim lewat tombol “Saya butuh bantuan pindah gerbong” di layar peron (
          <a className="font-semibold text-primary underline" href="#/peron">buka</a>). Tanpa nama, tanpa nomor HP.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {requests.map((r) => {
            const to = assistTarget(r, cues);
            const cue = cues[to - 1];
            return (
              <li key={r.id} className={cn("rounded-[10px] border border-line px-3 py-2.5", r.status === "Selesai" && "opacity-60")}>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[12.5px] text-muted">{r.id}</span>
                  <b className="text-[14px] text-ink">{NEED_LABEL[r.need]}</b>
                  <span className={cn("ml-auto rounded-[6px] px-1.5 text-[12px] font-bold", STATUS_STYLE[r.status])}>{r.status}</span>
                </div>
                <div className="mt-1 text-[13px] text-muted">
                  {r.stationName} · menunggu di posisi gerbong {r.waitCar}
                  {r.nextTrain && <b className="text-ink"> · tangani saat kereta berikutnya</b>}
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[13.5px] text-ink">
                  <span>Tujuan: gerbong {to}</span>
                  {cue && <StatusGlyph level={cue.level ?? levelFor(0)} size="xs" />}
                </div>
                <p className="mt-1 text-[13.5px] leading-snug text-ink">{assistInstruction(r.need, to)}</p>
                {r.status !== "Selesai" && (
                  <button onClick={() => advance(r.id)} className="mt-2 rounded-[8px] bg-primary px-2.5 py-1.5 text-[13px] font-semibold text-white hover:bg-primary-hover">
                    {r.status === "Baru" ? "Tandai ditangani" : "Tandai selesai"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
