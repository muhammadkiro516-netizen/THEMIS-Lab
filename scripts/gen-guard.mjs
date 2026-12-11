// Pilih ambang pengaman saturasi HANYA dari seed kalibrasi (docs/generalization/raw_calib.json).
//   node scripts/gen-guard.mjs
// Aturan "selubung ≥100%": ambil semua gerbong kalibrasi yang aslinya ≥100% dan terbaca (keyakinan ≥ 0,5),
//   maxDensity   = pembacaan TERENDAH di antara mereka (dibulatkan ke bawah, 0,01)
//   minFreeFloor = lantai bebas zona terpadat TERBESAR di antara mereka (dibulatkan ke atas, 0,01)
// sehingga setiap gerbong ≥100% di seed kalibrasi pasti terkunci. Grid pencarian disimpan sebagai
// analisis pembanding (trade-off), bukan untuk memilih. Seed uji TIDAK dibaca di sini.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": resolve(ROOT, "src") } });
const { evaluate } = await jiti.import(resolve(ROOT, "src/cabin/genEval.ts"));
const { zoneFreeFloor } = await jiti.import(resolve(ROOT, "src/cabin/vision.ts"));

const calib = JSON.parse(readFileSync(resolve(ROOT, "docs/generalization/raw_calib.json"), "utf8")).rows;
if (Math.max(...calib.map((r) => r.seed)) > 999) throw new Error("bukan seed kalibrasi");

const big = calib.filter((r) => r.usable && r.truth >= 100);
const minMeasured = Math.min(...big.map((r) => r.measured)) / 100;
const maxFree = Math.max(...big.map((r) => zoneFreeFloor(r.raw.camCoverage, r.raw.camConfidence)));
const guard = {
  minFreeFloor: Math.ceil(maxFree * 100 + 1e-9) / 100,
  maxDensity: Math.floor(minMeasured * 100 + 1e-9) / 100,
};

const pick = (e) => ({ f1Macro: e.f1Macro, f1: e.f1, locked: e.locked, danger: e.danger, confusion: e.confusion });
const base = evaluate(calib, "sebelum");
const after = evaluate(calib, "sesudah", guard);

// Analisis pembanding: grid ambang, beberapa titik trade-off.
const grid = [];
for (let f = 0; f <= 60; f += 2)
  for (let d = 30; d <= 101; d++) {
    const g = { minFreeFloor: f / 100, maxDensity: d / 100 };
    const e = evaluate(calib, "sesudah", g);
    grid.push({ guard: g, f1Macro: e.f1Macro, total: e.danger.total, ge100: e.danger.ge100AsLega + e.danger.bestGe100 + e.danger.signGe100, locked: e.locked });
  }
const best = (xs, cmp) => [...xs].sort(cmp)[0];
const tradeoff = {
  f1Tertinggi: best(grid, (a, b) => b.f1Macro - a.f1Macro || a.total - b.total),
  f1TidakTurunBahayaTerkecil: best(grid.filter((x) => x.f1Macro >= base.f1Macro), (a, b) => a.ge100 - b.ge100 || a.total - b.total || b.f1Macro - a.f1Macro),
  bahayaNol: best(grid.filter((x) => x.total === 0), (a, b) => b.f1Macro - a.f1Macro),
};

const out = {
  note: "Ambang pengaman saturasi — HANYA seed kalibrasi. Seed uji tidak dipakai.",
  rule: "selubung gerbong ≥100% di seed kalibrasi: maxDensity = pembacaan terendah, minFreeFloor = lantai bebas zona terpadat terbesar",
  calibrationSeeds: [Math.min(...calib.map((r) => r.seed)), Math.max(...calib.map((r) => r.seed))],
  nGe100: big.length,
  minMeasured,
  maxFreeFloor: maxFree,
  guard,
  calib: { sebelum: pick(base), sesudah: pick(after) },
  tradeoff,
};
writeFileSync(resolve(ROOT, "docs/generalization/guard_selection.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ guard, nGe100: big.length, minMeasured, maxFree }));
console.log("kalibrasi sebelum F1", base.f1Macro, "bahaya", base.danger.total, "· sesudah F1", after.f1Macro, "bahaya", after.danger.total, "kunci", after.locked);
console.log("trade-off:", JSON.stringify(tradeoff));
