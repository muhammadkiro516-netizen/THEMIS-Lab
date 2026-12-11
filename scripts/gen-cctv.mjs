// Putaran 6 · bagian 6: preset kamera "Armada CLI-125 · 2 CCTV" vs "Desain THEMIS · 4 fisheye" pada seed uji yang sama.
// Data mentah: raw_test.json (4 fisheye) dan raw_test_cli125_2.json (GEN_CAMS=cli125_2 node scripts/gen-run.mjs).
// Pengaman kamera sama (SAT_GUARD, ambang dari seed kalibrasi 4 fisheye); kurva kalibrasi sama; tidak ada penyetelan ulang.
//   node scripts/gen-cctv.mjs → docs/generalization/cctv2.json (+ Bagian 6 di GENERALIZATION.md lewat gen-report)
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": resolve(ROOT, "src") } });
const { evaluate } = await jiti.import(resolve(ROOT, "src/cabin/genEval.ts"));
const V = await jiti.import(resolve(ROOT, "src/cabin/vision.ts"));
const L = await jiti.import(resolve(ROOT, "src/cabin/layout.ts"));
const read = (f) => JSON.parse(readFileSync(resolve(ROOT, "docs/generalization", f), "utf8"));

/** Lantai berdiri yang terlihat kamera (gerbong kosong, geometri lensa): sel 25 cm yang punya ≥1 piksel lantai. */
function floorVisible(preset) {
  L.setCameraPreset(preset);
  const calib = V.getCalib();
  const seen = new Set();
  for (const c of calib) for (let i = 0; i < c.cell.length; i++) if (c.cell[i] >= 0) seen.add(c.cell[i]);
  let total = 0;
  let vis = 0;
  for (let gz = 0; gz < V.GZ; gz++)
    for (let gx = 0; gx < V.GX; gx++) {
      const x = -L.HALF_L + (gx + 0.5) * V.CELL;
      const z = -L.HALF_W + (gz + 0.5) * V.CELL;
      if (!L.isStandingFloor(x, z)) continue;
      total++;
      if (seen.has(gz * V.GX + gx)) vis++;
    }
  return vis / total;
}

const runs = [
  ["themis4", "raw_test.json"],
  ["cli125_2", "raw_test_cli125_2.json"],
];
const out = { generatedAt: new Date().toISOString(), guard: V.SAT_GUARD, presets: {} };
for (const [id, file] of runs) {
  const rows = read(file).rows;
  const e = evaluate(rows, "sesudah", V.SAT_GUARD);
  const usable = rows.filter((r) => r.usable && r.raw);
  const readable = usable.reduce((a, r) => a + r.raw.camReadable.reduce((x, y) => x + y, 0) / r.raw.camReadable.length, 0) / Math.max(1, usable.length);
  // Lantai bebas yang terlihat (gabungan) pada skenario ≥100%: seberapa banyak lantai masih tampak kosong.
  const ge = rows.filter((r) => r.usable && r.truth >= 100 && r.raw);
  out.presets[id] = {
    label: L.CAM_PRESET_LABEL[id],
    note: L.CAM_PRESET_NOTE[id],
    n: e.n,
    seeds: [Math.min(...rows.map((r) => r.seed)), Math.max(...rows.map((r) => r.seed))],
    maeUsable: e.maeUsable,
    biasGe100: e.biasGe100,
    nGe100: e.nGe100,
    f1Macro: e.f1Macro,
    f1: e.f1,
    danger: e.danger,
    ge100: e.danger.ge100AsLega + e.danger.bestGe100 + e.danger.signGe100,
    unsure: e.unsure,
    locked: e.locked,
    floorVisible: Math.round(floorVisible(id) * 1000) / 10,
    readable: Math.round(readable * 1000) / 10,
    freeVisible: Math.round((usable.reduce((x, r) => x + (1 - r.raw.coverage), 0) / Math.max(1, usable.length)) * 1000) / 10,
    coverageGe100: ge.length ? Math.round((ge.reduce((a, r) => a + r.raw.coverage, 0) / ge.length) * 1000) / 10 : null,
  };
}
L.setCameraPreset("themis4");
// Keterulangan 4 fisheye setelah perubahan model lensa (raw_test_themis4.json = run ulang preset bawaan).
const r0 = read("raw_test.json").rows;
const r1 = read("raw_test_themis4.json").rows;
const m0 = new Map(r0.map((r) => [r.seed, r]));
const dd = r1.map((r) => Math.abs(r.measured - m0.get(r.seed).measured));
const e1 = evaluate(r1, "sesudah", V.SAT_GUARD);
const repro = { within1: dd.filter((x) => x <= 1).length, n: dd.length, maxDiff: Math.max(...dd), mae: e1.maeUsable, total: e1.danger.total };
out.repro4 = repro;
const a = out.presets.themis4;
const b = out.presets.cli125_2;
const d = (v, k = 1) => (v == null ? "–" : Number(v).toFixed(k).replace(".", ","));
const sg = (v) => (v == null ? "–" : `${v > 0 ? "+" : ""}${d(v)}`);
const row = (label, f) => `| ${label} | ${f(a)} | ${f(b)} |`;
out.markdown = `

## Bagian 6 · Preset kamera: Desain THEMIS 4 fisheye vs Armada CLI-125 2 CCTV

Pertanyaan: kalau THEMIS memakai CCTV yang sudah ada di armada (2 kamera di ujung gerbong, sudut lebar ±110°), seberapa
baik hasilnya dibanding desain THEMIS (4 fisheye 180° di plafon, menghadap ke bawah)? Digital twin, bukan kamera nyata.

- **Preset 2 CCTV (simulasi):** kamera di ketinggian ${d(L.CCTV_HEIGHT, 2)} m, 25 cm dari dinding ujung, sumbu optik ${90 - L.CCTV_PITCH_DEG}° di bawah
  horizontal menghadap ke tengah gerbong, lensa sudut lebar 110° (model equidistant). Tiap kamera menghitung separuh gerbong.
  Variasi uji (tinggi, kemiringan, cahaya, pakaian, barang, sebaran) sama persis dengan uji 4 fisheye.
- **Sama untuk kedua preset:** seed uji ${a.seeds[0]}–${a.seeds[1]}, kurva kalibrasi lantai-tertutup → okupansi, pengaman kamera
  (lantai bebas < ${d(V.SAT_GUARD.minFreeFloor, 2)} atau kepadatan ≥ ${d(V.SAT_GUARD.maxDensity, 2)}), 1000 rangkaian acak. Tidak ada penyetelan ulang untuk 2 CCTV,
  jadi ini perbandingan "pasang saja", bukan batas terbaik 2 CCTV.

| Ukuran | ${a.label} | ${b.label} |
| --- | --- | --- |
${row("MAE, semua skenario terbaca (poin)", (p) => d(p.maeUsable))}
${row("Bias di gerbong ≥100% (poin)", (p) => `${sg(p.biasGe100)} (n=${p.nGe100})`)}
${row("F1 makro status", (p) => d(p.f1Macro, 3))}
${row("F1 Lega / Sedang / Padat", (p) => p.f1.map((v) => d(v, 2)).join(" / "))}
${row("Rekomendasi berbahaya (total)", (p) => String(p.danger.total))}
${row("· ke gerbong ≥100%", (p) => String(p.ge100))}
${row("· Lega padahal Padat", (p) => String(p.danger.padatAsLega))}
${row("· PALING LEGA ke Padat", (p) => String(p.danger.bestPadat))}
${row("· saran papan ke Padat", (p) => `${p.danger.signPadat} dari ${p.danger.signTotal}`)}
${row("Lantai berdiri terlihat, gerbong kosong (%)", (p) => d(p.floorVisible))}
${row("Lantai terbaca rata-rata per kamera, skenario uji (%)", (p) => d(p.readable))}
${row("Lantai bebas terlihat, rata-rata skenario terbaca (%)", (p) => d(p.freeVisible))}
${row("Lantai tertutup terukur di gerbong ≥100% (%)", (p) => d(p.coverageGe100))}
${row("Skenario tidak pasti", (p) => `${p.unsure} dari ${p.n}`)}
${row("Gerbong dikunci pengaman", (p) => String(p.locked))}

Data 4 fisheye = raw_test.json yang sama dengan Bagian 2–5. Setelah model lensa dibuat bisa diganti preset, run ulang 4 fisheye
di seed yang sama memberi ${repro.within1} dari ${repro.n} skenario selisih ≤ 1 poin (maks ${d(repro.maxDiff)}), MAE ${d(repro.mae)}, total berbahaya ${repro.total}:
profil keterulangan sama seperti run ulang sebelumnya, jadi preset bawaan tidak berubah.

"Lantai berdiri terlihat" dihitung dari geometri lensa (sel lantai 25 cm yang punya setidaknya satu piksel kamera).
Pada CCTV ujung, sebagian besar lantai terlihat dengan sudut rendah, sehingga satu penumpang menutupi lantai di belakangnya:
lantai yang "tertutup" di gambar lebih luas daripada lantai yang benar-benar diinjak.
`;
writeFileSync(resolve(ROOT, "docs/generalization/cctv2.json"), JSON.stringify(out, null, 1));
writeFileSync(resolve(ROOT, "src/data/genCctv.json"), JSON.stringify({ ...out, markdown: undefined }, null, 1));
console.log(out.markdown);
