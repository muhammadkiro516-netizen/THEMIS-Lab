/**
 * `?shot=1` — mode tangkapan layar: tur, toast, dan kursor dimatikan,
 * simulasi dibuat deterministik (jitter memakai seed tetap).
 * Bisa di query biasa (`/?shot=1#/dashboard`) atau di hash (`#/dashboard?shot=1`).
 */
export function isShotMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (new URLSearchParams(window.location.search).get("shot") === "1") return true;
    const h = window.location.hash;
    const q = h.indexOf("?");
    return q >= 0 && new URLSearchParams(h.slice(q + 1)).get("shot") === "1";
  } catch {
    return false;
  }
}

/**
 * `?demo=1` — mode rekam demo: Jam Sibuk, tampilan 2D, kecepatan 6×, saran aktif, tur mati.
 * Tidak memuat model 3D (tidak ada aset tambahan yang wajib dimuat).
 */
export function isDemoMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (new URLSearchParams(window.location.search).get("demo") === "1") return true;
    const h = window.location.hash;
    const q = h.indexOf("?");
    return q >= 0 && new URLSearchParams(h.slice(q + 1)).get("demo") === "1";
  } catch {
    return false;
  }
}

/** PRNG deterministik kecil (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tandai halaman siap untuk skrip screenshot. */
export function markReady(on = true) {
  if (typeof document === "undefined") return;
  const root = document.getElementById("root");
  if (root) root.dataset.ready = on ? "true" : "false";
}
