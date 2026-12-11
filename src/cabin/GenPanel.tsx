import { createPortal } from "react-dom";
import { Download, FlaskConical, X } from "lucide-react";
import { useGen, exportResult } from "@/cabin/useGen";
import { byFactor, genCsv, summarize, worst, VALUE_LABEL, type GenRow } from "@/cabin/generalization";
import { dec } from "@/lib/format";
import { cn } from "@/lib/cn";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function GenButton({ disabled }: { disabled?: boolean }) {
  const setOpen = useGen((s) => s.setOpen);
  const running = useGen((s) => s.running);
  const done = useGen((s) => s.done);
  const total = useGen((s) => s.total);
  return (
    <button
      onClick={() => setOpen(true)}
      disabled={disabled && !running}
      className="btn-cr inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-label font-semibold disabled:opacity-50"
      title="Uji di ratusan skenario acak"
    >
      <FlaskConical size={13} aria-hidden />
      {running ? `Uji ${done}/${total}` : "Uji generalisasi"}
    </button>
  );
}

/** Panel uji generalisasi: jalankan 50/200 skenario dengan pipeline visi yang sama, lalu laporkan apa adanya. */
export function GenPanel() {
  const open = useGen((s) => s.open);
  const setOpen = useGen((s) => s.setOpen);
  const running = useGen((s) => s.running);
  const done = useGen((s) => s.done);
  const total = useGen((s) => s.total);
  const rows = useGen((s) => s.rows);
  const start = useGen((s) => s.start);
  const cancel = useGen((s) => s.cancel);
  const ms = useGen((s) => s.finishedAt - s.startedAt);
  if (!open) return null;
  const finished = !running && rows.length > 0;

  return createPortal(
    <div className="fixed inset-x-0 bottom-0 z-[400] flex max-h-[78dvh] justify-center px-3 pb-3" role="dialog" aria-label="Uji generalisasi">
      <div className="scrollbar-slim w-full max-w-[1100px] overflow-y-auto rounded-[16px] bg-cr-bg/97 p-4 text-white shadow-2xl ring-1 ring-white/10">
        <div className="flex items-start gap-3">
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold">Uji generalisasi</h2>
            <p className="text-[13.5px] leading-snug text-white/70">
              Skenario acak: tata letak, tinggi & kemiringan kamera, cahaya, pakaian, barang bawaan, sebaran, jumlah penumpang. Seed
              uji mulai 10000; kalibrasi tetap memakai seed 0–999 dan tidak diubah oleh hasil ini. Pipeline sama dengan demo.
            </p>
          </div>
          <button onClick={() => setOpen(false)} className="ml-auto rounded-[8px] p-1.5 text-white/70 hover:bg-white/10" aria-label="Tutup">
            <X size={16} />
          </button>
        </div>

        {running ? (
          <div className="mt-3">
            <div className="flex items-center gap-3">
              <span className="num text-[22px]">
                {done}/{total}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full origin-left rounded-full bg-accent transition-transform duration-300" style={{ transform: `scaleX(${done / Math.max(1, total)})` }} />
              </div>
              <button onClick={cancel} className="rounded-[8px] bg-white/10 px-3 py-1.5 text-[13.5px] font-semibold hover:bg-white/20">
                Batal
              </button>
            </div>
            <p className="mt-1 text-[12.5px] text-white/55">Penumpang langsung di posisi akhir (tanpa animasi berjalan) agar cepat.</p>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => start(50)} className="btn-signal rounded-[10px] px-3.5 py-2 text-[14px] font-semibold">
              Jalankan 50 skenario (cepat)
            </button>
            <button onClick={() => start(200)} className="btn-cr rounded-[10px] px-3.5 py-2 text-[14px] font-semibold">
              Jalankan 200 skenario
            </button>
          </div>
        )}

        {rows.length > 0 && <Results rows={rows} finished={finished} seconds={ms / 1000} />}
      </div>
    </div>,
    document.body,
  );
}

function Results({ rows, finished, seconds }: { rows: GenRow[]; finished: boolean; seconds: number }) {
  const s = summarize(rows);
  const f = byFactor(rows);
  const w = worst(rows, 10);
  const pct = (v: number | null) => (v == null ? "–" : `${Math.round(v * 100)}%`);
  const stats: [string, string][] = [
    ["Skenario", `${s.n}`],
    ["Tidak pasti (yakin < 0,5)", `${s.unsure}`],
    ["MAE (angka terpakai)", `${dec(s.mae, 1)} poin`],
    ["MAE semua apa adanya", `${dec(s.maeAll, 1)} poin`],
    ["P90 selisih", `${dec(s.p90, 1)} poin`],
    ["Selisih maks", `${dec(s.max, 1)} poin`],
    ["Selisih ≤ 10 poin", pct(s.within10)],
    ["Penanganan jenuh", s.satN ? `${pct(s.satAcc)} (${s.satN})` : "–"],
    ["Rata-rata keyakinan", dec(s.meanConf, 2)],
    ["Korelasi keyakinan–selisih", s.corrConfErr == null ? "–" : dec(s.corrConfErr, 2)],
  ];
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[15px] font-bold">{finished ? "Hasil" : "Hasil sementara"}</h3>
        <span className="rounded-[6px] bg-white/10 px-1.5 text-[12px] font-semibold text-white/75">data simulasi</span>
        {finished && <span className="text-[12.5px] text-white/55">selesai dalam {dec(seconds, 0)} dtk</span>}
        {finished && (
          <span className="ml-auto flex gap-1.5">
            <button onClick={() => download("generalisasi.json", JSON.stringify(exportResult(rows), null, 2), "application/json")} className="btn-cr inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold">
              <Download size={13} /> JSON
            </button>
            <button onClick={() => download("generalisasi.csv", genCsv(rows), "text/csv")} className="btn-cr inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold">
              <Download size={13} /> CSV
            </button>
          </span>
        )}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-[10px] bg-white/[0.05] px-3 py-2">
            <div className="text-[12.5px] text-white/60">{k}</div>
            <div className="num text-[20px] leading-tight">{v}</div>
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-[12px] leading-snug text-white/55">
        Selisih = hasil kamera − (penumpang ÷ 200 × 100). Skenario dengan keyakinan &lt; 0,5 dilaporkan “TIDAK PASTI” dan tidak
        dipakai untuk saran, jadi dipisah dari MAE utama (tetap ada di “MAE semua”). Skenario jenuh yang dilaporkan jenuh dengan kebenaran ≥ 75% dihitung benar
        dan tidak masuk MAE. “Selisih ≤ 10 poin” hanya untuk kebenaran ≤ 80%. Korelasi positif = keyakinan rendah saat selisih besar
        tidak terjadi; negatif = sistem “tahu” saat salah.
      </p>
      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div>
          <h4 className="text-[14px] font-bold">MAE per faktor · terburuk di atas</h4>
          <table className="mt-1 w-full text-[13px]">
            <tbody>
              {f.slice(0, 14).map((r) => (
                <tr key={r.factor + r.value} className="border-b border-white/[0.06]">
                  <td className="py-1 text-white/70">{r.factor}</td>
                  <td className="py-1">{r.value}</td>
                  <td className="tnum py-1 text-right font-mono text-white/60">n={r.n}</td>
                  <td className={cn("tnum py-1 text-right font-mono font-semibold", r.mae >= 10 && "text-[#F06367]")}>{dec(r.mae, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h4 className="text-[14px] font-bold">10 skenario terburuk</h4>
          <ul className="mt-1 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {w.map((r) => (
              <li key={r.seed} className="flex gap-2 rounded-[8px] bg-white/[0.04] p-1.5">
                {r.thumb && <img src={r.thumb} width={64} height={64} alt={`Fisheye kamera 1, seed ${r.seed}`} className="h-16 w-16 shrink-0 rounded-[6px]" />}
                <div className="min-w-0 text-[12px] leading-snug text-white/75">
                  <div className="text-[13px] font-semibold text-white">
                    seed {r.seed} · selisih {r.err > 0 ? "+" : ""}
                    {dec(r.err, 1)}
                  </div>
                  {r.passengers} org ({dec(r.truth, 1)}%) → {dec(r.measured, 1)}% · yakin {dec(r.confidence, 2)}
                  <br />
                  {VALUE_LABEL[r.layout]}, {VALUE_LABEL[r.light]}, {VALUE_LABEL[r.palette]}, {VALUE_LABEL[r.spread]}, kamera {dec(r.camHeight, 2)} m{" "}
                  {r.tilt > 0 ? "+" : ""}
                  {dec(r.tilt, 1)}°, bawaan {Math.round(r.luggage * 100)}%
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
