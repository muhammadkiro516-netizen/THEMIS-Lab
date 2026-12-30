import { tt } from "@/lib/lang";
import { Accessibility } from "lucide-react";
import { useAssist, NEED_LABEL, assistInstruction, type AssistRequest } from "@/store/useAssist";
import { useSnapshotCues } from "@/store/useJourney";
import { stationAt, STATIONS } from "@/engine/stations";
import type { CarCue } from "@/engine/platformCue";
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

const NEED_EN: Record<AssistRequest["need"], string> = { "kursi-roda": "Wheelchair", netra: "Blind / low vision", tuli: "Deaf / hard of hearing", lansia: "Older / pregnant", lainnya: "Other" };
const STATUS_EN: Record<AssistRequest["status"], string> = { Baru: "New", Ditangani: "Handling", Selesai: "Done" };
const instructionEn = (need: AssistRequest["need"], to: number) =>
  ({
    netra: `Walk with them to the door of car ${to}. Say the car number aloud.`,
    tuli: `Point the way to car ${to} with hand signs and the officer's phone screen.`,
    "kursi-roda": `Take them to the door of car ${to}, near the lift; get the ramp ready.`,
    lansia: `Take them to car ${to} and help them get a priority seat.`,
    lainnya: `Meet the rider at their waiting position and guide them to car ${to}.`,
  })[need];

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
        <h2 className="text-[15px] font-semibold text-ink">{tt("Permintaan bantuan", "Help requests")}</h2>
        <span className="ml-auto rounded-[6px] bg-tint px-1.5 text-[12px] font-semibold text-muted">{tt("simulasi", "simulated")}</span>
      </div>
      {requests.length === 0 ? (
        <p className="mt-2 text-[14px] leading-snug text-muted">
          {tt("Belum ada permintaan. Penumpang mengirim lewat tombol “Saya butuh bantuan pindah gerbong” di layar peron (", "No requests yet. Riders send one with the “I need help to change cars” button on the platform screen (")}
          <a className="font-semibold text-primary underline" href="#/peron">{tt("buka", "open")}</a>{tt("). Tanpa nama, tanpa nomor HP.", "). No name, no phone number.")}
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
                  <b className="text-[14px] text-ink">{tt(NEED_LABEL[r.need], NEED_EN[r.need])}</b>
                  <span className={cn("ml-auto rounded-[6px] px-1.5 text-[12px] font-bold", STATUS_STYLE[r.status])}>{tt(r.status, STATUS_EN[r.status])}</span>
                </div>
                <div className="mt-1 text-[13px] text-muted">
                  {r.stationName} · {tt("menunggu di posisi gerbong", "waiting at car position")} {r.waitCar}
                  {r.nextTrain && <b className="text-ink"> · {tt("tangani saat kereta berikutnya", "help on the next train")}</b>}
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[13.5px] text-ink">
                  <span>{tt("Tujuan: gerbong", "To: car")} {to}</span>
                  {cue && <StatusGlyph level={cue.level} locked={cue.locked} size="xs" />}
                </div>
                <p className="mt-1 text-[13.5px] leading-snug text-ink">{tt(assistInstruction(r.need, to), instructionEn(r.need, to))}</p>
                {r.status !== "Selesai" && (
                  <button onClick={() => advance(r.id)} className="mt-2 rounded-[8px] bg-primary px-2.5 py-1.5 text-[13px] font-semibold text-white hover:bg-primary-hover">
                    {r.status === "Baru" ? tt("Tandai ditangani", "Mark as handled") : tt("Tandai selesai", "Mark as done")}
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
