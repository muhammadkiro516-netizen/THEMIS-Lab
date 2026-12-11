// Sebelum vs sesudah pengaman saturasi pada seed UJI yang sama (10000–10199).
//   node scripts/gen-compare.mjs
// Ambang diambil dari src/cabin/vision.ts (SAT_GUARD, dipilih dari seed kalibrasi). Tidak ada penyetelan di sini.
// Hasil: docs/generalization/compare.json dan src/data/genCompare.json (dipakai /#/uji).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": resolve(ROOT, "src") } });
const { evaluate, TRAIN_COUNT, TRAIN_SEED } = await jiti.import(resolve(ROOT, "src/cabin/genEval.ts"));
const { SAT_GUARD } = await jiti.import(resolve(ROOT, "src/cabin/vision.ts"));
const read = (f) => JSON.parse(readFileSync(resolve(ROOT, "docs/generalization", f), "utf8"));

const first = read("result.json"); // run awal 11 Des — angka "sebelum" yang dilaporkan pertama kali
const test = read("raw_test.json"); // run ulang seed yang sama, dengan data mentah
const seeds = (rows) => [Math.min(...rows.map((r) => r.seed)), Math.max(...rows.map((r) => r.seed))];
if (seeds(first.rows).join() !== seeds(test.rows).join()) throw new Error("seed uji berbeda");

// Keterulangan run ulang terhadap run awal
const m = new Map(first.rows.map((r) => [r.seed, r]));
const d = test.rows.map((r) => Math.abs(r.measured - m.get(r.seed).measured));
const repro = {
  within1: d.filter((x) => x <= 1).length,
  n: d.length,
  maxDiff: Math.round(Math.max(...d) * 10) / 10,
};

const slim = (e) => ({
  n: e.n,
  unsure: e.unsure,
  unsureByTruth: e.unsureByTruth,
  confusion: e.confusion,
  f1: e.f1,
  f1Macro: e.f1Macro,
  mae: e.mae,
  maeAll: e.maeAll,
  maeUsable: e.maeUsable,
  biasGe100: e.biasGe100,
  nGe100: e.nGe100,
  ge100NotPadat: e.ge100NotPadat,
  locked: e.locked,
  danger: e.danger,
});
const out = {
  note: "Digital twin, bukan kamera nyata. Seed uji 10000–10199 sama dengan uji awal. Ambang dari seed kalibrasi 0–199.",
  generatedAt: new Date().toISOString(),
  seeds: seeds(test.rows),
  guard: SAT_GUARD,
  trains: { count: TRAIN_COUNT, seed: TRAIN_SEED, cars: 10 },
  repro,
  runAwal: slim(evaluate(first.rows, "sebelum")),
  sebelum: slim(evaluate(test.rows, "sebelum")),
  sesudah: slim(evaluate(test.rows, "sesudah", SAT_GUARD)),
};
writeFileSync(resolve(ROOT, "docs/generalization/compare.json"), JSON.stringify(out, null, 1));
mkdirSync(resolve(ROOT, "src/data"), { recursive: true });
writeFileSync(resolve(ROOT, "src/data/genCompare.json"), JSON.stringify(out, null, 1));
for (const k of ["runAwal", "sebelum", "sesudah"]) {
  const e = out[k];
  console.log(k.padEnd(8), "MAE", e.mae, "MAEsemua", e.maeAll, "MAEterbaca", e.maeUsable, "bias≥100", e.biasGe100, "F1", e.f1Macro, JSON.stringify(e.f1), "unsure", e.unsure, "kunci", e.locked, "bahaya", JSON.stringify(e.danger), "cm", JSON.stringify(e.confusion));
}
console.log("repro", JSON.stringify(repro));
