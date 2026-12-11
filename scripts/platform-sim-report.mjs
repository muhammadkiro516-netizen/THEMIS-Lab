// Simulasi peron "tanpa vs dengan THEMIS" pada seed 12 + 20 seed lain. Asumsi TIDAK diubah:
// 600 penumpang dalam 3 menit, sebaran σ = 1 di sekitar tangga, 25% memperhatikan layar, maks geser 2 gerbong,
// isi kereta = snapshot × 0,6, 3 pintu per sisi. Snapshot = skenario Jam Sibuk (bawaan layar peron), tangga 3–4.
//   node scripts/platform-sim-report.mjs   → docs/PLATFORM_SIM.md, docs/generalization/platform_sim.json
import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": resolve(ROOT, "src") } });
const { simulatePlatform, ARRIVAL_WINDOW_SEC } = await jiti.import(resolve(ROOT, "src/engine/platformSim.ts"));
const { SCENARIOS } = await jiti.import(resolve(ROOT, "src/engine/scenarios.ts"));
const { APPROACH_SEC } = await jiti.import(resolve(ROOT, "src/engine/journey.ts"));
const { cueFor, signTarget } = await jiti.import(resolve(ROOT, "src/engine/platformCue.ts"));

const SEEDS = [12, ...Array.from({ length: 21 }, (_, i) => i + 1).filter((s) => s !== 12)];
const AGENTS = 600;
const run = ({ scenario = "peak_hour", stairs = "3-4", aware = 0.25, quietFrom } = {}) => {
  const cue = SCENARIOS[scenario].cars;
  const rows = SEEDS.map((seed) =>
    simulatePlatform({ seed, agents: AGENTS, stairs, aware, trainLoad: cue.map((r) => Math.min(1, r) * 0.6), cueLoad: cue, quietFrom }),
  );
  const pick = (f) => {
    const v = rows.map(f);
    return { mean: v.reduce((a, b) => a + b, 0) / v.length, min: Math.min(...v), max: Math.max(...v) };
  };
  return {
    scenario,
    stairs,
    aware,
    worstWithout: pick((r) => r.metricsWithout.worstLoad * 100),
    worstWith: pick((r) => r.metricsWith.worstLoad * 100),
    gapWithout: pick((r) => r.metricsWithout.gap),
    gapWith: pick((r) => r.metricsWith.gap),
    idxWithout: pick((r) => r.metricsWithout.boardIndex),
    idxWith: pick((r) => r.metricsWith.boardIndex),
    moved: pick((r) => r.counts.moved),
    aware_n: pick((r) => r.counts.aware),
    awareInQuiet: pick((r) => r.counts.awareInQuiet),
    identical: rows.filter((r) => JSON.stringify(r.metricsWith) === JSON.stringify(r.metricsWithout)).length,
    seed12: { without: rows[0].metricsWithout, with: rows[0].metricsWith, boardWithout: rows[0].boardWithout, boardWith: rows[0].boardWith, counts: rows[0].counts },
  };
};

const main = run();
const preFix = run({ quietFrom: 1 }); // versi sebelum perbaikan: zona diam diabaikan
const whatIf = [0.1, 0.25, 0.5].map((aware) => run({ aware }));
const diag = [
  run({ stairs: "6-7" }),
  run({ stairs: "ends" }),
  run({ scenario: "imbalanced" }),
];
const cues = SCENARIOS.peak_hour.cars.map((r, i) => cueFor(r, 0.92, { carId: i + 1 }));
const boards = cues.map((c) => ({ car: c.carId, level: c.label, target: signTarget(cues, c.carId) }));

const out = { generatedAt: new Date().toISOString(), seeds: SEEDS, agents: AGENTS, main, preFix, whatIf, diag, boards };
writeFileSync(resolve(ROOT, "docs/generalization/platform_sim.json"), JSON.stringify(out, null, 1));

const d = (v, k = 1) => Number(v).toFixed(k).replace(".", ",");
const mr = (m, k = 1, u = "") => `${d(m.mean, k)}${u} (${d(m.min, k === 0 ? 0 : 0)}–${d(m.max, 0)}${u})`;
const SC = { peak_hour: "Jam Sibuk", imbalanced: "Tidak Merata" };
const ST = { "3-4": "tangga 3–4", "6-7": "tangga 6–7", ends: "tangga di kedua ujung" };
const table = (rows, label) =>
  `| ${label} | Gerbong terpadat tanpa | dengan | Selisih terpadat–terlega tanpa | dengan | Indeks waktu naik tanpa | dengan | Bergeser (org) | Identik persis |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n` +
  rows
    .map(
      ([name, r]) =>
        `| ${name} | ${mr(r.worstWithout, 1, "%")} | ${mr(r.worstWith, 1, "%")} | ${mr(r.gapWithout, 1)} | ${mr(r.gapWith, 1)} | ${mr(r.idxWithout, 1)} | ${mr(r.idxWith, 1)} | ${d(r.moved.mean)} | ${r.identical}/${SEEDS.length} |`,
    )
    .join("\n");
const s12 = main.seed12;
const md = `# Simulasi peron: tanpa vs dengan THEMIS

Data simulasi, bukan pengukuran. Asumsi tidak diubah: ${AGENTS} penumpang tiba dalam ${ARRIVAL_WINDOW_SEC / 60} menit lewat tangga,
sebaran σ = 1 posisi gerbong, yang memperhatikan layar bergeser ke gerbong berstatus lebih lega paling jauh 2 gerbong,
isi kereta = snapshot × 0,6, 3 pintu per sisi. Snapshot = skenario Jam Sibuk (bawaan layar peron), tangga di gerbong 3–4.
Angka di tabel: rata-rata (rentang) dari ${SEEDS.length} seed: 12 dan ${SEEDS.slice(1).join(", ")}. Dibuat oleh \`scripts/platform-sim-report.mjs\`.

## Kenapa angka seed 12 identik persis

Bukan bug hitungan. Di seed 12 boarding per gerbong tanpa THEMIS: ${s12.boardWithout.join(", ")}; dengan THEMIS:
${s12.boardWith.join(", ")}. Ada ${s12.counts.moved} penumpang yang bergeser (dari ${s12.counts.aware} yang memperhatikan), semuanya dari
gerbong 5–6 ke 7–8. Tiga ukuran ringkasan tidak tersentuh:

- **Gerbong terpadat** = gerbong 3 (di depan tangga). Penumpang di gerbong 2–4 tidak punya gerbong yang lebih lega dalam
  jarak 2 gerbong: status Jam Sibuk ${cues.map((c) => c.label[0]).join("")} (P = Padat, S = Sedang), jadi gerbong 1–6 semuanya Padat.
- **Terlega** = gerbong 10, yang tidak didatangi siapa pun (terlalu jauh dari tangga) di kedua kondisi.
- **Indeks waktu naik** = antrean pintu terpanjang, yaitu di gerbong 3 juga.

Papan peron di posisi tangga juga tidak memberi saran: \`signTarget\` untuk posisi 1–6 = ${boards.slice(0, 6).map((b) => b.target ?? "tidak ada").join(", ")}
("Semua gerbong dekat sini padat"). Yang bergeser di simulasi membaca baris status di layar (gerbong 7–10 Sedang), bukan papan.

## Bug yang ditemukan dan diperbaiki: zona diam diabaikan

Aplikasi berhenti memberi saran ${APPROACH_SEC} detik sebelum kereta tiba (zona diam, layar "tetap di posisi"). Simulasi lama
tetap menggeser penumpang yang tiba di ${APPROACH_SEC} detik terakhir itu. Sekarang mereka tidak bergeser. Di seed 12, ${s12.counts.awareInQuiet}
penumpang yang memperhatikan tiba di zona diam. Perbaikan ini membuat simulasi lebih ketat terhadap THEMIS, bukan lebih baik.
Tes baru (\`src/engine/__tests__/platformSim.test.ts\`) membuktikan: bila ada gerbong lebih lega dalam 2 gerbong, yang
memperhatikan pindah ke sana (hanya mereka, maks 2 gerbong, ke status yang lebih lega), yang tiba di zona diam tidak pindah.

## Hasil utama (25% memperhatikan, Jam Sibuk, tangga 3–4)

${table([["Sesudah perbaikan", main], ["Sebelum perbaikan (zona diam diabaikan)", preFix]], "Versi")}

## Bagaimana jika (bukan asumsi utama): porsi yang memperhatikan layar

${table(whatIf.map((r) => [`${Math.round(r.aware * 100)}% memperhatikan`, r]), "Porsi")}

## Diagnostik: posisi tangga dan pola kepadatan (25% memperhatikan)

Bukan pengganti asumsi; hanya untuk melihat kapan layar bisa membantu.

${table(diag.map((r) => [`${SC[r.scenario]}, ${ST[r.stairs]}`, r]), "Kondisi")}

## Kesimpulan apa adanya

Dengan bawaan (Jam Sibuk, tangga 3–4) layar peron **tidak menurunkan** gerbong terpadat, selisih, maupun indeks waktu naik di
${main.identical} dari ${SEEDS.length} seed. Alasannya struktural, bukan bug: gerbong di depan tangga dan semua gerbong dalam 2 gerbong
darinya sama-sama Padat, sehingga tidak ada tempat yang lebih lega untuk dituju dalam batas jalan 2 gerbong. Layar hanya bisa
membantu bila ada gerbong yang lebih lega dekat titik masuk (lihat tabel diagnostik).
`;
writeFileSync(resolve(ROOT, "docs/PLATFORM_SIM.md"), md);
console.log(md);
