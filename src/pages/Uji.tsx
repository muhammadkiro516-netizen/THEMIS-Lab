import { GlBoundary, NoGl } from "@/components/ui/GlBoundary";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ClipboardCopy, Download, Play } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { useViewPrefs } from "@/store/useViewPrefs";
import { TrainDiagram2D } from "@/components/view/TrainDiagram2D";
import { seeded, markReady } from "@/lib/shot";
import { dec } from "@/lib/format";
import { cn } from "@/lib/cn";
import { GenCompare } from "@/components/uji/GenCompare";
import { SiteNav } from "@/components/layout/SiteNav";

const Scene = lazy(() => import("@/three/Scene").then((m) => ({ default: m.Scene })));

/**
 * Uji 2D lawan 3D: "Klik gerbong yang paling lega."
 * 2 soal latihan (tidak dicatat) + 20 soal (10 2D, 10 3D, urutan acak per sesi).
 * Hasil hanya dari klik nyata — tidak ada data contoh.
 */
type Mode = "2D" | "3D";
interface Question {
  mode: Mode;
  ratios: number[];
  answer: number; // carId terlega
}
export interface UjiRow {
  sesi: string;
  inisial: string;
  urutan: number;
  mode: Mode;
  soal: string;
  jawaban: number;
  benar: boolean;
  waktu_ms: number;
  timestamp: string;
}
interface Session {
  sesi: string;
  inisial: string;
  rows: UjiRow[];
}

const KEY = "themis-uji";
const N_PER_MODE = 10;

/** Kondisi kereta acak: satu gerbong terlega unik, selisih ≥ 8 poin dari gerbong kedua. */
export function makeQuestion(rnd: () => number, mode: Mode): Question {
  const ratios = Array.from({ length: 10 }, () => Math.round((0.3 + rnd() * 0.65) * 100) / 100);
  const answer = 1 + Math.floor(rnd() * 10);
  const others = ratios.filter((_, i) => i !== answer - 1);
  const gap = 0.08 + rnd() * 0.14;
  ratios[answer - 1] = Math.max(0.05, Math.round((Math.min(...others) - gap) * 100) / 100);
  return { mode, ratios, answer };
}

export function makeSession(seed: number): { practice: Question[]; test: Question[] } {
  const rnd = seeded(seed);
  const practice = [makeQuestion(rnd, "2D"), makeQuestion(rnd, "3D")];
  const test: Question[] = [];
  for (let i = 0; i < N_PER_MODE; i++) test.push(makeQuestion(rnd, "2D"), makeQuestion(rnd, "3D"));
  for (let i = test.length - 1; i > 0; i--) {
    const k = Math.floor(rnd() * (i + 1));
    [test[i], test[k]] = [test[k], test[i]];
  }
  return { practice, test };
}

function loadSessions(): Session[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function saveSession(s: Session) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...loadSessions(), s]));
  } catch {
    /* penyimpanan penuh / diblokir */
  }
}

const HEAD = "sesi,inisial,urutan,mode,soal,jawaban,benar,waktu_ms,timestamp";
export function toCsv(rows: UjiRow[]): string {
  const esc = (v: string | number | boolean) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [HEAD, ...rows.map((r) => [r.sesi, r.inisial, r.urutan, r.mode, r.soal, r.jawaban, r.benar ? 1 : 0, r.waktu_ms, r.timestamp].map(esc).join(","))].join("\n");
}
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function Uji() {
  const [stage, setStage] = useState<"intro" | "practice" | "test" | "done">("intro");
  // Bagian halaman: uji 2D/3D (bawaan) atau hasil uji generalisasi kamera (#/uji?bagian=generalisasi).
  const [bagian, setBagian] = useState<"uji" | "gen">(() =>
    window.location.hash.includes("bagian=generalisasi") ? "gen" : "uji",
  );
  const [inisial, setInisial] = useState("");
  const [sesi] = useState(() => `S${Date.now().toString(36).toUpperCase()}`);
  const plan = useMemo(() => makeSession([...sesi].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0), [sesi]);
  const [qi, setQi] = useState(0);
  const [rows, setRows] = useState<UjiRow[]>([]);
  const stored = useMemo(() => loadSessions(), [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const vp = useViewPrefs.getState();
    vp.setTestMode(true);
    // Bingkai seluruh 10 gerbong, kamera tetap selama uji.
    useThemisStore.getState().focusCamera({ kind: "pair", from: 1, to: 10 });
    markReady(true);
    return () => {
      useViewPrefs.getState().setTestMode(false);
      useThemisStore.getState().setScenario(useThemisStore.getState().scenario);
      markReady(false);
    };
  }, []);

  const questions = stage === "practice" ? plan.practice : plan.test;
  const q = stage === "practice" || stage === "test" ? questions[qi] : null;

  const onAnswer = useCallback(
    (carId: number, ms: number) => {
      if (!q) return;
      if (stage === "test") {
        const row: UjiRow = {
          sesi,
          inisial: inisial.trim().slice(0, 6),
          urutan: qi + 1,
          mode: q.mode,
          soal: q.ratios.map((r) => Math.round(r * 100)).join("|"),
          jawaban: carId,
          benar: carId === q.answer,
          waktu_ms: Math.round(ms),
          timestamp: new Date().toISOString(),
        };
        const next = [...rows, row];
        setRows(next);
        if (qi + 1 >= questions.length) {
          saveSession({ sesi, inisial: row.inisial, rows: next });
          setStage("done");
          return;
        }
      } else if (qi + 1 >= questions.length) {
        setQi(0);
        setStage("test");
        return;
      }
      setQi(qi + 1);
    },
    [q, stage, sesi, inisial, qi, rows, questions.length],
  );

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <div className="p-2.5 pb-0">
        <SiteNav active="none" mode="bar" />
      </div>
      <header className="flex items-center gap-2 border-b border-line bg-white px-4 py-2.5">
        <a href="#/dashboard" className="inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-2 text-[14px] font-semibold hover:bg-tint">
          <ArrowLeft size={15} /> Dasbor
        </a>
        <h1 className="text-[18px] font-bold">Uji</h1>
        {stage === "intro" && (
          <div className="flex gap-1 rounded-[12px] bg-tint p-1" role="tablist" aria-label="Bagian uji">
            {(
              [
                ["uji", "2D lawan 3D"],
                ["gen", "Generalisasi kamera"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={bagian === k}
                onClick={() => {
                  setBagian(k);
                  window.history.replaceState(null, "", k === "gen" ? "#/uji?bagian=generalisasi" : "#/uji");
                }}
                className={cn(
                  "rounded-[9px] px-3 py-1.5 text-[14px] font-semibold transition-colors",
                  bagian === k ? "bg-primary text-white" : "text-muted hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {q && (
          <span className="ml-auto text-[15px] font-semibold">
            {stage === "practice" ? `Latihan ${qi + 1} dari 2` : `Soal ${qi + 1} dari ${questions.length}`} · tampilan {q.mode}
          </span>
        )}
      </header>

      {stage === "intro" && bagian === "gen" && <GenCompare />}

      {stage === "intro" && bagian === "uji" && (
        <main className="mx-auto flex max-w-[640px] flex-1 flex-col justify-center gap-4 px-4 py-10">
          <h2 className="text-[28px] font-bold leading-tight">Mana yang lebih cepat dibaca petugas: 2D atau 3D?</h2>
          <p className="text-[16px] leading-relaxed text-muted">
            Anda akan melihat 22 kondisi kereta. Tugasnya selalu sama: klik gerbong yang paling lega, secepat dan setepat
            mungkin. Dua soal pertama latihan dan tidak dicatat.
          </p>
          <label className="flex flex-col gap-1 text-[14px] font-semibold">
            Inisial (opsional, maks 6 huruf, tanpa nama lengkap)
            <input
              value={inisial}
              onChange={(e) => setInisial(e.target.value.replace(/[^A-Za-z]/g, "").slice(0, 6).toUpperCase())}
              className="w-[180px] rounded-[10px] border border-line bg-white px-3 py-2 text-[16px] font-mono"
              placeholder="mis. RA"
            />
          </label>
          <button onClick={() => setStage("practice")} className="inline-flex w-fit items-center gap-2 rounded-[12px] bg-primary px-5 py-3 text-[16px] font-bold text-white hover:bg-primary-hover">
            <Play size={16} /> Mulai
          </button>
          {stored.length > 0 && (
            <div className="rounded-[12px] bg-white p-3 text-[14px] shadow-card">
              {stored.length} sesi tersimpan di perangkat ini.{" "}
              <button
                className="font-semibold text-primary underline"
                onClick={() => download("themis-uji-semua-sesi.csv", toCsv(stored.flatMap((s) => s.rows)))}
              >
                Gabungkan semua sesi di perangkat ini & unduh CSV
              </button>
            </div>
          )}
        </main>
      )}

      {q && <Trial key={`${stage}-${qi}`} q={q} onAnswer={onAnswer} />}
      {q && <Viewer mode={q.mode} />}

      {stage === "done" && <Summary rows={rows} stored={stored} />}
    </div>
  );
}

/** Satu soal: siapkan tampilan, catat waktu dari render pertama sampai klik. */
function Trial({ q, onAnswer }: { q: Question; onAnswer: (carId: number, ms: number) => void }) {
  const t0 = useRef<number | null>(null);
  const answered = useRef(false);

  useEffect(() => {
    useThemisStore.getState().loadRatios(q.ratios);
    // siap = dua frame setelah data dimuat (2D: DOM sudah dilukis; 3D: R3F sudah merender frame dengan data baru)
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => {
        t0.current = performance.now();
      });
    });
    const unsub = useThemisStore.subscribe((s, prev) => {
      if (answered.current || s.selectedCarId == null || s.selectedCarId === prev.selectedCarId) return;
      if (t0.current == null) return;
      answered.current = true;
      const ms = performance.now() - t0.current;
      const id = s.selectedCarId;
      useThemisStore.getState().selectCar(null);
      onAnswer(id, ms);
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      unsub();
    };
  }, [q, onAnswer]);

  return null;
}

/** Tampilan tetap terpasang selama uji (kanvas 3D tidak dibuat ulang tiap soal). */
function Viewer({ mode }: { mode: Mode }) {
  return (
    <main className="flex flex-1 flex-col px-4 pb-4 pt-3">
      <p className="mb-2 text-center text-[20px] font-bold">Klik gerbong yang paling lega.</p>
      <div className="relative min-h-[420px] flex-1 overflow-hidden rounded-[16px] bg-white shadow-card">
        <div className={cn("absolute inset-0", mode === "3D" ? "visible" : "invisible")}>
          <Suspense fallback={<div className="grid h-full place-items-center text-muted">Memuat 3D…</div>}>
            <GlBoundary fallback={<NoGl />}>
              <Scene />
            </GlBoundary>
          </Suspense>
        </div>
        {mode === "2D" && (
          <div className="absolute inset-0 bg-canvas">
            <TrainDiagram2D test />
          </div>
        )}
      </div>
    </main>
  );
}

function Summary({ rows, stored }: { rows: UjiRow[]; stored: Session[] }) {
  const [copied, setCopied] = useState(false);
  const by = (m: Mode) => rows.filter((r) => r.mode === m);
  const stat = (m: Mode) => {
    const rs = by(m);
    const med = median(rs.map((r) => r.waktu_ms));
    const acc = rs.length ? rs.filter((r) => r.benar).length / rs.length : null;
    return { n: rs.length, med, acc };
  };
  const s2 = stat("2D");
  const s3 = stat("3D");
  const fmtMs = (v: number | null) => (v == null ? "–" : `${dec(v / 1000, 2)} dtk`);
  const fmtAcc = (v: number | null) => (v == null ? "–" : `${Math.round(v * 100)}%`);
  const text =
    `Uji 2D vs 3D (sesi ${rows[0]?.sesi ?? "-"}, ${rows.length} soal): ` +
    `median 2D ${fmtMs(s2.med)}, 3D ${fmtMs(s3.med)}; ketepatan 2D ${fmtAcc(s2.acc)}, 3D ${fmtAcc(s3.acc)}.`;
  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4 py-6">
      <h2 className="text-[24px] font-bold">Hasil sesi ini</h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {[
          { m: "2D", s: s2 },
          { m: "3D", s: s3 },
        ].map(({ m, s }) => (
          <div key={m} className="rounded-[14px] bg-white p-4 shadow-card">
            <div className="text-[15px] font-semibold text-muted">Tampilan {m} · {s.n} soal</div>
            <div className="num mt-1 text-[34px] leading-none">{fmtMs(s.med)}</div>
            <div className="text-[14px] text-muted">median waktu</div>
            <div className="num mt-2 text-[24px]">{fmtAcc(s.acc)}</div>
            <div className="text-[14px] text-muted">ketepatan</div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => download(`themis-uji-${rows[0]?.sesi ?? "sesi"}.csv`, toCsv(rows))} className="inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-3.5 py-2 text-[14px] font-semibold text-white">
          <Download size={15} /> Unduh CSV
        </button>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false));
          }}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-white px-3.5 py-2 text-[14px] font-semibold"
        >
          <ClipboardCopy size={15} /> {copied ? "Tersalin" : "Salin ringkasan"}
        </button>
        {stored.length > 0 && (
          <button onClick={() => download("themis-uji-semua-sesi.csv", toCsv(stored.flatMap((s) => s.rows)))} className="rounded-[10px] border border-line bg-white px-3.5 py-2 text-[14px] font-semibold">
            Gabungkan semua sesi di perangkat ini & unduh CSV ({stored.length} sesi)
          </button>
        )}
      </div>
      <table className="mt-4 w-full rounded-[12px] bg-white text-[14px] shadow-card">
        <thead>
          <tr className="border-b border-line text-left text-[13px] text-muted">
            <th className="px-3 py-2">#</th>
            <th>Mode</th>
            <th>Gerbong terlega</th>
            <th>Jawaban</th>
            <th>Benar</th>
            <th className="pr-3 text-right">Waktu</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const ratios = r.soal.split("|").map(Number);
            const best = ratios.indexOf(Math.min(...ratios)) + 1;
            return (
              <tr key={r.urutan} className="border-b border-line/60">
                <td className="px-3 py-1.5 font-mono">{r.urutan}</td>
                <td>{r.mode}</td>
                <td>G{best}</td>
                <td>G{r.jawaban}</td>
                <td className={r.benar ? "text-low-ink" : "font-bold text-high-ink"}>{r.benar ? "ya" : "tidak"}</td>
                <td className="tnum pr-3 text-right font-mono">{dec(r.waktu_ms / 1000, 2)} dtk</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </main>
  );
}
