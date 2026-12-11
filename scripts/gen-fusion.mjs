// Putaran 6 · bagian 5: fusi sensor beban (SIMULASI, sensor belum diuji nyata).
// 1) Sapu ambang beban 75–150% (langkah 1) HANYA di seed kalibrasi 0–199, di atas pengaman kamera SAT_GUARD.
//    Kriteria: total rekomendasi berbahaya terkecil; bila sama, ambang TERTINGGI (paling sedikit mengunci).
//    Syarat tambahan: tetap 0 rekomendasi ke gerbong ≥100%.
// 2) Jalankan SEKALI di seed uji 10000–10199: tanpa fusi (SAT_GUARD) vs dengan fusi.
//   node scripts/gen-fusion.mjs → docs/generalization/fusion.json, src/data/genFusion.json
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": resolve(ROOT, "src") } });
const { evaluate, evalCar, TRAIN_COUNT } = await jiti.import(resolve(ROOT, "src/cabin/genEval.ts"));
const { SAT_GUARD } = await jiti.import(resolve(ROOT, "src/cabin/vision.ts"));
const { loadReading } = await jiti.import(resolve(ROOT, "src/cabin/fusion.ts"));
const C = await jiti.import(resolve(ROOT, "src/lib/constants.ts"));
const read = (f) => JSON.parse(readFileSync(resolve(ROOT, "docs/generalization", f), "utf8"));

const calib = read("raw_calib.json").rows;
if (Math.max(...calib.map((r) => r.seed)) > 999) throw new Error("bukan seed kalibrasi");
const ge100 = (e) => e.danger.ge100AsLega + e.danger.bestGe100 + e.danger.signGe100;
const brief = (e) => ({
  ge100: ge100(e),
  padatAsLega: e.danger.padatAsLega,
  bestPadat: e.danger.bestPadat,
  signPadat: e.danger.signPadat,
  signTotal: e.danger.signTotal,
  total: e.danger.total,
  f1Macro: e.f1Macro,
  f1: e.f1,
  mae: e.maeUsable,
  biasGe100: e.biasGe100,
  locked: e.locked,
  fused: e.fused,
  unsure: e.unsure,
  confusion: e.confusion,
});

const calibBase = brief(evaluate(calib, "sesudah", SAT_GUARD));
const sweep = [];
for (let t = 75; t <= 150; t++) sweep.push({ threshold: t, ...brief(evaluate(calib, "sesudah", SAT_GUARD, TRAIN_COUNT, t)) });
const ok = sweep.filter((r) => r.ge100 === 0);
const minTotal = Math.min(...ok.map((r) => r.total));
const chosen = ok.filter((r) => r.total === minTotal).at(-1);
if (chosen.threshold !== C.FUSION_THRESHOLD) throw new Error(`FUSION_THRESHOLD (${C.FUSION_THRESHOLD}) ≠ pilihan kalibrasi (${chosen.threshold})`);

const test = read("raw_test.json").rows;
const tanpa = brief(evaluate(test, "sesudah", SAT_GUARD));
const dengan = brief(evaluate(test, "sesudah", SAT_GUARD, TRAIN_COUNT, chosen.threshold));
// Bentuk lengkap seperti kolom di genCompare.json (dipakai tabel /#/uji).
const full = (e) => ({ n: e.n, unsure: e.unsure, unsureByTruth: e.unsureByTruth, confusion: e.confusion, f1: e.f1, f1Macro: e.f1Macro, mae: e.mae, maeAll: e.maeAll, maeUsable: e.maeUsable, biasGe100: e.biasGe100, nGe100: e.nGe100, ge100NotPadat: e.ge100NotPadat, locked: e.locked, fused: e.fused, danger: e.danger });
const denganFull = full(evaluate(test, "sesudah", SAT_GUARD, TRAIN_COUNT, chosen.threshold));
const r = test.find((x) => x.seed === 10185);
const caseRow = {
  seed: r.seed,
  truth: r.truth,
  measured: r.measured,
  load: Math.round(loadReading(r.seed, r.truth) * 10) / 10,
  tanpa: evalCar(r, "sesudah", SAT_GUARD).level,
  dengan: evalCar(r, "sesudah", SAT_GUARD, chosen.threshold).level,
};
const out = {
  note: "SIMULASI · sensor beban belum diuji nyata. Beban = kebenaran × (1 + ε), ε ~ normal(0; 0,10). Ambang dari seed kalibrasi 0–199, di atas pengaman kamera SAT_GUARD.",
  generatedAt: new Date().toISOString(),
  sigma: C.FUSION_SIGMA,
  threshold: chosen.threshold,
  calibBase,
  sweep,
  tanpa,
  dengan,
  case10185: caseRow,
  denganFull,
};
writeFileSync(resolve(ROOT, "docs/generalization/fusion.json"), JSON.stringify(out, null, 1));
writeFileSync(resolve(ROOT, "src/data/genFusion.json"), JSON.stringify({ ...out, sweep: undefined }, null, 1));
for (const s of sweep.filter((x) => x.threshold % 5 === 0 || x === chosen)) console.log(s.threshold, "ge100", s.ge100, "total", s.total, "F1", s.f1Macro, "fused", s.fused);
console.log("kalibrasi tanpa fusi", JSON.stringify(calibBase));
console.log("dipilih", chosen.threshold);
console.log("UJI tanpa", JSON.stringify(tanpa));
console.log("UJI dengan", JSON.stringify(dengan));
console.log("kasus", JSON.stringify(caseRow));
