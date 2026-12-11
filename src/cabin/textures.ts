import * as THREE from "three";
import { BENCH_SEGMENTS, CABIN, DOOR_X, HALF_L, HALF_W, hash } from "@/cabin/layout";

/** Tekstur prosedural (kanvas) — tanpa file aset tambahan. */

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let floorTex: THREE.Texture | null = null;
/** Lantai vinyl abu-krem KRL dengan bintik, garis kuning di depan pintu. */
export function getFloorTexture() {
  if (floorTex) return floorTex;
  const W = 2048;
  const H = Math.round((W * CABIN.width) / CABIN.length);
  floorTex = canvasTex(W, H, (g) => {
    const sx = W / CABIN.length;
    const sz = H / CABIN.width;
    g.fillStyle = "#a9a49a";
    g.fillRect(0, 0, W, H);
    // bintik vinyl
    for (let i = 0; i < 26000; i++) {
      const x = hash(i * 1.37) * W;
      const y = hash(i * 7.91 + 3) * H;
      const v = hash(i * 3.3 + 9);
      g.fillStyle = v < 0.5 ? "rgba(70,66,60,0.35)" : "rgba(235,232,224,0.35)";
      g.fillRect(x, y, 1.6, 1.6);
    }
    // jalur tengah sedikit lebih gelap (aus)
    g.fillStyle = "rgba(60,55,48,0.07)";
    g.fillRect(0, H / 2 - 0.35 * sz, W, 0.7 * sz);
    // garis kuning keselamatan di ambang pintu
    g.fillStyle = "#e2b928";
    for (const d of DOOR_X) {
      const x0 = (d + HALF_L - CABIN.doorWidth / 2) * sx;
      g.fillRect(x0, 0, CABIN.doorWidth * sx, 0.07 * sz);
      g.fillRect(x0, H - 0.07 * sz, CABIN.doorWidth * sx, 0.07 * sz);
    }
    // nat sambungan panel lantai
    g.strokeStyle = "rgba(40,38,34,0.25)";
    g.lineWidth = 1.5;
    for (let x = 0; x < CABIN.length; x += 1.95) {
      g.beginPath();
      g.moveTo(x * sx, 0);
      g.lineTo(x * sx, H);
      g.stroke();
    }
  });
  return floorTex;
}

let wallTex: THREE.Texture | null = null;
/** Dinding samping: panel krem, jendela di antara pintu (jendela & pintu = mesh terpisah). */
export function getWallTexture() {
  if (wallTex) return wallTex;
  wallTex = canvasTex(2048, 256, (g) => {
    const W = 2048;
    const H = 256;
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, "#eceef2");
    grd.addColorStop(0.62, "#e2e5ea");
    grd.addColorStop(0.63, "#c9ced6");
    grd.addColorStop(1, "#bfc4cc");
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(120,126,138,0.35)";
    for (let x = 0; x < W; x += W / 24) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
  });
  return wallTex;
}

let windowTex: THREE.Texture | null = null;
/** Pemandangan luar jendela: langit + siluet kota tipis (dibuat sekali). */
export function getWindowTexture() {
  if (windowTex) return windowTex;
  windowTex = canvasTex(512, 256, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, "#bcd6ef");
    grd.addColorStop(0.7, "#e7eff7");
    grd.addColorStop(1, "#cfd6de");
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = "rgba(120,135,160,0.45)";
    let x = 0;
    let i = 0;
    while (x < 512) {
      const w = 18 + hash(i * 3.1) * 40;
      const h = 30 + hash(i * 5.7) * 90;
      g.fillRect(x, 256 - h, w, h);
      x += w + 4;
      i++;
    }
  });
  return windowTex;
}

let doorTex: THREE.Texture | null = null;
/** Pintu geser baja tahan karat dengan jendela & stiker. */
export function getDoorTexture() {
  if (doorTex) return doorTex;
  doorTex = canvasTex(256, 384, (g) => {
    const grd = g.createLinearGradient(0, 0, 256, 0);
    grd.addColorStop(0, "#b8bec7");
    grd.addColorStop(0.5, "#d9dde3");
    grd.addColorStop(1, "#b8bec7");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 384);
    g.fillStyle = "#1d2433";
    g.fillRect(124, 0, 8, 384);
    g.fillStyle = "#8fb3d6";
    g.fillRect(28, 50, 76, 140);
    g.fillRect(152, 50, 76, 140);
    g.fillStyle = "#e2b928";
    g.fillRect(40, 220, 52, 14);
    g.fillRect(164, 220, 52, 14);
  });
  return doorTex;
}

export const BENCH_INFO = BENCH_SEGMENTS.map(([x0, x1], i) => ({
  x0,
  x1,
  priority: i === 0 || i === BENCH_SEGMENTS.length - 1,
}));

export const WINDOWS = BENCH_SEGMENTS.flatMap(([x0, x1]) => {
  const len = x1 - x0;
  if (len < 2) return [{ x: (x0 + x1) / 2, w: len - 0.3 }];
  const w = (len - 0.5) / 2;
  return [
    { x: x0 + 0.2 + w / 2, w },
    { x: x1 - 0.2 - w / 2, w },
  ];
});

export const WALL_Z = HALF_W;
