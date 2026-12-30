/* THEMIS sharing rule inside the train. When the whole train is full (average 110% or more) nobody is asked to move. Cars are in one line, so people only ever step into the car next to them.
   load = % of 200 people per car, front to back. shut = gangways that cannot be used (index i is between car i and i+1). lock = direction used lately per gangway.
   Same rule as scripts/perjalanan.mjs and src/engine/merata.ts (rata.test.ts keeps them equal). */
const RATA = (() => {
  const START = 20, CEIL = 120, STOP = 150, FULL = 85, ALL = 110, wide = v => v <= 100 ? 20 : v <= 120 ? 12 : v <= STOP ? 5 : 0;
  const plan = (load, { shut = [] } = {}) => {
    const n = load.length, q = Array(n - 1).fill(0), max = Math.max(...load), mean = load.reduce((a, b) => a + b, 0) / n;
    if (max <= STOP && mean < ALL) for (let a = 0; a < n; a++) { let b = a; while (b < n - 1 && !shut.includes(b)) b++;      /* a blocked gangway splits the train in two parts */
      const m = load.slice(a, b + 1).reduce((x, y) => x + y, 0) / (b - a + 1); let f = 0;
      for (let i = a; i < b; i++) { f += load[i] - m; const s = f > 0 ? i : i + 1, t = f > 0 ? i + 1 : i, d = load[s] - load[t]; if (d < START || load[s] < FULL) continue;
        const k = Math.floor(Math.min(Math.abs(f) * 2, d, (CEIL - load[t]) * 2, wide(load[s]))); if (k >= 4) q[i] = f > 0 ? k : -k; } a = b; }
    const after = load.map((v, i) => v - (q[i] || 0) / 2 + (i ? q[i - 1] / 2 : 0)), move = q.some(Boolean), over = load.filter(v => v >= 100).length;
    const level = max > STOP ? 4 : max < FULL ? 0 : !move ? (mean >= 90 || over >= n / 2 ? 3 : 0) : over >= 3 ? 2 : 1;
    /* women-only cars are the first and the last: an offer to women who want it, never an instruction */
    const moves = q.map((k, i) => k && ({ from: k > 0 ? i : i + 1, to: k > 0 ? i + 1 : i, n: Math.abs(k), women: (k > 0 ? i + 1 : i) === 0 || (k > 0 ? i + 1 : i) === n - 1 })).filter(Boolean).sort((x, y) => load[x.to] - load[y.to]);
    return { level, q, after, moves, max, mean };
  };
  return { plan, START, CEIL, STOP, FULL, ALL };
})();
if (typeof module !== 'undefined') module.exports = RATA;
