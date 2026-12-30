// Seberapa tahan THEMIS terhadap jawaban bohong dan panggilan palsu? Semua angka simulasi, aturannya memakai mesin aplikasi yang sama.
// Jalankan: node scripts/palsu.mjs → menulis src/lib/palsu.json
import { readFileSync, writeFileSync } from 'node:fs';
const T = new Function(readFileSync(new URL('../public/app/engine.js', import.meta.url), 'utf8').replace(/if \(typeof module.*/, '') + ';return T')();
const N = 4000, K = 10, SD = 14, LIAR = [0, .1, .2, .3, .5];
/* 1. Sepuluh jawaban per kereta. Pembohong bersekongkol: semua menyebut gerbong yang paling penuh "lega", supaya orang diarahkan ke sana.
   Separuh penumpang jujur sudah punya riwayat jawaban yang cocok. "sabar" = bagian pembohong yang dulu menjawab benar supaya dipercaya. */
const cara = {
  percaya: (n, A) => { const m = T.hist.slice(0, n); for (let c = 0; c < n; c++) { const a = A.filter(x => x.c === c); if (a.length) m[c] = a.reduce((s, x) => s + x.y, 0) / a.length; } return m; },
  themis: (n, A) => T.hear(T.belief(n), A).m,
};
const uji = (q, sabar) => { const g = T.rng(20261230), S = { percaya: { turun: 0, buruk: 0 }, themis: { turun: 0, buruk: 0 } };
  for (let i = 0; i < N; i++) { const t = T.train(g, i % 5 === 0), top = t.up.indexOf(Math.max(...t.up)), A = [];
    for (let j = 0; j < K; j++) { const b = g.u() < q, c = b ? top : Math.floor(g.u() * t.n); A.push({ c, known: g.u() < (b ? sabar : .5), y: b ? 55 + g.n(0, 4) : t.up[c] + g.n(0, SD) }); }
    const base = Math.max(...T.board(t.arr, t.w));
    for (const k in cara) { const p = Math.max(...T.board(t.arr, T.move(t.w, .3, T.share(cara[k](t.n, A), { B: t.B, fr: .3 })))); S[k].turun += (base - p) / N; if (p > base + 1) S[k].buruk += 100 / N; } }
  return Object.fromEntries(Object.entries(S).map(([k, v]) => [k, { turun: +v.turun.toFixed(1), buruk: +v.buruk.toFixed(1) }])); };
/* 2. Panggilan palsu beruntun di satu stasiun: 2 petugas, 3 menit tiap tempat, 6 tempat, satu orang benar-benar butuh tolong. */
const antre = (palsu, tempat, g) => { const asli = { t: 2 + g.u() * 8, z: Math.floor(g.u() * 6), asli: 1 }, C = [...Array.from({ length: palsu }, () => ({ t: g.u() * 10, z: Math.floor(g.u() * 6) })), asli].sort((a, b) => a.t - b.t), free = [0, 0]; let sisa = C;
  while (sisa.length) { const k = free[0] <= free[1] ? 0 : 1, now = Math.max(free[k], Math.min(...sisa.map(x => x.t))), x = sisa.find(y => y.t <= now); free[k] = now + 3; const beres = tempat ? sisa.filter(y => y.z === x.z && y.t <= now + 3) : [x]; if (beres.includes(asli)) return Math.max(0, now - asli.t); sisa = sisa.filter(y => !beres.includes(y)); } };
const tunggu = [0, 5, 10, 20, 40].map(n => { const f = p => { const g = T.rng(7), w = Array.from({ length: N }, () => antre(n, p, g)).sort((a, b) => a - b); return { tengah: +w[N / 2].toFixed(1), p90: +w[N * .9].toFixed(1) }; }; return { palsu: n, satu: f(0), tempat: f(1) }; });
const out = { n: N, bohong: LIAR.map(q => ({ q, ...uji(q, 0), sabar: uji(q, .3).themis })), tunggu };
writeFileSync(new URL('../src/lib/palsu.json', import.meta.url), JSON.stringify(out)); console.log(JSON.stringify(out, null, 1));
