# Perubahan final THEMIS (cabang `final/12des`)

Dikerjakan dari `themis-final-pack/PROMPT_FINAL_CLAUDE_CODE.md` dan `specs/01–10`. Semua data di aplikasi adalah
**data simulasi**.

URL produksi: **https://themis-ai4sdgs-kelompok37.vercel.app** (deploy 11 Des 2026; `/#/`, `/#/dashboard`, `/#/peron`,
`/#/kendali`, `/#/uji` dicek: status 200, konsol 0 galat).

Git: `final/12des` sudah di-merge ke `main` (lokal). `git push origin main` **ditolak** (403, akun ini tidak punya hak
tulis ke `reynaldo0/THEMIS`); tidak dipaksa. Semua cabang disimpan di `../themis-final.bundle`.

## Status fase

| Fase | Isi | Status |
| --- | --- | --- |
| A | Lab Kamera: teks, font Barlow / Barlow Semi Condensed / IBM Plex Mono, garis polos, animasi (spec 06) | Selesai |
| B | Mesin fase perjalanan + zona diam, snapshot saat pintu tertutup (spec 02) | Selesai |
| C | Isyarat Peron: papan + LED pintu di 3D, preset kamera Peron, halaman `/#/peron` (spec 01) | Selesai |
| D | Aksesibilitas: StatusGlyph 4 penanda, simulasi buta warna, bantuan pindah gerbong, gerak dikurangi (spec 03) | Selesai |
| E | 2D Petugas sebagai bawaan, tur baru, grafik 30 titik berlabel jam, panel waktu berhenti + uji pengaman, perbaikan bug (spec 04 §1, spec 07) | Selesai |
| K | Ruang Kendali multi-kereta, 4 peran, aturan wewenang, log audit (spec 09) | Selesai |
| L | Mode pengumuman Petugas/Otomatis, ID/EN, label "Otomatis"/"Disetujui petugas" (spec 10) | Selesai |
| F | `/#/uji` 2D lawan 3D (spec 04 §2) | Selesai (belum ada data peserta — sengaja tidak ada data contoh) |
| G | Uji generalisasi 50/200 skenario (spec 05) | Selesai, hasil di `docs/GENERALIZATION.md` |
| H | Simulasi peron tanpa vs dengan Isyarat Peron (spec 01 §4) | Selesai |
| I | Landing: baris hero, seksi Isyarat Peron + QR ke `/#/peron`, Kenapa kami yakin, README | Selesai |
| J | Screenshot 01–18 + sebelum/sesudah, video demo, dokumen ini | Selesai |

Uji otomatis: `npx tsc -b` hijau, `npm run build` hijau, `npx vitest run` 38 tes lulus (9 berkas).
Konsol browser pada skrip screenshot: 0 galat (sisa peringatan `THREE.Clock` berasal dari pustaka three/drei).

## Keputusan yang diambil sendiri

1. **Port dev** tetap 3200 (dari `vite.config`), bukan 5173.
2. **Kecepatan simulasi** 1× / 6× / 20×, bawaan 6× agar fase perjalanan terlihat dalam demo singkat; mode `?shot=1`
   memakai 1× supaya screenshot stabil. Hitung mundur di layar adalah detik simulasi.
3. **Gerbong wanita** = gerbong 1 dan 10 (`WOMEN_CARS`).
4. **Skor saran**: "keyakinan" lama sebenarnya skor gabungan. Sekarang label "skor" (masih nyaman + ruang kosong −
   jarak) dan "keyakinan kamera" ditampilkan terpisah; peringkat diuji menurun monoton.
5. **Posisi tangga** per stasiun (`stairsAt`) adalah perkiraan demo, ditulis jelas di UI.
6. **Snapshot ditandai "perkiraan"** bila umurnya lebih dari satu antarstasiun.
7. **Pengaman waktu berhenti**: rata-rata 5 berhenti terakhir di satu stasiun > dasar + 5% → layar peron stasiun itu
   "Info gerbong dinonaktifkan sementara". Sakelar "Uji pengaman" (+6 dtk) ada di tab Sistem untuk demo.
8. **Ruang Kendali**: armada 24 rangkaian dimulai sudah berjalan 5 menit simulasi agar antrean tidak kosong; jam
   simulasi mulai 06.30. Pembatas beban kerja dan kedaluwarsa kartu memakai detik simulasi.
9. **Uji 2D/3D**: di mode uji semua petunjuk jawaban disembunyikan (panah saran, label "Tujuan pindah", papan
   "PALING LEGA"), kamera 3D tetap membingkai 10 gerbong. Waktu dihitung dua bingkai setelah data dimuat.
10. **Uji generalisasi**: variasi tata letak parametris sederhana (separuh kursi dipakai; kotak kursi roda dekat
    pintu 2), bukan model 3D baru. Kamera miring/beda tinggi diterapkan saat render; pipeline tetap memakai kalibrasi
    nominal. Fusi 4 kamera dipindah ke satu fungsi `fuse()` yang dipakai demo dan uji (logika tidak diubah).
    Skenario berkeyakinan < 0,5 dilaporkan terpisah ("TIDAK PASTI") — MAE semua skenario apa adanya tetap dicantumkan.
11. **QR** dibuat oleh encoder kecil sendiri (`src/lib/qr.ts`) agar tidak menambah dependensi; diverifikasi dengan
    `BarcodeDetector` Chrome (versi 1, 4, 7 terbaca benar). QR mengikuti alamat situs yang sedang dibuka.
12. **Parameter URL demo**: `phase`, `scenario`, `view`, `focus=peron`, `cvd`, `lab`, `labn`, `role`, `tab=sim`.
13. **MP4**: `ffmpeg` sistem tidak ada; video dikonversi lewat MediaRecorder Chrome (H.264, 1920 px, 1:45).
    Video (`docs/shots/final/demo_final.webm` dan `.mp4`) tidak dimasukkan ke git karena mp4 > 100 MB; ada di
    `~/Desktop/THEMIS_final_shots.zip`. Buat ulang dengan `node scripts/demo-video.mjs`.
14. **Ruang Kendali di HP**: tab peran memakai label pendek (Operator / Peron / PKD / Teknisi) di bawah 768 px.
15. **`.vercelignore`** mengecualikan `docs/shots`, `docs/generalization`, video, dan paket spesifikasi dari unggahan
    Vercel (batas 100 MB per berkas); situs tidak membutuhkannya.
16. **Screenshot** dibuat ulang dengan `node scripts/shots.mjs` (subset: `SHOTS=09,16 node scripts/shots.mjs --no-build`).
    `lab_sebelum_sesudah.png` memakai ukuran dan jumlah penumpang yang sama dengan gambar acuan (1440×900, 200 org).

## Checklist spec 06 (Lab Kamera)

- [x] Barlow untuk UI, Barlow Semi Condensed untuk angka besar (`tabular-nums`), IBM Plex Mono untuk nilai teknis;
      font lama (Inter, JetBrains Mono, Plus Jakarta Sans) dihapus.
- [x] Judul panel huruf kalimat; kapital hanya untuk status dan label kamera.
- [x] Teks: "Seret untuk memutar · klik kubah untuk memilih kamera", tab "Scan / Lantai / Asli",
      "Mengikuti skenario dasbor", "Dihitung dari piksel kamera, bukan dari jumlah penumpang simulasi."
- [x] Koma desimal (0,97) dan satuan selalu ada.
- [x] Garis kuning putus-putus → garis polos tipis bergradasi; pemisah CAM di denah → garis polos + label CAM.
- [x] Palet dipertahankan; area tertutup diberi arsir, area tak terbaca diberi titik.
- [x] StatusGlyph di kartu hasil Lab.
- [x] Angka bergulir 350 ms; chip gerbong berkilat sekali saat berubah dan terangkat dengan garis bawah oranye saat
      dipilih; denyut kubah kamera aktif; transisi cahaya 400 ms dan monitor berkedip padam; tooltip denah
      "CAM n · X% tertutup · keyakinan 0,94"; penghitung "±N org berpindah".
- [x] Panel Sistem hanya angka terukur: fps, ms per tangkapan, ms segmentasi worker, kamera aktif/total.
- [x] `prefers-reduced-motion` dihormati (denyut, kamera terbang dipotong langsung).
- [x] `docs/shots/final/lab_sebelum_sesudah.png`.

## fps sebelum / sesudah

Diukur 11 Des 2026 di Mac ini, Chrome headless (GPU Metal), 1920×1080, 6 detik `requestAnimationFrame` per halaman,
build produksi. "Sebelum" = commit `099731b` (awal cabang), "sesudah" = cabang `final/12des`.

| Halaman | Sebelum | Sesudah |
| --- | --- | --- |
| Dasbor 3D Twin | 60,0 fps · p95 16,8 ms · 0% bingkai > 20 ms | 60,0 fps · p95 16,8 ms · 0% bingkai > 20 ms |
| Dasbor 2D | 60,0 fps · p95 16,7 ms · 0% | 60,0 fps · p95 16,7 ms · 0% |
| Lab Kamera (gerbong 3) | 60,0 fps · p95 16,7 ms · 0% | 60,0 fps · p95 16,8 ms · 0% |

Keduanya mentok di batas vsync 60 Hz, jadi tidak ada penurunan yang terukur. Angka ini dari satu mesin; laptop yang
lebih lemah bisa berbeda (render adaptif tetap aktif). Skrip ukur ada di catatan sesi, bukan di repo.

## Perlu diperhatikan saat demo

- Buka `/#/dashboard`: tampilan bawaan 2D. Indikator perjalanan di header selalu terlihat; tombol 1×/6×/20×.
- Menjelang stasiun panel berubah menjadi "Saran ditahan · kereta mendekati {stasiun}", saat berhenti
  "… pintu terbuka". Ini disengaja (zona diam).
- "Jalankan saran" di Lab hanya aktif saat kereta berjalan; demo otomatis 70 dtk melompat ke fase berjalan sendiri.
- Uji generalisasi 200 skenario butuh ±1–2 menit dan menahan animasi Lab selama berjalan.
- Hasil uji 2D/3D baru ada setelah orang sungguhan mengerjakannya; jangan mengutip angka sebelum ada data.
- Suara pengumuman memakai suara browser; bila tidak ada suara Indonesia, panel memberi tahu.

## Putaran 2 · status, rekomendasi berbahaya, pengaman saturasi (11 Des 2026)

- Uji generalisasi dievaluasi ulang pada seed uji yang SAMA (10000–10199): confusion matrix 3×3 Lega/Sedang/Padat,
  F1 makro, "rekomendasi berbahaya" (gerbong yang aslinya Padat/≥100% diberi Lega, jadi PALING LEGA, atau jadi tujuan
  saran papan), jumlah TIDAK PASTI. Rincian dan angka: `docs/GENERALIZATION.md` Bagian 2. Bagian 1 tidak diubah.
- **Pengaman saturasi** (`src/cabin/vision.ts`, `SAT_GUARD`): lantai bebas di zona kamera terpadat < 0,47 ATAU
  kepadatan terukur ≥ 0,41 → status dikunci Padat (≥75%) dan gerbong tidak pernah direkomendasikan. Ambang = selubung
  32 gerbong ≥100% di seed kalibrasi 0–199 (`scripts/gen-guard.mjs`); seed uji tidak dipakai.
- `bestCar` dan mesin saran dasbor (`rankTargets`) tidak lagi memilih gerbong berstatus Padat / terkunci;
  `signTarget` dipisah dari `signAdvice` agar bisa diuji.
- Lab Kamera menampilkan "dikunci pengaman" bila kuncinya berasal dari pengaman (bukan jenuh ≥87%). Akibatnya Lab
  pada 120 penumpang (60%) kini melapor "≥75% · Padat" (lihat screenshot 09) — ini harga pengaman yang tercatat.
- `/#/uji?bagian=generalisasi`: tabel sebelum/sesudah + confusion matrix, berlabel "digital twin, bukan kamera nyata".
- Tes baru `src/cabin/__tests__/satGuard.test.ts` (6 tes): gerbong ≥100% tidak pernah jadi bestCar / tujuan papan,
  termasuk pada keluaran pipeline seed uji. Total 44 tes lulus.
- Data: `docs/generalization/raw_calib.json`, `raw_test.json`, `guard_selection.json`, `compare.json`.
  Alur: `node scripts/gen-run.mjs` → `gen-guard.mjs` → `gen-compare.mjs` → `gen-report.mjs`.
- Keputusan: "Sebelum" dan "Sesudah" dihitung dari run ulang yang sama (data mentah per kamera tidak tersimpan di run
  awal); run awal tetap ditampilkan sebagai kolom sendiri. PALING LEGA dan saran papan diuji pada 1000 rangkaian acak
  berisi 10 skenario uji (seed 2026), karena uji generalisasi mengukur satu gerbong per skenario.
- Screenshot 09, 10, 11, lab_sebelum_sesudah diperbarui.

## Putaran 3 · gerbong terkunci tampil "Tidak pasti · tidak disarankan" (11 Des 2026)

- **Tidak ada lagi "≥75%".** Gerbong yang terkunci pengaman saturasi tampil "Tidak pasti · tidak disarankan", warna
  token tidak pasti #8A93A8, ikon status tidak pasti, teks kecil "lantai tertutup, kamera tidak bisa memastikan"
  (`LOCKED_TEXT` / `LOCKED_NOTE` di `src/engine/platformCue.ts`; `StatusGlyph` dapat prop `locked` dan `note`).
  Berlaku di Lab Kamera (kartu hasil, chip gerbong, langkah pipeline), dasbor 2D (kotak gerbong, deret gerbong, KPI,
  banner saran, panel detail/kamera/saran), 3D (lantai status dan kulit gerbong abu-abu tanpa denyut merah, label
  gerbong, papan peron 3D, LED pintu 3D), Isyarat Peron (layar PID, legenda, papan per posisi, LED: tiga segmen
  abu-abu diam, "Bacakan"), dan Ruang Kendali (diagram lintas, tooltip, kartu operator, layar PKD, deret gerbong).
- **Ambang tetap ketat, tidak disetel ulang** (`LOCK_FREE_FLOOR` 0,47 dan `LOCK_DENSITY` 0,41 di `src/lib/constants.ts`).
  Gerbong terkunci tidak pernah direkomendasikan: `bestCar`, `signTarget`, `rankTargets` (dasbor, Lab, Ruang Kendali)
  hanya memilih gerbong < 0,41. Papan di posisi gerbong terkunci tetap menunjuk gerbong Lega terdekat.
- Keputusan: kunci berlaku di seluruh aplikasi, bukan hanya di Lab. Gerbong simulasi tidak punya piksel, jadi hanya
  kriteria kepadatan (≥ 0,41) yang berlaku; Lab memakai kedua kriteria (`fuse()` di `VisionDriver.tsx`, angka internal
  gerbong terkunci dijaga ≥ 0,41 agar semua mesin membacanya sebagai terkunci).
- **Akibat yang terlihat (dicatat jujur):** status Sedang praktis hilang (Sedang tinggal 40%, di atasnya terkunci).
  Skenario "Jam Sibuk" dan "Darurat" memperlihatkan 10 gerbong "Tidak pasti" dan tidak ada saran; Ruang Kendali di
  pagi hari jarang punya kartu tindakan karena hampir tidak ada gerbong Lega sebagai tujuan. Screenshot dasbor dan
  layar peron (03, 05, 06, 07, 18) kini memakai skenario "Tidak Merata" agar Lega dan terkunci tampil berdampingan.
- Pengumuman di kereta tidak menyebut gerbong asal yang terkunci "padat" (kamera tidak bisa memastikan); naskah
  peron tetap menyebut gerbong yang masih lega.
- Uji 2D/3D: jawaban soal selalu < 0,41 agar angkanya tetap tampil; gerbong pengecoh ≥ 0,41 tampil "Tidak pasti".
- Metrik `docs/GENERALIZATION.md` **tidak berubah**: evaluasi tetap menghitung gerbong terkunci sebagai kelas Padat
  (`genEval.ts`, semantik dibekukan; `compare.json` dihitung ulang dan identik). Ditambah catatan tampilan dan
  **Bagian 3**: faktor penyebab kasus 77,5% → 37,7% (seed 10185) dan kenapa kedua ambang tidak menangkapnya.
- `jiti` masuk devDependencies (2.7.0) agar skrip analisis (`gen-compare.mjs`, `gen-guard.mjs`) bisa diulang.
- Mode shot: `?scenario=` kini juga mengambil ulang snapshot isyarat peron; layar peron menerima `?pos=1..10`.

## Putaran 4 · ambang kepadatan disapu ulang, kunci hanya untuk angka kamera (11 Des 2026)

- **Sapuan ambang (hanya seed kalibrasi 0–199, `scripts/gen-sweep.mjs` → `docs/generalization/sweep_density.json`):**
  ambang kepadatan 0,40–0,80 langkah 0,01; untuk tiap nilai dicari ambang lantai bebas terendah yang memberi
  0 rekomendasi ke gerbong ≥100%. Dipilih ambang kepadatan **tertinggi**: **lantai bebas < 0,47 ATAU kepadatan ≥ 0,80**
  (`LOCK_FREE_FLOOR`, `LOCK_DENSITY` di `src/lib/constants.ts`; skrip gagal bila konstanta berbeda dari pilihan sapuan).
  Temuan: dari 0,42 sampai 0,80 hasil kalibrasi identik, karena syarat lantai bebas yang mengunci; syarat 0,41
  putaran 3 tidak menambah kunci di data kamera kalibrasi.
- Dijalankan sekali di seed uji: rekomendasi ke ≥100% tetap 0, total bahaya 48 (sama), F1 makro 0,611 → 0,631,
  F1 Sedang 0,12 → 0,18, terkunci 92 → 91. Tabel lengkap: `docs/GENERALIZATION.md` Bagian 4; angka lama tetap.
  `/#/uji?bagian=generalisasi` mendapat kolom "Ambang baru".
- **Cakupan kunci:** `isLocked()` kini hanya membaca flag `saturated` dari pipeline kamera (Lab, gerbong yang diisi dari
  Lab, uji generalisasi). Angka skenario tanpa piksel tidak pernah dikunci karena besarnya; ketidakpastiannya dari
  keyakinan skenario (< 0,5 → TIDAK PASTI). `rankTargets` kembali ke "< 70%"; nilai internal gerbong yang terkunci kamera
  dijaga ≥ 75% (seperti putaran 2) sehingga tidak pernah jadi tujuan. Tampilan "Tidak pasti · tidak disarankan"
  (#8A93A8, ikon, teks kecil) tetap untuk gerbong terkunci. Pengumuman di kereta memakai flag yang sama.
- Dikembalikan ke putaran 2: Ruang Kendali (tanpa kunci; simulasi armada tidak punya piksel), KPI "Gerbong padat",
  legenda (Lega/Sedang/Padat + Tidak pasti), soal Uji 2D/3D (tanpa batas 0,39).
- Cek demo: Jam Sibuk punya saran (G3 97% → G7 68%); Ruang Kendali operator punya kartu tindakan; Lab 60 penumpang
  = 29% Lega, mulai ±80 penumpang (40%) terkunci oleh syarat lantai bebas.
- Screenshot 03, 04, 05, 18 kembali ke Jam Sibuk. 06/07 tetap "Tidak Merata": data Jam Sibuk tidak punya gerbong < 40%,
  jadi layar peron Jam Sibuk hanya Sedang/Padat; campuran Lega/Sedang/Padat butuh skenario Tidak Merata.
- Simulasi peron (seed 12, tangga 3–4, 25% memperhatikan): gerbong terpadat G3 · 160%, selisih 125 poin, indeks 76 —
  sama tanpa dan dengan THEMIS, dan sama dengan putaran 1–3 (simulasi memakai `levelFor`, tidak terpengaruh kunci).

## Putaran 5 · simulasi peron: kenapa tanpa vs dengan identik (11 Des 2026)

- Asumsi tidak diubah (25% memperhatikan, maks geser 2 gerbong, jendela kedatangan 3 menit). Rincian dan tabel:
  `docs/PLATFORM_SIM.md` (dibuat `node scripts/platform-sim-report.mjs`; data `docs/generalization/platform_sim.json`).
- **Penyebab identik di seed 12: struktural, bukan bug hitungan.** Tangga di gerbong 3–4; pada Jam Sibuk gerbong 1–6
  Padat, jadi penumpang di depan tangga tidak punya gerbong yang lebih lega dalam 2 gerbong. Papan peron posisi 1–6 juga
  tidak memberi saran ("Semua gerbong dekat sini padat"). Yang bergeser (20 orang, gerbong 5–6 → 7–8) tidak menyentuh
  gerbong terpadat (3), terlega (10), maupun pintu terpanjang (gerbong 3).
- **Bug diperbaiki:** simulasi mengabaikan zona diam (aplikasi berhenti memberi saran 30 dtk sebelum kereta tiba).
  Penumpang yang tiba di jendela itu kini tidak bergeser (seed 12: 4 dari 24 penggeser tiba di zona diam). Perbaikan ini
  mengurangi efek THEMIS, tidak menambah.
- 3 tes baru di `platformSim.test.ts`: yang memperhatikan pindah ke gerbong lebih lega ≤ 2 gerbong (hanya mereka, ke status
  lebih lega); yang tiba di zona diam tidak pindah; Jam Sibuk tangga 3–4 tidak menggeser siapa pun dari gerbong 2–4.
- Hasil 21 seed (12 + 1–21): Jam Sibuk, tangga 3–4 → identik di 21/21 seed, juga pada 10% dan 50% memperhatikan.
  Diagnostik: tangga 6–7 dan skenario Tidak Merata menunjukkan penurunan; tangga di kedua ujung tidak.
- Tab "Simulasi tanpa vs dengan" menampilkan kotak "Kenapa angkanya sama?" (dihitung dari hasil) bila ukuran ringkasan sama.

## Putaran 6 · persetujuan petugas, privasi, integrasi, fusi beban, preset 2 CCTV (11 Des 2026)

Ambang kunci kamera, data skenario, dan angka uji lama tidak diubah. Keputusan yang diambil tanpa bertanya:

- **0 · "Kenapa angkanya sama?"**: di produksi paragraf itu hanya dirender sekali (dicek di 1440 px dan 390 px). Yang terasa
  dobel adalah teks asumsi di bawahnya yang mengulang penjelasan yang sama ("bila semua gerbong dekatnya sama padat…").
  Kalimat ulangan itu dihapus. Tinggal satu versi: yang menyebut jumlah yang tiba di zona diam dan yang bergeser.
- **1 · Mode demo** `/#/dashboard?demo=1`: Jam Sibuk, 2D, 6× (kecepatan tersimpan pengguna tidak ditimpa), RUNNING (saran
  aktif), tur mati, model 3D tidak di-prefetch. Tidak ada aset dari luar domain.
- **2a · Persetujuan petugas**: status per gerbong selalu tampil. Sorotan "PALING LEGA" dan saran "geser ke gerbong X" di
  /#/peron dan papan 3D baru tampil setelah "Setujui" di /#/kendali (peran Petugas peron & pengamanan). Sebelum itu layar
  menulis "Menunggu konfirmasi petugas"; bila "Tahan", layar menulis "Saran pindah ditahan petugas". Persetujuan berlaku
  untuk satu kedatangan dan kedaluwarsa sendiri saat zona diam (APPROACH/DWELL) atau saat kereta sudah berangkat; tercatat
  di log. Kereta armada di Ruang Kendali juga punya Setujui/Tahan per kereta, hanya untuk kereta yang stasiun berikutnya
  adalah peron yang dipilih. Pengumuman suara tidak dikunci persetujuan (mode "Petugas memutuskan" sudah keputusan petugas).
- **2b · Akses penuh**: tombol per posisi gerbong di peran Petugas peron & pengamanan. Satu daftar bersama
  (`src/engine/access.ts`) dibaca `rankTargets` (dasbor, saran, kartu operator) dan `recommendable` (layar peron, papan 3D,
  bantuan, naskah pengumuman). Kartu operator yang tujuannya jadi akses penuh dihitung ulang tujuannya atau ditutup.
  Tercatat di log, bisa dibuka lagi. Simulasi peron "tanpa vs dengan" tidak memakai daftar ini (asumsinya tidak diubah).
- **2c · Bantuan**: permintaan disimpan di localStorage browser ini (kedaluwarsa 2 jam) dan disinkronkan antartab, jadi
  muncul sebagai kartu di /#/kendali peran operator dan petugas peron (tanpa filter stasiun).
- **3 · Privasi & UU PDP**: checklist Pasal 17 UU 27/2022 dan PP 33/2026 dengan contoh stiker; "kajian awal tim, bukan
  pendapat hukum". Isi PP 33/2026 tidak dikutip pasal per pasal karena tim belum memverifikasi teksnya.
- **4 · Integrasi**: `public/api/occupancy-sample.json` dibuat `scripts/api-sample.mjs` dari simulasi armada (rangkaian
  dengan satu gerbong tidak pasti agar `occupancyPct: null` terlihat). Tanpa logo KAI atau C-Access.
- **5 · Fusi beban (simulasi)**: rumus "kebenaran × (1 + derau normal σ = 10%)" dibaca sebagai ε ~ normal(0; 0,10), sehingga
  σ = 10% kapasitas pada gerbong penuh. Ambang disapu 75–150% hanya di seed kalibrasi. Kriteria: 0 ke ≥100%, total bahaya
  terkecil, lalu tertinggi → 93%. Seed uji dijalankan sekali; kasus 77,5% → 37,7% tidak tertangkap (beban terbaca 89,8%).
  Detail: GENERALIZATION.md Bagian 5. Sakelar Lab "Fusi beban (simulasi)" bawaan MATI.
- **6 · Preset 2 CCTV**: model lensa equidistant diberi sumbu optik yang bisa miring. Preset bawaan tetap 4 fisheye, dan
  rumusnya identik dengan sebelumnya (dites). 2 CCTV di ujung gerbong (2,25 m, sumbu 30° di bawah horizontal, lensa 110°).
  Kurva kalibrasi dan pengaman sama, tanpa penyetelan ulang. Seed uji yang sama. Detail: GENERALIZATION.md Bagian 6.

## Putaran 7 · Pratinjau kamera dasbor realtime (visual saja)

- **Apa:** pratinjau kecil "LIVE · CAM 01 · G03" di dasbor 3D kini digambar langsung di kanvas 2D 320 px, 15 fps, terpisah dari loop 3D (`src/cabin/previewSim.ts`, `src/cabin/previewRender.ts`, `CabinCameraPanel.tsx`). Foto statis `fisheye-cam1.jpg` tidak dipakai lagi di panel ini.
- **Penumpang:** model kerumunan yang sama dengan Lab Kamera (`Crowd`). Jumlah = okupansi gerbong di dasbor × kapasitas 200. Naik/turun lewat pintu samping, sesuai selisih okupansi, saat DWELL.
- **Keputusan:** di luar DWELL, angka dasbor bergoyang ±2–3% per tick (jitter simulasi yang sudah ada). Penumpang tidak berjalan menembus pintu tertutup untuk mengikuti goyangan itu; pratinjau hanya menyusul di luar DWELL bila selisihnya lebih dari 6 orang (mis. skenario diganti). Akibatnya tubuh yang terlihat bisa berbeda paling banyak ±6 orang dari angka dasbor sampai pintu berikutnya terbuka. Teks "terdeteksi ±N orang · simulasi" memakai N = jumlah penumpang di dalam kabin pratinjau.
- **Saran aktif** (bukan zona diam): sampai 4 penumpang berdiri berjalan ke sambungan menuju gerbong tujuan dan tetap di dalam kabin, jadi jumlahnya tidak berubah. "Jalankan saran" yang sebenarnya hanya ada di Lab Kamera dan tidak diubah.
- **Kamera:** proyeksi equidistant dan sumbu optik dari preset kamera aktif (sama dengan Lab, termasuk preset 2 CCTV). Latar kabin di-raycast sekali per kamera lalu disimpan. CAM 01–04 berganti tiap 6 dtk dengan fade; klik gambar = kamera berikutnya. Tombol "Buka Lab Kamera AI" tetap membuka Lab.
- **Scan:** sapuan 2 dtk/putaran; sel lantai yang dilewati jadi toska (lantai terlihat) atau oranye-merah (tertutup) lalu memudar 1,8 dtk. Persen dan status di bawahnya adalah angka dasbor yang sama, hanya dibaca ulang tiap satu putaran selesai. Tidak ada angka baru.
- **Status khusus:** gerbong terkunci abu-abu "Tidak pasti · tidak disarankan"; kondisi malam/silau/terhalang/gelap mengikuti kondisi kamera Lab; DWELL menampilkan "pintu terbuka · tidak ada saran".
- **Kinerja:** berhenti saat tab tersembunyi, Lab terbuka, atau panel diciutkan (tombol ^ baru). prefers-reduced-motion: diam, satu gambar per putaran. Diukur: 15,0–15,3 bingkai/dtk aktif; 0 saat tersembunyi/diciutkan/Lab; 0,5 bingkai/dtk reduced-motion. Dasbor 3D/2D dan Lab tetap 60 fps (sebelum dan sesudah sama).
- **Tes:** `src/cabin/__tests__/previewSim.test.ts` (4 tes): jumlah ±1 dari okupansi × kapasitas, masuk/keluar hanya di bukaan pintu, tidak ada naik/turun di luar DWELL untuk perubahan kecil, saran tidak mengubah jumlah.
- **Rute tanpa `#`:** `vercel.json` mengalihkan /dashboard, /peron, /kendali, /uji ke rute hash. Sebelumnya rute itu 404; laporan putaran 4–5 yang menyebut "200" salah karena curl saya memanggil halaman utama.
- **Screenshot:** 03 (dasbor 2D) dan 05 (3D, preset peron) dibuat ulang, tetapi pratinjau tidak tampil di keduanya: panel itu memang hanya muncul di 3D tampak kereta, sejak sebelum putaran ini. Supaya pratinjau terekam, ditambah 23_pratinjau_kamera.png (dasbor 3D, Jam Sibuk) dan potongan panel 23b. Video 10 dtk: ~/Desktop/THEMIS_preview_kamera.mp4 (H.264, dibuat lewat MediaRecorder Chrome karena ffmpeg tidak terpasang).
