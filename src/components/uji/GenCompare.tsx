import { ShieldAlert } from "lucide-react";
import data from "@/data/genCompare.json";
import fusion from "@/data/genFusion.json";
import { dec } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * Uji generalisasi Lab Kamera: sebelum vs sesudah pengaman saturasi.
 * Semua angka dibaca dari src/data/genCompare.json (scripts/gen-compare.mjs) —
 * tidak ada angka yang ditulis tangan di sini.
 */
type Col = (typeof data)["sebelum"];
type Key = "runAwal" | "sebelum" | "sesudah" | "baru" | "fusi";
const COLS: { key: Key; title: string; sub: string }[] = [
  { key: "runAwal", title: "Run awal", sub: "11 Des, logika lama" },
  { key: "sebelum", title: "Sebelum", sub: "run ulang, logika lama" },
  { key: "sesudah", title: "Ambang ketat", sub: `putaran 3 · kepadatan ≥ ${dec(data.guard.maxDensity, 2)}` },
  { key: "baru", title: "Ambang baru", sub: `putaran 4 · kepadatan ≥ ${dec(data.guardBaru.maxDensity, 2)}` },
  { key: "fusi", title: "+ Fusi beban", sub: `simulasi · sensor beban nyata di tahap lapangan · beban ≥ ${fusion.threshold}%` },
];
const COL_DATA: Record<Key, Col> = { ...data, fusi: fusion.denganFull as unknown as Col };

const ge100 = (c: Col) => c.danger.ge100AsLega + c.danger.bestGe100 + c.danger.signGe100;
const pts = (v: number | null) => (v == null ? "–" : `${dec(v, 1)} poin`);
const signed = (v: number | null) => (v == null ? "–" : `${v > 0 ? "+" : ""}${dec(v, 1)} poin`);

interface Metric {
  label: string;
  help?: string;
  value: (c: Col) => string;
  /** angka untuk menandai yang lebih baik; kecil = lebih baik kecuali `higher` */
  num?: (c: Col) => number | null;
  higher?: boolean;
  strong?: boolean;
}

const METRICS: Metric[] = [
  {
    label: "Rekomendasi berbahaya",
    help: "Gerbong yang aslinya Padat (≥70%) diberi status Lega, jadi PALING LEGA, atau jadi tujuan saran papan",
    value: (c) => String(c.danger.total),
    num: (c) => c.danger.total,
    strong: true,
  },
  {
    label: "· ke gerbong ≥100%",
    value: (c) => String(ge100(c)),
    num: ge100,
    strong: true,
  },
  { label: "· status Lega padahal Padat", value: (c) => String(c.danger.padatAsLega), num: (c) => c.danger.padatAsLega },
  { label: "· PALING LEGA jatuh ke gerbong Padat", value: (c) => String(c.danger.bestPadat), num: (c) => c.danger.bestPadat },
  { label: "· saran papan ke gerbong Padat", value: (c) => `${c.danger.signPadat} dari ${c.danger.signTotal}`, num: (c) => c.danger.signPadat },
  { label: "F1 makro status (Lega/Sedang/Padat)", value: (c) => dec(c.f1Macro, 3), num: (c) => c.f1Macro, higher: true },
  { label: "· F1 Lega / Sedang / Padat", value: (c) => c.f1.map((v) => dec(v, 2)).join(" / ") },
  { label: "MAE, semua skenario terbaca", help: "Baris yang sama di ketiga kolom", value: (c) => pts(c.maeUsable), num: (c) => c.maeUsable },
  { label: "MAE cara laporan awal", help: "Jenuh yang benar tidak dinilai, jadi baris yang dinilai berbeda tiap kolom", value: (c) => pts(c.mae) },
  { label: "Bias di gerbong ≥100%", help: "Rata-rata hasil − kebenaran, semua gerbong ≥100% yang terbaca", value: (c) => `${signed(c.biasGe100)} (n=${c.nGe100})`, num: (c) => (c.biasGe100 == null ? null : Math.abs(c.biasGe100)) },
  { label: "Skenario TIDAK PASTI", value: (c) => `${c.unsure} dari ${c.n}` },
  { label: "Gerbong dikunci pengaman", value: (c) => String(c.locked) },
  { label: "Gerbong dikunci fusi beban", value: (c) => String((c as Col & { fused?: number }).fused ?? 0) },
];

const CLASSES = ["Lega", "Sedang", "Padat"];

export function GenCompare() {
  const cols = COLS.map((c) => ({ ...c, d: COL_DATA[c.key] }));
  const before = data.sebelum;
  const after = data.baru;
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6" data-shot="gen-compare">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[24px] font-bold">Uji generalisasi kamera: sebelum vs sesudah pengaman saturasi</h2>
        <span className="rounded-[8px] bg-[#FFF4D6] px-2 py-1 text-[13px] font-bold text-[#7A4B00] ring-1 ring-[#F2C14E]">
          digital twin, bukan kamera nyata
        </span>
      </div>
      <p className="mt-2 max-w-[860px] text-[15px] leading-relaxed text-muted">
        {data.sesudah.n} skenario acak dengan seed uji {data.seeds[0]}–{data.seeds[1]} (sama dengan uji awal). Ambang
        pengaman dipilih hanya dari seed kalibrasi 0–199: gerbong dikunci (di tabel ini dihitung kelas Padat; di aplikasi
        tampil "Tidak pasti · tidak disarankan") dan tidak pernah direkomendasikan
        bila lantai bebas di zona kamera terpadat &lt; {dec(data.guardBaru.minFreeFloor, 2)} atau kepadatan terukur ≥{" "}
        {dec(data.guardBaru.maxDensity, 2)} (ambang baru, sapuan 0,40–0,80 di seed kalibrasi: ambang kepadatan tertinggi
        yang tetap memberi 0 rekomendasi ke gerbong ≥100%; ambang ketat putaran 3 memakai ≥ {dec(data.guard.maxDensity, 2)}).
        Kunci hanya berlaku untuk angka dari pipeline kamera. PALING LEGA dan saran papan diuji pada {data.trains.count} rangkaian acak berisi{" "}
        {data.trains.cars} skenario uji.
      </p>

      <div className="mt-4 overflow-x-auto rounded-[14px] bg-white shadow-card">
        <table className="w-full min-w-[1080px] text-[15px]">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="px-4 py-3 text-[14px] font-semibold text-muted">Ukuran</th>
              {cols.map((c) => (
                <th key={c.key} className={cn("px-4 py-3", c.key === "baru" && "bg-tint", c.key === "fusi" && "bg-[#FFF4D6]")}>
                  <div className="text-[15px] font-bold">{c.title}</div>
                  <div className="text-[12px] font-medium text-muted">{c.sub}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {METRICS.map((m) => {
              const b = m.num?.(before);
              const a = m.num?.(after);
              const better = b != null && a != null && a !== b ? (m.higher ? a > b : a < b) : null;
              return (
                <tr key={m.label} className="border-b border-line/60 align-top">
                  <td className={cn("px-4 py-2", m.label.startsWith("·") ? "pl-7 text-[14px] text-muted" : "font-semibold")}>
                    {m.label.replace(/^· /, "")}
                    {m.help && <div className="text-[12px] font-normal text-muted">{m.help}</div>}
                  </td>
                  {cols.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "tnum whitespace-nowrap px-4 py-2 font-mono text-[14px]",
                        c.key === "baru" && "bg-tint",
                        c.key === "fusi" && "bg-[#FFF4D6]",
                        m.strong && "font-bold",
                        c.key === "baru" && better === true && "text-low-ink",
                        c.key === "baru" && better === false && "text-high-ink",
                      )}
                    >
                      {m.value(c.d)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 rounded-[10px] bg-[#FFF4D6] px-3 py-2 text-[13.5px] leading-snug text-[#5A3A00]">
        <b>Fusi beban (simulasi · sensor beban nyata di tahap lapangan).</b> Asumsi: beban terbaca = kebenaran × (1 + derau normal σ ={" "}
        {dec(fusion.sigma, 2)}), jadi σ = 10% kapasitas pada gerbong penuh. Aturan: beban ≥ {fusion.threshold}% → gerbong dikunci minimal
        Padat dan tidak pernah disarankan. Ambang dipilih hanya di seed kalibrasi (sapuan 75–150%: total bahaya terkecil, yang tertinggi).
        Kasus seed {fusion.case10185.seed} (asli {dec(fusion.case10185.truth, 1)}%, kamera {dec(fusion.case10185.measured, 1)}%): beban
        terbaca {dec(fusion.case10185.load, 1)}%, {fusion.case10185.dengan === 3 ? "tertangkap (dikunci Padat)" : `tidak tertangkap (di bawah ${fusion.threshold}%)`}.
      </p>
      <p className="mt-2 text-[13px] text-muted">
        Hijau = lebih baik dari "Sebelum", merah = lebih buruk. Run ulang memakai seed yang sama: {data.repro.within1} dari{" "}
        {data.repro.n} skenario selisih ≤ 1 poin dari run awal.
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {[
          { t: "Sebelum", d: before },
          { t: "Ambang baru", d: after },
        ].map(({ t, d }) => (
          <div key={t} className="rounded-[14px] bg-white p-4 shadow-card">
            <div className="text-[15px] font-bold">Confusion matrix · {t}</div>
            <div className="text-[12px] text-muted">baris = status asli, kolom = status terdeteksi; TIDAK PASTI terpisah</div>
            <table className="mt-2 w-full text-[14px]">
              <thead>
                <tr className="text-[12px] text-muted">
                  <th className="py-1 text-left">asli \ terdeteksi</th>
                  {CLASSES.map((c) => (
                    <th key={c} className="py-1 text-right">{c}</th>
                  ))}
                  <th className="py-1 text-right">Tidak pasti</th>
                </tr>
              </thead>
              <tbody>
                {d.confusion.map((row, i) => (
                  <tr key={i} className="border-t border-line/60">
                    <td className="py-1 font-semibold">{CLASSES[i]}</td>
                    {row.map((v, j) => (
                      <td key={j} className={cn("tnum py-1 text-right font-mono", i === j && "font-bold", i === 2 && j === 0 && v > 0 && "text-high-ink font-bold")}>
                        {v}
                      </td>
                    ))}
                    <td className="tnum py-1 text-right font-mono text-muted">{d.unsureByTruth[i]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <div className="mt-5 flex gap-3 rounded-[14px] border border-[#F2C14E] bg-[#FFFBEF] p-4 text-[15px] leading-relaxed">
        <ShieldAlert size={20} className="mt-0.5 shrink-0 text-[#7A4B00]" aria-hidden />
        <div>
          <b>Yang perlu diketahui.</b> Pengaman menghapus rekomendasi ke gerbong ≥100% ({ge100(before)} → {ge100(after)}),
          tetapi total rekomendasi berbahaya {after.danger.total < before.danger.total ? "turun" : after.danger.total > before.danger.total ? "naik" : "tidak berubah"}{" "}
          ({before.danger.total} → {after.danger.total}). Yang tersisa berasal dari gerbong Padat yang terbaca Lega
          ({after.danger.padatAsLega} gerbong, muncul berulang di banyak rangkaian acak) — pembacaannya di bawah kedua
          ambang, jadi tidak tertangkap. Status Sedang hampir
          hilang (F1 Sedang {dec(before.f1[1], 2)} → {dec(after.f1[1], 2)}): kamera tidak bisa membedakan gerbong Sedang
          dari gerbong ≥100% yang terbaca rendah, jadi keduanya dikunci. Faktor penyebab gerbong Padat yang lolos (pakaian
          terang, sebaran merata, kamera tinggi, sedikit barang bawaan) dijelaskan di docs/GENERALIZATION.md Bagian 3;
          ambang tidak disetel ulang di seed uji.
        </div>
      </div>
    </main>
  );
}
