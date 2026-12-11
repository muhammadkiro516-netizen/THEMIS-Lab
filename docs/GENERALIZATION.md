# Uji generalisasi Lab Kamera

Dibuat otomatis oleh `scripts/gen-report.mjs` dari `docs/generalization/result.json` (2026-12-11T10:53:26.911Z).
Data simulasi: kabin, penumpang, dan kamera adalah simulasi 3D di browser. Pipeline visi yang diuji sama dengan
yang dipakai demo (tangkap fisheye → luruskan → segmentasi lantai → fusi 4 kamera → kalibrasi).

- Seed uji: 10000–10199. Seed kalibrasi 0–999 tidak disentuh;
  kalibrasi **tidak** diubah berdasarkan hasil ini.
- Kebenaran = jumlah penumpang ÷ 200 × 100. Selisih = hasil kamera − kebenaran (poin persen).
- Skenario dengan keyakinan < 0,5 dilaporkan sistem sebagai **TIDAK PASTI** dan tidak dipakai untuk saran; mereka
  dihitung terpisah. Skenario jenuh yang dilaporkan jenuh dengan kebenaran ≥ 75% dihitung benar.

## Ringkasan (200 skenario)

| Ukuran | Nilai |
| --- | --- |
| Skenario dinilai dengan selisih | 147 |
| Dilaporkan TIDAK PASTI (keyakinan < 0,5) | 41 |
| MAE (angka yang dipakai) | 17,2 poin |
| MAE semua skenario apa adanya | 24,2 poin |
| P90 selisih absolut | 38,8 poin |
| Selisih maksimum | 61,8 poin |
| Selisih ≤ 10 poin (kebenaran ≤ 80%) | 65% |
| Penanganan jenuh benar | 18% dari 68 skenario |
| Rata-rata keyakinan | 0,78 |
| Korelasi keyakinan vs selisih absolut | -0,51 |

## Selisih menurut tingkat kepadatan

| Kebenaran | n | Rata-rata selisih (bias) | MAE |
| --- | --- | --- | --- |
| 0–39% | 57 | -1,9 | 5,3 |
| 40–69% | 31 | -11,7 | 12,6 |
| 70–99% | 33 | -25,5 | 25,5 |
| ≥ 100% | 26 | -38,1 | 38,1 |

## MAE per faktor (terburuk di atas)

| Faktor | Nilai | n | MAE (poin) |
| --- | --- | --- | --- |
| Jumlah penumpang | 161–240 org | 47 | 33,1 |
| Palet pakaian | terang semua | 47 | 24,0 |
| Sebaran | merata | 38 | 20,9 |
| Tata letak | standar | 44 | 20,6 |
| Barang bawaan | 0–13% | 42 | 19,8 |
| Kemiringan kamera | −2° s.d. +2° | 58 | 19,6 |
| Cahaya | silau | 18 | 18,4 |
| Tinggi kamera | 2,10–2,23 m | 51 | 17,4 |
| Tinggi kamera | 2,23–2,37 m | 56 | 17,1 |
| Tinggi kamera | 2,37–2,50 m | 40 | 17,1 |
| Cahaya | siang | 74 | 17,1 |
| Barang bawaan | 27–40% | 50 | 17,0 |
| Kemiringan kamera | +2° s.d. +5° | 40 | 16,9 |
| Cahaya | malam | 55 | 16,9 |
| Sebaran | menumpuk dekat pintu | 53 | 16,8 |
| Tata letak | lebih banyak berdiri | 42 | 16,1 |
| Tata letak | area kursi roda/bagasi | 61 | 15,5 |
| Jumlah penumpang | 81–160 org | 43 | 15,5 |
| Barang bawaan | 14–26% | 55 | 15,3 |
| Sebaran | menumpuk satu sisi | 56 | 15,1 |
| Palet pakaian | beragam | 51 | 15,0 |
| Kemiringan kamera | −5° s.d. −2° | 49 | 14,5 |
| Palet pakaian | gelap semua | 49 | 12,9 |
| Jumlah penumpang | 0–80 org | 57 | 5,3 |

## Tiga temuan terpenting

1. **Makin padat, makin rendah perkiraannya.** Pada kebenaran 0–39% bias hanya -1,9 poin, tetapi pada
   70–99% bias -25,5 poin dan di atas 100% bias -38,1 poin. Dari 68 skenario
   terbaca dengan kebenaran ≥ 75%, sistem hanya melapor jenuh pada 12. Faktor terburuk adalah
   "Jumlah penumpang: 161–240 org" (MAE 33,1). Dugaan kami (belum dibuktikan): kurva kalibrasi dibuat dari
   pola pengisian kerumunan demo (dekat pintu dulu, rapat); pada sebaran acak yang berbeda, lantai yang tertutup per
   penumpang lebih kecil sehingga angka turun. Artinya: untuk gerbong sangat padat, THEMIS cenderung **meremehkan**. Perbaikan yang masuk akal:
   kalibrasi ulang dengan lebih banyak pola sebaran (tetap dengan seed kalibrasi terpisah), dan memakai status
   "Padat" untuk keputusan, bukan angka persen persis.
2. **Silau dan pakaian terang adalah titik lemah, tetapi sistem tahu.** 36 dari 61 skenario silau
   dilaporkan TIDAK PASTI (silau + terang semua: 26; silau + gelap semua: 6; silau + beragam: 4; malam + gelap semua: 5). Pakaian terang semua
   memberi MAE 24,0 poin, pakaian gelap semua 12,9 poin: lantai kabin berwarna terang
   sehingga orang berbaju terang sulit dibedakan dari lantai.
3. **Keyakinan berguna sebagai rem.** Korelasi keyakinan dengan selisih absolut -0,51: saat angka
   meleset jauh, keyakinan cenderung turun. Ini sebabnya gerbong dengan keyakinan < 0,5 ditampilkan "Tidak pasti" di
   layar peron dan tidak dipakai untuk saran. Posisi kamera (tinggi 2,10–2,50 m, miring ±5°) memberi MAE per
   kelompok 14,5–19,6 poin, rentang yang jauh lebih sempit daripada pengaruh kepadatan
   (5,3–38,1 poin). Pemasangan kamera tetap perlu dicek, tetapi bukan sumber galat terbesar.

## Keterbatasan uji

- Variasi tata letak dibuat parametris sederhana (separuh kursi dipakai; satu kotak kursi roda dekat pintu 2),
  bukan model 3D gerbong lain.
- Penumpang langsung ditempatkan di posisi akhir (tanpa berjalan) agar uji cepat.
- Semua ini simulasi; angka di sini bukan akurasi di kereta sungguhan.

Berkas: `docs/generalization/result.json`, `docs/generalization/result.csv`.

---

# Bagian 2 · Status, rekomendasi berbahaya, dan pengaman saturasi

Ditambahkan setelah uji awal. **Angka di Bagian 1 tidak diubah.** Seed uji sama (10000–10199).
Digital twin, bukan kamera nyata.

Status: Lega < 40%, Sedang 40–69%, Padat ≥ 70% (ambang yang sama dengan aplikasi). Skenario TIDAK PASTI
(keyakinan < 0,5) tidak masuk matriks dan dihitung terpisah.

**Rekomendasi berbahaya** = gerbong yang aslinya Padat (≥ 70%, termasuk ≥ 100%) (1) diberi status Lega, (2) dipilih
`bestCar` (papan "PALING LEGA"), atau (3) dijadikan tujuan saran papan `signAdvice`. Karena uji memakai satu gerbong
per skenario, (2) dan (3) diuji pada 1000 rangkaian acak berisi 10 skenario uji berbeda
(urutan acak tetap, seed 2026); (3) dihitung untuk tiap posisi papan 1–10.

## 2a–2c · Sebelum pengaman (run awal, `result.json`)

| Asli \ terdeteksi | Lega | Sedang | Padat | Tidak pasti |
| --- | --- | --- | --- | --- |
| Lega | 54 | 3 | 0 | 18 |
| Sedang | 16 | 15 | 0 | 9 |
| Padat | 1 | 34 | 36 | 14 |

- F1 makro: **0,626** (Lega 0,844, Sedang 0,361, Padat 0,673).
- Rekomendasi berbahaya: **40** — status Lega padahal Padat 1, PALING LEGA ke gerbong
  Padat 9, saran papan ke gerbong Padat 30 (dari 3335 saran pindah).
  Yang menyangkut gerbong ≥ 100%: **1** (PALING LEGA 1).
- Skenario TIDAK PASTI: **41** dari 200.

Karena (b) > 0, pengaman saturasi ditambahkan.

## Pengaman saturasi

Gerbong dikunci (di metrik ini dihitung sebagai kelas Padat) dan **tidak pernah direkomendasikan** bila lantai bebas yang
terlihat di zona kamera terpadat < **0,47** ATAU kepadatan terdeteksi ≥ **0,41**.
Selain itu `bestCar` dan mesin saran dasbor tidak lagi memilih gerbong berstatus Padat.

**Cara memilih ambang (hanya seed kalibrasi 0–199, `raw_calib.json`):** dari 32
gerbong kalibrasi yang aslinya ≥ 100% dan terbaca, ambang kepadatan = pembacaan terendah mereka (41,7%,
dibulatkan ke bawah) dan ambang lantai bebas = lantai bebas zona terpadat terbesar mereka (0,465,
dibulatkan ke atas). Jadi setiap gerbong ≥ 100% di seed kalibrasi pasti terkunci. Seed uji tidak dibaca saat memilih.
Di seed kalibrasi: F1 0,603 → 0,557, rekomendasi berbahaya
118 → 63.

Pembanding (grid di seed kalibrasi, tidak dipakai): ambang dengan F1 tertinggi (hanya kepadatan ≥ 0,63) memberi F1
0,669 tetapi bahaya tetap 118; ambang dengan bahaya nol (hanya kepadatan ≥ 0,30)
mengunci hampir semua gerbong di atas 30% (F1 0,580).

## Sebelum vs sesudah, seed uji yang sama

"Sebelum" dan "Sesudah" dihitung dari tangkapan yang sama (run ulang, `raw_test.json`); run awal tetap
ditampilkan. Run ulang: 193 dari 200 skenario selisih ≤ 1 poin dari run awal (selisih terbesar
38,0 poin, pada skenario yang TIDAK PASTI di kedua run).

| Ukuran | Run awal | Sebelum (run ulang) | Sesudah (pengaman) |
| --- | --- | --- | --- |
| **Rekomendasi berbahaya (total)** | **40** | **48** | **48** |
| · ke gerbong ≥ 100% | **1** | **1** | **0** |
| · status Lega padahal Padat | 1 | 1 | 1 |
| · PALING LEGA ke gerbong Padat | 9 | 6 | 3 |
| · saran papan ke gerbong Padat | 30 / 3335 | 41 / 3297 | 44 / 3374 |
| F1 makro status | 0,626 | 0,620 | 0,611 |
| F1 Lega / Sedang / Padat | 0,84 / 0,36 / 0,67 | 0,84 / 0,36 / 0,66 | 0,85 / 0,12 / 0,86 |
| MAE, semua skenario terbaca (baris sama) | 16,9 poin | 16,9 poin | 14,8 poin |
| MAE cara laporan awal | 17,2 poin | 17,0 poin | 11,6 poin |
| MAE semua skenario apa adanya | 24,2 poin | 24,3 poin | 22,6 poin |
| Bias di gerbong ≥ 100% (semua yang terbaca) | -32,3 poin (n=34) | -32,4 poin (n=34) | -26,9 poin (n=34) |
| Gerbong ≥ 100% terbaca tapi bukan Padat | 9 | 10 | 0 |
| Skenario TIDAK PASTI | 41 / 200 | 41 / 200 | 41 / 200 |
| Gerbong dikunci pengaman | 0 | 0 | 92 |

Catatan ukuran: "MAE cara laporan awal" tidak menilai skenario jenuh yang benar, sehingga baris yang dinilai berbeda
tiap kolom — pembanding yang adil adalah "MAE, semua skenario terbaca". Bias ≥ 100% di Bagian 1 (-38,1)
dihitung hanya pada baris yang dinilai; di sini pada semua gerbong ≥ 100% yang terbaca.

Confusion matrix sesudah pengaman:

| Asli \ terdeteksi | Lega | Sedang | Padat | Tidak pasti |
| --- | --- | --- | --- | --- |
| Lega | 52 | 0 | 5 | 18 |
| Sedang | 12 | 2 | 17 | 9 |
| Padat | 1 | 0 | 70 | 14 |

## Yang jujur perlu dicatat

1. **Rekomendasi ke gerbong ≥ 100% hilang** (1 → 0), dan PALING LEGA ke gerbong Padat turun
   6 → 3. Bias di ≥ 100% membaik -32,4 → -26,9 poin, MAE terbaca
   16,9 → 14,8 poin.
2. **Total rekomendasi berbahaya tidak turun
   (48 → 48).** Semuanya berasal dari 1 gerbong Padat yang terbaca Lega
   (aslinya ≥ 70%, terbaca < 40% dengan lantai bebas zona terpadat di atas ambang) — gerbong itu tidak tertangkap
   pengaman, lalu muncul berulang di banyak rangkaian acak. Saran papan malah sedikit lebih sering mengarah ke sana
   (41 → 44) karena lebih banyak gerbong terkunci Padat sehingga papan lebih sering
   menyarankan pindah.
3. **Harga yang dibayar: status Sedang hampir hilang** (F1 Sedang 0,36 → 0,12; F1 makro
   0,620 → 0,611). Di seed kalibrasi ada gerbong ≥ 100% yang terbaca hanya 41,7%, jadi
   kamera tidak bisa membedakan "Sedang" dari "≥ 100% yang terbaca rendah"; pengaman memilih aman dan mengunci
   keduanya. 5 gerbong yang aslinya Lega ikut terkunci Padat (tidak berbahaya, tetapi menyia-nyiakan ruang).

## Catatan tampilan: "terkunci" ditampilkan sebagai Tidak pasti

Sejak putaran 3, gerbong yang terkunci pengaman **tidak lagi ditampilkan "≥75%"**. Di aplikasi (Lab Kamera, dasbor
2D/3D, Isyarat Peron layar dan LED, Ruang Kendali — sejak putaran 4 hanya untuk angka dari pipeline kamera, lihat
Bagian 4) gerbong itu tampil **"Tidak pasti · tidak disarankan"** dengan
warna tidak pasti (#8A93A8), ikon status tidak pasti, dan teks kecil "lantai tertutup, kamera tidak bisa memastikan";
LED-nya tiga segmen abu-abu yang diam. Alasannya: pembacaan kamera di atas ambang tidak cukup untuk menyebut angka
atau kelas yang pasti (gerbong ≥ 100% bisa terbaca serendah 41,7%).

**Metrik di bagian ini tidak diubah.** Evaluasi tetap menghitung gerbong terkunci sebagai kelas Padat
(`src/cabin/genEval.ts`, semantik dibekukan), dan `compare.json` dihitung ulang dengan hasil identik. Untuk
"rekomendasi berbahaya" tampilan baru tidak mengubah apa pun: gerbong terkunci tetap tidak pernah jadi `bestCar`
atau tujuan saran, dan papan di posisi gerbong terkunci tetap menunjuk gerbong Lega terdekat seperti papan di posisi
gerbong Padat sebelumnya.

Berkas: `raw_calib.json` (seed kalibrasi), `raw_test.json` (seed uji, data mentah), `guard_selection.json`
(pemilihan ambang), `compare.json` (tabel di atas). Skrip: `scripts/gen-run.mjs` → `gen-guard.mjs` →
`gen-compare.mjs` → `gen-report.mjs`. Tabel yang sama tampil di `/#/uji?bagian=generalisasi`.

---

# Bagian 3 · Kasus gerbong 77,5% yang terbaca 37,7%

Satu-satunya gerbong Padat di seed uji yang lolos kedua ambang: seed 10185. Semua 48 rekomendasi
berbahaya "sesudah" di Bagian 2 berasal dari gerbong ini. **Ambang tidak diubah; seed uji hanya dibaca untuk
penjelasan ini.** Semua angka di bawah dihitung dari `raw_test.json` dan `raw_calib.json` oleh `scripts/gen-report.mjs`.

**Kondisi skenario:** 155 penumpang (kebenaran 77,5%), tata letak standar, kamera 2,47 m,
miring 4,8°, cahaya siang, palet pakaian terang semua, barang bawaan 0,11,
sebaran merata. Terbaca **37,7%** dengan keyakinan **0,94** (jadi dianggap pasti, bukan
TIDAK PASTI). Rasio terbaca/kebenaran 0,49.

| Kamera | Lantai tertutup | Lantai bebas | Piksel terbaca | Keyakinan |
| --- | --- | --- | --- | --- |
| CAM 1 | 46% | 0,54 | 97% | 0,93 |
| CAM 2 | 31% | 0,69 | 99% | 0,95 |
| CAM 3 | 40% | 0,60 | 98% | 0,94 |
| CAM 4 | 45% | 0,55 | 98% | 0,94 |

Lantai tertutup gabungan 41%; lantai bebas zona terpadat 0,537.

## Faktor penyebab

Pembanding: 50 gerbong kalibrasi yang aslinya Padat tetapi di bawah 100% (70–99%) dan terbaca. Angka = rata-rata
rasio terbaca/kebenaran (rata-rata semua: 0,69). Ini perbandingan satu faktor sekaligus, bukan model sebab-akibat.

| Faktor | Nilai di kasus ini | Rasio kelompok kasus | Semua kelompok | Ikut menurunkan? |
| --- | --- | --- | --- | --- |
| Palet pakaian | terang semua | 0,58 (n=13) | terang semua 0,58 · gelap semua 0,70 · beragam 0,75 | **menurunkan bacaan** |
| Cahaya | siang | 0,69 (n=16) | malam 0,61 · siang 0,69 · silau 0,82 | netral |
| Sebaran | merata | 0,66 (n=13) | satu-sisi 0,66 · merata 0,66 · dekat-pintu 0,75 | **menurunkan bacaan** |
| Tata letak | standar | 0,65 (n=19) | standar 0,65 · kursi-roda 0,65 · lebih-berdiri 0,76 | **menurunkan bacaan** |
| Tinggi kamera | 2,47 m | 0,65 (n=15) | ≥ 2,4 m 0,65 · < 2,4 m 0,70 | **menurunkan bacaan** |
| Kemiringan kamera | 4,8° | 0,75 (n=14) | miring < 3° 0,67 · miring ≥ 3° 0,75 | tidak (justru menaikkan) |
| Barang bawaan | 0,11 | 0,66 (n=15) | < 0,15 0,66 · ≥ 0,15 0,70 | **menurunkan bacaan** |

Bacaan:

1. **Pakaian terang adalah faktor terkuat.** Kelompok palet terang punya rasio terendah. Dugaan mekanismenya (belum
   diuji terpisah): lantai kabin abu-abu muda (#a9a49a) dan segmentasi membandingkan tiap piksel dengan acuan lantai
   kosong, sehingga bagian baju putih/abu muda yang terkena bayangan dari atas mirip lantai dan tidak dihitung
   "tertutup". Pada cahaya siang (bukan silau)
   tidak ada piksel jenuh yang menandai area itu "tak terbaca": piksel terbaca tetap 97%–99%
   dan keyakinan tetap tinggi. Kamera salah dengan yakin.
2. **Sebaran merata** membuat tidak ada zona yang jenuh: tiap kamera masih melihat 54%–69% lantai bebas.
3. Kamera tinggi (2,47 m) dan barang bawaan sedikit (0,11) sedikit menurunkan bacaan: orang tampak lebih
   kecil dan tidak ada koper yang ikut menutup lantai. Cahaya siang dan kemiringan 4,8° bukan penyebab (kelompoknya
   tidak lebih rendah dari rata-rata).
4. Rasio 0,49 masih di dalam sebaran kalibrasi (5 dari 50 gerbong kalibrasi 70–99% punya rasio ≤ itu), jadi ini bukan
   kegagalan aneh: kamera piksel memang meremehkan gerbong padat, dan kasus ini berada di ujung bawahnya.

## Kenapa kedua ambang tidak menangkapnya

- **Ambang kepadatan (≥ 0,41):** terbaca 0,377, di bawah ambang. Ambang ini dipilih dari
  pembacaan terendah gerbong yang aslinya **≥ 100%**. Gerbong 77,5% memang Padat, tetapi tidak ≥ 100%; dengan rasio
  0,49 ia jatuh ke 37,7%. Di seed kalibrasi pun ada 2 gerbong 70–99% yang terbaca di bawah ambang ini
  (1 di antaranya lolos kedua ambang). Batasnya diketahui sejak kalibrasi.
- **Ambang lantai bebas (< 0,47):** lantai bebas zona terpadat 0,537, di atas ambang. Ambang ini menangkap
  kejenuhan, yaitu lantai yang hampir habis di satu zona. Dengan 155 penumpang yang tersebar merata dan pakaian yang
  sebagian terbaca sebagai lantai, tidak ada zona yang mendekati jenuh.
- Agar kasus ini tertangkap, ambang kepadatan harus ≤ 0,377 atau ambang lantai bebas > 0,537. Itu
  **tidak dilakukan** karena berarti menyetel ulang dengan melihat seed uji. Grid di seed kalibrasi (Bagian 2) sudah
  menunjukkan harga ambang seketat itu: bahaya nol baru tercapai bila hampir semua gerbong di atas 30% dikunci.

Langkah yang jujur berikutnya (belum dikerjakan): uji kamera nyata dengan pakaian terang di lantai terang, dan fitur
yang tidak bergantung pada warna (misalnya tepi/tekstur atau hitungan kepala) sebagai sinyal kedua.

---

# Bagian 4 · Putaran 4: sapuan ambang kepadatan dan cakupan kunci

Putaran 3 terlalu ketat di aplikasi: setiap gerbong dengan angka ≥ 41% (termasuk angka skenario yang tidak punya
piksel) tampil "Tidak pasti", sehingga Jam Sibuk tidak punya saran dan Ruang Kendali kosong. Dua perbaikan:

1. **Ambang kepadatan disapu ulang HANYA di seed kalibrasi** (0–199, `scripts/gen-sweep.mjs`,
   `sweep_density.json`): 0,40–0,80, langkah 0,01. Untuk tiap ambang kepadatan dicari ambang
   lantai bebas terendah (0,00–0,60) yang memberi **0 rekomendasi ke gerbong ≥ 100%** (status Lega, PALING LEGA, atau
   tujuan saran papan; 1000 rangkaian acak). Dipilih ambang kepadatan **tertinggi** yang masih memenuhi itu.
2. **Kunci hanya untuk angka dari pipeline kamera** (Lab Kamera, gerbong dasbor yang diisi dari Lab, uji
   generalisasi). Skenario dasbor tanpa piksel memakai keyakinan skenarionya sendiri (keyakinan < 0,5 → TIDAK PASTI).

**Ambang terpilih: lantai bebas zona terpadat < 0,47 ATAU kepadatan terukur ≥ 0,80.**

Temuan sapuan: untuk setiap ambang kepadatan dari 0,42 sampai 0,80, syarat 0 rekomendasi ke gerbong ≥ 100% baru
terpenuhi bila ambang lantai bebas 0,47 ikut dipakai, dan hasil kalibrasinya identik (121 gerbong terkunci,
bahaya 63). Artinya **yang bekerja di seed kalibrasi adalah syarat lantai bebas**; syarat kepadatan 0,41 di putaran 3
tidak menambah kunci apa pun di seed kalibrasi. Tanpa syarat lantai bebas, hanya ambang kepadatan ≤ 0,41 yang memberi 0.

| Ambang kepadatan | Lantai bebas terendah yang perlu | Ke ≥ 100% | Total bahaya | F1 makro | Terkunci | Tanpa lantai: ke ≥ 100% | Tanpa lantai: bahaya | Tanpa lantai: F1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0,40 | < 0,00 | 0 | 105 | 0,543 | 110 | 0 | 105 | 0,543 |
| 0,41 | < 0,00 | 0 | 105 | 0,559 | 109 | 0 | 105 | 0,559 |
| 0,42 | < 0,47 | 0 | 63 | 0,557 | 121 | 2 | 110 | 0,569 |
| 0,50 | < 0,47 | 0 | 63 | 0,557 | 121 | 4 | 118 | 0,656 |
| 0,60 | < 0,47 | 0 | 63 | 0,557 | 121 | 4 | 118 | 0,642 |
| 0,70 | < 0,47 | 0 | 63 | 0,557 | 121 | 4 | 118 | 0,603 |
| 0,80 | < 0,47 | 0 | 63 | 0,557 | 121 | 4 | 118 | 0,603 |

(Seluruh 41 baris ada di `sweep_density.json`.)

## Seed uji (10000–10199), dijalankan sekali dengan ambang terpilih

| Run | Rekomendasi ke gerbong ≥ 100% | bestCar ke Padat | Saran papan ke Padat | Total berbahaya | F1 makro | F1 Sedang | MAE (semua terbaca) | Bias ≥ 100% | Terkunci |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Run awal (tanpa pengaman) | **1** | 9 | 30 / 3335 | **40** | 0,626 | 0,36 | 16,9 | -32,3 | 0 |
| Ambang ketat putaran 3 (lantai < 0,47 atau kepadatan ≥ 0,41) | **0** | 3 | 44 / 3374 | **48** | 0,611 | 0,12 | 14,8 | -26,9 | 92 |
| Ambang baru (lantai < 0,47 atau kepadatan ≥ 0,80) | **0** | 3 | 44 / 3374 | **48** | 0,631 | 0,18 | 14,8 | -26,9 | 91 |

Angka "ambang ketat putaran 3" sama dengan kolom "Sesudah" di Bagian 2 (putaran 3 hanya mengubah tampilan, bukan
metrik). Bias ≥ 100% dalam poin (n=34). Rekomendasi ke gerbong ≥ 100% tetap **0** di seed uji; gerbong terkunci
92 → 91, sehingga F1 Sedang naik sedikit (0,12 → 0,18). Kasus 77,5% → 37,7% (Bagian 3) tetap lolos dengan ambang
baru: pembacaannya jauh di bawah 0,80 dan lantai bebasnya di atas 0,47.

## Jalur angka per layar

| Layar | Sumber angka | Kunci "Tidak pasti · tidak disarankan" | Tidak pasti lain |
| --- | --- | --- | --- |
| Lab Kamera | pipeline kamera (piksel) | ya, kedua syarat | keyakinan kamera < 0,5 |
| Dasbor 2D/3D, deret gerbong, panel | skenario; gerbong yang dibuka di Lab memakai angka Lab | hanya gerbong dari Lab yang terkunci | keyakinan < 0,5 |
| Isyarat Peron (layar, LED, papan 3D) | snapshot dasbor saat pintu tertutup | hanya gerbong dari Lab yang terkunci | keyakinan < 0,5, data basi |
| Ruang Kendali | simulasi armada (tanpa piksel) | tidak pernah | kamera bermasalah (keyakinan 0,45) |
| Uji generalisasi | pipeline kamera, 200 skenario | ya, kedua syarat | keyakinan < 0,5 |
| Uji 2D/3D | soal acak (tanpa piksel) | tidak pernah | – |


## Bagian 5 · Fusi sensor beban (SIMULASI · sensor beban belum diuji nyata)

Bagaimana jika gerbong juga punya sensor beban (misalnya dari suspensi)? Ini simulasi, bukan pengukuran.

- **Asumsi:** beban terbaca = kebenaran × (1 + ε), ε ~ normal(0; σ = 0,10). Pada gerbong penuh (100% kapasitas)
  simpangan bakunya 10% kapasitas. Derau diundi dari seed skenario, terpisah dari derau kamera.
- **Aturan:** beban ≥ ambang → gerbong dikunci minimal Padat dan tidak pernah disarankan (juga bila kamera tidak pasti).
  Dipasang di atas pengaman kamera (ambang baru Bagian 4).
- **Ambang:** disapu 75–150% (langkah 1) HANYA di seed kalibrasi 0–199. Kriteria: 0 rekomendasi ke gerbong ≥100% dan total
  rekomendasi berbahaya terkecil; bila sama, ambang TERTINGGI (paling sedikit mengunci). Terpilih **93%**.

Cuplikan sapuan (seed kalibrasi; tanpa fusi: total berbahaya 63, F1 makro 0,557):

| Ambang beban | ke ≥100% | Total berbahaya | F1 makro | Dikunci fusi |
| --- | --- | --- | --- | --- |
| 75% | 0 | 0 | 0,568 | 82 |
| 80% | 0 | 0 | 0,568 | 73 |
| 85% | 0 | 0 | 0,568 | 63 |
| 90% | 0 | 0 | 0,566 | 53 |
| 93% | 0 | 0 | 0,566 | 48 |
| 94% | 0 | 63 | 0,560 | 46 |
| 95% | 0 | 63 | 0,559 | 42 |
| 100% | 0 | 63 | 0,558 | 33 |
| 110% | 0 | 63 | 0,557 | 19 |
| 120% | 0 | 63 | 0,557 | 6 |
| 150% | 0 | 63 | 0,557 | 0 |

Total berbahaya di kalibrasi melompat dari 0 ke 63 begitu ambang naik 1 poin
di atas 93%: pilihan ini rapuh, karena hanya beberapa gerbong kalibrasi yang menentukannya.

Seed uji 10000–10199, dijalankan sekali:

| Kolom | ke ≥100% | Lega padahal Padat | PALING LEGA ke Padat | saran papan ke Padat | Total berbahaya | F1 makro | F1 Sedang | MAE terbaca | Bias ≥100% | Dikunci kamera | Dikunci fusi | Tidak pasti |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tanpa fusi (ambang baru) | 0 | 1 | 3 | 44 dari 3374 | 48 | 0,631 | 0,18 | 14,8 | -26,9 | 91 | 0 | 41 |
| Dengan fusi (≥ 93%) | 0 | 1 | 3 | 49 dari 3887 | 53 | 0,637 | 0,18 | 14,8 | -26,9 | 91 | 55 | 28 |

Kasus 77,5% → 37,7% (seed 10185): beban terbaca 89,8%. **Tidak tertangkap**: 89,8% di bawah ambang 93%, status tetap Lega.

Apa adanya: dengan fusi, gerbong yang tadinya "tidak pasti" (kamera) tetapi beban tinggi jadi Padat, sehingga F1 Padat naik
dan skenario tidak pasti turun (41 → 28). Karena lebih banyak gerbong yang statusnya pasti, papan
lebih sering memberi saran (3374 → 3887), dan saran papan ke gerbong Padat ikut naik
(44 → 49); total berbahaya 48 → 53. MAE dan bias tidak berubah
karena fusi tidak mengubah angka kamera yang terbaca, hanya status dan kunci.


## Bagian 6 · Preset kamera: Desain THEMIS 4 fisheye vs Armada CLI-125 2 CCTV

Pertanyaan: kalau THEMIS memakai CCTV yang sudah ada di armada (2 kamera di ujung gerbong, sudut lebar ±110°), seberapa
baik hasilnya dibanding desain THEMIS (4 fisheye 180° di plafon, menghadap ke bawah)? Digital twin, bukan kamera nyata.

- **Preset 2 CCTV (simulasi):** kamera di ketinggian 2,25 m, 25 cm dari dinding ujung, sumbu optik 30° di bawah
  horizontal menghadap ke tengah gerbong, lensa sudut lebar 110° (model equidistant). Tiap kamera menghitung separuh gerbong.
  Variasi uji (tinggi, kemiringan, cahaya, pakaian, barang, sebaran) sama persis dengan uji 4 fisheye.
- **Sama untuk kedua preset:** seed uji 10000–10199, kurva kalibrasi lantai-tertutup → okupansi, pengaman kamera
  (lantai bebas < 0,47 atau kepadatan ≥ 0,80), 1000 rangkaian acak. Tidak ada penyetelan ulang untuk 2 CCTV,
  jadi ini perbandingan "pasang saja", bukan batas terbaik 2 CCTV.

| Ukuran | Desain THEMIS · 4 fisheye | Armada CLI-125 · 2 CCTV |
| --- | --- | --- |
| MAE, semua skenario terbaca (poin) | 14,8 | 17,1 |
| Bias di gerbong ≥100% (poin) | -26,9 (n=34) | -18,0 (n=34) |
| F1 makro status | 0,631 | 0,544 |
| F1 Lega / Sedang / Padat | 0,85 / 0,18 / 0,86 | 0,86 / 0,00 / 0,77 |
| Rekomendasi berbahaya (total) | 48 | 0 |
| · ke gerbong ≥100% | 0 | 0 |
| · Lega padahal Padat | 1 | 0 |
| · PALING LEGA ke Padat | 3 | 0 |
| · saran papan ke Padat | 44 dari 3374 | 0 dari 3411 |
| Lantai berdiri terlihat, gerbong kosong (%) | 100,0 | 100,0 |
| Lantai terbaca rata-rata per kamera, skenario uji (%) | 94,9 | 95,4 |
| Lantai bebas terlihat, rata-rata skenario terbaca (%) | 52,4 | 42,3 |
| Lantai tertutup terukur di gerbong ≥100% (%) | 81,0 | 86,5 |
| Skenario tidak pasti | 41 dari 200 | 41 dari 200 |
| Gerbong dikunci pengaman | 91 | 110 |

Data 4 fisheye = raw_test.json yang sama dengan Bagian 2–5. Setelah model lensa dibuat bisa diganti preset, run ulang 4 fisheye
di seed yang sama memberi 194 dari 200 skenario selisih ≤ 1 poin (maks 38,3), MAE 14,8, total berbahaya 48:
profil keterulangan sama seperti run ulang sebelumnya, jadi preset bawaan tidak berubah.

"Lantai berdiri terlihat" dihitung dari geometri lensa (sel lantai 25 cm yang punya setidaknya satu piksel kamera).
Pada CCTV ujung, sebagian besar lantai terlihat dengan sudut rendah, sehingga satu penumpang menutupi lantai di belakangnya:
lantai yang "tertutup" di gambar lebih luas daripada lantai yang benar-benar diinjak.
