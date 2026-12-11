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
