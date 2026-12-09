import { useEffect, useRef } from "react";
import { useCabinLab, visionBus, type FeedLayer } from "@/cabin/useCabinLab";
import { FISH_SIZE, MASK_FREE, MASK_NONFLOOR, MASK_OCC, MASK_UNREAD } from "@/cabin/vision";

const S = FISH_SIZE;

/** Sudut tiap piksel dari pusat lensa (untuk animasi sapuan radar). */
const ANGLE = (() => {
  const a = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      a[y * S + x] = Math.atan2(y - S / 2, x - S / 2);
    }
  }
  return a;
})();

const TAU = Math.PI * 2;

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
          let delta = sweep - ANGLE[y * S + x];
          delta = ((delta % TAU) + TAU) % TAU;
          a = 0.22 + 0.5 * Math.exp(-delta / 1.1);
        }
        const m = mask[si];
        if (m === MASK_OCC) {
          r = r + (237 - r) * a;
          g = g + (36 - g) * a;
          b = b + (43 - b) * a;
        } else if (m === MASK_FREE) {
          r = r + (22 - r) * a * 0.85;
          g = g + (200 - g) * a * 0.85;
          b = b + (110 - b) * a * 0.85;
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

export function FisheyeFeed({ cam, size = 440, hud = true }: { cam: number; size?: number; hud?: boolean }) {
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
    const t0 = performance.now();

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - lastDraw < (hud ? 33 : 250)) return;
      lastDraw = now;
      if (!visionBus.hasRef || visionBus.frameAt[cam] === 0) return;
      const sweep = ((now - t0) / 1000) * 2.1;
      compose(img, cam, hud ? layerRef.current : "mask", sweep);
      octx.putImageData(img, 0, 0);
      const W = canvas.width;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(off, 0, 0, W, W);
      if (!hud) return;

      const c = W / 2;
      // garis sapuan radar
      if (layerRef.current === "scan") {
        const ang = sweep % TAU;
        const grad = ctx.createLinearGradient(c, c, c + Math.cos(ang) * c, c + Math.sin(ang) * c);
        grad.addColorStop(0, "rgba(236,108,37,0.0)");
        grad.addColorStop(1, "rgba(236,108,37,0.95)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = W / 300;
        ctx.beginPath();
        ctx.moveTo(c, c);
        ctx.lineTo(c + Math.cos(ang) * c * 0.98, c + Math.sin(ang) * c * 0.98);
        ctx.stroke();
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
}
