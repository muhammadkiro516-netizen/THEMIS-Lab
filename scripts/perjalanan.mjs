// Satu perjalanan KRL penuh, Bogor ke Jakarta Kota, diulang 2.000 kali dengan dan tanpa THEMIS.
// Jalankan: node scripts/perjalanan.mjs   -> menulis src/lib/perjalanan.json (dipakai beranda dan Cara kerja).
// SEMUA parameter adalah ASUMSI simulasi, bukan data KAI. Urutan 24 stasiun mengikuti lintas Bogor -> Jakarta Kota.
// Orang yang sama persis (asal, tujuan, tempat berdiri, sifat) dipakai di semua cara, jadi bedanya hanya dari THEMIS.
import { writeFileSync } from 'node:fs';
// PINTU=1: batas pintu saat yang mengikuti sangat banyak (>= 9 dari 10). Tidak ada follower dikirim ke pintu yang lalu dapat lebih banyak
// penumpang naik daripada pintu tersibuk stasiun itu tanpa saran. Di bawah 9 dari 10 tidak berubah apa pun. Dengan PINTU=1 file json tidak ditulis.
const PINTU = !!process.env.PINTU, PINTU_AT = .9;
const N = +process.argv[2] || 2000, C = 10, CAP = 200;                     // 200 orang = 100% = 3,3 orang/m2 bila luas lantai 60 m2
const ST = ['Bogor','Cilebut','Bojong Gede','Citayam','Depok','Depok Baru','Pondok Cina','Univ. Indonesia','Univ. Pancasila','Lenteng Agung','Tanjung Barat','Pasar Minggu','Pasar Minggu Baru','Duren Kalibata','Cawang','Tebet','Manggarai','Cikini','Gondangdia','Juanda','Sawah Besar','Mangga Besar','Jayakarta','Jakarta Kota'], S = ST.length;
const NAIK  = [420,190,300,280,260,300,130,70,60,110,100,110,30,60,70,90,170,20,20,20,8,8,5,0];  // pagi ke kota, naik (bentuk, bukan data)
const TURUN = [0,1,2,4,8,8,14,18,8,12,18,26,8,22,55,80,190,75,120,130,35,35,25,90];               // daya tarik tujuan
const MENIT = [0,6,5,5,5,3,3,2,2,3,3,4,3,2,3,3,4,3,3,4,2,2,2,3];                                   // menit dari stasiun sebelumnya
const rng = s => { let a = s >>> 0; const u = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return u; };
const gs = u => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
const P = { REACH: 2, NOISE: 16,            // peron: maks 2 gerbong; salah ukur isi: sd 16 orang (8 poin persen)
  START: 40, STOP: 16, LOCK: 2,             // dalam kereta: mulai bila selisih >= 20 poin, berhenti < 8 poin, arah balik dikunci 2 stasiun
  CEIL: 240, SAFE: 300, FULL: 360,          // tujuan maks 120% (4/m2); > 150% (5/m2) tidak ada perpindahan; 180% = tidak bisa masuk
  CARE: .08, NEAR: .5, MINSISA: 3 };        // 8% tidak pernah diminta; hanya setengah gerbong dekat sambungan; sisa perjalanan >= 3 stasiun
const lebar = n => n <= 200 ? 20 : n <= 240 ? 12 : n <= P.SAFE ? 5 : 0;     // orang per sambungan per antarstasiun, menurut isi gerbong asal
// tangga tiap stasiun: tetap untuk semua perjalanan
const ut = rng(4242), TG = ST.map((_, s) => { const a = ut() * 10, b = ut() < .5 ? ut() * 10 : a, w = Array.from({ length: C }, (_, c) => .25 + Math.exp(-Math.abs(c - a) / 1.5) + Math.exp(-Math.abs(c - b) / 1.5)), t = w.reduce((x, y) => x + y); return w.map(v => v / t); });
const pick = (w, r) => { for (let i = 0; i < w.length; i++) if ((r -= w[i]) <= 0) return i; return w.length - 1; };
const pintu = (w, c) => w ? c : Math.max(1, Math.min(C - 2, c));            // gerbong 1 dan 10 khusus wanita

function buat(seed) {
  const u = rng(seed), ramai = .45 + .75 * u(), O = [];
  for (let s = 0; s < S - 1; s++) { const n = Math.max(0, Math.round(NAIK[s] * ramai * (1 + .15 * gs(u)))), sis = TURUN.slice(s + 1), t = sis.reduce((a, b) => a + b);
    for (let i = 0; i < n; i++) O.push({ s, t: s + 1 + pick(sis.map(v => v / t), u()), w: u() < .5, p: pick(TG[s], u()), a: u(), b: u(), care: u() < P.CARE, near: u() < P.NEAR }); }
  const eP = Array.from({ length: S }, () => Array.from({ length: C }, () => gs(u) * P.NOISE)), eK = Array.from({ length: S }, () => Array.from({ length: C }, () => gs(u) * P.NOISE));
  return { O, ramai, eP, eK, asal: ST.map((_, s) => O.filter(o => o.s === s)) };
}
// peron: satu per satu, hanya bila orang itu sendiri diperkirakan lebih longgar; hitungan terus diperbarui (tidak semua ke satu gerbong)
function peron(D, s, L, patuh, harap, kejar) {
  if (kejar) { const e = L.map((x, c) => x + D.eP[s][c]), out = new Map(); let n = 0; for (const o of D.asal[s]) { let h = pintu(o.w, o.p); if (o.a < patuh && !o.care) { let b = h; for (let j = Math.max(0, o.p - P.REACH); j <= Math.min(C - 1, o.p + P.REACH); j++) if (j > 0 && j < C - 1 && e[j] < e[b]) b = j; if (b !== h) { h = b; n++; } } out.set(o, h); } return [out, n]; }
  const est = L.map((v, c) => v + D.eP[s][c] + TG[s][c] * harap), out = new Map(); let n = 0; const tutup = PINTU && patuh >= PINTU_AT, Bd = TG[s].map(v => v * harap), Bmax = Math.max(...Bd);
  for (const o of D.asal[s]) { let h = pintu(o.w, o.p); if (o.a < patuh && !o.care) { let best = h, g = 3; for (let j = Math.max(0, o.p - P.REACH); j <= Math.min(C - 1, o.p + P.REACH); j++) { if (j === h || pintu(o.w, j) !== j || (!o.w ? 0 : (j === 0 || j === C - 1))) continue; const q = est[h] - est[j] - 1; if (tutup && Bd[j] + 1 > Bmax) continue; if (q > g) { g = q; best = j; } } if (best !== h) { est[h]--; est[best]++; Bd[h]--; Bd[best]++; h = best; n++; } } out.set(o, h); }
  return [out, n];
}
// dalam kereta: aliran di jalur lurus. f[i] = orang yang harus lewat sambungan i (positif: ke belakang) = jumlah kumulatif (isi - rata-rata)
function rencana(est, L, kunci, s, v) {
  const Q = Array(C - 1).fill(0), rata = i => { let a = i, b = i; while (a > 0 && !kunci[a - 1].tutup) a--; while (b < C - 1 && !kunci[b].tutup) b++; return est.slice(a, b + 1).reduce((x, y) => x + y) / (b - a + 1); };   // sambungan tersumbat memecah kereta jadi dua bagian, masing-masing punya rata-rata
  const CEIL = v === 'batas70' ? 138 : P.CEIL; if (v === 'kosong') { let lo = 1; for (let c = 1; c < C - 1; c++) if (est[c] < est[lo]) lo = c; return { lo, Q }; }
  if (!v && (est.reduce((x, y) => x + y) / C >= 220 || Math.max(...est) > P.SAFE)) return { Q };   // semua penuh, atau ada yang terlalu sesak: berhenti mengajak
  let f = 0; for (let i = 0; i < C - 1; i++) { f += est[i] - rata(i); if (kunci[i].tutup) { f = 0; continue; } const a = f > 0 ? i : i + 1, b = f > 0 ? i + 1 : i, d = est[a] - est[b], k = kunci[i], aktif = k.on && k.arah === Math.sign(f);
    if (v !== 'tanpaKunci') { if (d < (aktif ? P.STOP : P.START) || est[a] < 170) { k.on = false; continue; } if (k.arah && k.arah !== Math.sign(f) && s - k.s <= P.LOCK) continue; } else if (d <= 0) continue;
    const q = Math.floor(Math.min(Math.abs(f), d / 2, CEIL - est[b], lebar(est[a]))); if (q < 4) continue; Q[i] = q * Math.sign(f); k.on = true; k.arah = Math.sign(f); k.s = s; }
  return { Q };
}
function jalan(D, m, patuh, v = '') {
  let isi = Array.from({ length: C }, () => []), kunci = Array.from({ length: C - 1 }, () => ({ on: false, arah: 0, s: -9 })); const pindah = new Map(), R = { max: 0, sd: 0, lebih: 0, k5: 0, nP: 0, nK: 0, balik: 0, sisa: 0, rata: 0, dw: 0, dwN: 0 }; let seg = 0; const JJ = []; R.pos = Array(C).fill(0);
  for (let s = 0; s < S - 1; s++) {
    isi = isi.map(a => a.filter(o => o.t !== s)); let L = isi.map(a => a.length);
    const [ke, n] = peron(D, s, L, m.peron ? patuh : 0, NAIK[s] * D.ramai, v === 'kejar'); R.nP += n;
    const bc = Array(C).fill(0); for (const [o, h0] of ke) { let h = h0; if (isi[h].length >= P.FULL) { const alt = [h - 1, h + 1].filter(j => j >= 0 && j < C && pintu(o.w, j) === j && isi[j].length < P.FULL).sort((a, b) => isi[a].length - isi[b].length); if (!alt.length) { R.sisa++; continue; } h = alt[0]; } isi[h].push(o); bc[h]++; }
    if (D.asal[s].length >= 50) { R.dw += Math.max(...bc.map((b, c) => b * (1 + Math.max(0, isi[c].length / CAP - 1)))); R.dwN++; }   // ukuran waktu henti (asumsi): naik di pintu tersibuk x lambatnya masuk gerbong padat
    L = isi.map(a => a.length); const mnt = MENIT[s + 1];
    const catat = w => { const x = isi.map(a => a.length); x.forEach((y, c) => { R.pos[c] += w * mnt * y; }); const mu = x.reduce((a, b) => a + b) / C; R.max = Math.max(R.max, ...x); R.rata = Math.max(R.rata, mu); R.sd += w * mnt * Math.sqrt(x.reduce((a, b) => a + (b - mu) ** 2, 0) / C); seg += w * mnt; for (const y of x) { R.lebih += w * mnt * Math.max(0, y - CAP); if (y > P.SAFE) R.k5 += w * mnt * y; } };
    catat(.5);                                                              // paruh pertama antarstasiun: sebelum orang sempat pindah
    if (m.dalam && s > 0) { const est = L.map((x, c) => Math.max(0, x + D.eK[s][c])), { Q, lo } = rencana(est, L, kunci, s, v);
      const geser = (a, b, q) => { const ya = isi[a].filter(o => !o.care && o.near && o.b < patuh && o.t - s >= P.MINSISA && (v === 'kosong' || v === 'tanpaKunci' || !pindah.has(o)) && pintu(o.w, b) === b).slice(0, q); for (const o of ya) { if (pindah.get(o) === b) R.balik++; pindah.set(o, a); isi[a].splice(isi[a].indexOf(o), 1); isi[b].push(o); R.nK++; } };
      if (v === 'kosong') { for (let c = 1; c < C - 1; c++) if (c !== lo && est[c] - est[lo] >= P.START) geser(c, lo, 40); }   // pembanding buruk: semua ke gerbong terkosong
      else { const e = Q.map((q, i) => [q, i]).filter(x => x[0]).sort((x, y) => L[x[0] > 0 ? x[1] + 1 : x[1]] - L[y[0] > 0 ? y[1] + 1 : y[1]]); for (const [q, i] of e) q > 0 ? geser(i, i + 1, q) : geser(i + 1, i, -q); } }  // kosongkan ujung dulu, baru isi
    catat(.5); if (D.lihat) JJ.push(isi.map(a => a.length / 2));
  }
  R.sd /= seg; R.jejak = JJ; return R;
}
const kunciBaru = tutup => Array.from({ length: C - 1 }, (_, i) => ({ on: false, arah: 0, s: -9, tutup: i === tutup }));

const CARA = { tanpa: [{}, 0], kejar3: [{ peron: 1, dalam: 1 }, .3, 'kejar'] };
for (const p of [1, 2, 3, 6, 9]) CARA['peron' + p] = [{ peron: 1 }, p / 10], CARA['themis' + p] = [{ peron: 1, dalam: 1 }, p / 10];
for (const p of [1, 2, 6, 9]) CARA['kejar' + p] = [{ peron: 1, dalam: 1 }, p / 10, 'kejar'];
const H = {}, Z = []; let puncak = 0, ramai = { n: 0, a: 0, b: 0 };
for (let i = 1; i <= N; i++) { const D = buat(i), base = jalan(D, {}, 0); puncak += base.rata; for (const [n, [m, p, v]] of Object.entries(CARA)) { const r = n === 'tanpa' ? base : jalan(D, m, p, v), h = H[n] ||= { max: 0, k5: 0, lebih: 0, sd: 0, nP: 0, nK: 0, buruk: 0, dw: 0, dwN: 0, pos: Array(C).fill(0) }; r.pos.forEach((y, c) => { h.pos[c] += y; }); for (const q of ['max', 'k5', 'lebih', 'sd', 'nP', 'nK', 'dw', 'dwN']) h[q] += r[q]; if (r.max > base.max + 2) h.buruk++; if (n === 'themis3') { Z.push([i, (r.max - base.max) / 2, base.rata / 2, base.max / 2]); if (base.rata >= 230) { ramai.n++; ramai.a += base.max / 2; ramai.b += r.max / 2; } } } }
const bul = (x, d = 1) => +x.toFixed(d), out = Object.fromEntries(Object.entries(H).map(([n, h]) => [n, { terpenuh: bul(h.max / N / 2), sesak: Math.round(h.k5 / N), lebih: Math.round(h.lebih / N), beda: bul(h.sd / N / 2), pindahPeron: Math.round(h.nP / N), pindahDalam: Math.round(h.nK / N), lebihPenuh: bul(100 * h.buruk / N), beban: h.pos.map(y => Math.round(100 * y * C / h.pos.reduce((a, b) => a + b))) }]));
const mx = Z.reduce((a, b) => a + b[1], 0) / N, mb = Z.reduce((a, b) => a + b[3], 0) / N, seed = Z.slice().sort((a, b) => Math.abs(a[1] - mx) + Math.abs(a[3] - mb) - Math.abs(b[1] - mx) - Math.abs(b[3] - mb))[0][0];   // contoh: perjalanan yang paling mirip rata-rata, bukan yang terbaik
const D = { ...buat(seed), lihat: 1 }, tj = r => r.jejak.map(a => a.map(x => Math.round(x)));
const hasil = { n: N, gerbong: C, stasiun: ST, puncakRata: bul(puncak / N / 2), ramai: { n: ramai.n, tanpa: bul(ramai.a / ramai.n), themis: bul(ramai.b / ramai.n) }, cara: out, contoh: { seed, tanpa: tj(jalan(D, {}, 0)), themis: tj(jalan(D, { peron: 1, dalam: 1 }, .3)) } };
if (N === 2000 && !PINTU) writeFileSync(new URL('../src/lib/perjalanan.json', import.meta.url), JSON.stringify(hasil));
console.log(JSON.stringify({ ...hasil, contoh: seed, stasiun: 0 }, null, 1));
// waktu henti (ukuran asumsi, hanya di layar, tidak masuk json): perubahan terhadap tanpa saran
console.log('waktuHenti', JSON.stringify(Object.fromEntries(Object.entries(H).map(([n, h]) => [n, bul(100 * (h.dw / h.dwN / (H.tanpa.dw / H.tanpa.dwN) - 1))]))));
