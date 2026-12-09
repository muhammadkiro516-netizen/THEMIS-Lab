# Checklist demo — AI Expert, Kamis 10 Des 2026, 21.25 WIB (Zoom, 10 menit)

## 30 menit sebelum

- [ ] Laptop **dicolok charger** (saat diuji, laptop jalan pakai baterai).
- [ ] Tutup aplikasi & tab lain (terutama yang memakai GPU: YouTube, Figma, game).
- [ ] Jalankan versi produksi (lebih cepat, tanpa pesan dev):
      `npm run build && npm run preview` → buka `http://localhost:4173/`
- [ ] Buka dasbor sekali, lalu buka-tutup Lab Kamera sekali (pemanasan GPU & model 3D).
- [ ] Zoom: **Share → Window → Chrome** (bukan seluruh layar). Matikan notifikasi (Focus/Jangan Ganggu).
- [ ] Ukuran jendela Chrome minimal 1366×768. Zoom browser 100%.
- [ ] Rekam video cadangan 1× (⌘⇧5 → rekam jendela Chrome) berisi Demo otomatis penuh. Simpan di Desktop.
- [ ] Aplikasi berjalan lokal: hanya Zoom yang butuh internet.

## Urutan klik (10 menit)

| Waktu | Layar | Klik / ucapkan |
|---|---|---|
| 0:00–1:30 | Landing `http://localhost:4173/` | Masalah gerbong tidak merata → ide THEMIS: ukur lantai, bukan hitung orang. Gulir ke "Cara kerja". |
| 1:30–3:00 | Dasbor (tombol **Coba Demo Langsung**) | Kondisi **Jam Sibuk**. Tunjuk bar saran (contoh saat uji: "Gerbong 3 → Gerbong 7"). Klik **Fokus di 3D**. |
| 3:00–4:00 | Dasbor → Lab | Klik **Lihat di kamera**. Jelaskan: 4 kamera fisheye plafon, label **Digital twin · data simulasi**. |
| 4:00–5:00 | Lab | Klik kubah **CAM 2** di 3D (kamera terbang ke zona 2). Tab **Segmentasi**, lalu **Citra diluruskan** di kartu lantai. |
| 5:00–6:15 | Lab | Klik **Demo otomatis (70 dtk)**, bicara mengikuti keterangan di layar (8 langkah). Jangan klik apa pun selama demo. |
| 6:15–7:30 | Lab (demo selesai) | Tunjuk kartu **Okupansi terukur kamera**: angka kamera vs kebenaran simulasi, selisih, keyakinan. |
| 7:30–8:30 | Lab → Dasbor | Klik **Dasbor** (atau `Esc`). Saran di dasbor ikut angka kamera. |
| 8:30–10:00 | — | Kejujuran & rencana: angka di layar dari piksel kamera simulasi; di produksi langkah segmentasi diganti **YOLOv8-seg yang masih dilatih**; saat keyakinan < 0,5 THEMIS memilih diam ("Tidak pasti"). |

Bila ditanya juri dan ingin mencoba manual: **naikkan** penumpang (slider ke kanan / tombol +10) atau tekan **Reset** dulu. Tunggu ±3 detik sampai orang berhenti bergerak sebelum membaca angka.

## Angka yang muncul di laptop ini (Apple M5, Chrome, 10 Des 2026)

| Yang diukur | Hasil |
|---|---|
| FPS 3D dasbor | 60 (batas layar) |
| FPS 3D lab, 120–200 penumpang | 60 |
| FPS 3D lab, 240 penumpang | 59 |
| FPS kamera aktif (kartu Pipeline) | ±12 |
| Waktu tangkap bingkai / segmentasi | ±5–7 ms / ±0,3 ms |
| Akurasi siang 60 / 120 / 160 orang | 28% / 62% / 78–86% atau "≥75% · kamera jenuh" (kebenaran 30 / 60 / 80%) |
| 200 orang | "≥75% · kamera jenuh" (kelas Padat benar) |
| Keyakinan Siang / Malam / Silau | 0,97 / ±0,77 / ±0,70 |
| CAM 2 terhalang | CAM 2 = 0,01 (abu-abu), 3 kamera lain 0,97 |
| Listrik padam | 0,09 → "Tidak pasti", tidak dipakai untuk saran |
| Demo otomatis | ±70 detik, 8 langkah |
| Error di console | 0 |

Catatan: laptop ini (Apple M5) lebih kencang dari laptop biasa. Di laptop lebih lambat, kamera virtual otomatis mengambil bingkai lebih jarang agar animasi 3D tetap mulus.

## Rencana cadangan

1. **Zoom patah-patah / lambat** → animasi tetap jalan di laptop; yang lambat hanya kirimannya. Matikan video wajah, minta peserta lain mematikan video. Bila tetap patah, putar **video cadangan** dan jelaskan sambil berjalan.
2. **Lab terasa berat** → tutup lab (`Esc`), tutup tab lain, buka lagi. Peta lantai bisa dimatikan (**Peta lantai OFF**).
3. **Angka terlihat meleset** → kemungkinan penumpang masih berjalan; tunggu 3 detik. Atau tekan **Reset**.
4. **Halaman macet / layar putih** → tekan ⌘R; dasbor dan lab terbuka lagi dalam ±5 detik (tur tidak muncul lagi).
5. **Internet putus total** → Zoom terputus; masuk ulang lewat HP (hotspot) dan share ulang jendela Chrome. Aplikasinya sendiri tidak butuh internet.
6. **Laptop mati / rusak** → laptop anggota lain dengan repo yang sama: `npm install && npm run build && npm run preview`, atau putar video cadangan dari Drive.

## Yang tidak boleh diklaim

- Jangan menyebut akurasi di luar tabel di atas. Semua angka berasal dari **digital twin (data simulasi)**, bukan kamera KRL sungguhan.
- YOLOv8-seg **masih dilatih**. Yang berjalan di demo: segmentasi lantai berbasis bingkai acuan (background model) di browser.
