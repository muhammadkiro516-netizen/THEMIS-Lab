# THEMIS · Isyarat kepadatan gerbong KRL

THEMIS membaca kamera fisheye di plafon tiap gerbong, menghitung seberapa banyak lantai yang tertutup penumpang,
lalu menampilkan status **Lega / Sedang / Padat / Tidak pasti** untuk petugas dan penumpang.

> Penumpang bergeser sebelum kereta datang, bukan saat pintu terbuka.

Prototipe ini memakai **data simulasi**. Semua angka di layar dihitung oleh kode (simulasi kerumunan dan pipeline visi
di browser), bukan data operasional KAI Commuter.

## Menjalankan

```bash
npm ci             # pasang paket persis sesuai package-lock.json (Node 20 atau lebih baru)
npm run dev        # http://localhost:3200
npm run build      # tsc -b + vite build
npm test           # vitest (unit test mesin)
npm run preview    # pratinjau hasil build
```

## Rute

| Rute | Isi |
| --- | --- |
| `/#/` | Landing: masalah, cara kerja, Isyarat Peron, kenapa kami yakin, QR ke layar peron |
| `/#/dashboard` | Dasbor petugas: **2D Petugas** (bawaan) atau **3D Twin**, saran pindah, pengumuman, bantuan, sistem |
| `/#/dashboard?lab=3` | Langsung membuka Lab Kamera & AI untuk gerbong 3 |
| `/#/peron` | Layar peron (gaya PID) per posisi gerbong + tab **Simulasi tanpa vs dengan** |
| `/#/cara-kerja` | Bab "Cara kerja" (`?bab=rata|jadwal|sistem|kamera|palsu|bukti`) |
| `/#/kendali` | Dialihkan ke Pusat Operasi (`/pusat/`) |
| `/#/uji` | Uji 2D lawan 3D: 2 latihan + 20 soal, hasil CSV |
| `/app/` | Aplikasi penumpang (PWA, tanpa pasang; ID/EN/中文, suara, huruf besar, panggil bantuan). "Edisi pratinjau" |
| `/pusat/` | Pusat Operasi: AI mengerjakan yang rutin, manusia memutuskan yang berisiko |

Jadwal KRL 2026 asli dari ModaHub by PetakPeta dan © kontributor OpenStreetMap (ODbL 1.0), 84 stasiun, 7 lintas.
Isi gerbong selalu simulasi. Atribusi ODbL tampil di kaki halaman situs dan di aplikasi.

Deploy: Vercel (proyek `themis-ai4sdgs-kelompok37`), lihat `vercel.json` (pengalihan `/app` → `/app/`, `/pusat` → `/pusat/`,
cache aset, header keamanan, `404.html`).

Tambahkan `?shot=1` untuk mode screenshot (tanpa tur/toast, acak deterministik).

## Fitur utama

- **Mesin fase perjalanan** (`src/engine/journey.ts`): berangkat → berjalan → mendekati → pintu terbuka. Saran hanya
  aktif saat kereta berjalan dan > 30 dtk dari stasiun. Menjelang stasiun dan saat pintu terbuka adalah **zona diam**:
  panel menampilkan "Saran ditahan · kereta mendekati stasiun" atau "… pintu terbuka".
- **Isyarat Peron**: snapshot kepadatan diambil saat pintu tertutup; layar peron, papan per posisi gerbong, dan bar LED
  pintu di 3D memakai snapshot itu. Empat penanda per status (segmen, ikon orang, tulisan, warna) sehingga tetap
  terbaca oleh penyandang buta warna. Pengaman: bila waktu berhenti naik > 5%, info gerbong dimatikan sementara.
- **Lab Kamera & AI**: 4 kamera fisheye virtual → pelurusan → segmentasi lantai (Web Worker) → fusi → kalibrasi.
  Demo otomatis 70 dtk, kondisi kamera (malam, silau, terhalang, padam), dan **uji generalisasi** 50/200 skenario acak.
- **Ruang Kendali**: 24 rangkaian simulasi, antrean "Perlu tindakan" (maks 5 kartu, kedaluwarsa di zona diam, maks 6
  kartu baru per menit), tampilan petugas peron, PKD (ramah HP), dan teknisi kamera. THEMIS tidak pernah memberi
  perintah soal pergerakan kereta.
- **Pengumuman**: mode "Petugas memutuskan" (bawaan) atau "Otomatis" (sekali per antarstasiun), Indonesia/English.
- **Aksesibilitas**: simulasi buta warna (protan, deutan, abu-abu), dukungan `prefers-reduced-motion`, permintaan
  bantuan pindah gerbong tanpa data pribadi.

## Keterbatasan

- Semua data kepadatan, armada, waktu berhenti, dan permintaan bantuan adalah **simulasi**.
- Posisi tangga per stasiun (`stairsAt`) adalah perkiraan untuk demo, bukan data resmi.
- Simulasi peron memakai model sederhana; "indeks waktu naik" adalah indeks simulasi, bukan detik nyata.
- Hasil uji generalisasi ada di `docs/GENERALIZATION.md`, termasuk kelemahan yang ditemukan.

## Dokumen

- `docs/FINAL_CHANGES.md` — perubahan final dan keputusan yang diambil.
- `docs/GENERALIZATION.md` — hasil uji generalisasi.
- `docs/shots/final/` — screenshot.
