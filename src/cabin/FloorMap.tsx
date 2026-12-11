import { memo, useEffect, useRef, useState } from "react";
import { useCabinLab, visionBus } from "@/cabin/useCabinLab";
import { dec, percent } from "@/lib/format";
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
              // arsir diagonal halus: tetap terbedakan saat simulasi buta warna
              const h = (i + j) % 5 === 0;
              d[o] = h ? 196 : 255;
              d[o + 1] = h ? 36 : 59;
              d[o + 2] = h ? 30 : 48;
            } else if (m === MASK_FREE) {
              d[o] = 25;
              d[o + 1] = 178;
              d[o + 2] = 106;
            } else if (m === MASK_UNREAD) {
              // pola titik halus
              const dot = i % 3 === 0 && j % 3 === 0;
              d[o] = dot ? 70 : 138;
              d[o + 1] = dot ? 76 : 147;
              d[o + 2] = dot ? 92 : 168;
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
      // batas zona kamera: garis kuning polos tipis + label CAM kecil di atasnya
      ctx.strokeStyle = "rgba(255,212,0,0.55)";
      ctx.lineWidth = Math.max(1, W / 900);
      const fs = Math.round(H / 11);
      ctx.font = `600 ${fs}px 'IBM Plex Mono', monospace`;
      for (const z of CAMERA_ZONES) {
        const x0 = ((z.x0 + CABIN.length / 2) / CABIN.length) * W;
        if (z.id > 1) {
          ctx.beginPath();
          ctx.moveTo(x0, 0);
          ctx.lineTo(x0, H);
          ctx.stroke();
        }
        const label = `CAM ${z.id}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = "rgba(7,11,26,0.78)";
        ctx.fillRect(x0 + W / 220, H / 28, tw + fs * 0.7, fs * 1.35);
        ctx.fillStyle = "#FFD400";
        ctx.fillText(label, x0 + W / 220 + fs * 0.35, H / 28 + fs * 1.02);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Tooltip hover: "CAM 2 · 62% tertutup · keyakinan 0,94" mengikuti kursor.
  const [tip, setTip] = useState<{ x: number; y: number; cam: number } | null>(null);
  const perCam = useCabinLab((s) => (tip ? s.stats?.perCam[tip.cam] : undefined));
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    const xm = fx * CABIN.length - CABIN.length / 2;
    let cam = 0;
    CAMERA_ZONES.forEach((z, i) => {
      if (xm >= z.x0) cam = i;
    });
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, cam });
  };

  return (
    <div className="relative">
      <canvas
        ref={ref}
        width={RX * 4}
        height={RZ * 4}
        className="block w-full rounded-xl"
        style={{ aspectRatio: `${RX} / ${RZ}`, imageRendering: view === "occ" ? "pixelated" : "auto" }}
        aria-label="Denah lantai gerbong dari empat kamera"
        onPointerMove={onMove}
        onPointerLeave={() => setTip(null)}
      />
      {tip && perCam && (
        <span
          className="pointer-events-none absolute z-10 whitespace-nowrap rounded-[6px] bg-white px-2 py-1 text-[12px] font-semibold text-cr-bg shadow-lg"
          style={{ left: tip.x, top: tip.y, transform: `translate(${tip.x > 300 ? "-105%" : "12px"}, -120%)` }}
        >
          <span className="font-mono">CAM {tip.cam + 1}</span> ·{" "}
          {perCam.confidence < 0.5 ? "tidak pasti" : `${percent(perCam.coverage)} tertutup`} · keyakinan{" "}
          {dec(perCam.confidence)}
        </span>
      )}
    </div>
  );
});
