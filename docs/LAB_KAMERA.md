# Lab Kamera & AI (fitur demo baru)

Masuk ke dalam satu gerbong dan lihat THEMIS bekerja dari kamera sampai saran.

Cara membuka: tombol **Lihat di kamera** (bar saran), panel kamera **Buka Lab Kamera AI** (pojok kanan atas tampilan 3D), atau **Lihat kamera & AI** di tab Detail. Tutup dengan tombol Dasbor atau `Esc`.

## Yang terjadi di layar

| Bagian | Isi |
|---|---|
| Kabin 3D | Interior KRL seri 205 (bangku panjang, kursi prioritas, pintu, tiang, gantungan) dengan penumpang 3D: duduk, berdiri, memegang gantungan, berjalan masuk/keluar lewat pintu, pindah lewat sambungan. Kerucut pandang dan cincin scan tiap kamera. Peta okupansi hasil AI di lantai. |
| Umpan fisheye | Kamera plafon 180° yang benar-benar merender kabin (cube camera + shader lensa equidistant, vinyet, derau sensor). Lapisan: AI scan (sapuan radar), Segmentasi, Mentah. |
| Lantai dari atas | Empat bingkai fisheye diluruskan ke bidang lantai (inverse mapping per piksel) dan disambung per zona. |
| Hasil | Okupansi terukur vs kebenaran simulasi, selisih (target ≤10 poin), keyakinan, grafik 60 detik. |
| Pipeline | 5 langkah dengan waktu proses nyata (ms) dan fps kamera. |

## Pipeline visi (src/cabin/vision.ts)

1. Tangkap bingkai fisheye 224×224 dari kamera plafon digital twin. Paling banyak satu tangkapan per bingkai layar (kamera aktif ±10 fps, tiga kamera lain bergiliran tiap 250 ms); piksel dibaca async (`readRenderTargetPixelsAsync`) sehingga CPU tidak menunggu GPU.
2. Model lensa equidistant: tiap piksel → sinar → titik lantai (tabel dihitung sekali).
3. Segmentasi lantai (di Web Worker `vision.worker.ts`; jalur sinkron cadangan bila worker gagal): bandingkan dengan bingkai acuan gerbong kosong (background model, direkam ulang per profil cahaya). Piksel berubah = lantai tertutup. Piksel jenuh/gelap/silau = tidak terbaca. Derau tunggal dibuang.
4. Fusi 4 kamera: tiap kamera hanya zonanya, piksel diberi bobot luas lantai (piksel tepi lensa mewakili lantai lebih luas). Kamera dengan keyakinan < 0,5 tidak ikut dihitung.
5. Kalibrasi per zona → okupansi skala engine (200 orang = 100%). Keyakinan = porsi lantai terbaca × kualitas cahaya.

Angka okupansi dihitung dari **piksel gambar**, bukan dari jumlah agen. Jumlah agen hanya dipakai sebagai "kebenaran simulasi" untuk mengukur selisih.

Di produksi, langkah 3 diganti model YOLOv8-seg yang dilatih pada bingkai sintetis dari digital twin ini.

## Hasil uji (digital twin, kondisi siang)

Diukur 10 Des 2026 di laptop tim (Chrome, mode manual, rata-rata 6 sampel setelah penumpang berhenti bergerak). Tabel lengkap dan FPS: `docs/DEMO_CHECKLIST.md`.

| Penumpang | Kebenaran | Terukur |
|---|---|---|
| naik 0 → 60 | 30% | 29% |
| naik 0 → 120 | 60% | 65% |
| naik 0 → 160 | 80% | 71% |
| naik 0 → 200 | 100% | ≥75% (kamera jenuh, kelas Padat benar) |
| turun 240 → 110 | 55% | 59% |
| turun 240 → 60 | 30% | 29% |

Selisih terbesar 9,5 poin (160 orang, tepat di bawah batas jenuh; target ≤10).

Di atas ±87% lantai tertutup, kamera plafon jenuh: hampir seluruh lantai sudah tertutup sehingga 160 dan 240 orang tampak serupa. THEMIS melaporkan batas bawah **≥75% (Padat)**, bukan angka karangan.

Batasan yang jujur:
- Angka dibaca setelah penumpang berhenti bergerak. Saat orang sedang berjalan masuk/keluar, selisih sementara bisa >10 poin.
- Hasil bergantung pada sebaran penumpang. Kurva kalibrasi dibuat dari pola "kursi dulu, lalu berdiri dekat pintu". Penumpang turun dengan urutan kebalikan saat naik (yang berdiri paling jauh dari pintu dulu, yang duduk paling akhir), dan setelah saran dijalankan penumpang berdiri bergeser mengisi ruang lega, sehingga pola sebarannya tetap sama.

Kondisi kamera yang bisa dicoba: Siang, Malam (keyakinan ±0,8–0,95), Silau (piksel silau abu-abu, keyakinan turun), CAM 2 terhalang (zona 2 abu-abu, 3 kamera lain tetap mengukur), Listrik padam (keyakinan < 0,5 → tidak dipakai untuk saran).

## Loop tertutup ke dasbor

- **Ikuti skenario**: jumlah penumpang mengikuti data dasbor (naik/turun terlihat sebagai arus orang).
- **Kendali manual** (geser slider / +10 / −10): angka kamera dikirim ke dasbor tiap detik bila keyakinan ≥ 0,5, sehingga saran, peringatan, dan pengumuman ikut berubah.
- **Jalankan saran**: penumpang berjalan pindah lewat sambungan ke gerbong tujuan; gerbong tujuan bertambah, kamera mengukur gerbong asal makin lega.
- **Demo otomatis (70 dtk)**: 8 langkah dengan keterangan di layar.

## File

```
src/cabin/layout.ts        geometri kabin, kursi, slot berdiri, posisi & zona kamera
src/cabin/crowd.ts         simulasi agen penumpang
src/cabin/CabinScene.tsx   kabin 3D, kerumunan instanced, kerucut/cincin scan, heatmap lantai
src/cabin/VisionDriver.tsx kamera fisheye virtual + jadwal tangkap + fusi + sinkron dasbor
src/cabin/vision.ts        model lensa, segmentasi lantai, kalibrasi
src/cabin/vision.worker.ts segmentasi di Web Worker (buffer transferable)
src/cabin/FisheyeFeed.tsx  umpan kamera + sapuan radar
src/cabin/FloorMap.tsx     lantai diluruskan / hasil segmentasi
src/cabin/CabinLab.tsx     UI lab
src/cabin/useAutoDemo.ts   demo otomatis
```
