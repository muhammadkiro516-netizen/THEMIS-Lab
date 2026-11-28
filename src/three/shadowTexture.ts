import * as THREE from "three";

/** Tekstur bayangan lembut (radial gradient) — murah, dipakai semua gerbong. */
function createShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 32, 4, 64, 32, 60);
  gradient.addColorStop(0, "rgba(31,41,55,0.55)");
  gradient.addColorStop(0.55, "rgba(31,41,55,0.18)");
  gradient.addColorStop(1, "rgba(31,41,55,0)");
  ctx.scale(1, 0.5);
  ctx.translate(0, 32);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur "lantai status": persegi panjang putih dengan tepi memudar.
 * Diwarnai lewat `material.color` sesuai status kepadatan gerbong, sehingga
 * status tetap terbaca dari jauh / dari atas, juga di layar kecil.
 */
function createGlowTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 96;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "blur(10px)";
  ctx.fillStyle = "white"; // diwarnai ulang lewat material.color
  const pad = 18;
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 22);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const SHADOW_TEXTURE = createShadowTexture();
export const GLOW_TEXTURE = createGlowTexture();
