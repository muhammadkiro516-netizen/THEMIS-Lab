import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Moon, Pause, Play, Sun, SunDim, UserPlus, X } from "lucide-react";
import { FisheyeFeed, trackerRef } from "@/cabin/FisheyeFeed";
import { FloorMap } from "@/cabin/FloorMap";
import { useCabinLab, visionBus } from "@/cabin/useCabinLab";
import {
  CALIBRATION, FISH_SIZE, MASK_FREE, MASK_OCC, MASK_UNREAD, RX, RZ, SATURATION_COVERAGE, SATURATION_FLOOR, THETA_MAX, getRectSrc, lensDir,
} from "@/cabin/vision";
import { CABIN, CAMERAS, isStandingFloor } from "@/cabin/layout";
import { crowdRef } from "@/cabin/shared";
import { useThemisStore } from "@/store/useThemisStore";
import { safeMove } from "@/engine/safeMove";
import { classifyOccupancy } from "@/engine/density";
import { DENSITY_COLOR, UNSURE_COLOR, percent } from "@/lib/format";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

/**
 * "Bedah satu bingkai": perjalanan satu gambar kamera sampai menjadi satu
 * kalimat untuk penumpang. Setiap gambar di sini digambar dari buffer visi yang
 * sedang berjalan (bukan rekaman), jadi ikut berubah saat orang atau cahaya berubah.
 */
const S = FISH_SIZE;
const N = 8;

/** Gambar ulang ±12×/dtk selama terpasang. */
function useLoop(draw: (ctx: CanvasRenderingContext2D, W: number, H: number, now: number) => void, deps: unknown[] = []) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fn = useRef(draw);
  fn.current = draw;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 80 || !visionBus.hasRef) return;
      last = now;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(c.clientWidth * dpr);
      const h = Math.round(c.clientHeight * dpr);
      if (!w || !h) return;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      fn.current(ctx, w, h, now);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

const buf = document.createElement("canvas");
buf.width = S;
buf.height = S;
type Px = (i: number, out: [number, number, number]) => void;
/** Lukis satu citra lensa (baris GPU dibalik) memenuhi kotak. */
function lens(ctx: CanvasRenderingContext2D, px: Px, x: number, y: number, size: number) {
  const g = buf.getContext("2d")!;
  const img = g.createImageData(S, S);
  const o: [number, number, number] = [0, 0, 0];
  for (let r = 0; r < S; r++)
    for (let c = 0; c < S; c++) {
      px((S - 1 - r) * S + c, o);
      const k = (r * S + c) * 4;
      img.data[k] = o[0];
      img.data[k + 1] = o[1];
      img.data[k + 2] = o[2];
      img.data[k + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, 7);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(buf, x, y, size, size);
  ctx.restore();
}
const from = (a: Uint8Array): Px => (i, o) => {
  o[0] = a[i * 4];
  o[1] = a[i * 4 + 1];
  o[2] = a[i * 4 + 2];
};

/* ---------------------------------------------------------------- 1. lensa */

function StepLens({ cam }: { cam: number }) {
  // Titik periksa dalam koordinat lensa (−1..1, y ke atas).
  const [p, setP] = useState<[number, number]>([0.34, 0.22]);
  const d = lensDir(p[0], p[1]);
  const down = d && d[1] < -0.05;
  const dist = down ? CABIN.camHeight / -d[1] : 0;
  const fx = down ? d[0] * dist : 0;
  const fz = down ? d[2] * dist : 0;
  const deg = Math.min(1, Math.hypot(...p)) * (THETA_MAX * 57.2958);
  const th = Math.hypot(...p) * THETA_MAX;
  const area = Math.min(14, (th > 1e-4 ? Math.sin(th) / th : 1) / Math.cos(th) ** 3);
  const onFloor = down && isStandingFloor(CAMERAS[cam].position[0] + fx, fz);

  const ref = useLoop((ctx, W, H) => {
    const s = Math.min(W, H);
    const x0 = (W - s) / 2;
    ctx.clearRect(0, 0, W, H);
    lens(ctx, from(visionBus.frames[cam]), x0, 0, s);
    const c = x0 + s / 2;
    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.lineWidth = s / 500;
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.font = `600 ${s / 34}px 'JetBrains Mono', monospace`;
    for (const a of [30, 60]) {
      ctx.beginPath();
      ctx.arc(c, s / 2, ((a / 90) * s) / 2, 0, 7);
      ctx.stroke();
      ctx.fillText(`${a}°`, c + ((a / 90) * s) / 2 + 6, s / 2 - 6);
    }
    const x = c + (p[0] * s) / 2;
    const y = s / 2 - (p[1] * s) / 2;
    ctx.strokeStyle = "#ffd400";
    ctx.lineWidth = s / 170;
    ctx.beginPath();
    ctx.moveTo(c, s / 2);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, s / 42, 0, 7);
    ctx.fillStyle = "#ffd400";
    ctx.fill();
    ctx.strokeStyle = "#070b1a";
    ctx.stroke();
  }, [cam]);
  const move = (e: React.PointerEvent) => {
    if (e.type === "pointermove" && !e.buttons) return;
    const r = e.currentTarget.getBoundingClientRect();
    const s = Math.min(r.width, r.height);
    let u = ((e.clientX - r.left - r.width / 2) / s) * 2;
    let v = -((e.clientY - r.top - s / 2) / s) * 2;
    const m = Math.hypot(u, v);
    if (m > 0.94) [u, v] = [(u / m) * 0.94, (v / m) * 0.94];
    setP([u, v]);
  };
  const key = (e: React.KeyboardEvent) => {
    const k = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
    if (!k) return;
    e.preventDefault();
    e.stopPropagation();
    const n: [number, number] = [p[0] + k[0], p[1] + k[1]];
    if (Math.hypot(...n) < 0.95) setP(n);
  };
  return (
    <Split
      left={<canvas ref={ref} onPointerDown={move} onPointerMove={move} onKeyDown={key} tabIndex={0} role="application" aria-label={tt("Gambar kamera. Geser titik kuning dengan jari, tetikus, atau tombol panah.", "Camera picture. Move the yellow point by touch, mouse or arrow keys.")} className="h-full w-full cursor-crosshair touch-none outline-offset-4" />}
      right={
        <>
          <Fact label={tt("Titik ini ada di", "This point is")} value={onFloor ? tt("Lantai", "Floor") : down ? tt("Bangku atau dinding", "Seat or wall") : tt("Dinding atas", "Upper wall")} />
          <Fact label={tt("Sudut dari tengah lensa", "Angle from the lens centre")} value={`${deg.toFixed(0)}°`} />
          <Fact label={tt("Jarak dari bawah kamera", "Distance from below the camera")} value={down && deg < 82 ? `${Math.hypot(fx, fz).toFixed(2)} m` : "–"} />
          <Fact label={tt("Satu piksel di sini mewakili lantai", "One pixel here stands for")} value={onFloor ? tt(`${area.toFixed(1)}× piksel tengah`, `${area.toFixed(1)}× a centre pixel`) : "–"} />
          <Side d={d} />
        </>
      }
    />
  );
}

/** Penampang gerbong: sinar dari kamera ke titik yang dipilih. */
function Side({ d }: { d: [number, number, number] | null }) {
  const w = 280;
  const k = 34;
  const h = CABIN.camHeight * k;
  let x = 0;
  let y = 0;
  if (d) {
    const flat = Math.hypot(d[0], d[2]);
    const t = Math.min(d[1] < -0.02 ? h / -d[1] : 1e9, (w / 2 - 6) / Math.max(flat, 1e-6));
    x = Math.sign(d[0] || 1) * flat * t;
    y = -d[1] * t;
  }
  return (
    <svg viewBox={`${-w / 2} -14 ${w} ${h + 34}`} className="mt-1 w-full max-w-[340px]" role="img" aria-label={tt("Sinar dari kamera ke lantai, dilihat dari samping", "Ray from the camera to the floor, seen from the side")}>
      <path d={`M${-w / 2} 0H${w / 2}M${-w / 2} ${h}H${w / 2}`} stroke="#8d95c4" strokeWidth="2" />
      <path d={`M0 0L${x.toFixed(1)} ${y.toFixed(1)}`} stroke="#ffd400" strokeWidth="3" />
      <circle cx={x} cy={y} r="5" fill="#ffd400" />
      <path d="M-9 0a9 9 0 0 0 18 0z" fill="#ff6a13" />
      <text x={-w / 2 + 2} y={h + 16} fill="#c9cee4" fontSize="12">{tt("lantai", "floor")}</text>
      <text x="14" y="-3" fill="#c9cee4" fontSize="12">{tt("kamera, 2,3 m", "camera, 2.3 m")}</text>
    </svg>
  );
}

/* --------------------------------------------------------------- 2. luruskan */

function StepUnroll({ cam }: { cam: number }) {
  const [t, setT] = useState(0);
  const [run, setRun] = useState(true);
  const tr = useRef(0);
  tr.current = t;
  useEffect(() => {
    if (!run) return;
    let raf = 0;
    let last = performance.now();
    const go = (now: number) => {
      const n = Math.min(1, tr.current + Math.min(100, now - last) / 3200);
      last = now;
      setT(n);
      if (n < 1) raf = requestAnimationFrame(go);
      else setRun(false);
    };
    raf = requestAnimationFrame(go);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  const ref = useLoop((ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const k = tr.current < 0.5 ? 2 * tr.current ** 2 : 1 - (-2 * tr.current + 2) ** 2 / 2;
    const src = getRectSrc();
    const frame = visionBus.frames[cam];
    const R = Math.min(W, H) / 2;
    const cx = W / 2;
    const cy = H / 2;
    if (k < 1) {
      ctx.globalAlpha = 0.28 * (1 - k);
      lens(ctx, from(frame), cx - R, cy - R, R * 2);
      ctx.globalAlpha = 1;
    }
    const zone = RX / 4;
    const scale = Math.min((W * 0.96) / zone, (H * 0.8) / RZ);
    for (let j = 0; j < RZ; j++)
      for (let i = Math.ceil(cam * zone); i < (cam + 1) * zone; i++) {
        const s = src[(RZ - 1 - j) * RX + i];
        if (s < 0) continue;
        const p = s % (S * S);
        const col = p % S;
        const row = (p - col) / S;
        const lx = cx + ((col + 0.5) / S - 0.5) * 2 * R;
        const ly = cy - ((row + 0.5) / S - 0.5) * 2 * R;
        const rx = cx + (i - cam * zone - zone / 2) * scale;
        const ry = cy + (j - RZ / 2) * scale;
        const q = (1 - k) * 2.6 + k * (scale + 0.8);
        ctx.fillStyle = `rgb(${frame[p * 4]},${frame[p * 4 + 1]},${frame[p * 4 + 2]})`;
        ctx.fillRect(lx + (rx - lx) * k, ly + (ry - ly) * k, q, q);
      }
  }, [cam]);

  return (
    <Split
      left={<canvas ref={ref} className="h-full w-full" aria-label={tt("Piksel lantai berpindah dari lingkaran lensa ke denah lurus", "Floor pixels travel from the lens circle to a straight plan")} />}
      right={
        <>
          <label className="grid gap-2 text-body font-semibold text-white">
            {tt("Geser: dari lensa ke denah", "Drag: from lens to plan")}
            <input type="range" min={0} max={100} value={Math.round(t * 100)} onChange={(e) => { setRun(false); setT(+e.target.value / 100); }} className="h-10 w-full accent-[#ff6a13]" />
          </label>
          <button onClick={() => { if (!run && t >= 1) setT(0); setRun(!run); }} className="btn-cr inline-flex min-h-11 items-center gap-2 justify-self-start rounded-[10px] px-4 text-body font-semibold">
            {run ? <Pause size={16} /> : <Play size={16} />} {run ? tt("Jeda", "Pause") : tt("Putar", "Play")}
          </button>
          <Fact label={tt("Titik lantai yang dipindah", "Floor points moved")} value={(RX / 4 * RZ).toLocaleString(tt("id-ID", "en-GB"), { maximumFractionDigits: 0 })} />
          <Fact label={tt("Ukuran satu titik", "Size of one point")} value="5 cm" />
        </>
      }
    />
  );
}

/* --------------------------------------------------------------- 3. bandingkan */

function StepDiff({ cam }: { cam: number }) {
  const ref = useLoop((ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const wide = W > H;
    const s = wide ? Math.min(W / 3.24, H * 0.86) : Math.min(W * 0.62, H / 3.3);
    const a = visionBus.refs[cam];
    const f = visionBus.frames[cam];
    const diff: Px = (i, o) => {
      const k = i * 4;
      const v = Math.min(1, (Math.abs(f[k] - a[k]) + Math.abs(f[k + 1] - a[k + 1]) + Math.abs(f[k + 2] - a[k + 2])) / 300);
      o[0] = 14 + v * 241;
      o[1] = 20 + v * 170;
      o[2] = 48 - v * 30;
    };
    const names = [tt("Lantai kosong", "Empty floor"), tt("Sekarang", "Now"), tt("Bedanya", "Difference")];
    [from(a), from(f), diff].forEach((px, i) => {
      const x = wide ? (W - s * 3.16) / 2 + i * s * 1.08 : (W - s) / 2;
      const y = wide ? (H - s) / 2 + H * 0.03 : i * s * 1.1 + s * 0.09;
      lens(ctx, px, x, y, s);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.font = `700 ${Math.max(20, s / 14)}px 'Plus Jakarta Sans', sans-serif`;
      if (wide) ctx.fillText(names[i], x + s / 2, y - s * 0.045);
      else {
        ctx.textAlign = "left";
        ctx.fillText(names[i], 8, y + s * 0.12);
      }
    });
    ctx.textAlign = "left";
  }, [cam]);
  const r = useCabinLab((s) => s.stats?.perCam[cam]);
  return (
    <Split
      left={<canvas ref={ref} className="h-full w-full" aria-label={tt("Lantai kosong, keadaan sekarang, dan bedanya", "Empty floor, now, and the difference")} />}
      right={
        <>
          <Fact label={tt("Makin terang, makin berbeda", "Brighter means more different")} value={r ? tt(`${percent(r.coverage)} lantai berubah`, `${percent(r.coverage)} of floor changed`) : "…"} />
          <p className="text-body text-white/80">{tt("Foto lantai kosong diambil ulang saat cahaya berganti siang atau malam.", "The empty-floor picture is taken again when light changes between day and night.")}</p>
        </>
      }
    />
  );
}

/* --------------------------------------------------------------- 4. tandai */

function StepMask({ cam }: { cam: number }) {
  const ref = useLoop((ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const s = Math.min(W, H);
    const f = visionBus.frames[cam];
    const m = visionBus.masks[cam];
    lens(ctx, (i, o) => {
      const k = i * 4;
      const g = (f[k] * 3 + f[k + 1] * 6 + f[k + 2]) / 10;
      const t = m[i];
      const c = t === MASK_OCC ? [255, 59, 48] : t === MASK_FREE ? [25, 210, 124] : t === MASK_UNREAD ? ((i >> 2) & 1 ? [170, 176, 196] : [95, 102, 126]) : null;
      const a = c ? 0.66 : 0;
      o[0] = c ? g * (1 - a) + c[0] * a : g * 0.35;
      o[1] = c ? g * (1 - a) + c[1] * a : g * 0.36;
      o[2] = c ? g * (1 - a) + c[2] * a : g * 0.46;
    }, (W - s) / 2, 0, s);
  }, [cam]);
  const r = useCabinLab((s) => s.stats?.perCam[cam]);
  const n = (v: number) => v.toLocaleString(tt("id-ID", "en-GB"));
  return (
    <Split
      left={<canvas ref={ref} className="h-full w-full" aria-label={tt("Hijau lantai terlihat, merah tertutup, bergaris tidak terbaca", "Green visible floor, red covered, striped unreadable")} />}
      right={
        <>
          <Key c={DENSITY_COLOR.GREEN} t={tt("Lantai terlihat", "Visible floor")} v={r ? n(Math.max(0, Math.round(r.floorPixels * r.readable) - r.occPixels)) : "…"} />
          <Key c={DENSITY_COLOR.RED} t={tt("Lantai tertutup", "Covered floor")} v={r ? n(r.occPixels) : "…"} />
          <Key c={UNSURE_COLOR} t={tt("Tidak terbaca", "Unreadable")} v={r ? percent(1 - r.readable) : "…"} />
          <p className="text-body text-white/80">{tt("Angka dalam piksel. Yang diukur lantai, bukan wajah atau jumlah kepala.", "Counts are pixels. Floor is measured, not faces or heads.")}</p>
        </>
      }
    />
  );
}

/* --------------------------------------------------------------- 5. empat kamera */

function StepFuse() {
  const per = useCabinLab((s) => s.stats?.perCam);
  return (
    <div className="mx-auto grid min-h-full max-w-5xl content-center gap-4">
      <div className="grid grid-cols-4 gap-2 sm:gap-4">
        {[0, 1, 2, 3].map((i) => {
          const c = per?.[i];
          const out = c != null && c.confidence < 0.5;
          return (
            <div key={i} className={cn("mx-auto w-full max-w-[clamp(76px,17vh,190px)] text-center transition-opacity", out && "opacity-45")}>
              <div className="overflow-hidden rounded-full">
                <FisheyeFeed cam={i} size={150} hud={false} />
              </div>
              <p className="mt-2 text-body font-bold text-white">{tt("Kamera", "Camera")} {i + 1}</p>
              <p className="text-label text-white/80">{out ? tt("tidak ikut dihitung", "left out") : c ? tt(`${percent(c.coverage)} tertutup`, `${percent(c.coverage)} covered`) : "…"}</p>
            </div>
          );
        })}
      </div>
      <div>
        <p className="mb-1.5 text-body font-semibold text-white">{tt("Disambung menjadi satu lantai gerbong", "Joined into one car floor")}</p>
        <div className="mx-auto max-w-[min(100%,115vh)] rounded-[10px] bg-black p-2">
          <FloorMap view="occ" />
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- 6. angka */

function StepNumber() {
  const s = useCabinLab((x) => x.stats);
  const W = 460;
  const H = 270;
  const X = (c: number) => 46 + c * (W - 62);
  const Y = (o: number) => H - 34 - (o / 1.3) * (H - 54);
  const cls = s ? classifyOccupancy(s.measured) : "GREEN";
  const col = s?.usable ? DENSITY_COLOR[cls] : UNSURE_COLOR;
  return (
    <Split
      left={
        <svg viewBox={`0 0 ${W} ${H}`} className="m-auto h-full max-h-[460px] w-full" role="img" aria-label={tt("Kurva dari lantai tertutup ke isi gerbong", "Curve from covered floor to how full the car is")}>
          <rect x={X(SATURATION_COVERAGE)} y={Y(1.3)} width={X(1) - X(SATURATION_COVERAGE)} height={Y(0) - Y(1.3)} fill="#8a93a8" opacity=".28" />
          {[0, 0.4, 0.7, 1].map((v) => (
            <g key={v}>
              <path d={`M${X(0)} ${Y(v)}H${X(1)}`} stroke="#ffffff30" />
              <text x={X(0) - 6} y={Y(v) + 4} textAnchor="end" fontSize="12" fill="#c9cee4">{percent(v)}</text>
            </g>
          ))}
          <path d={CALIBRATION.map(([c, o], i) => `${i ? "L" : "M"}${X(c)} ${Y(o)}`).join("")} fill="none" stroke="#fff" strokeWidth="3" />
          {s && <path d={`M${X(s.coverage)} ${Y(0)}V${Y(s.measured)}H${X(0)}`} fill="none" stroke={col} strokeWidth="2" strokeDasharray="6 5" />}
          {s && <circle cx={X(s.coverage)} cy={Y(s.measured)} r="8" fill={col} stroke="#070b1a" strokeWidth="2" />}
          <text x={X(0.5)} y={H - 8} textAnchor="middle" fontSize="13" fill="#c9cee4">{tt("lantai tertutup →", "covered floor →")}</text>
          <text x={X(SATURATION_COVERAGE) - 5} y={Y(1.2)} textAnchor="end" fontSize="12" fill="#c9cee4">{tt("jenuh", "saturated")}</text>
        </svg>
      }
      right={
        <>
          <div>
            <p className="text-body text-white/80">{tt("Isi gerbong menurut kamera", "How full, says the camera")}</p>
            <p className="font-display text-[56px] font-extrabold leading-none" style={{ color: col }}>
              {!s ? "…" : !s.usable ? "?" : s.saturated ? `≥${percent(SATURATION_FLOOR)}` : percent(s.measured)}
            </p>
          </div>
          <Fact label={tt("Isi sebenarnya di simulasi", "True value in the simulation")} value={s ? percent(s.truth) : "…"} />
          <Fact label={tt("Seberapa bersih gambarnya", "How clean the picture is")} value={s ? percent(s.confidence) : "…"} />
          <p className="text-body text-white/80">
            {!s ? "" : !s.usable ? tt("Gambarnya buruk, jadi THEMIS diam. Angka tidak dikarang.", "The picture is bad, so THEMIS stays silent. It never makes a number up.") : s.saturated ? tt("Lantai hampir habis. Yang pasti hanya “minimal 75%”.", "Hardly any floor left. Only “at least 75%” is certain.") : tt("Cukup bersih untuk dipakai.", "Clean enough to be used.")}
          </p>
        </>
      }
    />
  );
}

/* --------------------------------------------------------------- 7. lacak */

function StepTrack({ cam }: { cam: number }) {
  const [n, setN] = useState({ on: 0, off: 0, now: 0 });
  useEffect(() => {
    useCabinLab.getState().setLayer("track");
    const id = setInterval(() => {
      const t = trackerRef.current;
      setN({ on: t?.boarded ?? 0, off: t?.alighted ?? 0, now: t?.tracks.filter((x) => x.hits > 2).length ?? 0 });
    }, 400);
    return () => clearInterval(id);
  }, []);
  const go = (d: number) => {
    const l = useCabinLab.getState();
    l.setManualCount(Math.max(0, Math.min(200, crowdRef.current.activeCount() + d)));
  };
  return (
    <Split
      left={<div className="mx-auto aspect-square h-full max-w-full overflow-hidden rounded-full"><FisheyeFeed cam={cam} /></div>}
      right={
        <>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => go(24)} className="btn-signal inline-flex min-h-11 items-center gap-2 rounded-[10px] px-4 text-body"><UserPlus size={16} /> {tt("24 orang naik", "24 get on")}</button>
            <button onClick={() => go(-24)} className="btn-cr min-h-11 rounded-[10px] px-4 text-body font-semibold">{tt("24 orang turun", "24 get off")}</button>
          </div>
          <Key c="#fff" t={tt("Sedang diikuti", "Being followed")} v={String(n.now)} />
          <Key c="#19d27c" t={tt("Naik lewat pintu ini", "Got on here")} v={String(n.on)} />
          <Key c="#ff8a3c" t={tt("Turun lewat pintu ini", "Got off here")} v={String(n.off)} />
          <p className="text-body text-white/80">{tt("Garis kuning adalah ambang pintu. Titiknya tanpa nama, dan terhapus kurang dari satu detik setelah orangnya diam.", "The yellow line is the doorway. Points have no name and are forgotten less than a second after the person stands still.")}</p>
        </>
      }
    />
  );
}

/* --------------------------------------------------------------- 8. jawaban */

function StepAnswer() {
  const s = useCabinLab((x) => x.stats);
  const carId = useCabinLab((x) => x.carId);
  const cars = useThemisStore((x) => x.cars);
  const occ = s?.usable ? (s.saturated ? Math.max(SATURATION_FLOOR, s.measured) : s.measured) : null;
  let to = 0;
  if (occ != null && occ > 0.6) {
    to = [...cars].filter((c) => c.carId !== carId && c.carId !== 1 && c.carId !== 10 && safeMove(occ, c.occupancyRatio) > 0).sort((a, b) => Math.abs(a.carId - carId) - Math.abs(b.carId - carId))[0]?.carId ?? 0;
  }
  const n = to ? safeMove(occ!, cars[to - 1].occupancyRatio) : 0;
  const kept = JSON.stringify({ car: carId, floor: s ? +s.coverage.toFixed(2) : 0, sure: s ? +s.confidence.toFixed(2) : 0, on: trackerRef.current?.boarded ?? 0, off: trackerRef.current?.alighted ?? 0, t: new Date().toTimeString().slice(0, 8) });
  const cards: [string, string, string][] = [
    [
      tt("Pusat Operasi", "Operations Centre"),
      occ == null ? tt("Kamera gerbong ini tidak yakin. Perlu dilihat petugas.", "This car’s camera is not sure. Staff should look.") : to ? tt(`Bagi ${n} orang dari Gerbong ${carId} ke Gerbong ${to}.`, `Share ${n} people from car ${carId} to car ${to}.`) : occ > 0.7 ? tt("Tidak ada tujuan yang aman. Tahan saran.", "No safe place to send people. Hold the advice.") : tt("Tidak perlu tindakan.", "Nothing to do."),
      tt("petugas memutuskan", "staff decide"),
    ],
    [
      tt("Panel lantai dan pengumuman", "Floor panels and announcements"),
      occ == null ? tt("Panel tetap netral.", "Panels stay neutral.") : to ? tt(`Panel ${to} menyala hijau: “Ke sini”.`, `Panel ${to} turns green: “Go here”.`) : tt("Tidak ada panel yang berubah.", "No panel changes."),
      tt("untuk semua orang, tanpa HP", "for everyone, no phone needed"),
    ],
    [
      tt("Aplikasi penumpang", "Rider app"),
      occ == null ? tt("“Kami belum yakin. Tunggu di dekat tangga.”", "“We are not sure yet. Wait near the stairs.”") : to ? tt("“Jalan sedikit ke kanan. Di sana lebih longgar.”", "“Walk a little to the right. There is more room.”") : tt("“Tetap di tempat Anda.”", "“Stay where you are.”"),
      tt("untuk Anda, sesuai kebutuhan Anda", "for you, fitted to your needs"),
    ],
  ];
  return (
    <div className="mx-auto grid min-h-full max-w-6xl content-center gap-4">
      {occ != null && occ < 0.6 && <p className="text-body font-semibold text-safety">{tt("Tekan “180 orang” di bawah untuk melihat ketiganya berubah.", "Press “180 people” below to see all three change.")}</p>}
      <div className="grid gap-3 md:grid-cols-3">
        {cards.map(([t, x, who]) => (
          <div key={t} className="grid content-between gap-4 rounded-[14px] bg-white p-5 text-ink">
            <p className="text-label font-semibold text-muted">{t}</p>
            <p className="font-display text-[20px] font-bold leading-snug">{x}</p>
            <p className="text-label font-semibold text-primary">{who}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 rounded-[14px] bg-cr-panel p-5 md:grid-cols-2">
        <div>
          <p className="text-body font-bold text-white">{tt("Yang keluar dari kereta", "What leaves the train")}</p>
          <p className="mt-1 break-all font-mono text-[13px] text-white/85">{kept}</p>
          <p className="mt-1 text-label text-white/75">{kept.length} byte</p>
        </div>
        <div>
          <p className="text-body font-bold text-white">{tt("Yang dibuang di tempat", "What is thrown away on the spot")}</p>
          <p className="mt-1 text-body text-white/85">{tt("Empat gambar, sekali baca", "Four pictures, one reading")}</p>
          <p className="mt-1 text-label text-white/75">{(4 * S * S * 3).toLocaleString(tt("id-ID", "en-GB"))} byte</p>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- kerangka */

const STEPS: { t: () => string; d: () => string }[] = [
  { t: () => tt("Kamera melihat ke bawah", "The camera looks down"), d: () => tt("Satu lensa melihat setengah bola: lantai, bangku, sampai dinding. Geser titik kuning untuk tahu itu bagian lantai yang mana.", "One lens sees half a sphere: floor, seats, walls. Move the yellow point to see which part of the floor it is.") },
  { t: () => tt("Lensanya diluruskan", "The lens is straightened"), d: () => tt("Tepi gambar terlihat kecil padahal lantainya luas. Tiap piksel dikembalikan ke tempat aslinya.", "The edge looks small though the floor there is large. Every pixel goes back to its true place.") },
  { t: () => tt("Dibandingkan dengan lantai kosong", "Compared with the empty floor"), d: () => tt("THEMIS hafal lantai saat kosong. Yang berubah berarti tertutup.", "THEMIS knows the floor when empty. What changed is covered.") },
  { t: () => tt("Lantai ditandai", "The floor is marked"), d: () => tt("Hijau masih terlihat, merah tertutup. Yang silau atau gelap ditandai, tidak ditebak.", "Green is visible, red is covered. Glare or darkness is marked, never guessed.") },
  { t: () => tt("Empat kamera disatukan", "Four cameras become one"), d: () => tt("Tiap kamera hanya menjawab untuk bagiannya. Kamera yang terhalang dikeluarkan.", "Each camera answers for its own part. A blocked one is left out.") },
  { t: () => tt("Menjadi satu angka", "It becomes one number"), d: () => tt("Lantai tertutup diubah ke isi gerbong. Bila tidak yakin, THEMIS diam.", "Covered floor becomes how full the car is. When unsure, THEMIS stays silent.") },
  { t: () => tt("Naik dan turun dilacak", "People on and off are tracked"), d: () => tt("Titik yang melewati ambang pintu dihitung, supaya isi di stasiun berikutnya bisa diperkirakan.", "Points crossing the doorway are counted, so the load at the next station can be forecast.") },
  { t: () => tt("Menjadi satu jawaban", "It becomes one answer"), d: () => tt("Angka yang sama menjadi tugas petugas, panel di lantai, dan kalimat di HP. Gambarnya dibuang.", "The same number becomes a staff task, a floor panel and a sentence on the phone. The pictures are thrown away.") },
];

export function Bedah({ onClose }: { onClose: () => void }) {
  useLang();
  const [i, setI] = useState(0);
  const cam = useCabinLab((s) => s.activeCam);
  const lighting = useCabinLab((s) => s.lighting);
  const setLighting = useCabinLab((s) => s.setLighting);
  const inside = useCabinLab((s) => s.stats?.inside);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
    const layer = useCabinLab.getState().layer;
    return () => useCabinLab.getState().setLayer(layer === "track" ? "scan" : layer);
  }, []);
  const crowd = (n: number) => {
    crowdRef.current.fillInstant(n);
    useCabinLab.getState().setManualCount(n);
  };
  const go = (d: number) => setI((v) => Math.max(0, Math.min(N - 1, v + d)));
  const body = [<StepLens cam={cam} />, <StepUnroll cam={cam} />, <StepDiff cam={cam} />, <StepMask cam={cam} />, <StepFuse />, <StepNumber />, <StepTrack cam={cam} />, <StepAnswer />][i];

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={tt("Bedah satu gambar kamera", "Take one camera picture apart")}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
        if ((e.target as HTMLElement).tagName !== "INPUT") {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }
      }}
      className="absolute inset-0 z-[95] flex flex-col overflow-y-auto bg-cr-bg p-3 text-white outline-none sm:p-5"
    >
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[22px] font-extrabold leading-tight sm:text-[30px]">{STEPS[i].t()}</h2>
          <p className="mt-1 max-w-3xl text-body text-white/85 sm:text-[17px]">{STEPS[i].d()}</p>
        </div>
        <button onClick={onClose} aria-label={tt("Tutup", "Close")} className="btn-cr grid h-11 w-11 shrink-0 place-items-center rounded-[10px]"><X size={18} /></button>
      </div>

      <div className="min-h-[360px] flex-1 basis-0 py-4 max-md:flex-none" key={i}>{body}</div>

      <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label={tt("Ubah keadaan gerbong", "Change the car")}>
        <span className="mr-1 text-body font-semibold text-white/85">{tt("Coba ubah:", "Try changing:")}</span>
        {[0, 40, 90, 180].map((n) => (
          <Chip key={n} on={inside === n} onClick={() => crowd(n)}>{n === 0 ? tt("Kosong", "Empty") : tt(`${n} orang`, `${n} people`)}</Chip>
        ))}
        <span className="mx-1 h-6 w-px bg-white/25" />
        <Chip on={lighting === "day"} onClick={() => setLighting("day")}><Sun size={15} /> {tt("Siang", "Day")}</Chip>
        <Chip on={lighting === "night"} onClick={() => setLighting("night")}><Moon size={15} /> {tt("Malam", "Night")}</Chip>
        <Chip on={lighting === "glare"} onClick={() => setLighting("glare")}><SunDim size={15} /> {tt("Silau", "Glare")}</Chip>
        <Chip on={lighting === "blocked"} onClick={() => setLighting("blocked")}>{tt("Kamera 2 ditutup", "Cover camera 2")}</Chip>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={() => go(-1)} disabled={i === 0} className="btn-cr inline-flex min-h-12 items-center gap-2 rounded-[12px] px-4 text-body font-semibold disabled:opacity-40"><ArrowLeft size={17} /> <span className="hidden sm:inline">{tt("Kembali", "Back")}</span></button>
        <ol className="flex flex-1 gap-1.5">
          {STEPS.map((s, k) => (
            <li key={k} className="flex-1">
              <button onClick={() => setI(k)} aria-label={`${k + 1}. ${s.t()}`} aria-current={k === i ? "step" : undefined} title={s.t()} className="grid h-11 w-full place-items-center">
                <span className={cn("h-2 w-full rounded-full transition-colors", k <= i ? "bg-accent" : "bg-white/25")} />
              </button>
            </li>
          ))}
        </ol>
        {i < N - 1 ? (
          <button onClick={() => go(1)} className="btn-signal inline-flex min-h-12 items-center gap-2 rounded-[12px] px-5 text-body">{tt("Lanjut", "Next")} <ArrowRight size={17} /></button>
        ) : (
          <button onClick={onClose} className="btn-signal min-h-12 rounded-[12px] px-5 text-body">{tt("Selesai", "Done")}</button>
        )}
      </div>
    </div>
  );
}

function Split({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="grid h-full gap-5 md:grid-cols-[minmax(0,1fr)_340px]">
      <div className="h-[46vh] min-h-[260px] md:h-full">{left}</div>
      <div className="grid content-center gap-4">{right}</div>
    </div>
  );
}
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-body text-white/80">{label}</p>
      <p className="tnum font-display text-[24px] font-bold leading-tight">{value}</p>
    </div>
  );
}
function Key({ c, t, v }: { c: string; t: string; v: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-5 w-5 shrink-0 rounded-[6px]" style={{ background: c }} />
      <span className="flex-1 text-body text-white/90">{t}</span>
      <b className="tnum font-display text-[24px] leading-none">{v}</b>
    </div>
  );
}
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-body font-semibold transition-colors", on ? "bg-white text-cr-bg" : "bg-cr-raise text-white hover:bg-cr-line")}>
      {children}
    </button>
  );
}
