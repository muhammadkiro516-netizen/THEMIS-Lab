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
${guardSection()}${caseSection()}${sweepSection()}${fusionSection()}${cctvSection()}`;
writeFileSync(resolve(ROOT, "docs/GENERALIZATION.md"), md);
console.log("✓ docs/GENERALIZATION.md");

/* ───────── Bagian 4: sapuan ambang kepadatan (putaran 4) ───────── */
function sweepSection() {
  let c, sw;
  try {
    c = JSON.parse(readFileSync(resolve(ROOT, "docs/generalization/compare.json"), "utf8"));
    sw = JSON.parse(readFileSync(resolve(ROOT, "docs/generalization/sweep_density.json"), "utf8"));
  } catch {
    return "";
  }
  if (!c.baru || !c.guardBaru) return "";
  const g100 = (e) => e.danger.ge100AsLega + e.danger.bestGe100 + e.danger.signGe100;
  const f3 = (v) => d(v, 3);
  const line = (label, e) =>
    `| ${label} | **${g100(e)}** | ${e.danger.bestPadat} | ${e.danger.signPadat} / ${e.danger.signTotal} | **${e.danger.total}** | ${f3(e.f1Macro)} | ${d(e.f1[1], 2)} | ${d(e.maeUsable)} | ${d(e.biasGe100)} | ${e.locked} |`;
  const G = c.guard, N = c.guardBaru, ch = sw.chosen;
  const ok = sw.rows.filter((r) => r.withFloor);
  const same = ok.filter((r) => r.withFloor.guard.minFreeFloor === ch.guard.minFreeFloor && r.withFloor.locked === ch.locked && r.withFloor.total === ch.total);
  const lo = Math.min(...same.map((r) => r.maxDensity));
  const pick = [0.4, 0.41, 0.42, 0.5, 0.6, 0.7, 0.8].map((v) => sw.rows.find((r) => Math.abs(r.maxDensity - v) < 1e-9)).filter(Boolean);
  const sweepRow = (r) => {
    const w = r.withFloor;
    const o = r.densityOnly;
    return `| ${d(r.maxDensity, 2)} | ${w ? `< ${d(w.guard.minFreeFloor, 2)}` : "–"} | ${w ? w.ge100 : "–"} | ${w ? w.total : "–"} | ${w ? f3(w.f1Macro) : "–"} | ${w ? w.locked : "–"} | ${o.ge100} | ${o.total} | ${f3(o.f1Macro)} |`;
  };
  return `
---

# Bagian 4 · Putaran 4: sapuan ambang kepadatan dan cakupan kunci

Putaran 3 terlalu ketat di aplikasi: setiap gerbong dengan angka ≥ 41% (termasuk angka skenario yang tidak punya
piksel) tampil "Tidak pasti", sehingga Jam Sibuk tidak punya saran dan Ruang Kendali kosong. Dua perbaikan:

1. **Ambang kepadatan disapu ulang HANYA di seed kalibrasi** (${sw.calibrationSeeds[0]}–${sw.calibrationSeeds[1]}, \`scripts/gen-sweep.mjs\`,
   \`sweep_density.json\`): ${d(sw.range[0], 2)}–${d(sw.range[1], 2)}, langkah ${d(sw.range[2], 2)}. Untuk tiap ambang kepadatan dicari ambang
   lantai bebas terendah (0,00–0,60) yang memberi **0 rekomendasi ke gerbong ≥ 100%** (status Lega, PALING LEGA, atau
   tujuan saran papan; 1000 rangkaian acak). Dipilih ambang kepadatan **tertinggi** yang masih memenuhi itu.
2. **Kunci hanya untuk angka dari pipeline kamera** (Lab Kamera, gerbong dasbor yang diisi dari Lab, uji
   generalisasi). Skenario dasbor tanpa piksel memakai keyakinan skenarionya sendiri (keyakinan < 0,5 → TIDAK PASTI).

**Ambang terpilih: lantai bebas zona terpadat < ${d(N.minFreeFloor, 2)} ATAU kepadatan terukur ≥ ${d(N.maxDensity, 2)}.**

Temuan sapuan: untuk setiap ambang kepadatan dari ${d(lo, 2)} sampai ${d(sw.range[1], 2)}, syarat 0 rekomendasi ke gerbong ≥ 100% baru
terpenuhi bila ambang lantai bebas ${d(ch.guard.minFreeFloor, 2)} ikut dipakai, dan hasil kalibrasinya identik (${ch.locked} gerbong terkunci,
bahaya ${ch.total}). Artinya **yang bekerja di seed kalibrasi adalah syarat lantai bebas**; syarat kepadatan 0,41 di putaran 3
tidak menambah kunci apa pun di seed kalibrasi. Tanpa syarat lantai bebas, hanya ambang kepadatan ≤ 0,41 yang memberi 0.

| Ambang kepadatan | Lantai bebas terendah yang perlu | Ke ≥ 100% | Total bahaya | F1 makro | Terkunci | Tanpa lantai: ke ≥ 100% | Tanpa lantai: bahaya | Tanpa lantai: F1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
${pick.map(sweepRow).join("\n")}

(Seluruh ${sw.rows.length} baris ada di \`sweep_density.json\`.)

## Seed uji (${c.seeds[0]}–${c.seeds[1]}), dijalankan sekali dengan ambang terpilih

| Run | Rekomendasi ke gerbong ≥ 100% | bestCar ke Padat | Saran papan ke Padat | Total berbahaya | F1 makro | F1 Sedang | MAE (semua terbaca) | Bias ≥ 100% | Terkunci |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${line("Run awal (tanpa pengaman)", c.runAwal)}
${line(`Ambang ketat putaran 3 (lantai < ${d(G.minFreeFloor, 2)} atau kepadatan ≥ ${d(G.maxDensity, 2)})`, c.sesudah)}
${line(`Ambang baru (lantai < ${d(N.minFreeFloor, 2)} atau kepadatan ≥ ${d(N.maxDensity, 2)})`, c.baru)}

Angka "ambang ketat putaran 3" sama dengan kolom "Sesudah" di Bagian 2 (putaran 3 hanya mengubah tampilan, bukan
metrik). Bias ≥ 100% dalam poin (n=${c.baru.nGe100}). Rekomendasi ke gerbong ≥ 100% tetap **${g100(c.baru)}** di seed uji; gerbong terkunci
${c.sesudah.locked} → ${c.baru.locked}, sehingga F1 Sedang naik sedikit (${d(c.sesudah.f1[1], 2)} → ${d(c.baru.f1[1], 2)}). Kasus 77,5% → 37,7% (Bagian 3) tetap lolos dengan ambang
baru: pembacaannya jauh di bawah ${d(N.maxDensity, 2)} dan lantai bebasnya di atas ${d(N.minFreeFloor, 2)}.

## Jalur angka per layar

| Layar | Sumber angka | Kunci "Tidak pasti · tidak disarankan" | Tidak pasti lain |
| --- | --- | --- | --- |
| Lab Kamera | pipeline kamera (piksel) | ya, kedua syarat | keyakinan kamera < 0,5 |
| Dasbor 2D/3D, deret gerbong, panel | skenario; gerbong yang dibuka di Lab memakai angka Lab | hanya gerbong dari Lab yang terkunci | keyakinan < 0,5 |
| Isyarat Peron (layar, LED, papan 3D) | snapshot dasbor saat pintu tertutup | hanya gerbong dari Lab yang terkunci | keyakinan < 0,5, data basi |
| Ruang Kendali | simulasi armada (tanpa piksel) | tidak pernah | kamera bermasalah (keyakinan 0,45) |
| Uji generalisasi | pipeline kamera, 200 skenario | ya, kedua syarat | keyakinan < 0,5 |
| Uji 2D/3D | soal acak (tanpa piksel) | tidak pernah | – |
`;
}

/* ───────── Bagian 3: kasus Padat yang lolos pengaman ───────── */
function caseSection() {
  let C, T, c;
  try {
    const L = (f) => {
      const j = JSON.parse(readFileSync(resolve(ROOT, "docs/generalization", f), "utf8"));
      return j.rows ?? j;
    };
    C = L("raw_calib.json");
    T = L("raw_test.json");
    c = JSON.parse(readFileSync(resolve(ROOT, "docs/generalization/compare.json"), "utf8"));
  } catch {
    return "";
  }
  const g = c.guard;
  const ff = (x) => {
    const v = x.raw.camCoverage.map((cv, i) => (x.raw.camConfidence[i] >= 0.5 ? 1 - cv : null)).filter((z) => z != null);
    return v.length ? Math.min(...v) : null;
  };
  // gerbong Padat (aslinya ≥ 70%) terbaca yang lolos kedua ambang pengaman di seed uji
  const leak = T.filter((x) => x.usable && x.truth >= 70 && !(ff(x) < g.minFreeFloor || x.measured / 100 >= g.maxDensity));
  if (leak.length === 0) return "";
  const x = leak.sort((a, b) => a.measured / a.truth - b.measured / b.truth)[0];
  const ratio = x.measured / x.truth;
  const free = ff(x);
  // Pembanding: gerbong kalibrasi yang aslinya Padat tetapi < 100% (70–99%), terbaca.
  const pad = C.filter((r) => r.usable && r.truth >= 70 && r.truth < 100);
  const mean = (a) => a.reduce((s2, v) => s2 + v, 0) / a.length;
  const grp = (key, fn) => {
    const m = {};
    for (const r of pad) (m[fn(r)] ??= []).push(r.measured / r.truth);
    return Object.entries(m).map(([k, a]) => ({ k, n: a.length, r: mean(a) }));
  };
  const own = (key, fn) => fn(x);
  const F = [
    ["Palet pakaian", "palette", (r) => r.palette, (v) => VAL[v] ?? v],
    ["Cahaya", "light", (r) => r.light, (v) => VAL[v] ?? v],
    ["Sebaran", "spread", (r) => r.spread, (v) => v],
    ["Tata letak", "layout", (r) => r.layout, (v) => v],
    ["Tinggi kamera", "camHeight", (r) => (r.camHeight >= 2.4 ? "≥ 2,4 m" : "< 2,4 m"), (v) => v],
    ["Kemiringan kamera", "tilt", (r) => (Math.abs(r.tilt) >= 3 ? "miring ≥ 3°" : "miring < 3°"), (v) => v],
    ["Barang bawaan", "luggage", (r) => (r.luggage >= 0.15 ? "≥ 0,15" : "< 0,15"), (v) => v],
  ];
  const all = mean(pad.map((r) => r.measured / r.truth));
  const rowsF = F.map(([label, key, fn, show]) => {
    const gs = grp(key, fn).sort((a, b) => a.r - b.r);
    const mine = gs.find((q) => q.k === own(key, fn));
    const raw = key === "camHeight" ? `${d(x.camHeight, 2)} m` : key === "tilt" ? `${d(x.tilt)}°` : key === "luggage" ? d(x.luggage, 2) : show(x[key]);
    const verdict = mine.r < all - 0.02 ? "**menurunkan bacaan**" : mine.r > all + 0.02 ? "tidak (justru menaikkan)" : "netral";
    return `| ${label} | ${raw} | ${d(mine.r, 2)} (n=${mine.n}) | ${gs.map((q) => `${show(q.k)} ${d(q.r, 2)}`).join(" · ")} | ${verdict} |`;
  });
  const below = pad.filter((r) => r.measured / r.truth <= ratio).length;
  const padLow = pad.filter((r) => r.measured / 100 < g.maxDensity);
  const padLeak = padLow.filter((r) => !(ff(r) < g.minFreeFloor));
  const camRows = x.raw.camCoverage
    .map((cv, i) => `| CAM ${i + 1} | ${pct(cv)} | ${d(1 - cv, 2)} | ${pct(x.raw.camReadable[i])} | ${d(x.raw.camConfidence[i], 2)} |`)
    .join("\n");
  return `
---

# Bagian 3 · Kasus gerbong ${d(x.truth)}% yang terbaca ${d(x.measured)}%

${leak.length === 1 ? "Satu-satunya gerbong Padat" : `Yang terburuk dari ${leak.length} gerbong Padat`} di seed uji yang lolos kedua ambang: seed ${x.seed}. Semua ${c.sesudah.danger.total} rekomendasi
berbahaya "sesudah" di Bagian 2 berasal dari gerbong ini. **Ambang tidak diubah; seed uji hanya dibaca untuk
penjelasan ini.** Semua angka di bawah dihitung dari \`raw_test.json\` dan \`raw_calib.json\` oleh \`scripts/gen-report.mjs\`.

**Kondisi skenario:** ${x.passengers} penumpang (kebenaran ${d(x.truth)}%), tata letak ${x.layout}, kamera ${d(x.camHeight, 2)} m,
miring ${d(x.tilt)}°, cahaya ${VAL[x.light] ?? x.light}, palet pakaian ${VAL[x.palette] ?? x.palette}, barang bawaan ${d(x.luggage, 2)},
sebaran ${x.spread}. Terbaca **${d(x.measured)}%** dengan keyakinan **${d(x.confidence, 2)}** (jadi dianggap pasti, bukan
TIDAK PASTI). Rasio terbaca/kebenaran ${d(ratio, 2)}.

| Kamera | Lantai tertutup | Lantai bebas | Piksel terbaca | Keyakinan |
| --- | --- | --- | --- | --- |
${camRows}

Lantai tertutup gabungan ${pct(x.raw.coverage)}; lantai bebas zona terpadat ${d(free, 3)}.

## Faktor penyebab

Pembanding: ${pad.length} gerbong kalibrasi yang aslinya Padat tetapi di bawah 100% (70–99%) dan terbaca. Angka = rata-rata
rasio terbaca/kebenaran (rata-rata semua: ${d(all, 2)}). Ini perbandingan satu faktor sekaligus, bukan model sebab-akibat.

| Faktor | Nilai di kasus ini | Rasio kelompok kasus | Semua kelompok | Ikut menurunkan? |
| --- | --- | --- | --- | --- |
${rowsF.join("\n")}

Bacaan:

1. **Pakaian terang adalah faktor terkuat.** Kelompok palet terang punya rasio terendah. Dugaan mekanismenya (belum
   diuji terpisah): lantai kabin abu-abu muda (#a9a49a) dan segmentasi membandingkan tiap piksel dengan acuan lantai
   kosong, sehingga bagian baju putih/abu muda yang terkena bayangan dari atas mirip lantai dan tidak dihitung
   "tertutup". Pada cahaya siang (bukan silau)
   tidak ada piksel jenuh yang menandai area itu "tak terbaca": piksel terbaca tetap ${pct(Math.min(...x.raw.camReadable))}–${pct(Math.max(...x.raw.camReadable))}
   dan keyakinan tetap tinggi. Kamera salah dengan yakin.
2. **Sebaran merata** membuat tidak ada zona yang jenuh: tiap kamera masih melihat ${pct(Math.min(...x.raw.camCoverage.map((v) => 1 - v)))}–${pct(Math.max(...x.raw.camCoverage.map((v) => 1 - v)))} lantai bebas.
3. Kamera tinggi (${d(x.camHeight, 2)} m) dan barang bawaan sedikit (${d(x.luggage, 2)}) sedikit menurunkan bacaan: orang tampak lebih
   kecil dan tidak ada koper yang ikut menutup lantai. Cahaya siang dan kemiringan ${d(x.tilt)}° bukan penyebab (kelompoknya
   tidak lebih rendah dari rata-rata).
4. Rasio ${d(ratio, 2)} masih di dalam sebaran kalibrasi (${below} dari ${pad.length} gerbong kalibrasi 70–99% punya rasio ≤ itu), jadi ini bukan
   kegagalan aneh: kamera piksel memang meremehkan gerbong padat, dan kasus ini berada di ujung bawahnya.

## Kenapa kedua ambang tidak menangkapnya

- **Ambang kepadatan (≥ ${d(g.maxDensity, 2)}):** terbaca ${d(x.measured / 100, 3)}, di bawah ambang. Ambang ini dipilih dari
  pembacaan terendah gerbong yang aslinya **≥ 100%**. Gerbong ${d(x.truth)}% memang Padat, tetapi tidak ≥ 100%; dengan rasio
  ${d(ratio, 2)} ia jatuh ke ${d(x.measured)}%. Di seed kalibrasi pun ada ${padLow.length} gerbong 70–99% yang terbaca di bawah ambang ini
  (${padLeak.length} di antaranya lolos kedua ambang). Batasnya diketahui sejak kalibrasi.
- **Ambang lantai bebas (< ${d(g.minFreeFloor, 2)}):** lantai bebas zona terpadat ${d(free, 3)}, di atas ambang. Ambang ini menangkap
  kejenuhan, yaitu lantai yang hampir habis di satu zona. Dengan ${x.passengers} penumpang yang tersebar merata dan pakaian yang
  sebagian terbaca sebagai lantai, tidak ada zona yang mendekati jenuh.
- Agar kasus ini tertangkap, ambang kepadatan harus ≤ ${d(x.measured / 100, 3)} atau ambang lantai bebas > ${d(free, 3)}. Itu
  **tidak dilakukan** karena berarti menyetel ulang dengan melihat seed uji. Grid di seed kalibrasi (Bagian 2) sudah
  menunjukkan harga ambang seketat itu: bahaya nol baru tercapai bila hampir semua gerbong di atas 30% dikunci.

Langkah yang jujur berikutnya (belum dikerjakan): uji kamera nyata dengan pakaian terang di lantai terang, dan fitur
yang tidak bergantung pada warna (misalnya tepi/tekstur atau hitungan kepala) sebagai sinyal kedua.
`;
}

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

Gerbong dikunci (di metrik ini dihitung sebagai kelas Padat) dan **tidak pernah direkomendasikan** bila lantai bebas yang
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

## Catatan tampilan: "terkunci" ditampilkan sebagai Tidak pasti

Sejak putaran 3, gerbong yang terkunci pengaman **tidak lagi ditampilkan "≥75%"**. Di aplikasi (Lab Kamera, dasbor
2D/3D, Isyarat Peron layar dan LED, Ruang Kendali — sejak putaran 4 hanya untuk angka dari pipeline kamera, lihat
Bagian 4) gerbong itu tampil **"Tidak pasti · tidak disarankan"** dengan
warna tidak pasti (#8A93A8), ikon status tidak pasti, dan teks kecil "lantai tertutup, kamera tidak bisa memastikan";
LED-nya tiga segmen abu-abu yang diam. Alasannya: pembacaan kamera di atas ambang tidak cukup untuk menyebut angka
atau kelas yang pasti (gerbong ≥ 100% bisa terbaca serendah ${d(sel.minMeasured * 100)}%).

**Metrik di bagian ini tidak diubah.** Evaluasi tetap menghitung gerbong terkunci sebagai kelas Padat
(\`src/cabin/genEval.ts\`, semantik dibekukan), dan \`compare.json\` dihitung ulang dengan hasil identik. Untuk
"rekomendasi berbahaya" tampilan baru tidak mengubah apa pun: gerbong terkunci tetap tidak pernah jadi \`bestCar\`
atau tujuan saran, dan papan di posisi gerbong terkunci tetap menunjuk gerbong Lega terdekat seperti papan di posisi
gerbong Padat sebelumnya.

Berkas: \`raw_calib.json\` (seed kalibrasi), \`raw_test.json\` (seed uji, data mentah), \`guard_selection.json\`
(pemilihan ambang), \`compare.json\` (tabel di atas). Skrip: \`scripts/gen-run.mjs\` → \`gen-guard.mjs\` →
\`gen-compare.mjs\` → \`gen-report.mjs\`. Tabel yang sama tampil di \`/#/uji?bagian=generalisasi\`.
`;
}

function fusionSection() {
  let f;
  try {
    f = JSON.parse(readFileSync(resolve(ROOT, "docs/generalization/fusion.json"), "utf8"));
  } catch {
    return "";
  }
  const g = (e) => e.ge100;
  const row = (name, e) =>
    `| ${name} | ${g(e)} | ${e.padatAsLega} | ${e.bestPadat} | ${e.signPadat} dari ${e.signTotal} | ${e.total} | ${d(e.f1Macro, 3)} | ${d(e.f1[1], 2)} | ${d(e.mae)} | ${e.biasGe100 > 0 ? "+" : ""}${d(e.biasGe100)} | ${e.locked} | ${e.fused} | ${e.unsure} |`;
  const pick = [75, 80, 85, 90, 93, 94, 95, 100, 110, 120, 150].map((t) => f.sweep.find((x) => x.threshold === t)).filter(Boolean);
  const c = f.case10185;
  const lv = (l) => (l == null ? "tidak pasti" : ["", "Lega", "Sedang", "Padat"][l]);
  return `

## Bagian 5 · Fusi sensor beban (SIMULASI · sensor beban belum diuji nyata)

Bagaimana jika gerbong juga punya sensor beban (misalnya dari suspensi)? Ini simulasi, bukan pengukuran.

- **Asumsi:** beban terbaca = kebenaran × (1 + ε), ε ~ normal(0; σ = ${d(f.sigma, 2)}). Pada gerbong penuh (100% kapasitas)
  simpangan bakunya 10% kapasitas. Derau diundi dari seed skenario, terpisah dari derau kamera.
- **Aturan:** beban ≥ ambang → gerbong dikunci minimal Padat dan tidak pernah disarankan (juga bila kamera tidak pasti).
  Dipasang di atas pengaman kamera (ambang baru Bagian 4).
- **Ambang:** disapu 75–150% (langkah 1) HANYA di seed kalibrasi 0–199. Kriteria: 0 rekomendasi ke gerbong ≥100% dan total
  rekomendasi berbahaya terkecil; bila sama, ambang TERTINGGI (paling sedikit mengunci). Terpilih **${f.threshold}%**.

Cuplikan sapuan (seed kalibrasi; tanpa fusi: total berbahaya ${f.calibBase.total}, F1 makro ${d(f.calibBase.f1Macro, 3)}):

| Ambang beban | ke ≥100% | Total berbahaya | F1 makro | Dikunci fusi |
| --- | --- | --- | --- | --- |
${pick.map((x) => `| ${x.threshold}% | ${x.ge100} | ${x.total} | ${d(x.f1Macro, 3)} | ${x.fused} |`).join("\n")}

Total berbahaya di kalibrasi melompat dari 0 ke ${f.sweep.find((x) => x.threshold === f.threshold + 1)?.total} begitu ambang naik 1 poin
di atas ${f.threshold}%: pilihan ini rapuh, karena hanya beberapa gerbong kalibrasi yang menentukannya.

Seed uji 10000–10199, dijalankan sekali:

| Kolom | ke ≥100% | Lega padahal Padat | PALING LEGA ke Padat | saran papan ke Padat | Total berbahaya | F1 makro | F1 Sedang | MAE terbaca | Bias ≥100% | Dikunci kamera | Dikunci fusi | Tidak pasti |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${row("Tanpa fusi (ambang baru)", f.tanpa)}
${row(`Dengan fusi (≥ ${f.threshold}%)`, f.dengan)}

Kasus 77,5% → 37,7% (seed ${c.seed}): beban terbaca ${d(c.load)}%. ${c.dengan === 3 ? "Tertangkap: dikunci Padat." : `**Tidak tertangkap**: ${d(c.load)}% di bawah ambang ${f.threshold}%, status tetap ${lv(c.dengan)}.`}

Apa adanya: dengan fusi, gerbong yang tadinya "tidak pasti" (kamera) tetapi beban tinggi jadi Padat, sehingga F1 Padat naik
dan skenario tidak pasti turun (${f.tanpa.unsure} → ${f.dengan.unsure}). Karena lebih banyak gerbong yang statusnya pasti, papan
lebih sering memberi saran (${f.tanpa.signTotal} → ${f.dengan.signTotal}), dan saran papan ke gerbong Padat ikut naik
(${f.tanpa.signPadat} → ${f.dengan.signPadat}); total berbahaya ${f.tanpa.total} → ${f.dengan.total}. MAE dan bias tidak berubah
karena fusi tidak mengubah angka kamera yang terbaca, hanya status dan kunci.
`;
}

function cctvSection() {
  let c;
  try {
    c = JSON.parse(readFileSync(resolve(ROOT, "docs/generalization/cctv2.json"), "utf8"));
  } catch {
    return "";
  }
  return c.markdown ?? "";
}
