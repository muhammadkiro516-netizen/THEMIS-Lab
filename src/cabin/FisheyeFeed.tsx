import { memo, useEffect, useRef } from "react";
import { useCabinLab, visionBus, type FeedLayer } from "@/cabin/useCabinLab";
import { FISH_SIZE, MASK_FREE, MASK_NONFLOOR, MASK_OCC, MASK_UNREAD } from "@/cabin/vision";

const S = FISH_SIZE;

const TAU = Math.PI * 2;

/** Sudut tiap piksel dari pusat lensa, 0..255 (untuk animasi sapuan radar). */
const ANGLE8 = (() => {
  const a = new Uint8Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const t = Math.atan2(y - S / 2, x - S / 2);
      a[y * S + x] = Math.floor((((t % TAU) + TAU) % TAU) / TAU * 256) & 255;
    }
  }
  return a;
})();

/** Kecerahan jejak sapuan per selisih sudut (0..255): terang di belakang garis, memudar ke 0,22. */
const TRAIL = (() => {
  const t = new Float32Array(256);
  for (let i = 0; i < 256; i++) t[i] = 0.22 + 0.5 * Math.exp(-((i + 0.5) / 256) * TAU / 1.1);
  return t;
})();

/**
 * Menggambar bingkai kamera + hasil segmentasi ke kanvas 2D.
 * `row` dibalik: buffer GPU dimulai dari bawah, kanvas dari atas.
 */
function compose(
  img: ImageData,
  cam: number,
  layer: FeedLayer,
  sweep: number,
) {
  const frame = visionBus.frames[cam];
  const mask = visionBus.masks[cam];
  const d = img.data;
  const sweep8 = Math.floor((((sweep % TAU) + TAU) % TAU) / TAU * 256) & 255;
  for (let y = 0; y < S; y++) {
    const srcRow = S - 1 - y;
    for (let x = 0; x < S; x++) {
      const si = srcRow * S + x;
      const k = si * 4;
      const o = (y * S + x) * 4;
      let r = frame[k];
      let g = frame[k + 1];
      let b = frame[k + 2];
      if (layer !== "raw") {
        let a: number;
        if (layer === "mask") a = 0.55;
        else {
          // jejak sapuan: terang tepat di belakang garis, memudar ke 0,22
          a = TRAIL[(sweep8 - ANGLE8[y * S + x]) & 255];
        }
        const m = mask[si];
        if (m === MASK_OCC) {
          r = r + (255 - r) * a;
          g = g + (59 - g) * a;
          b = b + (48 - b) * a;
        } else if (m === MASK_FREE) {
          r = r + (25 - r) * a * 0.85;
          g = g + (210 - g) * a * 0.85;
          b = b + (124 - b) * a * 0.85;
        } else if (m === MASK_UNREAD) {
          const stripe = ((x + y) >> 2) & 1;
          const v = stripe ? 160 : 90;
          r = r + (v - r) * a;
          g = g + (v - g) * a;
          b = b + (v + 10 - b) * a;
        } else if (m === MASK_NONFLOOR && layer === "mask") {
          r *= 0.45;
          g *= 0.45;
          b *= 0.5;
        }
      }
      d[o] = r;
      d[o + 1] = g;
      d[o + 2] = b;
      d[o + 3] = 255;
    }
  }
}

export const FisheyeFeed = memo(function FisheyeFeed({ cam, size = 440, hud = true }: { cam: number; size?: number; hud?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<FeedLayer>(useCabinLab.getState().layer);
  const layer = useCabinLab((s) => s.layer);
  layerRef.current = layer;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const off = document.createElement("canvas");
    off.width = S;
    off.height = S;
    const octx = off.getContext("2d")!;
    const img = octx.createImageData(S, S);
    let raf = 0;
    let lastDraw = 0;
    let lastFrameAt = -1;
    let lastLayer: FeedLayer | null = null;
    const t0 = performance.now();

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      // Umpan besar ≤30 fps, thumbnail ≤4 fps.
      if (now - lastDraw < (hud ? 33 : 250)) return;
      if (!visionBus.hasRef || visionBus.frameAt[cam] === 0) return;
      const layerNow = hud ? layerRef.current : "mask";
      const fresh = visionBus.frameAt[cam] !== lastFrameAt || layerNow !== lastLayer;
      // Tanpa bingkai baru dan tanpa sapuan bergerak → tidak perlu gambar ulang.
      if (!fresh && layerNow !== "scan") return;
      lastDraw = now;
      lastFrameAt = visionBus.frameAt[cam];
      lastLayer = layerNow;
      const sweep = ((now - t0) / 1000) * 2.1;
      compose(img, cam, layerNow, sweep);
      octx.putImageData(img, 0, 0);
      const W = canvas.width;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(off, 0, 0, W, W);
      if (!hud) return;

      const c = W / 2;
      // sapuan radar: ekor oranye memudar + garis berpendar
      if (layerRef.current === "scan") {
        const ang = sweep % TAU;
        const tail = ctx.createConicGradient(ang - 1.1, c, c);
        tail.addColorStop(0, "rgba(255,106,19,0)");
        tail.addColorStop(1.1 / TAU, "rgba(255,106,19,0.28)");
        tail.addColorStop(1.1 / TAU + 0.0005, "rgba(255,106,19,0)");
        tail.addColorStop(1, "rgba(255,106,19,0)");
        ctx.fillStyle = tail;
        ctx.beginPath();
        ctx.moveTo(c, c);
        ctx.arc(c, c, c * 0.98, ang - 1.1, ang);
        ctx.closePath();
        ctx.fill();
        const grad = ctx.createLinearGradient(c, c, c + Math.cos(ang) * c, c + Math.sin(ang) * c);
        grad.addColorStop(0, "rgba(255,106,19,0.1)");
        grad.addColorStop(1, "rgba(255,140,60,1)");
        ctx.save();
        ctx.shadowColor = "rgba(255,106,19,0.9)";
        ctx.shadowBlur = W / 40;
        ctx.strokeStyle = grad;
        ctx.lineWidth = W / 220;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(c, c);
        ctx.lineTo(c + Math.cos(ang) * c * 0.98, c + Math.sin(ang) * c * 0.98);
        ctx.stroke();
        ctx.restore();
      }
      // cincin sudut (30° / 60°) — membantu membaca distorsi lensa
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = W / 700;
      for (const deg of [30, 60]) {
        ctx.beginPath();
        ctx.arc(c, c, (deg / 90) * c, 0, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      const ch = W / 50;
      ctx.moveTo(c - ch, c);
      ctx.lineTo(c + ch, c);
      ctx.moveTo(c, c - ch);
      ctx.lineTo(c, c + ch);
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.font = `600 ${Math.round(W / 42)}px 'JetBrains Mono', monospace`;
      ctx.fillText("30°", c + (30 / 90) * c * 0.72, c - (30 / 90) * c * 0.72);
      ctx.fillText("60°", c + (60 / 90) * c * 0.72, c - (60 / 90) * c * 0.72);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [cam, hud]);

  return (
    <canvas
      ref={canvasRef}
      width={size * 2}
      height={size * 2}
      style={{ width: "100%", height: "auto", aspectRatio: "1 / 1", display: "block" }}
      aria-label={`Umpan kamera fisheye CAM ${cam + 1}`}
    />
  );
});
