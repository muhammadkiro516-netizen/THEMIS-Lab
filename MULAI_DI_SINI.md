# THEMIS website: mulai di sini

> Panduan lengkap sampai website online, termasuk perintah untuk Claude Code, ada di **HOSTING.md**.

Folder ini berisi kode lengkap website THEMIS (beranda, Cara Kerja, simulasi 3D dan Camera Lab, Pusat Operasi di `/pusat/`, aplikasi penumpang di `/app/`). Isinya sama persis dengan pratinjau artifact terakhir (branch `regional/v7`, putaran 4).

Semua perintah di bawah dijalankan di aplikasi **Terminal** di Mac. Salin satu blok, tempel, lalu tekan Enter.

## 1. Sekali saja: pasang alat yang dibutuhkan

```bash
node -v        # harus v20.19 atau lebih baru (v22 lebih baik)
git --version
```

Kalau `node` belum ada atau versinya lama:

```bash
brew install node@22
```

## 2. Buka zip dan jalankan di laptop

```bash
cd ~/Downloads
unzip -q THEMIS-website.zip -d ~/
cd ~/THEMIS-website
git status                 # harus: On branch regional/v7, nothing to commit
npm ci                     # pasang paket sesuai package-lock.json
npx tsc -b && npm test && npm run build
npx vite preview --port 4173
```

Buka di browser:

- http://localhost:4173/
- http://localhost:4173/#/dashboard
- http://localhost:4173/#/cara-kerja
- http://localhost:4173/app/
- http://localhost:4173/pusat/

Tekan `Ctrl+C` di Terminal untuk berhenti.

Untuk mencoba di HP (harus di Wi-Fi yang sama), jalankan `npx vite preview --host --port 4173`, lalu buka alamat "Network" yang muncul di Terminal dari HP.

## 3. Lanjutkan dengan Claude Code

```bash
cd ~/THEMIS-website
claude
```

Claude Code otomatis membaca `CLAUDE.md`. Isinya peta proyek, perintah, tes, aturan keras, dan bagian desain yang harus tetap sama. Contoh perintah pertama untuk Claude Code:

> Baca CLAUDE.md. Jalankan npm ci, tsc, test, dan build, lalu laporkan hasilnya. Jangan ubah tampilan dan jangan push atau deploy sebelum saya minta.

## 4. Deploy ke Vercel (proyek yang sudah ada)

Coba dulu sebagai Preview, periksa, baru naikkan ke Production.

```bash
cd ~/THEMIS-website
npx vercel@latest login
npx vercel@latest link --yes --project themis-ai4sdgs-kelompok37
npx vercel@latest           # PREVIEW: buka URL yang muncul dan periksa
npx vercel@latest --prod    # PRODUCTION: themis-ai4sdgs-kelompok37.vercel.app
```

Pengaturan proyek di Vercel: Framework **Vite**, Build `npm run build`, Output `dist`, Node 22.x.

Setelah `--prod`, buka halaman berikut di HP dan laptop:

- `/`
- `/#/dashboard`
- `/app` (harus pindah sendiri ke `/app/` dengan tampilan rapi)
- `/pusat`
- alamat yang tidak ada, misalnya `/abc` (harus muncul halaman 404 THEMIS)

Tempel link ke WhatsApp. Gambar pratinjau harus muncul.

Kalau ada masalah, kembalikan ke versi sebelumnya:

```bash
npx vercel@latest rollback
```

## 5. Unggah ke GitHub tanpa menyentuh `main`

```bash
cd ~/THEMIS-website
git remote add mine https://github.com/muhammadkiro516-netizen/THEMIS-Lab.git
git push -u mine regional/v7
git ls-remote --heads mine     # main tetap sama, regional/v7 baru atau diperbarui
```

Jangan pernah menjalankan `git push mine main`, `git push --all`, atau `git push --force`.

## Catatan jujur

- Semua angka kinerja adalah hasil simulasi. Kepadatan di website dan aplikasi juga simulasi, dan layar mengatakannya.
- Belum ada file LICENSE. Pilih lisensinya dulu (misalnya Apache-2.0 untuk kode dan CC BY 4.0 untuk aturan dan format stasiun) sebelum menulis "open".
- Link luar (ModaHub, ODbL, OSM, sumber berita) tidak bisa saya buka dari sini. Klik masing-masing sekali.
