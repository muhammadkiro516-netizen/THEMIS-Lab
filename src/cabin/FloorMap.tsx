import { memo, useEffect, useRef } from "react";
import { visionBus } from "@/cabin/useCabinLab";
import { FISH_SIZE, MASK_FREE, MASK_OCC, MASK_UNREAD, RX, RZ, getRectSrc } from "@/cabin/vision";
import { CAMERA_ZONES, CABIN } from "@/cabin/layout";

export type FloorView = "rect" | "occ";

/**
 * Lantai gerbong dilihat tegak lurus dari atas — hasil "meluruskan" empat
 * bingkai fisheye ke bidang lantai (inverse mapping per piksel lantai).
 *   rect = citra kamera yang sudah diluruskan
 *   occ  = hasil segmentasi yang diproyeksikan ke denah lantai
 */
export const FloorMap = memo(function FloorMap({ view }: { view: FloorView }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const off = document.createElement("canvas");
    off.width = RX;
    off.height = RZ;
    const octx = off.getContext("2d")!;
    const img = octx.createImageData(RX, RZ);
    const S2 = FISH_SIZE * FISH_SIZE;
    let raf = 0;
    let last = 0;
    let lastVersion = -1;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 120 || visionBus.version === lastVersion || !visionBus.hasRef) return;
      last = now;
      lastVersion = visionBus.version;
      const d = img.data;
      const v = viewRef.current;
      const RECT_SRC = getRectSrc();
      for (let j = 0; j < RZ; j++) {
        for (let i = 0; i < RX; i++) {
          // baris kanvas atas = sisi +z (sama dengan orientasi umpan kamera)
          const src = RECT_SRC[(RZ - 1 - j) * RX + i];
          const o = (j * RX + i) * 4;
          if (src < 0) {
            d[o] = 14;
            d[o + 1] = 20;
            d[o + 2] = 48;
            d[o + 3] = 255;
            continue;
          }
          const cam = Math.floor(src / S2);
          const p = src - cam * S2;
          if (v === "rect") {
            const f = visionBus.frames[cam];
            d[o] = f[p * 4];
            d[o + 1] = f[p * 4 + 1];
            d[o + 2] = f[p * 4 + 2];
          } else {
            const m = visionBus.masks[cam][p];
            if (m === MASK_OCC) {
              d[o] = 255;
              d[o + 1] = 59;
              d[o + 2] = 48;
            } else if (m === MASK_FREE) {
              d[o] = 25;
              d[o + 1] = 178;
              d[o + 2] = 106;
            } else if (m === MASK_UNREAD) {
              const s = ((i + j) >> 1) & 1;
              d[o] = s ? 138 : 92;
              d[o + 1] = s ? 147 : 99;
              d[o + 2] = s ? 168 : 118;
            } else {
              d[o] = 21;
              d[o + 1] = 29;
              d[o + 2] = 66;
            }
          }
          d[o + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
      const W = canvas.width;
      const H = canvas.height;
      ctx.imageSmoothingEnabled = v === "rect";
      ctx.drawImage(off, 0, 0, W, H);
      // batas zona kamera
      // batas zona kamera: garis kuning keselamatan (putus-putus)
      ctx.strokeStyle = "rgba(255,212,0,0.85)";
      ctx.setLineDash([W / 120, W / 160]);
      ctx.lineWidth = W / 600;
      ctx.font = `700 ${Math.round(H / 7)}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = "#FFD400";
      for (const z of CAMERA_ZONES) {
        const x0 = ((z.x0 + CABIN.length / 2) / CABIN.length) * W;
        if (z.id > 1) {
          ctx.beginPath();
          ctx.moveTo(x0, 0);
          ctx.lineTo(x0, H);
          ctx.stroke();
        }
        ctx.fillText(`CAM ${z.id}`, x0 + W / 140, H / 5.2);
      }
      ctx.setLineDash([]);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      width={RX * 4}
      height={RZ * 4}
      className="block w-full rounded-xl"
      style={{ aspectRatio: `${RX} / ${RZ}`, imageRendering: view === "occ" ? "pixelated" : "auto" }}
      aria-label="Denah lantai gerbong dari empat kamera"
    />
  );
});
