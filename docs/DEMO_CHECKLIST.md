# Checklist demo — AI Expert, Kamis 10 Des 2026, 21.25 WIB (Zoom, 10 menit)

## 30 menit sebelum

- [ ] Laptop **dicolok charger**. Tutup aplikasi/tab lain yang memakai GPU (YouTube, Figma, game).
- [ ] Jalankan versi **produksi** (lebih cepat, console bersih):
      `npm run build && npm run preview` → buka `http://localhost:4173/`
- [ ] Buka dasbor sekali, lalu buka-tutup Lab Kamera sekali (pemanasan GPU & model 3D).
- [ ] Zoom: **Share → Window → Chrome** (bukan seluruh layar). Nyalakan Jangan Ganggu / Focus.
- [ ] Jendela Chrome minimal 1366×768, zoom browser 100%.
- [ ] Video cadangan sudah ada di Desktop (lihat "Rencana cadangan").
- [ ] Aplikasi berjalan lokal: hanya Zoom yang butuh internet.

## Urutan klik (10 menit)

| Waktu | Layar | Klik / ucapkan |
|---|---|---|
| 0:00–1:30 | Landing `localhost:4173` | **Masalah**: gerbong tidak merata, petugas tidak tahu gerbong mana yang lega. Ide THEMIS: ukur **lantai** dari kamera plafon, bukan menghitung orang. Klik **Coba Demo Langsung**. |
| 1:30–2:45 | Dasbor | Klik kondisi **Jam Sibuk**. Tunjuk bar saran ("Gerbong 3 → Gerbong 7") dan deret gerbong merah/kuning/hijau. Semua status selalu berlabel (Lega/Sedang/Padat). |
| 2:45–3:30 | Dasbor → Lab | Klik tombol oranye **Lihat di kamera**. Tunjuk label kuning **Digital twin · data simulasi**, 4 kubah CAM di 3D, monitor fisheye di kanan. |
| 3:30–4:45 | Lab | Klik **Demo otomatis (70 dtk)**. Bacakan keterangan di layar. Jangan klik apa pun sampai langkah 8 selesai. |
| 4:45–6:00 | Lab (demo selesai) | Geser slider ke **120**. Tunggu ±3 dtk sampai orang berhenti berjalan. Angka kamera ≈ 60%, selisih ≤ 10 poin. Saran di header lab ikut berubah (mode manual mengirim angka kamera ke dasbor). |
| 6:00–6:45 | Lab | Pilih chip gerbong **asal** (label merah "asal"), klik **Jalankan saran**: panah oranye di lorong, penumpang berjalan ke gerbong tujuan, angka turun. |
| 6:45–8:15 | Lab | **Silau** (piksel silau abu-abu, keyakinan turun) → **CAM 2 terhalang** (klik thumbnail CAM 2: abu-abu, 3 kamera lain tetap mengukur) → **Listrik padam** (angka "—", **Tidak pasti**, tidak dipakai untuk saran). Kembalikan ke **Siang**. |
| 8:15–10:00 | Lab → Dasbor (`Esc`) | **Rencana**: angka di layar dari piksel kamera simulasi; di produksi langkah segmentasi diganti **YOLOv8-seg yang masih dilatih** pada bingkai sintetis digital twin ini. Saat keyakinan < 0,5 THEMIS memilih diam. Di atas ±87% lantai tertutup kamera jenuh → lapor **≥75%**, bukan angka karangan. |

Tip: bila ingin naik/turun manual, tunggu ±3 detik sampai orang berhenti bergerak sebelum membaca angka.

## Hasil ukur (laptop tim, Apple M5, Chrome, 10 Des 2026)

### FPS (rata-rata 10 detik, penghitung requestAnimationFrame)

| Tempat | SEBELUM (bdc0d2b) | SESUDAH |
|---|---|---|
| Dasbor 3D, Jam Sibuk — produksi | 59,9 fps · 0 bingkai >25 ms · 0 >50 ms | 59,9 fps · 0 · 0 |
| Lab diam — produksi | 60,0 fps · 0 · 0 | 59,9 fps · 0 · 0 |
| Lab, Demo otomatis — produksi | 60,0 / 59,9 fps · 0 · 0 | 60,0 / 59,9 fps · 0 · 0 |
| Dasbor 3D — mode dev | 60,0 fps · 0 >25 ms | 59,7 fps · 2 >25 ms |
| Lab, Demo otomatis — mode dev | 59,6 / 59,0 fps · 4 / 9 bingkai >25 ms (terlama 33 ms) | 59,5 / 59,3 fps · 5 / 6 (terlama 33 ms) |
| Kerja utas utama per tangkapan kamera | 6,6 ms (readPixels sinkron, CPU menunggu GPU) | 1,2 ms (readback async) |
| Segmentasi lantai | 0,25 ms di utas utama | 0,3 ms di Web Worker |

Frame terlama > 50 ms: **0** di semua pengukuran. Di laptop ini versi lama pun sudah 60 fps di produksi; perbaikan performa memberi ruang cadangan untuk laptop lebih lemah dan Zoom yang ikut memakai CPU/GPU. Sisa bingkai 33 ms di mode dev berasal dari overhead React dev (tidak ada di produksi).

### Akurasi (Siang, rata-rata 6 sampel setelah penumpang berhenti bergerak)

| Penumpang | Kebenaran | Terukur kamera | Selisih |
|---|---|---|---|
| naik 0 → 60 | 30% | 29,2% | −0,8 |
| naik 0 → 120 | 60% | 64,6% | +4,6 |
| naik 0 → 160 | 80% | 70,5% | −9,5 |
| naik 0 → 200 | 100% | **≥75% · kamera jenuh** (kelas Padat benar) | — |
| turun 240 → 110 | 55% | 58,7% | +3,7 |
| turun 240 → 60 | 30% | 28,6% | −1,4 |
| turun 200 → 120 | 60% | 60,0% | 0,0 |

Sebelumnya 240 → 110 terbaca 32,6% (selisih 22 poin). Penyebab: penumpang turun dari dekat pintu dulu sehingga sebaran berbeda dari kurva kalibrasi. Sekarang turun dengan urutan kebalikan saat naik.

### Lain-lain

| Yang diukur | Hasil |
|---|---|
| Demo otomatis | ±70 dtk, 8 langkah; diuji 2× berturut-turut, keterangan cocok dengan layar |
| Keyakinan Siang / Malam / Silau | 0,97 / ±0,75 / ±0,72 |
| CAM 2 terhalang | CAM 2 = 0,00–0,01, 3 kamera lain 0,86–0,97 |
| Listrik padam | 0,09 → "—" + **Tidak pasti**, tidak dipakai untuk saran |
| Langkah 8 (saran dijalankan) | 180 → 120 orang, kamera 63% vs kebenaran 60% |
| Kontrol lab (24 uji: slider, ±10, Reset, 5 kondisi, kubah CAM, thumbnail, tab umpan, tab denah, Peta lantai, Jalankan saran, chip G1–G10, Dasbor, Esc) | semua lolos |
| Error console (produksi, landing → dasbor → lab buka-tutup 5×) | 0 (hanya peringatan THREE.Clock dari pustaka) |

## Rencana cadangan

1. **Rekam video cadangan 2 menit malam ini** (⌘⇧5 → Rekam Bagian/Jendela Chrome, 1366×768):
   Dasbor Jam Sibuk (10 dtk) → **Lihat di kamera** → **Demo otomatis** penuh (70 dtk) → slider 120 → **Jalankan saran** → `Esc`. Simpan di Desktop dan Google Drive tim.
2. **Zoom lambat / patah-patah** → animasi tetap mulus di laptop; yang lambat hanya kirimannya. Matikan video wajah, minta peserta lain mematikan video. Bila tetap patah: putar video cadangan dan jelaskan sambil berjalan.
3. **Lab terasa berat** → `Esc`, tutup tab lain, buka lagi. Matikan **Peta lantai** bila perlu. Lab menurunkan resolusi render otomatis bila fps < 50 (jumlah penumpang tidak dikurangi).
4. **Angka terlihat meleset** → penumpang mungkin masih berjalan; tunggu 3 detik, atau tekan **Reset**.
5. **Halaman macet / layar putih** → ⌘R; dasbor dan lab terbuka lagi dalam ±5 detik (tur tidak muncul lagi).
6. **Internet putus** → masuk ulang Zoom lewat hotspot HP dan share ulang jendela Chrome. Aplikasinya tidak butuh internet.
7. **Laptop bermasalah** → laptop anggota lain dengan repo yang sama: `npm install && npm run build && npm run preview`, atau putar video cadangan dari Drive.

## Yang tidak boleh diklaim

- Jangan menyebut akurasi di luar tabel di atas. Semua angka dari **digital twin (data simulasi)**, bukan kamera KRL sungguhan.
- Jangan menyebut YOLOv8-seg sudah dipakai: model **masih dilatih**. Yang berjalan di demo adalah segmentasi berbasis bingkai acuan gerbong kosong.
- Di atas ±87% lantai tertutup, kamera jenuh: yang benar hanya kelas **Padat (≥75%)**, bukan angka persis.
