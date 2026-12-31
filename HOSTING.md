# THEMIS: semua perintah Terminal sampai website online

Panduan ini untuk Mac. Jalankan semua perintah di aplikasi **Terminal**: salin satu blok, tempel, lalu tekan Enter. Kalau sebuah langkah gagal, jangan lanjut. Salin pesan errornya ke Claude Code (lihat langkah 3), lalu minta dia memperbaikinya.

Urutannya:

| Langkah | Isi | Waktu |
|---|---|---|
| 0 | Pasang alat | 10 menit, sekali saja |
| 1 | Buka zip | 1 menit |
| 2 | Cek di laptop | 3 menit |
| 3 | Claude Code memeriksa semuanya | 10–20 menit |
| 4 | GitHub, tanpa menyentuh `main` | 3 menit |
| 5 | Vercel Preview | 3 menit |
| 6 | Vercel Production | 1 menit |
| 7 | Cek situs yang sudah online | 5 menit |
| 8 | Aplikasi sendiri (pilihan) | 3 menit |

---

## 0. Pasang alat (sekali saja)

```bash
# Homebrew (lewati kalau perintah "brew -v" sudah jalan)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Node 22, git, GitHub CLI
brew install node@22 git gh
brew link --overwrite --force node@22
node -v     # harus v22.x
git --version
gh --version

# Claude Code (cara resmi)
curl -fsSL https://claude.ai/install.sh | bash
# tutup Terminal, buka lagi, lalu:
claude --version
claude doctor
```

Claude Code butuh akun Claude berbayar (Pro, Max, Team atau Enterprise). Saat `claude` pertama kali dijalankan, ikuti petunjuk login di browser.

## 1. Buka zip

```bash
cd ~/Downloads
unzip -q THEMIS-website.zip -d ~/
unzip -q THEMIS-app.zip -d ~/
cd ~/THEMIS-website
git status            # harus: On branch regional/v7, nothing to commit
git log --oneline -3
```

Folder `~/THEMIS` yang lama dibiarkan saja. Kita bekerja di folder baru supaya `main` tidak tersentuh.

## 2. Jalankan dan cek di laptop

```bash
cd ~/THEMIS-website
npm ci
npx tsc -b && npm test && npm run build
npx vite preview --port 4173
```

Buka halaman berikut di browser:

- http://localhost:4173/
- http://localhost:4173/#/dashboard
- http://localhost:4173/#/cara-kerja
- http://localhost:4173/app/
- http://localhost:4173/pusat/

Hasil tes harus **18 files, 78 tests passed**. Tekan `Ctrl+C` untuk berhenti.

Untuk mencoba di HP (Wi-Fi yang sama), jalankan `npx vite preview --host --port 4173`, lalu buka alamat "Network" dari HP.

## 3. Claude Code memeriksa semuanya

```bash
cd ~/THEMIS-website
claude
```

Claude Code membaca `CLAUDE.md` dan `.claude/settings.json` sendiri. Pengaturannya sebagai berikut:

- **Boleh langsung:** tes, build, dan melihat isi git.
- **Selalu bertanya dulu:** push dan deploy.
- **Ditolak:** push ke `main` dan force-push.

Tempel perintah-perintah ini satu per satu di dalam Claude Code. Tunggu sampai selesai sebelum menempel yang berikutnya.

**3a. Pemeriksaan awal**

```
Baca CLAUDE.md. Jalankan npm ci, npx tsc -b, npm test, dan npm run build. Laporkan hasilnya singkat. Jangan ubah file apa pun.
```

**3b. Periksa tampilan seperti juri**

```
Jalankan npx vite preview --port 4173. Periksa halaman /, /#/dashboard, /#/cara-kerja, /#/peron, /app/, dan /pusat/ di lebar 360, 390, 768, dan 1440 px. Cari error di console, scroll ke samping, teks yang terpotong, dan tombol yang tidak berfungsi. Hanya laporkan. Jangan ubah tampilan.
```

**3c. Perbaiki hanya yang rusak**

```
Perbaiki hanya masalah yang kamu temukan di 3b, dengan perubahan sekecil mungkin. Tampilan di atas 420 px tidak boleh berubah. Setelah itu jalankan lagi npx tsc -b, npm test, dan npm run build. Jelaskan setiap perubahan dan risiko menurunkan nilainya. Commit di regional/v7 dengan pesan bahasa Indonesia.
```

**3d. Cek kejujuran klaim**

```
Cari di src/ dan public/ kata "first", "only", "pertama", "satu-satunya", "partner", "bermitra", "tested with people", dan klaim hasil lapangan. Laporkan setiap temuan beserta file dan barisnya. Jangan ubah apa pun tanpa izin saya.
```

**3e. Lisensi** (jalankan hanya kalau tim sudah memutuskan)

```
Tambahkan file LICENSE Apache-2.0 untuk kode atas nama "Tim THEMIS (Muhammad Salman Al-Farisi, Alifian Abdiel Rafif, Areta Sarwahita Bhanuwati, Siti Wahdah Alawiah)", tahun 2026. Tambahkan juga catatan di README: aturan dan format stasiun berlisensi CC BY 4.0, dan data jadwal tetap ODbL dari ModaHub by PetakPeta dan OpenStreetMap. Commit.
```

Keluar dari Claude Code dengan mengetik `/exit`.

## 4. Unggah ke GitHub tanpa menyentuh `main`

```bash
cd ~/THEMIS-website
gh auth login                 # pilih GitHub.com, HTTPS, login lewat browser
git remote add mine https://github.com/muhammadkiro516-netizen/THEMIS-Lab.git 2>/dev/null || true
git remote -v
git fetch mine
git push -u mine regional/v7
git tag submission-2026-12-31
git push mine submission-2026-12-31
git ls-remote --heads mine    # main tetap seperti dulu, regional/v7 baru
```

Jangan pernah menjalankan `git push mine main`, `git push --all`, atau `git push --force`.

Link kode untuk formulir (Q33): https://github.com/muhammadkiro516-netizen/THEMIS-Lab/tree/regional/v7

## 5. Vercel: Preview dulu

```bash
cd ~/THEMIS-website
npx vercel@latest login
npx vercel@latest link --yes --project themis-ai4sdgs-kelompok37
npx vercel@latest              # membuat alamat PREVIEW, belum mengganti situs utama
```

Buka URL Preview yang muncul. Periksa halaman yang sama seperti di langkah 2, sebaiknya juga dari HP.

Kalau Vercel bertanya soal pengaturan proyek, pilih: Framework **Vite**, Build Command `npm run build`, Output Directory `dist`, Node.js **22.x**.

## 6. Vercel: Production

Jalankan hanya kalau Preview sudah benar.

```bash
cd ~/THEMIS-website
npx vercel@latest --prod
```

Situs utama kini memakai versi baru: https://themis-ai4sdgs-kelompok37.vercel.app

Untuk kembali ke versi sebelumnya:

```bash
npx vercel@latest rollback
```

## 7. Cek situs yang sudah online

```bash
U=https://themis-ai4sdgs-kelompok37.vercel.app
curl -s  $U/ | grep -o "<title>[^<]*</title>"
curl -sI $U/app   | head -3     # harus 307, lalu location: /app/
curl -sI $U/pusat | head -3     # harus 307, lalu location: /pusat/
curl -s -o /dev/null -w "%{http_code}\n" $U/app/
curl -s -o /dev/null -w "%{http_code}\n" $U/pusat/
curl -s -o /dev/null -w "%{http_code}\n" $U/og.jpg
curl -s -o /dev/null -w "%{http_code}\n" $U/tidak-ada   # harus 404
open $U
```

Lalu periksa dengan tangan:

- Tempel link ke WhatsApp: gambar pratinjau harus muncul.
- Di HP, buka `/app/`, lalu "Tambahkan ke Layar Utama", lalu buka dari ikon.
- Di footer ada "Prototype. Crowding is simulated" dan kredit ODbL.
- Di aplikasi ada "Edisi pratinjau".

Bisa juga minta Claude Code mengeceknya:

```bash
cd ~/THEMIS-website && claude
```

```
Situs sudah online di https://themis-ai4sdgs-kelompok37.vercel.app. Jalankan perintah curl di HOSTING.md langkah 7 dan laporkan hasilnya. Jangan deploy ulang.
```

## 8. (Pilihan) Hosting aplikasi penumpang sendiri

Langkah ini tidak wajib, karena aplikasi sudah ikut online di `/app/` website. Kalau tetap mau punya alamat sendiri:

```bash
cd ~/THEMIS-app
python3 -m http.server 8080          # coba dulu: http://localhost:8080 (Ctrl+C untuk berhenti)
npx vercel@latest                    # Vercel akan membuat proyek baru (misalnya "themis-app")
npx vercel@latest --prod
```

## Kalau ada masalah

| Gejala | Coba |
|---|---|
| `command not found: claude` | Tutup dan buka Terminal lagi, lalu jalankan `claude doctor`. |
| `npm ci` gagal | Pastikan `node -v` menunjukkan v22. Lalu `rm -rf node_modules && npm ci`. |
| Tes gagal | Di Claude Code: "npm test gagal, ini errornya: … Perbaiki tanpa mengubah tampilan." |
| `git push` ditolak | Jalankan `gh auth login` lagi. Pastikan akun GitHub kamu punya akses ke THEMIS-Lab. |
| Vercel minta scope atau team | Pilih akun atau tim yang memiliki proyek themis-ai4sdgs-kelompok37. |
| Situs online tapi tampilan lama | Muat ulang paksa dengan Cmd+Shift+R. Di HP, tutup tab lalu buka lagi. |
