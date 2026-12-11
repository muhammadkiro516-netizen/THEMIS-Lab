// Contoh keluaran API kepadatan untuk integrasi aplikasi operator (data simulasi armada, bukan data nyata).
//   node scripts/api-sample.mjs → public/api/occupancy-sample.json + src/data/occupancySample.json
// Dipilih rangkaian yang punya gerbong tidak pasti (keyakinan < 0,5) agar contoh `occupancyPct: null` terlihat.
import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": resolve(ROOT, "src") } });
const { createFleet, stepFleet } = await jiti.import(resolve(ROOT, "src/engine/fleet.ts"));
const { cueFor } = await jiti.import(resolve(ROOT, "src/engine/platformCue.ts"));

let f = createFleet();
for (let i = 0; i < 300; i++) f = stepFleet(f, 1);
const t = f.trains.find((x) => x.conf.some((c) => c < 0.5) && x.j.phase === "RUNNING") ?? f.trains.find((x) => x.j.phase === "RUNNING");
const cars = t.ratios.map((r, i) => {
  const c = cueFor(r, t.conf[i], { carId: i + 1 });
  return {
    car: i + 1,
    status: c.locked ? "TIDAK_PASTI_TIDAK_DISARANKAN" : c.label.replace(" ", "_"),
    occupancyPct: c.percent,
    confidence: Math.round(t.conf[i] * 100) / 100,
    locked: c.locked,
  };
});
const out = {
  _catatan: "Contoh data simulasi THEMIS, bukan data operasional. Tanpa gambar, tanpa data pribadi.",
  trainsetId: t.id,
  tripNumber: t.tripNo,
  timestamp: "2026-12-11T06:35:00+07:00",
  phase: t.j.phase,
  cars,
};
const json = JSON.stringify(out, null, 2) + "\n";
writeFileSync(resolve(ROOT, "public/api/occupancy-sample.json"), json);
writeFileSync(resolve(ROOT, "src/data/occupancySample.json"), json);
console.log(json);
