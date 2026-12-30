import { CABIN, CAMERAS, DOOR_X } from "@/cabin/layout";
import { FISH_SIZE, THETA_MAX } from "@/cabin/vision";

/**
 * Pelacakan anonim dari piksel satu kamera fisheye.
 *
 * Yang dibaca hanya beda terang antara dua bingkai berurutan. Tidak ada wajah,
 * ciri tubuh, atau baju yang disimpan: satu lintasan = titik (x, z) dan nomor
 * sementara yang terhapus begitu orangnya diam atau keluar.
 *
 * Langkah: beda bingkai → proyeksi ke bidang setinggi dada → gumpalan →
 * sambung ke lintasan terdekat → hitung yang melewati pintu.
 * Jumlah penumpang simulasi TIDAK dipakai di sini; ia hanya pembanding saat uji.
 */
const S = FISH_SIZE;
/** Bidang proyeksi: tinggi dada, supaya badan yang condong ke luar lensa jatuh di tempat berdirinya. */
const PLANE_Y = 1.0;
const DROP = CABIN.camHeight - PLANE_Y;
const CELL = 0.14;
const NX = 48;
const NZ = 24;
const DIFF_MIN = 17;
const GATE = 0.62;
const FORGET_MS = 650;

export interface Track {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  born: number;
  seen: number;
  hits: number;
  x0: number;
  z0: number;
  trail: { x: number; z: number; t: number }[];
  counted: "in" | "out" | null;
}

/** Piksel → sel lantai setinggi dada (relatif terhadap kamera). −1 = di luar kabin. */
const LUT = (() => {
  const lut = new Int16Array(S * S).fill(-1);
  for (let row = 0; row < S; row++) {
    for (let col = 0; col < S; col++) {
      const px = ((col + 0.5) / S) * 2 - 1;
      const py = ((row + 0.5) / S) * 2 - 1;
      const r = Math.hypot(px, py);
      const th = r * THETA_MAX;
      if (r > 0.93 || th > 1.3) continue;
      const d = Math.tan(th) * DROP;
      const cx = Math.floor(((r ? px / r : 0) * d) / CELL + NX / 2);
      const cz = Math.floor(((r ? py / r : 0) * d) / CELL + NZ / 2);
      if (cx >= 0 && cx < NX && cz >= 0 && cz < NZ) lut[row * S + col] = cz * NX + cx;
    }
  }
  return lut;
})();
const PIXELS = (() => {
  const n = new Uint16Array(NX * NZ);
  for (const c of LUT) if (c >= 0) n[c]++;
  return n;
})();

/** Titik lantai (relatif kamera) → posisi 0..1 di gambar, y ke bawah. */
export function toImage(x: number, z: number): [number, number] {
  const d = Math.hypot(x, z);
  const r = Math.atan2(d, DROP) / THETA_MAX;
  const c = d ? x / d : 0;
  const s = d ? z / d : 0;
  return [(c * r + 1) / 2, 1 - (s * r + 1) / 2];
}

export class Tracker {
  tracks: Track[] = [];
  boarded = 0;
  alighted = 0;
  private prev: Uint8Array | null = null;
  private nextId = 1;
  readonly doorX: number;
  readonly cam: number;

  constructor(cam: number) {
    this.cam = cam;
    const cx = CAMERAS[cam].position[0];
    this.doorX = DOOR_X.reduce((a, d) => (Math.abs(d - cx) < Math.abs(a - cx) ? d : a), DOOR_X[0]) - cx;
  }

  step(frame: Uint8Array, now: number) {
    const gray = new Uint8Array(S * S);
    for (let i = 0; i < gray.length; i++) gray[i] = (frame[i * 4] * 3 + frame[i * 4 + 1] * 6 + frame[i * 4 + 2]) / 10;
    const prev = this.prev;
    this.prev = gray;
    if (!prev) return;

    const hit = new Float32Array(NX * NZ);
    let all = 0;
    for (let i = 0; i < gray.length; i++) {
      const c = LUT[i];
      if (c >= 0 && Math.abs(gray[i] - prev[i]) > DIFF_MIN) {
        hit[c]++;
        all++;
      }
    }
    // Cahaya berubah serentak (lampu, silau): bukan orang bergerak.
    if (all > S * S * 0.3) return;

    const on = new Uint8Array(NX * NZ);
    for (let c = 0; c < on.length; c++) on[c] = PIXELS[c] > 0 && hit[c] / PIXELS[c] > 0.15 ? 1 : 0;
    const blobs: { x: number; z: number; n: number }[] = [];
    const stack: number[] = [];
    for (let c = 0; c < on.length; c++) {
      if (on[c] !== 1) continue;
      on[c] = 2;
      stack.push(c);
      let n = 0, sx = 0, sz = 0;
      while (stack.length) {
        const k = stack.pop()!;
        const kx = k % NX, kz = (k - kx) / NX;
        n++;
        sx += kx;
        sz += kz;
        // Gumpalan dibatasi selebar satu orang agar dua orang beriringan tetap terpisah.
        if (n > 16) continue;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const x = kx + dx, z = kz + dz;
          if (x < 0 || z < 0 || x >= NX || z >= NZ) continue;
          const j = z * NX + x;
          if (on[j] === 1) {
            on[j] = 2;
            stack.push(j);
          }
        }
      }
      if (n >= 3) blobs.push({ x: (sx / n + 0.5 - NX / 2) * CELL, z: (sz / n + 0.5 - NZ / 2) * CELL, n });
    }

    const pairs: [number, number, number][] = [];
    this.tracks.forEach((t, i) => {
      const dt = Math.min(0.4, (now - t.seen) / 1000);
      blobs.forEach((b, j) => {
        const d = Math.hypot(t.x + t.vx * dt - b.x, t.z + t.vz * dt - b.z);
        if (d < GATE) pairs.push([d, i, j]);
      });
    });
    pairs.sort((a, b) => a[0] - b[0]);
    const usedT = new Set<number>(), usedB = new Set<number>();
    for (const [, i, j] of pairs) {
      if (usedT.has(i) || usedB.has(j)) continue;
      usedT.add(i);
      usedB.add(j);
      const t = this.tracks[i], b = blobs[j], dt = Math.max(0.03, (now - t.seen) / 1000);
      const nx = t.x + (b.x - t.x) * 0.7, nz = t.z + (b.z - t.z) * 0.7;
      t.vx = t.vx * 0.6 + ((nx - t.x) / dt) * 0.4;
      t.vz = t.vz * 0.6 + ((nz - t.z) / dt) * 0.4;
      t.x = nx;
      t.z = nz;
      t.seen = now;
      t.hits++;
      t.trail.push({ x: nx, z: nz, t: now });
      if (t.trail.length > 24) t.trail.shift();
      this.count(t);
    }
    blobs.forEach((b, j) => {
      if (usedB.has(j)) return;
      if (this.tracks.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < 0.4)) return;
      this.tracks.push({ id: this.nextId++, x: b.x, z: b.z, vx: 0, vz: 0, born: now, seen: now, hits: 1, x0: b.x, z0: b.z, trail: [{ x: b.x, z: b.z, t: now }], counted: null });
    });
    this.tracks = this.tracks.filter((t) => now - t.seen < FORGET_MS);
  }

  /** Satu lintasan dihitung paling banyak sekali, dan hanya bila benar-benar melintasi ambang pintu. */
  private count(t: Track) {
    if (t.counted || t.hits < 4) return;
    const atDoor = (x: number) => Math.abs(x - this.doorX) < CABIN.doorWidth / 2 + 0.25;
    const a0 = Math.abs(t.z0), a = Math.abs(t.z);
    if (atDoor(t.x0) && a0 > 0.85 && a < a0 - 0.3) {
      t.counted = "in";
      this.boarded++;
    } else if (atDoor(t.x) && a > 1.05 && a > a0 + 0.3 && t.vz * Math.sign(t.z) > 0.2) {
      t.counted = "out";
      this.alighted++;
    }
  }
}
