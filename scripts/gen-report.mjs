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
${guardSection()}`;
writeFileSync(resolve(ROOT, "docs/GENERALIZATION.md"), md);
console.log("✓ docs/GENERALIZATION.md");

/* ───────── Bagian 2: status, rekomendasi berbahaya, pengaman saturasi ───────── */
function guardSection() {
  const cmpPath = resolve(ROOT, "docs/generalization/compare.json");
  const selPath = resolve(ROOT, "docs/generalization/guard_selection.json");
  let c, sel;
  try {
    c = JSON.parse(readFileSync(cmpPath, "utf8"));
    sel = JSON.parse(readFileSync(selPath, "utf8"));
  } catch {
    return "";
  }
  const cls = ["Lega", "Sedang", "Padat"];
  const cm = (e) =>
    `| Asli \\ terdeteksi | Lega | Sedang | Padat | Tidak pasti |\n| --- | --- | --- | --- | --- |\n` +
    e.confusion.map((row, i) => `| ${cls[i]} | ${row.join(" | ")} | ${e.unsureByTruth[i]} |`).join("\n");
  const g100 = (e) => e.danger.ge100AsLega + e.danger.bestGe100 + e.danger.signGe100;
  const A = c.runAwal, B = c.sebelum, S = c.sesudah;
  const row = (label, f) => `| ${label} | ${f(A)} | ${f(B)} | ${f(S)} |`;
  const f3 = (v) => d(v, 3);
  const pt = (v) => (v == null ? "–" : `${d(v)} poin`);
  const t = sel.tradeoff;
  const gl = (g) =>
    g.minFreeFloor > 0 ? `lantai bebas < ${d(g.minFreeFloor, 2)} atau kepadatan ≥ ${d(g.maxDensity, 2)}` : `hanya kepadatan ≥ ${d(g.maxDensity, 2)}`;
  // Gerbong Padat yang masih bisa direkomendasikan sesudah pengaman (sumber bahaya yang tersisa).
  const leftovers = S.confusion[2][0] + S.confusion[2][1];
  return `
---

# Bagian 2 · Status, rekomendasi berbahaya, dan pengaman saturasi

Ditambahkan setelah uji awal. **Angka di Bagian 1 tidak diubah.** Seed uji sama (${c.seeds[0]}–${c.seeds[1]}).
Digital twin, bukan kamera nyata.

Status: Lega < 40%, Sedang 40–69%, Padat ≥ 70% (ambang yang sama dengan aplikasi). Skenario TIDAK PASTI
(keyakinan < 0,5) tidak masuk matriks dan dihitung terpisah.

**Rekomendasi berbahaya** = gerbong yang aslinya Padat (≥ 70%, termasuk ≥ 100%) (1) diberi status Lega, (2) dipilih
\`bestCar\` (papan "PALING LEGA"), atau (3) dijadikan tujuan saran papan \`signAdvice\`. Karena uji memakai satu gerbong
per skenario, (2) dan (3) diuji pada ${c.trains.count} rangkaian acak berisi ${c.trains.cars} skenario uji berbeda
(urutan acak tetap, seed ${c.trains.seed}); (3) dihitung untuk tiap posisi papan 1–10.

## 2a–2c · Sebelum pengaman (run awal, \`result.json\`)

${cm(A)}

- F1 makro: **${f3(A.f1Macro)}** (Lega ${f3(A.f1[0])}, Sedang ${f3(A.f1[1])}, Padat ${f3(A.f1[2])}).
- Rekomendasi berbahaya: **${A.danger.total}** — status Lega padahal Padat ${A.danger.padatAsLega}, PALING LEGA ke gerbong
  Padat ${A.danger.bestPadat}, saran papan ke gerbong Padat ${A.danger.signPadat} (dari ${A.danger.signTotal} saran pindah).
  Yang menyangkut gerbong ≥ 100%: **${g100(A)}** (PALING LEGA ${A.danger.bestGe100}).
- Skenario TIDAK PASTI: **${A.unsure}** dari ${A.n}.

Karena (b) > 0, pengaman saturasi ditambahkan.

## Pengaman saturasi

Gerbong dikunci minimal Padat (dilaporkan "≥75%") dan **tidak pernah direkomendasikan** bila lantai bebas yang
terlihat di zona kamera terpadat < **${d(c.guard.minFreeFloor, 2)}** ATAU kepadatan terdeteksi ≥ **${d(c.guard.maxDensity, 2)}**.
Selain itu \`bestCar\` dan mesin saran dasbor tidak lagi memilih gerbong berstatus Padat.

**Cara memilih ambang (hanya seed kalibrasi ${sel.calibrationSeeds[0]}–${sel.calibrationSeeds[1]}, \`raw_calib.json\`):** dari ${sel.nGe100}
gerbong kalibrasi yang aslinya ≥ 100% dan terbaca, ambang kepadatan = pembacaan terendah mereka (${d(sel.minMeasured * 100)}%,
dibulatkan ke bawah) dan ambang lantai bebas = lantai bebas zona terpadat terbesar mereka (${d(sel.maxFreeFloor, 3)},
dibulatkan ke atas). Jadi setiap gerbong ≥ 100% di seed kalibrasi pasti terkunci. Seed uji tidak dibaca saat memilih.
Di seed kalibrasi: F1 ${f3(sel.calib.sebelum.f1Macro)} → ${f3(sel.calib.sesudah.f1Macro)}, rekomendasi berbahaya
${sel.calib.sebelum.danger.total} → ${sel.calib.sesudah.danger.total}.

Pembanding (grid di seed kalibrasi, tidak dipakai): ambang dengan F1 tertinggi (${gl(t.f1Tertinggi.guard)}) memberi F1
${f3(t.f1Tertinggi.f1Macro)} tetapi bahaya tetap ${t.f1Tertinggi.total}; ambang dengan bahaya nol (${gl(t.bahayaNol.guard)})
mengunci hampir semua gerbong di atas 30% (F1 ${f3(t.bahayaNol.f1Macro)}).

## Sebelum vs sesudah, seed uji yang sama

"Sebelum" dan "Sesudah" dihitung dari tangkapan yang sama (run ulang, \`raw_test.json\`); run awal tetap
ditampilkan. Run ulang: ${c.repro.within1} dari ${c.repro.n} skenario selisih ≤ 1 poin dari run awal (selisih terbesar
${d(c.repro.maxDiff)} poin, pada skenario yang TIDAK PASTI di kedua run).

| Ukuran | Run awal | Sebelum (run ulang) | Sesudah (pengaman) |
| --- | --- | --- | --- |
${row("**Rekomendasi berbahaya (total)**", (e) => `**${e.danger.total}**`)}
${row("· ke gerbong ≥ 100%", (e) => `**${g100(e)}**`)}
${row("· status Lega padahal Padat", (e) => e.danger.padatAsLega)}
${row("· PALING LEGA ke gerbong Padat", (e) => e.danger.bestPadat)}
${row("· saran papan ke gerbong Padat", (e) => `${e.danger.signPadat} / ${e.danger.signTotal}`)}
${row("F1 makro status", (e) => f3(e.f1Macro))}
${row("F1 Lega / Sedang / Padat", (e) => e.f1.map((v) => d(v, 2)).join(" / "))}
${row("MAE, semua skenario terbaca (baris sama)", (e) => pt(e.maeUsable))}
${row("MAE cara laporan awal", (e) => pt(e.mae))}
${row("MAE semua skenario apa adanya", (e) => pt(e.maeAll))}
${row("Bias di gerbong ≥ 100% (semua yang terbaca)", (e) => `${pt(e.biasGe100)} (n=${e.nGe100})`)}
${row("Gerbong ≥ 100% terbaca tapi bukan Padat", (e) => e.ge100NotPadat)}
${row("Skenario TIDAK PASTI", (e) => `${e.unsure} / ${e.n}`)}
${row("Gerbong dikunci pengaman", (e) => e.locked)}

Catatan ukuran: "MAE cara laporan awal" tidak menilai skenario jenuh yang benar, sehingga baris yang dinilai berbeda
tiap kolom — pembanding yang adil adalah "MAE, semua skenario terbaca". Bias ≥ 100% di Bagian 1 (${d(bands[3][1].bias)})
dihitung hanya pada baris yang dinilai; di sini pada semua gerbong ≥ 100% yang terbaca.

Confusion matrix sesudah pengaman:

${cm(S)}

## Yang jujur perlu dicatat

1. **Rekomendasi ke gerbong ≥ 100% hilang** (${g100(B)} → ${g100(S)}), dan PALING LEGA ke gerbong Padat turun
   ${B.danger.bestPadat} → ${S.danger.bestPadat}. Bias di ≥ 100% membaik ${d(B.biasGe100)} → ${d(S.biasGe100)} poin, MAE terbaca
   ${d(B.maeUsable)} → ${d(S.maeUsable)} poin.
2. **Total rekomendasi berbahaya ${S.danger.total < B.danger.total ? "turun" : S.danger.total > B.danger.total ? "naik" : "tidak turun"}
   (${B.danger.total} → ${S.danger.total}).** ${leftovers === S.danger.padatAsLega ? "Semuanya" : "Sebagian besar"} berasal dari ${S.danger.padatAsLega} gerbong Padat yang terbaca Lega
   (aslinya ≥ 70%, terbaca < 40% dengan lantai bebas zona terpadat di atas ambang) — gerbong itu tidak tertangkap
   pengaman, lalu muncul berulang di banyak rangkaian acak. Saran papan malah sedikit lebih sering mengarah ke sana
   (${B.danger.signPadat} → ${S.danger.signPadat}) karena lebih banyak gerbong terkunci Padat sehingga papan lebih sering
   menyarankan pindah.
3. **Harga yang dibayar: status Sedang hampir hilang** (F1 Sedang ${d(B.f1[1], 2)} → ${d(S.f1[1], 2)}; F1 makro
   ${f3(B.f1Macro)} → ${f3(S.f1Macro)}). Di seed kalibrasi ada gerbong ≥ 100% yang terbaca hanya ${d(sel.minMeasured * 100)}%, jadi
   kamera tidak bisa membedakan "Sedang" dari "≥ 100% yang terbaca rendah"; pengaman memilih aman dan mengunci
   keduanya. ${S.confusion[0][2]} gerbong yang aslinya Lega ikut terkunci Padat (tidak berbahaya, tetapi menyia-nyiakan ruang).

Berkas: \`raw_calib.json\` (seed kalibrasi), \`raw_test.json\` (seed uji, data mentah), \`guard_selection.json\`
(pemilihan ambang), \`compare.json\` (tabel di atas). Skrip: \`scripts/gen-run.mjs\` → \`gen-guard.mjs\` →
\`gen-compare.mjs\` → \`gen-report.mjs\`. Tabel yang sama tampil di \`/#/uji?bagian=generalisasi\`.
`;
}
