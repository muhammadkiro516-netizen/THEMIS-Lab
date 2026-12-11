// Putaran 4: sapu ambang kepadatan kunci 0,40–0,80 (langkah 0,01) HANYA di seed kalibrasi
// (docs/generalization/raw_calib.json). Untuk tiap ambang kepadatan d dicari ambang lantai bebas
// terendah f (0,00–0,60) yang memberi 0 rekomendasi ke gerbong ≥100% (status Lega, PALING LEGA,
// atau tujuan saran papan). Dipilih d TERTINGGI yang masih memberi 0. Seed uji TIDAK dibaca.
//   node scripts/gen-sweep.mjs
// Hasil: docs/generalization/sweep_density.json. Skrip gagal bila konstanta aplikasi
// (LOCK_FREE_FLOOR, LOCK_DENSITY di src/lib/constants.ts) berbeda dari pilihan sapuan.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": resolve(ROOT, "src") } });
const { evaluate } = await jiti.import(resolve(ROOT, "src/cabin/genEval.ts"));
const C = await jiti.import(resolve(ROOT, "src/lib/constants.ts"));

const calib = JSON.parse(readFileSync(resolve(ROOT, "docs/generalization/raw_calib.json"), "utf8")).rows;
if (Math.max(...calib.map((r) => r.seed)) > 999) throw new Error("bukan seed kalibrasi");

const ge100 = (e) => e.danger.ge100AsLega + e.danger.bestGe100 + e.danger.signGe100;
const pick = (g, e) => ({
  guard: g,
  ge100: ge100(e),
  bestPadat: e.danger.bestPadat,
  signPadat: e.danger.signPadat,
  total: e.danger.total,
  f1Macro: e.f1Macro,
  f1Sedang: e.f1[1],
  locked: e.locked,
});

const rows = [];
for (let d = 40; d <= 80; d++) {
  const maxDensity = d / 100;
  let found = null;
  for (let f = 0; f <= 60; f++) {
    const g = { minFreeFloor: f / 100, maxDensity };
    const e = evaluate(calib, "sesudah", g);
    if (ge100(e) === 0) {
      found = pick(g, e);
      break;
    }
  }
  const only = { minFreeFloor: 0, maxDensity };
  rows.push({ maxDensity, withFloor: found, densityOnly: pick(only, evaluate(calib, "sesudah", only)) });
}
const ok = rows.filter((r) => r.withFloor);
const chosen = ok[ok.length - 1].withFloor;
const out = {
  note: "Sapuan hanya di seed kalibrasi 0–199. Kriteria: 0 rekomendasi ke gerbong ≥100%; dipilih ambang kepadatan tertinggi.",
  generatedAt: new Date().toISOString(),
  calibrationSeeds: [Math.min(...calib.map((r) => r.seed)), Math.max(...calib.map((r) => r.seed))],
  range: [0.4, 0.8, 0.01],
  chosen,
  rows,
};
writeFileSync(resolve(ROOT, "docs/generalization/sweep_density.json"), JSON.stringify(out, null, 1));
for (const r of rows)
  console.log(
    r.maxDensity.toFixed(2),
    r.withFloor ? `lantai<${r.withFloor.guard.minFreeFloor.toFixed(2)} ge100=${r.withFloor.ge100} total=${r.withFloor.total} F1=${r.withFloor.f1Macro.toFixed(3)} kunci=${r.withFloor.locked}` : "tidak ada",
    `| tanpa lantai: ge100=${r.densityOnly.ge100} total=${r.densityOnly.total} F1=${r.densityOnly.f1Macro.toFixed(3)}`,
  );
console.log("DIPILIH", JSON.stringify(chosen.guard));
if (chosen.guard.minFreeFloor !== C.LOCK_FREE_FLOOR || chosen.guard.maxDensity !== C.LOCK_DENSITY)
  throw new Error(`konstanta aplikasi (${C.LOCK_FREE_FLOOR}, ${C.LOCK_DENSITY}) ≠ pilihan sapuan`);
