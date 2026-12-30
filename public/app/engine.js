/* THEMIS engine: estimate, ask, share, prove. Simulated trains only; every parameter is an assumption.
   Loads are % of nominal car capacity (1 car = 200 people). 12 car positions along the platform. */
const T = (() => {
  const P = 12, CAP = 200, LEN = [8, 10, 12], PL = [22, 34, 33].map(v => v / 89), REACH = 2, R = 196, STEP = 16;
  const idx = [...Array(P).keys()];
  const hist = idx.map(x => 78 + 16 * Math.exp(-(((x - 3) / 2) ** 2)) + 10 * Math.exp(-(((x - 8) / 2) ** 2)));
  const raw = idx.map(x => Math.exp(-Math.abs(x - 2) / 1.6) + Math.exp(-Math.abs(x - 8) / 1.6)), sw = raw.reduce((a, b) => a + b);
  const wait = raw.map(v => v / sw);
  const rng = seed => { let a = seed >>> 0; const u = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return { u, n: (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()), pick: (xs, ps) => { let r = u(); for (let i = 0; i < xs.length; i++) if ((r -= ps[i]) <= 0) return xs[i]; return xs[xs.length - 1]; } }; };
  const kov = n => idx.slice(0, n).map(i => idx.slice(0, n).map(j => 100 + 121 * .4 ** Math.abs(i - j)));
  const chol = A => { const n = A.length, L = A.map(r => r.map(() => 0)); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; } return L; };
  const CH = Object.fromEntries(LEN.map(n => [n, chol(kov(n))]));
  /* one simulated train: load when riders answer (up), load when it reaches us (arr), people waiting */
  const train = (g, odd = false) => { const n = g.pick(LEN, PL), z = idx.slice(0, n).map(() => g.n()), k = odd ? 1.45 : 1, sh = odd ? g.n(0, 8) : 0;
    const up = CH[n].map((r, i) => Math.max(5, Math.min(140, hist[i] + sh + k * r.reduce((s, v, j) => s + v * (z[j] || 0), 0))));
    const arr = up.map(v => Math.max(5, Math.min(140, v + g.n(0, odd ? 6.5 : 4))));
    const B = Math.max(60, g.n(330, 70)), w = wait.map(v => v * B); return { n, up, arr, w, B, odd }; };
  /* belief about all cars after each single rider answer. An answer far from everything else we know counts much less, until others say the same */
  const belief = n => ({ n, m: hist.slice(0, n), V: kov(n) });
  const tell = (b, c, y) => { const e0 = y - b.m[c], S0 = b.V[c][c] + R, S = e0 * e0 > 6.25 * S0 ? S0 + 8 * R : S0, g = b.V.map(r => r[c] / S), e = y - b.m[c], row = b.V[c];
    return { n: b.n, m: b.m.map((v, i) => v + g[i] * e), V: b.V.map((r, i) => r.map((v, j) => v - g[i] * row[j])) }; };
  /* many answers for one train. Phones whose answers often matched count one by one. All new phones in the same car count together as ONE lighter voice (their middle value), so twenty fake phones weigh no more than one */
  const lighter = (b, c, y) => { const r = R * 4, e = y - b.m[c], S0 = b.V[c][c] + r, S = e * e > 6.25 * S0 ? S0 + 8 * r : S0, g = b.V.map(v => v[c] / S), row = b.V[c]; return { n: b.n, m: b.m.map((v, i) => v + g[i] * e), V: b.V.map((v, i) => v.map((x, j) => x - g[i] * row[j])) }; };
  const hear = (b, xs) => { const fresh = {}; for (const x of xs) if (x.known) b = tell(b, x.c, x.y); else (fresh[x.c] ||= []).push(x.y); for (const c in fresh) { const y = fresh[c].sort((p, q) => p - q); b = lighter(b, +c, y[y.length >> 1]); } return b; };
  const drift = b => ({ ...b, V: b.V.map((r, i) => r.map((v, j) => v + (i === j ? STEP : 0))) });
  const lens = reps => { let l = PL.map(Math.log); for (const r of reps) l = l.map((v, i) => v + Math.log(LEN[i] === r ? .9 : .05)); const m = Math.max(...l), q = l.map(v => Math.exp(v - m)), s = q.reduce((a, b) => a + b); return q.map(v => v / s); };
  const car = (i, n) => Math.min(i, n - 1);
  const board = (arr, w) => { const o = arr.slice(), n = arr.length; w.forEach((v, i) => o[car(i, n)] += v / CAP * 100); return o; };
  /* share: greedy groups of 10, reach two cars, a move must help the mover */
  const share = (m, { B = 330, fr = .5, margin = 1 } = {}) => { const n = m.length, f = wait.map(v => v * B * fr), left = f.slice(), pl = idx.map(() => Array(P).fill(0)), L = board(m, wait.map(v => v * B)), g = 10;
    for (let k = 0; k < 80; k++) { let best = null; for (let i = 0; i < P; i++) { if (left[i] < 1) continue; const a = car(i, n);
        for (let j = Math.max(0, i - REACH); j < Math.min(n, i + REACH + 1); j++) { if (j === a && i < n) continue; const gain = L[a] - (L[j] + (j === a ? 0 : g / CAP * 100)) + (i >= n ? 3 : 0); if (gain > margin && (!best || gain > best[0])) best = [gain, i, j, a]; } }
      if (!best) break; const [, i, j, a] = best, q = Math.min(g, left[i]); left[i] -= q; pl[i][j] += q / f[i]; L[a] -= q / CAP * 100; L[j] += q / CAP * 100; }
    return pl; };
  const spreadAny = n => idx.map(i => { const r = Array(P).fill(0), js = idx.filter(j => j < n && Math.abs(j - i) <= REACH); js.forEach(j => { if (j !== i) r[j] = 1 / js.length; }); return r; });
  const move = (w, fr, pl) => { const o = w.map((v, i) => v - v * fr * pl[i].reduce((a, b) => a + b, 0)); w.forEach((v, i) => pl[i].forEach((p, j) => o[j] += v * fr * p)); return o; };
  const peak = (m, pl, w = wait.map(v => v * 330), fr = .5) => Math.max(...board(m, move(w, fr, pl)));
  /* ask: value of one answer = how much the expected fullest car falls because the advice would change */
  const ask = (b, cars) => { const p0 = share(b.m); let best = { v: 0, c: null }; for (const c of cars) { const S = b.V[c][c] + R; let v = 0; for (const z of [-1, 1]) { const m = b.m.map((x, i) => x + b.V[i][c] / Math.sqrt(S) * z); v += .5 * (peak(m, p0) - peak(m, share(m))); } if (v > best.v) best = { v, c }; } return best; };
  const sha = s => { const K = [], H = []; let c = 2; const fr = x => (x - Math.floor(x)) * 4294967296 | 0; while (K.length < 64) { let p = true; for (let i = 2; i * i <= c; i++) if (c % i === 0) p = false; if (p) { if (H.length < 8) H.push(fr(Math.sqrt(c))); K.push(fr(Math.cbrt(c))); } c++; }
    const b = [...new TextEncoder().encode(s)], l = b.length * 8; b.push(128); while (b.length % 64 !== 56) b.push(0); for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : l >>> i * 8 & 255);
    const h = H.slice(), r = (x, n) => x >>> n | x << 32 - n; for (let o = 0; o < b.length; o += 64) { const w = []; for (let i = 0; i < 64; i++) w[i] = i < 16 ? b[o + i * 4] << 24 | b[o + i * 4 + 1] << 16 | b[o + i * 4 + 2] << 8 | b[o + i * 4 + 3] : (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ w[i - 2] >>> 10) + w[i - 7] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 16] | 0;
      let [A, B, C, D, E, F, G, I] = h; for (let i = 0; i < 64; i++) { const t = I + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + (E & F ^ ~E & G) + K[i] + w[i] | 0, u = (r(A, 2) ^ r(A, 13) ^ r(A, 22)) + (A & B ^ A & C ^ B & C) | 0; I = G; G = F; F = E; E = D + t | 0; D = C; C = B; B = A; A = t + u | 0; } [A, B, C, D, E, F, G, I].forEach((v, i) => h[i] = h[i] + v | 0); }
    return h.map(v => (v >>> 0).toString(16).padStart(8, '0')).join(''); };
  return { P, CAP, LEN, PL, hist, wait, rng, train, belief, tell, hear, drift, lens, car, board, share, spreadAny, move, peak, ask, sha };
})();
if (typeof module !== 'undefined') module.exports = T;
