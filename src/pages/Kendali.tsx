import { memo, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Camera, CheckCircle2, Megaphone, Radio, ShieldCheck, TrainFront, Users, Wrench } from "lucide-react";
import { useFleet, useFleetDriver, simClock, type KendaliRole } from "@/store/useFleet";
import {
  AUTHORITY_TEXT,
  advicePlan,
  cameraIssues,
  densityTrigger,
  etaTo,
  fleetSummary,
  queue,
  repairPriority,
  worstRatio,
  CAMS_PER_CAR,
  type ActionCard,
  type Trainset,
} from "@/engine/fleet";
import { adviceResumesIn, segmentProgress, APPROACH_SEC } from "@/engine/journey";
import { STATIONS, stationAt } from "@/engine/stations";
import { bestCar, cueFor, levelFor } from "@/engine/platformCue";
import { approvalState, approvedBest, isQuietPhase, type ApprovalState, type Decision } from "@/engine/approval";
import { DASH_TRAIN, useOps, wallClock } from "@/store/useOps";
import { useJourney, useJourneyDriver } from "@/store/useJourney";
import { destinationOf } from "@/store/useVoice";
import { generateAnnouncement } from "@/engine/announcement";
import { StatusGlyph, levelColor } from "@/components/ui/StatusGlyph";
import { PidRow } from "@/components/peron/Pid";
import { AssistQueue } from "@/components/assist/AssistQueue";
import { AnnouncePanel } from "@/components/panels/AnnouncePanel";
import { A11yMenu } from "@/components/a11y/A11yMenu";
import { markReady } from "@/lib/shot";
import { mmss } from "@/lib/format";
import { TOTAL_CARS } from "@/lib/constants";
import { CUE } from "@/lib/theme";
import { cn } from "@/lib/cn";

const ROLES: { id: KendaliRole; label: string; short: string; icon: typeof Radio }[] = [
  { id: "operator", label: "Operator THEMIS", short: "Operator", icon: Radio },
  { id: "peron", label: "Petugas peron & pengamanan", short: "Peron", icon: Users },
  { id: "pkd", label: "Petugas di kereta (PKD)", short: "PKD", icon: TrainFront },
  { id: "teknisi", label: "Teknisi kamera", short: "Teknisi", icon: Wrench },
];

const LAST = STATIONS.length - 1;
const dirName = (d: 1 | -1) => (d === 1 ? "arah Bogor" : "arah Jakarta Kota");

/**
 * Ruang Kendali multi-kereta. Prinsip: setiap peran hanya melihat yang perlu
 * ia tindak, saat ia bisa menindaknya. THEMIS tidak memberi perintah soal
 * pergerakan kereta.
 */
export function Kendali() {
  // Kereta dasbor tetap berjalan di Ruang Kendali (persetujuan & zona diam mengikuti waktunya).
  useJourneyDriver(false);
  useFleetDriver(false);
  const role = useFleet((s) => s.role);
  const setRole = useFleet((s) => s.setRole);
  const clock = useFleet((s) => s.f.clock);

  useEffect(() => {
    markReady(true);
    return () => markReady(false);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center gap-2 px-3 py-2 lg:px-5">
          <a href="#/dashboard" className="inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-2 text-[14px] font-semibold text-ink hover:bg-tint">
            <ArrowLeft size={15} /> Dasbor
          </a>
          <h1 className="mr-2 text-[18px] font-bold">Ruang Kendali</h1>
          <div className="order-3 grid w-full grid-cols-4 gap-1 rounded-[12px] bg-tint p-1 md:order-none md:flex md:w-auto" role="tablist" aria-label="Pilih peran">
            {ROLES.map((r) => (
              <button
                key={r.id}
                role="tab"
                aria-selected={role === r.id}
                aria-label={r.label}
                onClick={() => setRole(r.id)}
                className={cn(
                  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[9px] px-2 py-1.5 text-[14px] font-semibold transition-colors md:px-3",
                  role === r.id ? "bg-primary text-white" : "text-muted hover:text-ink",
                )}
              >
                <r.icon size={14} aria-hidden /> <span className="md:hidden">{r.short}</span>
                <span className="hidden md:inline">{r.label}</span>
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden font-mono text-[14px] text-ink sm:inline">Jam simulasi {simClock(clock)}</span>
            <span className="rounded-[6px] bg-tint px-1.5 py-0.5 text-[12px] font-semibold text-muted">data simulasi</span>
            <A11yMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1680px] flex-1 px-3 py-3 lg:px-5">
        {role === "operator" && <OperatorView />}
        {role === "peron" && <PeronView />}
        {role === "pkd" && <PkdView />}
        {role === "teknisi" && <TeknisiView />}
      </main>

      <footer className="border-t border-line bg-white px-4 py-3 text-center text-[14px] font-semibold text-ink">
        <ShieldCheck size={15} className="mr-1.5 inline text-primary" aria-hidden />
        {AUTHORITY_TEXT}
      </footer>
    </div>
  );
}

/* ───────────────────────── 4a · Operator ───────────────────────── */

function OperatorView() {
  const f = useFleet((s) => s.f);
  const { visible, more } = useMemo(() => queue(f), [f]);
  const sum = fleetSummary(f);
  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 flex-col gap-3">
        <section className="card rounded-xl p-3" aria-label="Diagram lintas Bogor–Jakarta Kota">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h2 className="text-[16px] font-bold">Lintas Jakarta Kota – Bogor</h2>
            <span className="text-[13.5px] text-muted">Segitiga = rangkaian, ujungnya menunjuk arah. Warna = gerbong terpadat.</span>
          </div>
          <LineDiagram trains={f.trains} />
        </section>
        <div className="card flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl px-4 py-3 text-[15px]">
          <span>
            <b className="num text-[20px]">{sum.active}</b> rangkaian aktif
          </span>
          <span>
            <b className="num text-[20px] text-high-ink">{sum.need}</b> perlu tindakan
          </span>
          <span>
            <b className="num text-[20px] text-low-ink">{sum.normal}</b> normal
          </span>
          <span>
            <b className="num text-[20px]">{sum.camProblem}</b> kamera bermasalah
          </span>
          {f.throttled > 0 && (
            <span className="text-[13px] text-muted">· {f.throttled} kereta menunggu giliran (pembatas 6 kartu baru per menit)</span>
          )}
        </div>
        <AuditLog />
      </div>
      <aside className="flex flex-col gap-2" aria-label="Perlu tindakan">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[16px] font-bold">Perlu tindakan</h2>
          <span className="text-[13px] text-muted">maks 5 kartu · urut dampak × urgensi</span>
        </div>
        {visible.length === 0 ? (
          <div className="card rounded-xl px-4 py-6 text-center text-[15px] text-muted">
            Tidak ada kereta yang perlu tindakan sekarang.
          </div>
        ) : (
          visible.map((c) => <QueueCard key={c.id} card={c} />)
        )}
        {more > 0 && <div className="text-center text-[14px] font-semibold text-muted">+{more} lainnya</div>}
        <AssistQueue />
        <p className="text-[13px] leading-snug text-muted">
          Kartu muncul hanya bila ada gerbong ≥ 85% dan selisih ≥ 30 poin (atau ada permintaan bantuan), kereta berjalan dengan
          sisa ≥ 60 dtk ke stasiun berikutnya, dan keyakinan kamera ≥ 0,5. Kartu hilang sendiri saat kereta masuk zona diam.
        </p>
      </aside>
    </div>
  );
}

const W = 1000;
const X0 = 46;
const X1 = W - 46;
const xOf = (i: number) => X0 + (i * (X1 - X0)) / LAST;
const Y_CITY = 62; // arah Jakarta Kota (−1)
const Y_BOGOR = 142; // arah Bogor (+1)

const LineDiagram = memo(function LineDiagram({ trains }: { trains: Trainset[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const h = trains.find((t) => t.id === hover) ?? null;
  return (
    <div className="relative mt-2 overflow-x-auto">
      <svg viewBox={`0 0 ${W} 200`} className="block w-full min-w-[760px]" role="img" aria-label="Posisi 24 rangkaian di lintas">
        <text x={X0} y={22} className="fill-muted" fontSize={13}>
          ← arah Jakarta Kota
        </text>
        <text x={X1} y={190} textAnchor="end" className="fill-muted" fontSize={13}>
          arah Bogor →
        </text>
        {[Y_CITY, Y_BOGOR].map((y) => (
          <line key={y} x1={X0} x2={X1} y1={y} y2={y} stroke="#C9CDDA" strokeWidth={3} strokeLinecap="round" />
        ))}
        {STATIONS.map((s, i) => (
          <g key={s.id}>
            <line x1={xOf(i)} x2={xOf(i)} y1={Y_CITY} y2={Y_BOGOR} stroke="#E3E6EE" strokeWidth={1.5} />
            <circle cx={xOf(i)} cy={Y_CITY} r={4.5} fill="#fff" stroke="#8C93A8" strokeWidth={2} />
            <circle cx={xOf(i)} cy={Y_BOGOR} r={4.5} fill="#fff" stroke="#8C93A8" strokeWidth={2} />
            <text x={xOf(i)} y={(Y_CITY + Y_BOGOR) / 2 + 4} textAnchor="middle" fontSize={12} fontFamily="IBM Plex Mono" className="fill-ink">
              <title>{s.name}</title>
              {s.code}
            </text>
          </g>
        ))}
        {trains.map((t) => {
          const p = segmentProgress(t.j);
          const x = xOf(t.j.fromIndex) + (xOf(t.j.toIndex) - xOf(t.j.fromIndex)) * p;
          const dir = t.j.direction;
          const y = dir === 1 ? Y_BOGOR : Y_CITY;
          const off = dir === 1 ? 16 : -16;
          const lvl = levelFor(worstRatio(t));
          const col = levelColor(lvl, "status");
          const pts = dir === 1 ? `${x + 9},${y + off} ${x - 7},${y + off - 8} ${x - 7},${y + off + 8}` : `${x - 9},${y + off} ${x + 7},${y + off - 8} ${x + 7},${y + off + 8}`;
          return (
            <g
              key={t.id}
              tabIndex={0}
              role="button"
              aria-label={`KA ${t.tripNo}, rangkaian ${t.id}, gerbong terpadat ${Math.round(worstRatio(t) * 100)} persen`}
              onMouseEnter={() => setHover(t.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(t.id)}
              onBlur={() => setHover(null)}
              className="cursor-pointer outline-none"
            >
              <polygon points={pts} fill={col} stroke="#fff" strokeWidth={1.5} />
              {lvl === 3 && <circle cx={x} cy={y + off} r={2} fill="#fff" />}
            </g>
          );
        })}
      </svg>
      {h && <TrainTip t={h} />}
    </div>
  );
});

function TrainTip({ t }: { t: Trainset }) {
  const p = segmentProgress(t.j);
  const xPct = ((xOf(t.j.fromIndex) + (xOf(t.j.toIndex) - xOf(t.j.fromIndex)) * p) / W) * 100;
  const worst = worstRatio(t);
  return (
    <div
      className="pointer-events-none absolute z-10 w-[230px] -translate-x-1/2 rounded-[10px] bg-ink px-3 py-2 text-white shadow-lg"
      style={{ left: `${Math.min(85, Math.max(15, xPct))}%`, top: t.j.direction === 1 ? 8 : 108 }}
    >
      <div className="text-[14px] font-bold">
        KA {t.tripNo} · {t.id}
      </div>
      <div className="text-[13px] text-white/75">
        {stationAt(t.j.fromIndex).name} → {stationAt(t.j.toIndex).name}
      </div>
      <div className="mt-1 flex items-center gap-2 text-[13px]">
        <StatusGlyph level={levelFor(worst)} size="xs" tone="dark" /> terpadat {Math.round(worst * 100)}%
      </div>
    </div>
  );
}

const REASONS = ["Petugas sudah menangani", "Data kamera diragukan", "Gerbong tujuan juga ramai", "Lainnya"];

function QueueCard({ card }: { card: ActionCard }) {
  const t = useFleet((s) => s.f.trains.find((x) => x.id === card.trainsetId));
  const send = useFleet((s) => s.send);
  const dismiss = useFleet((s) => s.dismiss);
  const [asking, setAsking] = useState(false);
  if (!t) return null;
  return (
    <article className="card rounded-xl border-l-4 border-high px-3.5 py-3" aria-label={`Kartu ${card.id}`}>
      <div className="text-[14px] text-muted">
        <b className="text-ink">KA {card.tripNo}</b> · {card.trainsetId} · menuju {card.toStation}{" "}
        <span className="tnum font-mono font-semibold text-ink">{mmss(t.j.timeToArrival)}</span>
      </div>
      {card.fromCar > 0 && (
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[18px] font-bold">
          <span className="text-high-ink">
            G{card.fromCar} {card.fromPct}%
          </span>
          <span aria-hidden>→</span>
          <span className="text-low-ink">
            G{card.toCar} {card.toPct}%
          </span>
          <span className="text-[15px] font-semibold text-ink">· ±{card.move} org</span>
        </div>
      )}
      {card.assist && <div className="mt-1 text-[13.5px] font-semibold text-accent-ink">Ada permintaan bantuan prioritas (×2)</div>}
      {!asking ? (
        <div className="mt-2 flex gap-2">
          <button onClick={() => send(card.id)} className="rounded-[9px] bg-primary px-3 py-1.5 text-[14px] font-semibold text-white hover:bg-primary-hover">
            Kirim ke PKD
          </button>
          <button onClick={() => setAsking(true)} className="rounded-[9px] border border-line px-3 py-1.5 text-[14px] font-semibold text-ink hover:bg-tint">
            Abaikan
          </button>
        </div>
      ) : (
        <div className="mt-2">
          <div className="text-[13px] font-semibold text-ink">Alasan singkat (wajib):</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {REASONS.map((r) => (
              <button key={r} onClick={() => dismiss(card.id, r)} className="rounded-[8px] bg-tint px-2.5 py-1 text-[13px] font-semibold text-ink hover:bg-line">
                {r}
              </button>
            ))}
            <button onClick={() => setAsking(false)} className="px-2 text-[13px] text-muted underline">
              batal
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function AuditLog() {
  const log = useFleet((s) => s.f.log);
  return (
    <section className="card rounded-xl p-3" aria-label="Log audit">
      <h2 className="text-[15px] font-bold">Log audit · angka saja, tanpa gambar</h2>
      {log.length === 0 ? (
        <p className="mt-1 text-[14px] text-muted">Belum ada catatan.</p>
      ) : (
        <ul className="mt-1.5 flex max-h-[190px] flex-col gap-1 overflow-y-auto text-[13.5px]">
          {log.slice(0, 30).map((l, i) => (
            <li key={`${l.at}-${i}`} className="flex gap-2">
              <span className="tnum shrink-0 font-mono text-muted">{simClock(l.at)}</span>
              <span className="shrink-0 font-semibold">{l.who}</span>
              <span className="min-w-0 text-ink">{l.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ───────────────────────── 4b · Petugas peron & pengamanan ───────────────────────── */

function cuesOf(t: Trainset) {
  return t.ratios.map((r, i) => cueFor(r, t.conf[i], { carId: i + 1 }));
}

function PeronView() {
  const trains = useFleet((s) => s.f.trains);
  const approvals = useOps((s) => s.approvals);
  const decide = useOps((s) => s.decide);
  const note = useFleet((s) => s.note);
  const decideFleet = (t: Trainset, d: Decision) => {
    decide(t.id, `KA ${t.tripNo}`, t.j.toIndex, d);
    note("Petugas peron & pengamanan", `${d === "setuju" ? "Setujui" : "Tahan"} saran layar peron KA ${t.tripNo} menuju ${stationAt(t.j.toIndex).name}.`);
  };
  const [idx, setIdx] = useState(8);
  const [dir, setDir] = useState<1 | -1>(-1);
  const next = useMemo(
    () =>
      trains
        .map((t) => ({ t, eta: etaTo(t, idx, dir) }))
        .filter((x): x is { t: Trainset; eta: number } => x.eta != null)
        .sort((a, b) => a.eta - b.eta)
        .slice(0, 3),
    [trains, idx, dir],
  );
  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-3">
        <DashTrainApproval />
        <div className="card flex flex-wrap items-center gap-3 rounded-xl px-3 py-2.5">
          <label className="flex items-center gap-2 text-[14px] font-semibold">
            Stasiun
            <select value={idx} onChange={(e) => setIdx(Number(e.target.value))} className="rounded-[8px] border border-line bg-white px-2 py-1.5 text-[14px]">
              {STATIONS.map((s, i) => (
                <option key={s.id} value={i}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex rounded-[10px] bg-tint p-0.5" role="radiogroup" aria-label="Jalur peron">
            {([-1, 1] as const).map((d) => (
              <button
                key={d}
                role="radio"
                aria-checked={dir === d}
                onClick={() => setDir(d)}
                className={cn("rounded-[8px] px-3 py-1.5 text-[14px] font-semibold", dir === d ? "bg-white text-ink shadow-sm" : "text-muted")}
              >
                Jalur {dirName(d)}
              </button>
            ))}
          </div>
          <span className="text-[13.5px] text-muted">Hanya 3 kereta berikutnya yang masuk peron ini.</span>
        </div>
        {next.length === 0 && <div className="card rounded-xl p-6 text-center text-muted">Tidak ada kereta menuju peron ini di arah tersebut.</div>}
        {next.map(({ t, eta }) => {
          const atPlatform = t.j.phase === "DWELL" && t.j.toIndex === idx;
          const approaching = !atPlatform && t.j.toIndex === idx && t.j.phase === "APPROACH";
          return (
            <section key={t.id} className="rounded-xl p-3.5 text-white" style={{ background: CUE.pidBg }} aria-label={`KA ${t.tripNo}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-[18px] font-bold">KA {t.tripNo}</span>
                  <span className="ml-2 text-[14px] text-white/70">
                    rangkaian {t.id} · tujuan {stationAt(t.j.direction === 1 ? LAST : 0).name}
                  </span>
                </div>
                {atPlatform ? (
                  <span className="rounded-[8px] bg-white px-2.5 py-1 text-[15px] font-bold text-[#0D1220]">Di peron · naik lewat pintu terdekat</span>
                ) : approaching ? (
                  <span className="rounded-[8px] bg-white px-2.5 py-1 text-[15px] font-bold text-[#0D1220]">Segera tiba · tetap di posisi</span>
                ) : (
                  <span className="text-[15px]">
                    tiba <b className="num text-[24px]">{mmss(eta)}</b>
                  </span>
                )}
              </div>
              <PidRow cues={cuesOf(t)} best={atPlatform || approaching ? null : approvedBest(cuesOf(t), approvals[t.id] ? approvalState(approvals[t.id], t.j.toIndex, t.j.phase) : "menunggu")} compact className="mt-2.5" />
              {!atPlatform && !approaching && t.j.toIndex === idx && bestCar(cuesOf(t)) != null && (
                <ApproveButtons
                  label={`KA ${t.tripNo}`}
                  state={approvalState(approvals[t.id], t.j.toIndex, t.j.phase)}
                  quiet={isQuietPhase(t.j.phase)}
                  onDecide={(d) => decideFleet(t, d)}
                  dark
                />
              )}
              <div className="mt-1.5 text-[12.5px] text-white/60">
                diukur saat pintu tertutup di {stationAt(t.j.fromIndex).name}
                {(atPlatform || approaching) && " · dibekukan, tidak ada saran baru"}
              </div>
            </section>
          );
        })}
      </div>
      <div className="flex flex-col gap-3">
        <AccessPanel />
        <AssistQueue />
        <div className="card rounded-xl p-3">
          <h2 className="mb-1.5 flex items-center gap-1.5 text-[15px] font-bold">
            <Megaphone size={15} /> Mode pengumuman peron
          </h2>
          <p className="mb-2 text-[13px] leading-snug text-muted">
            Pilih siapa yang memutuskan pengumuman. Naskah di bawah untuk kereta yang dipantau di dasbor; keduanya diam di zona diam.
          </p>
          <AnnouncePanel />
        </div>
      </div>
    </div>
  );
}

/** Tombol Setujui / Tahan saran "geser ke gerbong X" untuk satu kereta. */
function ApproveButtons({
  label,
  state,
  quiet,
  onDecide,
  dark = false,
}: {
  label: string;
  state: ApprovalState;
  quiet: boolean;
  onDecide: (d: Decision) => void;
  dark?: boolean;
}) {
  const text =
    quiet ? "Zona diam · saran tidak diberikan" : state === "disetujui" ? "Saran tampil di layar peron" : state === "ditahan" ? "Saran ditahan" : "Menunggu konfirmasi petugas";
  return (
    <div className={cn("mt-2 flex flex-wrap items-center gap-2 text-[13.5px]", dark ? "text-white/85" : "text-ink")} data-approve={label}>
      <button
        disabled={quiet}
        onClick={() => onDecide("setuju")}
        aria-pressed={state === "disetujui"}
        className={cn(
          "rounded-[8px] px-3 py-1.5 font-semibold disabled:opacity-40",
          state === "disetujui" ? "bg-low text-on-accent" : dark ? "bg-white text-[#0D1220]" : "bg-primary text-white",
        )}
      >
        Setujui
      </button>
      <button
        disabled={quiet}
        onClick={() => onDecide("tahan")}
        aria-pressed={state === "ditahan"}
        className={cn(
          "rounded-[8px] border px-3 py-1.5 font-semibold disabled:opacity-40",
          dark ? "border-white/40" : "border-line",
          state === "ditahan" && (dark ? "bg-white/20" : "bg-tint"),
        )}
      >
        Tahan
      </button>
      <span>{text}</span>
    </div>
  );
}

/** Kereta yang dipantau dasbor: keputusan ini mengatur saran di /#/peron dan papan 3D. */
function DashTrainApproval() {
  const j = useJourney((s) => s.j);
  const rec = useOps((s) => s.approvals[DASH_TRAIN]);
  const decide = useOps((s) => s.decide);
  const note = useFleet((s) => s.note);
  const state = approvalState(rec, j.toIndex, j.phase);
  const quiet = isQuietPhase(j.phase);
  const st = stationAt(j.toIndex);
  return (
    <section className="card rounded-xl border-l-4 border-primary px-3.5 py-3" aria-label="Persetujuan saran layar peron">
      <h2 className="text-[16px] font-bold">Saran di layar peron {st.name}</h2>
      <p className="mt-0.5 text-[13.5px] leading-snug text-muted">
        Kereta tujuan {destinationOf(j)} (yang tampil di <a className="font-semibold text-primary underline" href="#/peron">Layar peron</a> dan papan 3D),
        tiba <span className="tnum font-mono font-semibold text-ink">{mmss(j.timeToArrival)}</span>. Status gerbong selalu tampil; saran
        “geser ke gerbong X” baru muncul setelah Anda setujui, dan kedaluwarsa sendiri saat zona diam.
      </p>
      <ApproveButtons
        label="dasbor"
        state={state}
        quiet={quiet}
        onDecide={(d) => {
          decide(DASH_TRAIN, "kereta di layar peron", j.toIndex, d);
          note("Petugas peron & pengamanan", `${d === "setuju" ? "Setujui" : "Tahan"} saran layar peron ${st.name}.`);
        }}
      />
    </section>
  );
}

/** "Akses penuh" per posisi gerbong: posisi itu tidak pernah jadi tujuan saran. */
function AccessPanel() {
  const blocked = useOps((s) => s.blocked);
  const toggle = useOps((s) => s.toggleBlocked);
  const log = useOps((s) => s.log);
  const note = useFleet((s) => s.note);
  return (
    <div className="card rounded-xl p-3" aria-label="Akses penuh">
      <h2 className="text-[15px] font-bold">Akses penuh per posisi gerbong</h2>
      <p className="mt-0.5 text-[13px] leading-snug text-muted">
        Tekan bila posisi itu tidak boleh menerima penumpang tambahan (mis. ada penanganan keamanan). Selama aktif, posisi itu tidak
        pernah jadi tujuan saran di layar peron, dasbor, dan kartu operator. Tekan lagi untuk membuka.
      </p>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {Array.from({ length: TOTAL_CARS }, (_, i) => i + 1).map((car) => {
          const on = blocked.includes(car);
          return (
            <button
              key={car}
              aria-pressed={on}
              aria-label={`Akses penuh posisi gerbong ${car}`}
              onClick={() => {
                toggle(car);
                note("Petugas peron & pengamanan", on ? `Posisi gerbong ${car} dibuka lagi.` : `Akses penuh di posisi gerbong ${car}.`);
              }}
              className={cn(
                "rounded-[8px] border px-1 py-1.5 text-[13px] font-semibold leading-tight",
                on ? "border-high bg-high text-white" : "border-line text-ink hover:bg-tint",
              )}
            >
              G{car}
              <span className="block text-[11px] font-normal">{on ? "akses penuh" : "terbuka"}</span>
            </button>
          );
        })}
      </div>
      {log.length > 0 && (
        <ul className="mt-2 flex max-h-[130px] flex-col gap-0.5 overflow-y-auto text-[12.5px]" aria-label="Log petugas peron">
          {log.slice(0, 12).map((l, i) => (
            <li key={`${l.at}-${i}`} className="flex gap-2">
              <span className="tnum shrink-0 font-mono text-muted">{wallClock(l.at)}</span>
              <span className="min-w-0 text-ink">{l.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ───────────────────────── 4c · PKD (ramah HP) ───────────────────────── */

function PkdView() {
  const trains = useFleet((s) => s.f.trains);
  const cards = useFleet((s) => s.f.cards);
  const pkdDone = useFleet((s) => s.pkdDone);
  const decide = useFleet((s) => s.pkdDecide);
  const [id, setId] = useState(() => {
    const c = queue(useFleet.getState().f).visible[0] ?? cards.find((x) => x.status === "sent");
    return c?.trainsetId ?? trains[0].id;
  });
  const t = trains.find((x) => x.id === id) ?? trains[0];
  const plan = advicePlan(t);
  const sent = cards.some((c) => c.trainsetId === t.id && c.tripNo === t.tripNo && c.status === "sent");
  const allowed = t.j.phase === "RUNNING" && t.j.timeToArrival > APPROACH_SEC;
  const showAdvice = allowed && plan && (densityTrigger(t) || sent);
  const doneKey = `${t.id}:${t.j.stops}`;
  const done = pkdDone[doneKey];
  const ann = plan
    ? generateAnnouncement({
        action: "REDISTRIBUTION",
        fromCarId: plan.fromCar,
        toCarId: plan.toCar,
        fromOccupancy: plan.fromPct / 100,
        toOccupancy: plan.toPct / 100,
        occupancyDiff: (plan.fromPct - plan.toPct) / 100,
        confidence: 0.9,
        reason: "",
      })
    : null;
  const to = stationAt(t.j.toIndex).name;
  const hold = t.j.phase === "APPROACH" ? `Saran ditahan · kereta mendekati ${to}` : t.j.phase === "DWELL" ? `Saran ditahan · pintu terbuka di ${to}` : "Mengukur kepadatan setelah pintu tertutup";

  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-3">
      <label className="card flex items-center gap-2 rounded-xl px-3 py-2.5 text-[15px] font-semibold">
        Rangkaian saya
        <select value={t.id} onChange={(e) => setId(e.target.value)} className="min-w-0 flex-1 rounded-[8px] border border-line bg-white px-2 py-2 text-[15px]">
          {trains.map((x) => (
            <option key={x.id} value={x.id}>
              {x.id} · KA {x.tripNo}
            </option>
          ))}
        </select>
      </label>
      <section className="card rounded-2xl p-4">
        <div className="text-[15px] text-muted">
          KA {t.tripNo} · rangkaian {t.id}
        </div>
        <div className="text-[22px] font-bold leading-tight">
          {stationAt(t.j.fromIndex).name} → {to}
        </div>
        <div className="mt-0.5 text-[15px] text-muted">
          {t.j.phase === "DWELL" ? "Di peron" : <>tiba dalam <b className="tnum font-mono text-ink">{mmss(t.j.timeToArrival)}</b></>}
        </div>
        <div className="mt-3 grid grid-cols-10 gap-1" aria-label="Status 10 gerbong">
          {cuesOf(t).map((c) => (
            <div key={c.carId} className="flex flex-col items-center gap-0.5 rounded-[6px] bg-canvas py-1.5">
              <span className="text-[12px] font-bold text-muted">{c.carId}</span>
              <StatusGlyph level={c.level} size="xs" text={false} icons={false} />
            </div>
          ))}
        </div>
      </section>

      {!allowed ? (
        <section className="rounded-2xl bg-tint p-5 text-center" role="status">
          <div className="text-[20px] font-bold">{hold}</div>
          <div className="mt-1 text-[16px] text-muted">
            Aktif lagi dalam <b className="tnum font-mono text-ink">{mmss(adviceResumesIn(t.j))}</b>
          </div>
        </section>
      ) : showAdvice && plan ? (
        <section className="card rounded-2xl border-2 border-accent p-4">
          <div className="text-[14px] font-bold text-accent-ink">{sent ? "Dikirim oleh operator THEMIS" : "Saran untuk kereta Anda"}</div>
          <div className="mt-1 text-[28px] font-bold leading-tight">
            <span className="text-high-ink">G{plan.fromCar}</span> → <span className="text-low-ink">G{plan.toCar}</span>
          </div>
          <div className="text-[16px] text-muted">
            {plan.fromPct}% → {plan.toPct}% · ±{plan.move} penumpang
          </div>
          {ann && (
            <div className="mt-3 rounded-[12px] bg-canvas p-3">
              <div className="text-[13px] font-semibold text-muted">Bacakan:</div>
              <p className="mt-0.5 text-[18px] font-semibold leading-snug">{ann.textId}</p>
              <p className="mt-1 text-[14px] text-muted">{ann.textEn}</p>
            </div>
          )}
          {done ? (
            <div className="mt-3 flex items-center gap-2 text-[16px] font-semibold text-low-ink">
              <CheckCircle2 size={18} /> {done} · tercatat di log
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => decide(t.id, t.j.stops, t.tripNo, true)} className="rounded-[12px] bg-primary px-3 py-3.5 text-[16px] font-bold text-white">
                Sudah diumumkan
              </button>
              <button onClick={() => decide(t.id, t.j.stops, t.tripNo, false)} className="rounded-[12px] border-2 border-line px-3 py-3.5 text-[16px] font-bold text-ink">
                Tidak memungkinkan
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-2xl bg-white p-5 text-center text-[17px] font-semibold shadow-card">
          Penumpang tersebar cukup merata. Tidak ada saran.
        </section>
      )}
      <p className="text-center text-[13px] text-muted">Saran hanya muncul saat kereta berjalan, paling lambat 30 dtk sebelum tiba.</p>
    </div>
  );
}

/* ───────────────────────── 4d · Teknisi kamera ───────────────────────── */

function ageText(sec: number): string {
  if (sec < 60) return "baru saja";
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} mnt lalu`;
  return `${Math.floor(m / 60)} j ${m % 60} mnt lalu`;
}

function TeknisiView() {
  const f = useFleet((s) => s.f);
  const work = useFleet((s) => s.workOrders);
  const advanceWork = useFleet((s) => s.advanceWork);
  const orders = f.trains.flatMap((t) => cameraIssues(t).map((i) => ({ t, ...i, key: `${t.id}-G${i.car}` })));
  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_440px]">
      <section className="card min-w-0 rounded-xl p-3" aria-label="Kesehatan kamera per rangkaian">
        <h2 className="flex items-center gap-1.5 text-[16px] font-bold">
          <Camera size={16} /> Kesehatan kamera per rangkaian
        </h2>
        <p className="text-[13.5px] text-muted">Kamera melekat di rangkaian, bukan di perjalanan. Perbaikan tidak pernah dilakukan saat rangkaian melayani penumpang.</p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[640px] text-[14px]">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-muted">
                <th className="py-1.5 font-semibold">Rangkaian</th>
                <th className="font-semibold">Perjalanan</th>
                <th className="text-right font-semibold">Aktif</th>
                <th className="text-right font-semibold">Keyakinan rendah</th>
                <th className="text-right font-semibold">Terhalang</th>
                <th className="text-right font-semibold">Padam</th>
                <th className="pl-3 font-semibold">Kalibrasi terakhir</th>
              </tr>
            </thead>
            <tbody>
              {f.trains.map((t) => {
                const n = (s: string) => t.cameras.filter((c) => c.state === s).length;
                const active = t.cameras.length - n("off");
                const issue = n("low") + n("blocked") + n("off") > 0;
                return (
                  <tr key={t.id} className={cn("border-b border-line/60", issue && "bg-mid/10")}>
                    <td className="py-1.5 font-mono font-semibold">{t.id}</td>
                    <td>KA {t.tripNo}</td>
                    <td className="tnum text-right font-mono">
                      {active}/{TOTAL_CARS * CAMS_PER_CAR}
                    </td>
                    <td className="tnum text-right font-mono">{n("low") || "–"}</td>
                    <td className="tnum text-right font-mono">{n("blocked") || "–"}</td>
                    <td className={cn("tnum text-right font-mono", n("off") > 0 && "font-bold text-high-ink")}>{n("off") || "–"}</td>
                    <td className="pl-3 text-muted">{ageText(f.clock - t.calibratedAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="flex flex-col gap-2" aria-label="Perintah kerja">
        <h2 className="text-[16px] font-bold">Perintah kerja · simulasi</h2>
        {orders.map((o) => {
          const status = work[o.key] ?? "Baru";
          return (
            <article key={o.key} className={cn("card rounded-xl px-3.5 py-3", o.bad >= 2 && "border-l-4 border-high")}>
              <div className="flex items-center gap-2">
                <b className="font-mono text-[14px]">{o.t.id}</b>
                <span className="text-[14px]">gerbong {o.car}</span>
                <span className="text-[13px] text-muted">· {o.bad} kamera bermasalah</span>
                <span
                  className={cn(
                    "ml-auto rounded-[6px] px-1.5 text-[12px] font-bold",
                    status === "Baru" ? "bg-high text-on-accent" : status === "Dijadwalkan" ? "bg-accent text-on-accent" : "bg-low text-on-accent",
                  )}
                >
                  {status}
                </span>
              </div>
              <p className="mt-1 text-[14px] leading-snug">{repairPriority(o.bad)}</p>
              {o.bad >= 2 && (
                <div className="mt-1 flex items-center gap-2 text-[13px] text-muted">
                  <StatusGlyph level={null} size="xs" /> gerbong ini tidak dipakai untuk saran
                </div>
              )}
              {status !== "Selesai" && (
                <button onClick={() => advanceWork(o.key)} className="mt-2 rounded-[8px] bg-primary px-2.5 py-1.5 text-[13px] font-semibold text-white hover:bg-primary-hover">
                  {status === "Baru" ? "Jadwalkan" : "Tandai selesai"}
                </button>
              )}
            </article>
          );
        })}
        <div className="card rounded-xl p-3">
          <h3 className="text-[14px] font-bold">Kalibrasi ulang otomatis</h3>
          <ul className="mt-1 flex max-h-[160px] flex-col gap-1 overflow-y-auto text-[13px]">
            {f.log
              .filter((l) => l.kind === "calibration")
              .slice(0, 12)
              .map((l, i) => (
                <li key={`${l.at}-${i}`}>
                  <span className="tnum font-mono text-muted">{simClock(l.at)}</span> {l.text}
                </li>
              ))}
            {f.log.every((l) => l.kind !== "calibration") && <li className="text-muted">Belum ada rangkaian yang tiba di stasiun akhir sejak dibuka.</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
