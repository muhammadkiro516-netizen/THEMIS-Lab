# Uji hari tidak biasa

`node bench.js` menjalankan 1.500 kereta pada hari biasa dan 1.500 kereta pada hari tidak biasa (seed 5).
Baris `hist+len` adalah aturan sederhana (riwayat + panjang rangkaian), baris `ten` adalah aturan yang sama ditambah sepuluh jawaban penumpang.
engine.js di sini adalah salinan mesin aplikasi (public/app/engine.js) dengan ekspor CommonJS. Hasil yang dikutip di proposal: hari tidak biasa, 10,5% kereta jadi lebih buruk dengan aturan sederhana, 6,9% dengan sepuluh jawaban (dibulatkan 11% dan 7%).
Data simulasi; perilaku penumpang diasumsikan.
