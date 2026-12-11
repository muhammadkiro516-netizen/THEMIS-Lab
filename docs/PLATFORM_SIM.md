# Simulasi peron: tanpa vs dengan THEMIS

Data simulasi, bukan pengukuran. Asumsi tidak diubah: 600 penumpang tiba dalam 3 menit lewat tangga,
sebaran σ = 1 posisi gerbong, yang memperhatikan layar bergeser ke gerbong berstatus lebih lega paling jauh 2 gerbong,
isi kereta = snapshot × 0,6, 3 pintu per sisi. Snapshot = skenario Jam Sibuk (bawaan layar peron), tangga di gerbong 3–4.
Angka di tabel: rata-rata (rentang) dari 21 seed: 12 dan 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21. Dibuat oleh `scripts/platform-sim-report.mjs`.

## Kenapa angka seed 12 identik persis

Bukan bug hitungan. Di seed 12 boarding per gerbong tanpa THEMIS: 19, 89, 203, 185, 92, 12, 0, 0, 0, 0; dengan THEMIS:
19, 89, 203, 185, 75, 9, 17, 3, 0, 0. Ada 20 penumpang yang bergeser (dari 150 yang memperhatikan), semuanya dari
gerbong 5–6 ke 7–8. Tiga ukuran ringkasan tidak tersentuh:

- **Gerbong terpadat** = gerbong 3 (di depan tangga). Penumpang di gerbong 2–4 tidak punya gerbong yang lebih lega dalam
  jarak 2 gerbong: status Jam Sibuk PPPPPPSSSS (P = Padat, S = Sedang), jadi gerbong 1–6 semuanya Padat.
- **Terlega** = gerbong 10, yang tidak didatangi siapa pun (terlalu jauh dari tangga) di kedua kondisi.
- **Indeks waktu naik** = antrean pintu terpanjang, yaitu di gerbong 3 juga.

Papan peron di posisi tangga juga tidak memberi saran: `signTarget` untuk posisi 1–6 = tidak ada, tidak ada, tidak ada, tidak ada, tidak ada, tidak ada
("Semua gerbong dekat sini padat"). Yang bergeser di simulasi membaca baris status di layar (gerbong 7–10 Sedang), bukan papan.

## Bug yang ditemukan dan diperbaiki: zona diam diabaikan

Aplikasi berhenti memberi saran 30 detik sebelum kereta tiba (zona diam, layar "tetap di posisi"). Simulasi lama
tetap menggeser penumpang yang tiba di 30 detik terakhir itu. Sekarang mereka tidak bergeser. Di seed 12, 22
penumpang yang memperhatikan tiba di zona diam. Perbaikan ini membuat simulasi lebih ketat terhadap THEMIS, bukan lebih baik.
Tes baru (`src/engine/__tests__/platformSim.test.ts`) membuktikan: bila ada gerbong lebih lega dalam 2 gerbong, yang
memperhatikan pindah ke sana (hanya mereka, maks 2 gerbong, ke status yang lebih lega), yang tiba di zona diam tidak pindah.

## Hasil utama (25% memperhatikan, Jam Sibuk, tangga 3–4)

| Versi | Gerbong terpadat tanpa | dengan | Selisih terpadat–terlega tanpa | dengan | Indeks waktu naik tanpa | dengan | Bergeser (org) | Identik persis |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sesudah perbaikan | 161,6% (153–168%) | 161,6% (153–168%) | 127,4 (119–134) | 127,4 (119–134) | 77,8 (72–83) | 77,8 (72–83) | 19,7 | 21/21 |
| Sebelum perbaikan (zona diam diabaikan) | 161,6% (153–168%) | 161,6% (153–168%) | 127,4 (119–134) | 127,4 (119–134) | 77,8 (72–83) | 77,8 (72–83) | 23,9 | 21/21 |

## Bagaimana jika (bukan asumsi utama): porsi yang memperhatikan layar

| Porsi | Gerbong terpadat tanpa | dengan | Selisih terpadat–terlega tanpa | dengan | Indeks waktu naik tanpa | dengan | Bergeser (org) | Identik persis |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 10% memperhatikan | 161,6% (153–168%) | 161,6% (153–168%) | 127,4 (119–134) | 127,4 (119–134) | 77,8 (72–83) | 77,8 (72–83) | 7,7 | 21/21 |
| 25% memperhatikan | 161,6% (153–168%) | 161,6% (153–168%) | 127,4 (119–134) | 127,4 (119–134) | 77,8 (72–83) | 77,8 (72–83) | 19,7 | 21/21 |
| 50% memperhatikan | 161,6% (153–168%) | 161,6% (153–168%) | 127,4 (119–134) | 127,4 (119–134) | 77,8 (72–83) | 77,8 (72–83) | 40,9 | 21/21 |

## Diagnostik: posisi tangga dan pola kepadatan (25% memperhatikan)

Bukan pengganti asumsi; hanya untuk melihat kapan layar bisa membantu.

| Kondisi | Gerbong terpadat tanpa | dengan | Selisih terpadat–terlega tanpa | dengan | Indeks waktu naik tanpa | dengan | Bergeser (org) | Identik persis |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Jam Sibuk, tangga 6–7 | 147,4% (139–154%) | 142,4% (133–153%) | 113,0 (103–120) | 108,0 (99–119) | 77,8 (72–83) | 75,8 (70–83) | 41,7 | 6/21 |
| Jam Sibuk, tangga di kedua ujung | 157,4% (144–171%) | 157,4% (144–171%) | 116,0 (102–129) | 116,0 (102–129) | 79,8 (74–86) | 79,8 (74–86) | 0,0 | 21/21 |
| Tidak Merata, tangga 3–4 | 155,5% (149–164%) | 134,6% (127–145%) | 152,8 (145–161) | 131,9 (124–142) | 77,8 (72–83) | 63,9 (58–69) | 101,3 | 0/21 |

## Kesimpulan apa adanya

Dengan bawaan (Jam Sibuk, tangga 3–4) layar peron **tidak menurunkan** gerbong terpadat, selisih, maupun indeks waktu naik di
21 dari 21 seed. Alasannya struktural, bukan bug: gerbong di depan tangga dan semua gerbong dalam 2 gerbong
darinya sama-sama Padat, sehingga tidak ada tempat yang lebih lega untuk dituju dalam batas jalan 2 gerbong. Layar hanya bisa
membantu bila ada gerbong yang lebih lega dekat titik masuk (lihat tabel diagnostik).
