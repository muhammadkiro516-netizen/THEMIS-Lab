# THEMIS v6: naikkan website yang sudah ada

Tempel seluruh teks ini ke Claude Code di folder proyek THEMIS **versi terbaru** (yang punya `/#/peron`, `/#/kendali`, `/#/uji`). Letakkan hasil ekstrak zip di sebelahnya dengan nama `themis-v6`.

---

Kamu **meningkatkan** THEMIS yang sudah berjalan. Jangan menulis ulang dan jangan menghapus halaman, 3D, Lab Kamera, Isyarat Peron, Uji 2D/3D, Ruang Kendali, atau tes yang ada. Buat cabang `regional/v6`. Kode di `themis-v6` dibuat di atas versi lama, jadi **berkas yang sudah ada di proyek ini jangan ditimpa**: bandingkan, lalu ambil perubahannya. Berkas baru boleh disalin langsung. Setelah tiap langkah jalankan `npx tsc -b`, `npm run build`, dan `npx vitest run`. Jangan push atau deploy tanpa bertanya kepadaku.

Pembagian yang tidak boleh kabur:
- **Website, pintu 1: Simulasi 3D.** Untuk juri, operator, dan umum. Melihat dan menguji cara kerjanya.
- **Website, pintu 2: Pusat Operasi (`/pusat`).** Untuk petugas. Memutuskan.
- **Aplikasi (`/app`).** Hanya penumpang. Tidak ada layar petugas dan tidak ada simulasi.
- Orang tanpa aplikasi tetap dilayani panel lantai, layar peron, dan pengeras suara dari keputusan yang sama.

## 1. Salin langsung (berkas baru)
`public/app`, `public/pusat`, `public/fisheye-*.jpg`, `src/three/peron/`, `src/cabin/Bedah.tsx`, `src/cabin/track.ts`, `src/engine/safeMove.ts`, `src/components/panels/PeronCard.tsx`, `src/components/ui/LangSwitch.tsx`, `src/pages/landing/{Pintu,Hubungan,Alur}.tsx`, `src/lib/{lang,i18n-dom,en,base}.ts`.

## 2. Sambungkan ke berkas yang ada (ambil perubahannya, jangan ditimpa)
1. **Peron Hidup**: `Scene.tsx` (`<PeronHidup/>`, cahaya, NeutralToneMapping), `Train.tsx` (rangkaian bergeser), `Platform.tsx` (rel panjang, papan nama, kota), `CameraDirector.tsx` (jenis `shot`), `useThemisStore.ts` (`setFleet`), `Dashboard.tsx` (tombol "Putar: kereta datang", panel disembunyikan selama cerita). Bila proyek ini sudah punya penumpang di peron pada halaman Isyarat Peron, biarkan; Peron Hidup khusus halaman Simulasi.
2. **Bedah satu gambar**: tombol di `LabHeader`, komponen `Bedah` di `CabinLab.tsx`. Pada preset 2 CCTV sembunyikan tombolnya, karena langkah lensa hanya untuk fisheye plafon.
3. **Lapisan Lacak**: `useCabinLab.ts`, `FisheyeFeed.tsx`, `CabinLab.tsx`.
4. **Satu aturan saran**: `redistribution.ts` dan `recommendation.ts` memakai `safeMove`. Tujuan tetap di bawah 70% sesudah orangnya tiba; bila tidak ada, layar berkata "Tidak ada gerbong yang cukup lega". Tulis tesnya.
5. **Gerbong wanita**: `WOMEN_CARS` harus gerbong pertama dan terakhir.
6. **Beranda**: `Pintu` menggantikan dua tombol di hero, `Alur` dan `Hubungan` setelah cara kerja, judul "Tahu harus berdiri di mana, sebelum kereta datang."
7. **Huruf**: satu huruf di seluruh situs, Plus Jakarta Sans. Bila proyek ini memakai Barlow, ganti `--font-sans` dan `--font-display` saja.
8. **Bahasa**: `startI18n()` di `main.tsx`, `LangSwitch` di header beranda, simulasi, Peron, Kendali, dan Uji. Untuk teks halaman yang belum ada di kamus: buka halaman dalam mode dev dengan bahasa EN, baca `[...__i18n]` di konsol, lalu tambahkan ke `src/lib/en.ts` sampai kosong.
9. `/#/kendali` tetap ada sebagai versi teknis, dengan tautan ke `/pusat/index.html`. Hak otomatis AI hanya diatur di Pusat Operasi.

## 3. Periksa sebelum selesai
- Simulasi: tekan "Putar: kereta datang". Dua babak berjalan, lalu hasilnya dibandingkan.
- Lab: "Bedah satu gambar", delapan langkah, ubah jumlah orang dan cahaya di tiap langkah.
- Buka `/pusat/index.html` dan `/app/index.html` di dua tab browser yang sama. "Hentikan semua saran" mengubah layar aplikasi. Jawaban penumpang muncul di "Yang sudah dikerjakan". Bantuan dari dalam kereta memberi nomor kereta dan stasiun berikutnya.
- Lebar 360, 390, 768, 1280, 1440: tidak ada geser ke samping.
- Tulis `docs/V6_CHANGES.md`: yang ditambah, hasil tes, yang belum.

Aturan tetap: angka di website berlabel simulasi, tidak ada data pengguna atau hasil lapangan yang dikarang, dan jangan menulis bahwa KAI memakai atau bermitra dengan THEMIS.
