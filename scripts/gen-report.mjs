// Tulis docs/GENERALIZATION.md dari docs/generalization/result.json (semua angka dihitung di sini).
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const r = JSON.parse(readFileSync(resolve(ROOT, "docs/generalization/result.json"), "utf8"));
const s = r.summary;
const rows = r.rows;
const d = (v, k = 1) => (v == null ? "–" : Number(v).toFixed(k).replace(".", ","));
const pct = (v) => (v == null ? "–" : `${Math.round(v * 100)}%`);
const VAL = { day: "siang", night: "malam", glare: "silau", terang: "terang semua", gelap: "gelap semua", beragam: "beragam" };

const scored = rows.filter((x) => x.usable && !x.satOk);
const band = (lo, hi) => {
  const g = scored.filter((x) => x.truth >= lo && x.truth < hi);
  const bias = g.length ? g.reduce((a, x) => a + x.err, 0) / g.length : null;
  const mae = g.length ? g.reduce((a, x) => a + x.abs, 0) / g.length : null;
  return { n: g.length, bias, mae };
};
const bands = [
  ["0–39%", band(0, 40)],
  ["40–69%", band(40, 70)],
  ["70–99%", band(70, 100)],
  ["≥ 100%", band(100, 1000)],
];
const unsure = rows.filter((x) => !x.usable);
const unsureBy = {};
for (const x of unsure) {
  const k = `${VAL[x.light]} + ${VAL[x.palette]}`;
  unsureBy[k] = (unsureBy[k] ?? 0) + 1;
}
const glare = rows.filter((x) => x.light === "glare");
const glareUnsure = glare.filter((x) => !x.usable).length;
const truth75 = rows.filter((x) => x.truth >= 75 && x.usable);
const reportedSat = rows.filter((x) => x.saturated && x.usable).length;
const worstF = r.byFactor[0];
const light = r.byFactor.filter((f) => f.factor === "Palet pakaian");
const lightTerang = light.find((f) => f.value === "terang semua");
const lightGelap = light.find((f) => f.value === "gelap semua");
const geo = r.byFactor.filter((f) => f.factor === "Kemiringan kamera" || f.factor === "Tinggi kamera");
const geoMax = Math.max(...geo.map((f) => f.mae));
const geoMin = Math.min(...geo.map((f) => f.mae));

const md = `# Uji generalisasi Lab Kamera

Dibuat otomatis oleh \`scripts/gen-report.mjs\` dari \`docs/generalization/result.json\` (${r.generatedAt}).
Data simulasi: kabin, penumpang, dan kamera adalah simulasi 3D di browser. Pipeline visi yang diuji sama dengan
yang dipakai demo (tangkap fisheye → luruskan → segmentasi lantai → fusi 4 kamera → kalibrasi).

- Seed uji: ${Math.min(...rows.map((x) => x.seed))}–${Math.max(...rows.map((x) => x.seed))}. Seed kalibrasi 0–999 tidak disentuh;
  kalibrasi **tidak** diubah berdasarkan hasil ini.
- Kebenaran = jumlah penumpang ÷ 200 × 100. Selisih = hasil kamera − kebenaran (poin persen).
- Skenario dengan keyakinan < 0,5 dilaporkan sistem sebagai **TIDAK PASTI** dan tidak dipakai untuk saran; mereka
  dihitung terpisah. Skenario jenuh yang dilaporkan jenuh dengan kebenaran ≥ 75% dihitung benar.

## Ringkasan (${s.n} skenario)

| Ukuran | Nilai |
| --- | --- |
| Skenario dinilai dengan selisih | ${s.scored} |
| Dilaporkan TIDAK PASTI (keyakinan < 0,5) | ${s.unsure} |
| MAE (angka yang dipakai) | ${d(s.mae)} poin |
| MAE semua skenario apa adanya | ${d(s.maeAll)} poin |
| P90 selisih absolut | ${d(s.p90)} poin |
| Selisih maksimum | ${d(s.max)} poin |
| Selisih ≤ 10 poin (kebenaran ≤ 80%) | ${pct(s.within10)} |
| Penanganan jenuh benar | ${pct(s.satAcc)} dari ${s.satN} skenario |
| Rata-rata keyakinan | ${d(s.meanConf, 2)} |
| Korelasi keyakinan vs selisih absolut | ${d(s.corrConfErr, 2)} |

## Selisih menurut tingkat kepadatan

| Kebenaran | n | Rata-rata selisih (bias) | MAE |
| --- | --- | --- | --- |
${bands.map(([k, b]) => `| ${k} | ${b.n} | ${d(b.bias)} | ${d(b.mae)} |`).join("\n")}

## MAE per faktor (terburuk di atas)

| Faktor | Nilai | n | MAE (poin) |
| --- | --- | --- | --- |
${r.byFactor.map((f) => `| ${f.factor} | ${f.value} | ${f.n} | ${d(f.mae)} |`).join("\n")}

## Tiga temuan terpenting

1. **Makin padat, makin rendah perkiraannya.** Pada kebenaran 0–39% bias hanya ${d(bands[0][1].bias)} poin, tetapi pada
   70–99% bias ${d(bands[2][1].bias)} poin dan di atas 100% bias ${d(bands[3][1].bias)} poin. Dari ${truth75.length} skenario
   terbaca dengan kebenaran ≥ 75%, sistem hanya melapor jenuh pada ${reportedSat}. Faktor terburuk adalah
   "${worstF.factor}: ${worstF.value}" (MAE ${d(worstF.mae)}). Dugaan kami (belum dibuktikan): kurva kalibrasi dibuat dari
   pola pengisian kerumunan demo (dekat pintu dulu, rapat); pada sebaran acak yang berbeda, lantai yang tertutup per
   penumpang lebih kecil sehingga angka turun. Artinya: untuk gerbong sangat padat, THEMIS cenderung **meremehkan**. Perbaikan yang masuk akal:
   kalibrasi ulang dengan lebih banyak pola sebaran (tetap dengan seed kalibrasi terpisah), dan memakai status
   "Padat" untuk keputusan, bukan angka persen persis.
2. **Silau dan pakaian terang adalah titik lemah, tetapi sistem tahu.** ${glareUnsure} dari ${glare.length} skenario silau
   dilaporkan TIDAK PASTI (${Object.entries(unsureBy).map(([k, v]) => `${k}: ${v}`).join("; ")}). Pakaian terang semua
   memberi MAE ${d(lightTerang?.mae)} poin, pakaian gelap semua ${d(lightGelap?.mae)} poin: lantai kabin berwarna terang
   sehingga orang berbaju terang sulit dibedakan dari lantai.
3. **Keyakinan berguna sebagai rem.** Korelasi keyakinan dengan selisih absolut ${d(s.corrConfErr, 2)}: saat angka
   meleset jauh, keyakinan cenderung turun. Ini sebabnya gerbong dengan keyakinan < 0,5 ditampilkan "Tidak pasti" di
   layar peron dan tidak dipakai untuk saran. Posisi kamera (tinggi 2,10–2,50 m, miring ±5°) memberi MAE per
   kelompok ${d(geoMin)}–${d(geoMax)} poin, rentang yang jauh lebih sempit daripada pengaruh kepadatan
   (${d(bands[0][1].mae)}–${d(bands[3][1].mae)} poin). Pemasangan kamera tetap perlu dicek, tetapi bukan sumber galat terbesar.

## Keterbatasan uji

- Variasi tata letak dibuat parametris sederhana (separuh kursi dipakai; satu kotak kursi roda dekat pintu 2),
  bukan model 3D gerbong lain.
- Penumpang langsung ditempatkan di posisi akhir (tanpa berjalan) agar uji cepat.
- Semua ini simulasi; angka di sini bukan akurasi di kereta sungguhan.

Berkas: \`docs/generalization/result.json\`, \`docs/generalization/result.csv\`.
`;
writeFileSync(resolve(ROOT, "docs/GENERALIZATION.md"), md);
console.log("✓ docs/GENERALIZATION.md");
