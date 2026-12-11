import { AISLE_HALF, BENCH_SEGMENTS, CABIN, CAMERAS, CAM_PRESET, DOOR_X, HALF_L, HALF_W, type CamSpec } from "@/cabin/layout";
import { lensDir } from "@/cabin/vision";
import type { Agent } from "@/cabin/crowd";
import type { Lighting } from "@/cabin/useCabinLab";

/**
 * Penggambar pratinjau kamera dasbor (kanvas 2D kecil, bukan WebGL):
 * proyeksi equidistant yang sama dengan Lab Kamera (lensDir / sumbu optik preset),
 * tampak dari plafon. Latar kabin di-raycast sekali per kamera lalu disimpan.
 */
export const PREVIEW_PX = 320;
export const SCAN_PERIOD_S = 2;
const FADE_S = 1.8;
const CELL = 0.35;

const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

/** Titik 3D → koordinat lensa (u,v) ∈ [−1,1]; null bila di luar lensa. */
export function pointToLens(cam: CamSpec, x: number, y: number, z: number): [number, number] | null {
  const d = [x - cam.position[0], y - cam.position[1], z - cam.position[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  if (len < 1e-6) return null;
  const dot = (v: number[]) => (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / len;
  const th = Math.acos(Math.max(-1, Math.min(1, dot(cam.F))));
  if (th > cam.thetaMax) return null;
  const ph = Math.atan2(dot(cam.B), dot(cam.A));
  const r = th / cam.thetaMax;
  return [r * Math.cos(ph), r * Math.sin(ph)];
}
const toPx = (uv: [number, number]): [number, number] => [((uv[0] + 1) / 2) * PREVIEW_PX, ((uv[1] + 1) / 2) * PREVIEW_PX];

/* ───────────── latar kabin (raycast sekali per kamera) ───────────── */

function shade(dx: number, dy: number, dz: number, ox: number, oy: number, oz: number): [number, number, number] {
  // jarak ke bidang-bidang kabin
  let best = Infinity;
  let col: [number, number, number] = [30, 34, 44];
  const hit = (t: number, c: [number, number, number]) => {
    if (t > 1e-4 && t < best) {
      best = t;
      col = c;
    }
  };
  // lantai
  if (dy < 0) {
    const t = -oy / dy;
    const x = ox + dx * t;
    const z = oz + dz * t;
    if (Math.abs(x) <= HALF_L && Math.abs(z) <= HALF_W) {
      const door = DOOR_X.some((d) => Math.abs(x - d) <= CABIN.doorWidth / 2) && Math.abs(z) > AISLE_HALF;
      const stripe = Math.abs(Math.abs(z) - AISLE_HALF) < 0.04;
      hit(t, door ? [176, 160, 120] : stripe ? [150, 150, 140] : [112, 116, 124]);
    }
  }
  // bangku (permukaan duduk)
  if (dy < 0) {
    const t = (CABIN.benchHeight - oy) / dy;
    const x = ox + dx * t;
    const z = oz + dz * t;
    if (Math.abs(z) > AISLE_HALF && Math.abs(z) <= HALF_W && BENCH_SEGMENTS.some(([a, b]) => x >= a && x <= b)) hit(t, [44, 66, 150]);
  }
  // dinding samping
  for (const s of [-1, 1]) {
    if (dz * s <= 0) continue;
    const t = (s * HALF_W - oz) / dz;
    const x = ox + dx * t;
    const y = oy + dy * t;
    if (Math.abs(x) <= HALF_L && y >= 0 && y <= CABIN.height) {
      const door = DOOR_X.some((d) => Math.abs(x - d) <= CABIN.doorWidth / 2);
      const win = !door && y > 0.95 && y < 1.75;
      hit(t, door ? [150, 156, 166] : win ? [70, 92, 112] : [196, 198, 204]);
    }
  }
  // dinding ujung (sambungan)
  for (const s of [-1, 1]) {
    if (dx * s <= 0) continue;
    const t = (s * HALF_L - ox) / dx;
    const y = oy + dy * t;
    const z = oz + dz * t;
    if (Math.abs(z) <= HALF_W && y >= 0 && y <= CABIN.height) hit(t, Math.abs(z) < 0.45 && y < 1.9 ? [92, 96, 108] : [186, 188, 196]);
  }
  // plafon
  if (dy > 0) {
    const t = (CABIN.height - oy) / dy;
    const x = ox + dx * t;
    const z = oz + dz * t;
    if (Math.abs(x) <= HALF_L && Math.abs(z) <= HALF_W) hit(t, Math.abs(z) < 0.18 ? [236, 238, 240] : [214, 216, 222]);
  }
  return col;
}

const bgCache = new Map<string, HTMLCanvasElement>();
export function background(cam: number): HTMLCanvasElement {
  const key = `${CAM_PRESET}:${cam}`;
  const hit = bgCache.get(key);
  if (hit) return hit;
  const spec = CAMERAS[cam];
  const cv = document.createElement("canvas");
  cv.width = cv.height = PREVIEW_PX;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(PREVIEW_PX, PREVIEW_PX);
  const [ox, oy, oz] = spec.position;
  for (let row = 0; row < PREVIEW_PX; row++)
    for (let col = 0; col < PREVIEW_PX; col++) {
      const u = ((col + 0.5) / PREVIEW_PX) * 2 - 1;
      const v = ((row + 0.5) / PREVIEW_PX) * 2 - 1;
      const i = (row * PREVIEW_PX + col) * 4;
      const d = lensDir(u, v, spec);
      if (!d) {
        img.data[i + 3] = 255;
        continue;
      }
      const c = shade(d[0], d[1], d[2], ox, oy, oz);
      const r = Math.hypot(u, v);
      const vig = 1 - 0.45 * Math.max(0, (r - 0.55) / 0.45) ** 2; // vinyet lensa
      img.data[i] = c[0] * vig;
      img.data[i + 1] = c[1] * vig;
      img.data[i + 2] = c[2] * vig;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  bgCache.set(key, cv);
  return cv;
}

/* ───────────── sel lantai untuk sapuan scan ───────────── */

export interface ScanCell {
  x: number;
  z: number;
  ang: number; // sudut di gambar (rad, 0..2π)
  poly: [number, number][];
}
const cellCache = new Map<string, ScanCell[]>();
export function scanCells(cam: number): ScanCell[] {
  const key = `${CAM_PRESET}:${cam}`;
  const hit = cellCache.get(key);
  if (hit) return hit;
  const spec = CAMERAS[cam];
  const out: ScanCell[] = [];
  for (let x = spec.zone.x0; x < spec.zone.x1 - 1e-6; x += CELL)
    for (let z = -HALF_W; z < HALF_W - 1e-6; z += CELL) {
      const cx = x + CELL / 2;
      const cz = z + CELL / 2;
      const standing = Math.abs(cz) <= AISLE_HALF || DOOR_X.some((d) => Math.abs(cx - d) <= CABIN.doorWidth / 2);
      if (!standing) continue;
      const corners: [number, number][] = [];
      let ok = true;
      for (const [px, pz] of [
        [x, z],
        [x + CELL, z],
        [x + CELL, z + CELL],
        [x, z + CELL],
      ]) {
        const uv = pointToLens(spec, px, 0, pz);
        if (!uv) {
          ok = false;
          break;
        }
        corners.push(toPx(uv));
      }
      const c = pointToLens(spec, cx, 0, cz);
      if (!ok || !c) continue;
      let ang = Math.atan2(c[1], c[0]);
      if (ang < 0) ang += Math.PI * 2;
      out.push({ x: cx, z: cz, ang, poly: corners });
    }
  cellCache.set(key, out);
  return out;
}

/* ───────────── satu bingkai ───────────── */

export interface ScanState {
  /** per sel: 1 = tertutup, 0 = lantai terlihat; waktu terakhir dilewati sapuan */
  occ: Uint8Array;
  at: Float32Array;
  lastAng: number;
}
export function newScan(n: number): ScanState {
  return { occ: new Uint8Array(n), at: new Float32Array(n).fill(-99), lastAng: 0 };
}

const inSweep = (a: number, from: number, to: number) => (to >= from ? a >= from && a < to : a >= from || a < to);

export interface FrameOpts {
  cam: number;
  t: number; // detik, jam pratinjau
  agents: Agent[];
  scan: ScanState;
  lighting: Lighting;
  locked: boolean;
  running: boolean;
  sweep: boolean; // false = prefers-reduced-motion: semua sel diperbarui sekaligus, tanpa garis sapuan
}

export function drawFrame(ctx: CanvasRenderingContext2D, o: FrameOpts) {
  const spec = CAMERAS[o.cam];
  const S = PREVIEW_PX;
  ctx.globalAlpha = 1;
  ctx.drawImage(background(o.cam), 0, 0);

  // penumpang: jauh dulu
  const [cx, cy, cz] = spec.position;
  const list = o.agents
    .filter((a) => Math.abs(a.x) < HALF_L + 0.3 && Math.abs(a.z) < HALF_W + 0.4)
    .map((a) => ({ a, d: Math.hypot(a.x - cx, a.z - cz) }))
    .sort((p, q) => q.d - p.d);
  const scale = S / 2 / spec.thetaMax;
  for (const { a } of list) {
    const sway = a.walk > 0.1 ? Math.sin(o.t * 9 + a.phase) * 0.03 : Math.sin(o.t * 1.4 + a.phase) * (o.running ? 0.035 : 0.015);
    const seated = a.seat >= 0 && a.path.length === 0;
    const h = seated ? a.height * 0.72 : a.height;
    const foot = pointToLens(spec, a.x, 0, a.z);
    const sh = pointToLens(spec, a.x + sway, h * 0.8, a.z + sway * 0.5);
    const hd = pointToLens(spec, a.x + sway * 1.2, h - 0.1, a.z + sway * 0.6);
    if (!sh || !hd) continue;
    const dist = (y: number) => Math.hypot(a.x - cx, y - cy, a.z - cz);
    const rS = Math.max(1.5, (0.22 / dist(h * 0.8)) * scale);
    const rH = Math.max(1.2, (0.11 / dist(h - 0.1)) * scale);
    const [sx, sy] = toPx(sh);
    const [hx, hy] = toPx(hd);
    if (foot) {
      const [fx, fy] = toPx(foot);
      ctx.strokeStyle = hex(a.pants);
      ctx.lineWidth = rS * 1.1;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }
    ctx.fillStyle = hex(a.shirt);
    ctx.strokeStyle = "rgba(10,12,20,0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, rS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (a.backpack) {
      ctx.fillStyle = "#2b2f3a";
      ctx.beginPath();
      ctx.arc(sx - Math.sin(a.yaw) * rS * 0.6, sy - Math.cos(a.yaw) * rS * 0.6, rS * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = hex(a.hair);
    ctx.beginPath();
    ctx.arc(hx, hy, rH, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // kondisi kamera (mengikuti kondisi Lab)
  if (o.lighting === "night") {
    ctx.fillStyle = "rgba(6,10,28,0.55)";
    ctx.fillRect(0, 0, S, S);
  } else if (o.lighting === "blackout") {
    ctx.fillStyle = "rgba(0,0,0,0.92)";
    ctx.fillRect(0, 0, S, S);
  } else if (o.lighting === "glare") {
    const gp = [
      [0.3, 0.42],
      [-0.28, 0.38],
      [0.34, -0.36],
      [-0.3, -0.4],
    ][o.cam % 4];
    const g = ctx.createRadialGradient(((gp[0] + 1) / 2) * S, ((gp[1] + 1) / 2) * S, 0, ((gp[0] + 1) / 2) * S, ((gp[1] + 1) / 2) * S, S * 0.32);
    g.addColorStop(0, "rgba(255,250,235,0.95)");
    g.addColorStop(1, "rgba(255,250,235,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  } else if (o.lighting === "blocked" && o.cam === 1) {
    const g = ctx.createRadialGradient(S * 0.44, S * 0.54, S * 0.05, S * 0.44, S * 0.54, S * 0.5);
    g.addColorStop(0, "rgba(8,8,10,0.98)");
    g.addColorStop(1, "rgba(8,8,10,0.2)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }

  // sapuan scan + hasil deteksi yang memudar
  const cells = scanCells(o.cam);
  if (o.scan.occ.length !== cells.length) Object.assign(o.scan, newScan(cells.length));
  const ang = ((o.t % SCAN_PERIOD_S) / SCAN_PERIOD_S) * Math.PI * 2;
  const blind = o.lighting === "blackout" || (o.lighting === "blocked" && o.cam === 1);
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (!o.sweep || inSweep(c.ang, o.scan.lastAng, ang)) {
      let occ = 0;
      for (const a of o.agents) {
        if (Math.abs(a.x - c.x) < 0.32 && Math.abs(a.z - c.z) < 0.32) {
          occ = 1;
          break;
        }
      }
      o.scan.occ[i] = occ;
      o.scan.at[i] = o.t;
    }
    const age = o.t - o.scan.at[i];
    const k = o.sweep ? Math.max(0, 1 - age / FADE_S) : 1;
    if (k <= 0.02 || blind) continue;
    ctx.globalAlpha = (o.scan.occ[i] ? 0.5 : 0.45) * k;
    ctx.fillStyle = o.locked ? (o.scan.occ[i] ? "#5b6378" : "#8A93A8") : o.scan.occ[i] ? "#F2643D" : "#2DD4BF";
    ctx.beginPath();
    c.poly.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  o.scan.lastAng = ang;
  if (o.sweep && !blind) {
    const R = S / 2;
    const g = ctx.createLinearGradient(R, R, R + Math.cos(ang) * R, R + Math.sin(ang) * R);
    g.addColorStop(0, "rgba(255,255,255,0.05)");
    g.addColorStop(1, "rgba(255,255,255,0.85)");
    ctx.strokeStyle = g;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(R, R);
    ctx.lineTo(R + Math.cos(ang) * R, R + Math.sin(ang) * R);
    ctx.stroke();
    // jejak tipis di belakang garis
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.beginPath();
    ctx.moveTo(R, R);
    ctx.arc(R, R, R, ang - 0.5, ang);
    ctx.closePath();
    ctx.fill();
  }
  if (o.locked) {
    ctx.fillStyle = "rgba(138,147,168,0.28)";
    ctx.fillRect(0, 0, S, S);
  }
  // tepi lingkaran lensa
  ctx.strokeStyle = "rgba(0,0,0,0.9)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2);
  ctx.stroke();
}
