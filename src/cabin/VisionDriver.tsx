import { fusionTrips, loadReading } from "@/cabin/fusion";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CABIN, CAMERAS, CAM_PRESET, CAPACITY } from "@/cabin/layout";
import { crowdGroupRef, crowdRef, genPropsRef, lightKey } from "@/cabin/shared";
import { genBus } from "@/cabin/generalization";
import { GX, GZ } from "@/cabin/vision";
import { useCabinLab, visionBus, type Lighting } from "@/cabin/useCabinLab";
import {
  FISH_SIZE,
  SATURATION_COVERAGE,
  SATURATION_FLOOR,
  THETA_MAX,
  calibrate,
  processFrame,
  satGuardTrips,
  zoneFreeFloor,
  type CamResult,
} from "@/cabin/vision";
import type { FromWorker, ToWorker } from "@/cabin/vision.worker";

const S2 = FISH_SIZE * FISH_SIZE;
import { useThemisStore } from "@/store/useThemisStore";

/**
 * Menjalankan kamera fisheye virtual + pipeline visi setiap bingkai.
 *
 * Kamera aktif: ±10 bingkai/dtk (tampil di umpan besar).
 * Tiga kamera lain: bergiliran, satu tangkapan tiap 250 ms.
 * Paling banyak satu tangkapan per bingkai; piksel dibaca async (tanpa
 * GPU stall) dan segmentasi berjalan di Web Worker (vision.worker.ts).
 * Bingkai acuan (gerbong kosong) direkam ulang saat profil cahaya berubah —
 * sama seperti kalibrasi depo untuk profil siang/malam.
 */

const fishVert = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const fishFrag = /* glsl */ `
  precision highp float;
  uniform samplerCube uEnv;
  uniform float uThetaMax, uExposure, uNoise, uSeed, uGlare, uObstruct;
  uniform vec2 uGlarePos;
  uniform vec3 uF, uA, uB; // sumbu optik & sumbu bingkai (preset kamera)
  varying vec2 vUv;

  vec3 aces(vec3 x){ const float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uSeed) * 43758.5453); }

  void main(){
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) { gl_FragColor = vec4(0.0,0.0,0.0,1.0); return; }
    // Lensa equidistant: r ∝ sudut θ dari sumbu optik (menghadap ke bawah)
    float th = r * uThetaMax;
    float ph = atan(p.y, p.x);
    vec3 dir = sin(th)*cos(ph) * uA + cos(th) * uF + sin(th)*sin(ph) * uB;
    vec3 col = textureCube(uEnv, dir).rgb * uExposure;
    col *= mix(1.0, 0.6, smoothstep(0.55, 1.0, r));      // vinyet lensa
    col = aces(col);
    col = pow(col, vec3(1.0/2.2));
    // silau: pantulan matahari menjenuhkan sebagian sensor
    float g = uGlare * exp(-pow(length(p - uGlarePos) / 0.36, 2.0));
    col += vec3(1.7, 1.62, 1.45) * g;
    // lensa terhalang: noda gelap besar
    float ob = uObstruct * (1.0 - smoothstep(0.35, 0.95, length((p - vec2(-0.12, 0.08)) * vec2(0.8, 1.0))));
    col *= 1.0 - ob * 0.985;
    // derau sensor
    col += (hash(vUv * 731.0) - 0.5) * uNoise;
    col *= smoothstep(1.0, 0.975, r);                     // tepi lingkaran lensa
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

interface CamFx {
  exposure: number;
  noise: number;
  glare: number;
  glarePos: [number, number];
  obstruct: number;
}

function fxFor(l: Lighting, cam: number, clean: boolean): CamFx {
  const key = lightKey(l);
  const exposure = key === "day" ? 1.0 : key === "night" ? 2.1 : 1.6;
  const noise = clean ? 0 : key === "day" ? 0.025 : key === "night" ? 0.07 : 0.08;
  const glare = !clean && l === "glare" ? [1.0, 0.9, 0.95, 0.85][cam] : 0;
  const glarePos: [number, number] = [
    [0.3, 0.42],
    [-0.28, 0.38],
    [0.34, -0.36],
    [-0.3, -0.4],
  ][cam] as [number, number];
  const obstruct = !clean && l === "blocked" && cam === 1 ? 1 : 0;
  return { exposure, noise, glare, glarePos, obstruct };
}

/**
 * Fusi 4 kamera (dipakai demo DAN uji generalisasi — satu-satunya jalur).
 * Kalibrasi per zona lalu dirata-rata: kerumunan yang menumpuk di satu
 * ujung gerbong tidak "teredam" oleh zona yang kosong.
 */
function fuse(res: CamResult[]) {
  let wRead = 0;
  let wOcc = 0;
  let occSum = 0;
  let occW = 0;
  let confSum = 0;
  for (let c = 0; c < res.length; c++) {
    confSum += res[c].confidence;
    // Kamera dengan keyakinan < 0,5 tidak ikut dihitung (zonanya abu-abu).
    if (res[c].confidence < 0.5) continue;
    const w = res[c].readable;
    wRead += w;
    wOcc += res[c].coverage * w;
    occSum += calibrate(res[c].coverage) * w;
    occW += w;
  }
  const coverage = wRead > 0 ? wOcc / wRead : 0;
  const confidence = confSum / res.length;
  const rawMeasured = occW > 0 ? occSum / occW : 0;
  // Jenuh lama (lantai tertutup ≥ 87%) ATAU pengaman saturasi (ambang dari seed kalibrasi).
  const guarded =
    occW > 0 &&
    satGuardTrips(
      zoneFreeFloor(
        res.map((r) => r.coverage),
        res.map((r) => r.confidence),
      ),
      rawMeasured,
    );
  const saturated = coverage >= SATURATION_COVERAGE || guarded;
  // Angka internal gerbong terkunci dijaga ≥ 75% → semua mesin saran memperlakukannya Padat (tidak pernah tujuan);
  // tampilannya "Tidak pasti · tidak disarankan" (flag saturated).
  const measured = saturated ? Math.max(SATURATION_FLOOR, rawMeasured) : rawMeasured;
  return { coverage, confidence, saturated, guarded, measured, rawMeasured, usable: confidence >= 0.5 };
}

/** Gambar kecil 64×64 dari bingkai fisheye (baris WebGL dibalik). */
function thumbOf(buf: Uint8Array): string {
  if (typeof document === "undefined") return "";
  const N = 64;
  const cv = document.createElement("canvas");
  cv.width = N;
  cv.height = N;
  const ctx = cv.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const sx = Math.floor((x / N) * FISH_SIZE);
      const sy = FISH_SIZE - 1 - Math.floor((y / N) * FISH_SIZE);
      const si = (sy * FISH_SIZE + sx) * 4;
      const di = (y * N + x) * 4;
      img.data[di] = buf[si];
      img.data[di + 1] = buf[si + 1];
      img.data[di + 2] = buf[si + 2];
      img.data[di + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL("image/png");
}

export function VisionDriver() {
  const { gl, scene } = useThree();

  const rig = useMemo(() => {
    const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
    const cubeCam = new THREE.CubeCamera(0.04, 60, cubeRT);
    const fishRT = new THREE.WebGLRenderTarget(FISH_SIZE, FISH_SIZE, { depthBuffer: false });
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uEnv: { value: cubeRT.texture },
        uThetaMax: { value: THETA_MAX },
        uExposure: { value: 1 },
        uNoise: { value: 0 },
        uSeed: { value: 0 },
        uGlare: { value: 0 },
        uGlarePos: { value: new THREE.Vector2() },
        uObstruct: { value: 0 },
        uF: { value: new THREE.Vector3(0, -1, 0) },
        uA: { value: new THREE.Vector3(1, 0, 0) },
        uB: { value: new THREE.Vector3(0, 0, 1) },
      },
      vertexShader: fishVert,
      fragmentShader: fishFrag,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    const quadScene = new THREE.Scene();
    quadScene.add(quad);
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return { cubeRT, cubeCam, fishRT, mat, quadScene, quadCam };
  }, []);

  useEffect(
    () => () => {
      rig.cubeRT.dispose();
      rig.fishRT.dispose();
      rig.mat.dispose();
    },
    [rig],
  );

  const state = useRef({
    refKey: "",
    gen: 0,
    refNext: -1, // kamera berikutnya untuk bingkai acuan (−1 = selesai)
    refHoldUntil: 0,
    lastMeta: 0, // tunggu transisi cahaya 400 ms selesai sebelum merekam acuan
    refReady: [-1, -1, -1, -1], // generasi acuan yang sudah tersedia per kamera
    refsGot: 0,
    lastActive: 0,
    lastOther: 0,
    rr: 0,
    lastPublish: 0,
    lastSync: 0,
    results: [null, null, null, null] as (CamResult | null)[],
    busy: [false, false, false, false],
    pool: [[], [], [], []] as Uint8Array[][],
    jobId: 0,
    dead: false,
    captureMs: 0,
    processMs: 0,
    frames: 0,
    fpsT: performance.now(),
    fps: 0,
    frameDt: 16,
  });

  // Buffer bingkai per kamera (didaur ulang). Buffer yang sedang tampil di
  // umpan atau sedang dibaca GPU/worker tidak pernah ditulisi.
  const take = (c: number) => state.current.pool[c].pop() ?? new Uint8Array(S2 * 4);
  const give = (c: number, b: Uint8Array) => {
    const p = state.current.pool[c];
    if (b.byteLength === S2 * 4 && p.length < 3) p.push(b);
  };

  /** Hasil satu bingkai siap (dari worker atau jalur sinkron). */
  const accept = (c: number, gen: number, frame: Uint8Array, mask: Uint8Array, result: CamResult, cells?: [Float32Array, Float32Array, Float32Array]) => {
    const s = state.current;
    s.busy[c] = false;
    if (s.dead || gen !== s.gen || result.ms < 0) {
      give(c, frame);
      return;
    }
    if (visionBus.frames[c] !== frame) give(c, visionBus.frames[c]);
    visionBus.frames[c] = frame;
    visionBus.masks[c] = mask;
    if (cells) {
      visionBus.cellOcc.set(cells[0]);
      visionBus.cellRead.set(cells[1]);
      visionBus.cellUnread.set(cells[2]);
    }
    s.results[c] = result;
    visionBus.frameAt[c] = performance.now();
    visionBus.version++;
    s.processMs = s.processMs * 0.8 + result.ms * 0.2;
    if (c === useCabinLab.getState().activeCam) s.frames++;
  };

  // Web Worker segmentasi lantai. Bila gagal dibuat, kembali ke jalur sinkron.
  const workerRef = useRef<Worker | null>(null);
  useEffect(() => {
    const s = state.current;
    s.dead = false;
    let w: Worker | null = null;
    try {
      w = new Worker(new URL("./vision.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<FromWorker>) => {
        const m = e.data;
        accept(m.cam, m.gen, m.frame, m.mask, m.result, [m.cellOcc, m.cellRead, m.cellUnread]);
      };
      w.onerror = () => {
        w?.terminate();
        workerRef.current = null;
        s.busy.fill(false);
      };
    } catch {
      w = null;
    }
    workerRef.current = w;
    return () => {
      s.dead = true;
      w?.terminate();
      workerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Render satu kamera fisheye ke fishRT (tanpa membaca piksel). */
  const render = (cam: number, fx: CamFx, pose?: { height: number; tilt: number; dir: number }) => {
    const spec = CAMERAS[cam];
    const [x, y, z] = spec.position;
    // Variasi tinggi uji generalisasi: selisih terhadap tinggi nominal desain (2,30 m) dipakai di semua preset.
    rig.cubeCam.position.set(x, pose ? y + (pose.height - CABIN.camHeight) : y, z);
    // Uji generalisasi: kamera terpasang sedikit miring (pipeline tetap memakai kalibrasi nominal).
    const t = pose ? (pose.tilt * Math.PI) / 180 : 0;
    rig.cubeCam.rotation.set(t * Math.cos(pose?.dir ?? 0), 0, t * Math.sin(pose?.dir ?? 0));
    rig.cubeCam.updateMatrixWorld(true);
    rig.cubeCam.update(gl, scene);
    const u = rig.mat.uniforms;
    u.uThetaMax.value = spec.thetaMax;
    (u.uF.value as THREE.Vector3).set(...spec.F);
    (u.uA.value as THREE.Vector3).set(...spec.A);
    (u.uB.value as THREE.Vector3).set(...spec.B);
    u.uExposure.value = fx.exposure;
    u.uNoise.value = fx.noise;
    u.uSeed.value = (performance.now() % 1000) * 0.137;
    u.uGlare.value = fx.glare;
    (u.uGlarePos.value as THREE.Vector2).set(fx.glarePos[0], fx.glarePos[1]);
    u.uObstruct.value = fx.obstruct;
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(rig.fishRT);
    gl.render(rig.quadScene, rig.quadCam);
    gl.setRenderTarget(prev);
  };

  /** Baca fishRT tanpa membuat CPU menunggu GPU (PBO + fence). */
  const readback = (buf: Uint8Array): Promise<unknown> => {
    if (typeof gl.readRenderTargetPixelsAsync === "function") {
      return gl.readRenderTargetPixelsAsync(rig.fishRT, 0, 0, FISH_SIZE, FISH_SIZE, buf);
    }
    gl.readRenderTargetPixels(rig.fishRT, 0, 0, FISH_SIZE, FISH_SIZE, buf);
    return Promise.resolve();
  };

  // ── Uji generalisasi: urutan tetap 4 acuan → 4 bingkai → fusi, pipeline sama ──
  const gen = useRef({
    sc: null as unknown,
    phase: "ref" as "ref" | "frame",
    cam: 0,
    wait: 0,
    pending: false,
    refs: [0, 1, 2, 3].map(() => new Uint8Array(S2 * 4)),
    masks: [0, 1, 2, 3].map(() => new Uint8Array(S2)),
    cells: [new Float32Array(GX * GZ), new Float32Array(GX * GZ), new Float32Array(GX * GZ)] as const,
    results: [] as CamResult[],
    thumb: "",
  });
  const genFrame = (now: number) => {
    const g = gen.current;
    const sc = genBus.scenario;
    if (!sc || !genBus.resolve) return;
    if (g.sc !== sc) {
      g.sc = sc;
      g.phase = "ref";
      g.cam = 0;
      g.wait = 2; // dua bingkai: mesh penumpang/koper sudah diperbarui
      g.results = [];
      g.pending = false;
    }
    if (g.pending || now < genBus.holdUntil) return;
    if (g.wait > 0) {
      g.wait--;
      return;
    }
    const pose = { height: sc.camHeight, tilt: sc.tilt, dir: sc.tiltDir };
    const c = g.cam;
    if (g.phase === "ref") {
      const cg = crowdGroupRef.current;
      const pg = genPropsRef.current;
      if (cg) cg.visible = false;
      if (pg) pg.visible = false;
      render(c, fxFor(sc.light, c, true), pose);
      if (cg) cg.visible = true;
      if (pg) pg.visible = true;
      g.pending = true;
      readback(g.refs[c]).then(
        () => {
          g.pending = false;
          if (g.sc !== sc) return;
          g.cam++;
          if (g.cam === CAMERAS.length) {
            g.phase = "frame";
            g.cam = 0;
          }
        },
        () => {
          g.pending = false;
        },
      );
      return;
    }
    const fx = fxFor(sc.light, c, false);
    render(c, fx, pose);
    const buf = new Uint8Array(S2 * 4);
    g.pending = true;
    readback(buf).then(
      () => {
        g.pending = false;
        if (g.sc !== sc) return;
        g.results[c] = processFrame(c, buf, g.refs[c], g.masks[c], g.cells[0], g.cells[1], g.cells[2], fx.noise);
        if (c === 0) g.thumb = thumbOf(buf);
        g.cam++;
        if (g.cam === CAMERAS.length) {
          const f = fuse(g.results);
          const done = genBus.resolve;
          genBus.resolve = null;
          // Uji mencatat hasil TANPA pengaman (logika lama); pengaman diterapkan di genEval
          // dari data mentah, supaya sebelum vs sesudah dihitung dari tangkapan yang sama.
          const satOld = f.coverage >= SATURATION_COVERAGE;
          done?.({
            measured: satOld ? Math.max(SATURATION_FLOOR, f.rawMeasured) : f.rawMeasured,
            confidence: f.confidence,
            saturated: satOld,
            thumb: g.thumb,
            raw: {
              coverage: f.coverage,
              camCoverage: g.results.map((r) => r.coverage),
              camReadable: g.results.map((r) => r.readable),
              camConfidence: g.results.map((r) => r.confidence),
            },
          });
        }
      },
      () => {
        g.pending = false;
      },
    );
  };

  useFrame((_, delta) => {
    const lab = useCabinLab.getState();
    const s = state.current;
    const now = performance.now();
    if (genBus.active) {
      genFrame(now);
      return;
    }
    const dtMs = delta * 1000;
    // Kualitas adaptif: laptop lambat → kamera di-sampling lebih jarang,
    // animasi 3D tetap mulus.
    s.frameDt = s.frameDt * 0.95 + dtMs * 0.05;
    const slow = s.frameDt > 34;
    const key = `${lab.carId}:${lightKey(lab.lighting)}:${CAM_PRESET}`;

    // 1) Profil cahaya / gerbong berubah → rekam ulang bingkai acuan kosong.
    if (s.refKey !== key) {
      s.refKey = key;
      s.gen++;
      s.refNext = 0;
      s.refHoldUntil = now + 480;
      s.refsGot = 0;
      s.results = [null, null, null, null];
      // Preset kamera berganti → worker menghitung ulang tabel lensa.
      workerRef.current?.postMessage({ type: "preset", id: CAM_PRESET } satisfies ToWorker);
    }

    // 2) Paling banyak SATU tangkapan cube camera per bingkai.
    //    Bingkai yang sudah lambat dilewati agar tidak menambah patah-patah.
    const heavyFrame = dtMs > Math.max(20, s.frameDt * 1.4);
    if (s.refNext >= 0) {
      const g = crowdGroupRef.current;
      if (g && !heavyFrame && now >= s.refHoldUntil) {
        const c = s.refNext;
        const gen = s.gen;
        g.visible = false;
        render(c, fxFor(lab.lighting, c, true));
        g.visible = true;
        const buf = new Uint8Array(S2 * 4);
        readback(buf).then(
          () => {
            if (s.dead || gen !== s.gen) return;
            visionBus.refs[c] = buf;
            const copy = buf.slice();
            workerRef.current?.postMessage({ type: "ref", cam: c, gen, ref: copy } satisfies ToWorker, [copy.buffer]);
            s.refReady[c] = gen;
            if (++s.refsGot === CAMERAS.length) visionBus.hasRef = true;
          },
          () => {
            if (gen === s.gen) s.refNext = c; // ulangi kamera ini
          },
        );
        s.refNext = c + 1 < CAMERAS.length ? c + 1 : -1;
      }
    } else if (!heavyFrame) {
      const ready = (c: number) => s.refReady[c] === s.gen && !s.busy[c];
      let job = -1;
      // Pemanasan setelah acuan baru: isi hasil tiap kamera secepatnya.
      for (let c = 0; c < CAMERAS.length && job < 0; c++) if (!s.results[c] && ready(c)) job = c;
      if (job < 0 && now - s.lastActive > (slow ? 180 : 90) && ready(lab.activeCam)) {
        job = lab.activeCam;
        s.lastActive = now;
      }
      if (job < 0 && now - s.lastOther > (slow ? 450 : 250)) {
        for (let k = 0; k < CAMERAS.length; k++) {
          s.rr = (s.rr + 1) % CAMERAS.length;
          if (s.rr !== lab.activeCam && ready(s.rr)) {
            job = s.rr;
            break;
          }
        }
        s.lastOther = now;
      }
      if (job >= 0) {
        const c = job;
        const gen = s.gen;
        const fx = fxFor(lab.lighting, c, false);
        const t0 = performance.now();
        render(c, fx);
        const buf = take(c);
        s.busy[c] = true;
        const id = ++s.jobId;
        readback(buf).then(
          () => {
            if (s.dead || gen !== s.gen) {
              s.busy[c] = false;
              give(c, buf);
              return;
            }
            const w = workerRef.current;
            if (w) {
              w.postMessage({ type: "frame", id, cam: c, gen, frame: buf, noise: fx.noise } satisfies ToWorker, [buf.buffer]);
            } else {
              const mask = visionBus.masks[c];
              const r = processFrame(c, buf, visionBus.refs[c], mask, visionBus.cellOcc, visionBus.cellRead, visionBus.cellUnread, fx.noise);
              accept(c, gen, buf, mask, r);
            }
          },
          () => {
            s.busy[c] = false;
            give(c, buf);
          },
        );
        s.captureMs = s.captureMs * 0.8 + (performance.now() - t0) * 0.2;
      }
    }

    if (now - s.fpsT > 1000) {
      s.fps = (s.frames * 1000) / (now - s.fpsT);
      s.frames = 0;
      s.fpsT = now;
    }
    // 3) Fusi 4 kamera + publikasi ke UI (4×/dtk).
    if (now - s.lastPublish < 250 || s.results.slice(0, CAMERAS.length).some((r) => !r)) return;
    s.lastPublish = now;
    const res = s.results.slice(0, CAMERAS.length) as CamResult[];
    const fz = fuse(res);
    const { coverage, confidence, guarded, usable } = fz;
    const crowd = crowdRef.current;
    const inside = crowd.insideCount();
    // Fusi beban (SIMULASI, sakelar Lab, bawaan mati): beban ≥ ambang → kunci, tidak pernah disarankan.
    const load = lab.fusion ? loadReading(lab.carId * 1000 + inside, (inside / CAPACITY) * 100) : null;
    const fused = load != null && fusionTrips(load);
    const saturated = fz.saturated || fused;
    const measured = fused ? Math.max(SATURATION_FLOOR, fz.measured) : fz.measured;
    lab.publish({
      measured,
      coverage,
      confidence,
      truth: inside / CAPACITY,
      inside,
      perCam: res.map((r) => ({ ...r })),
      captureMs: s.captureMs,
      processMs: s.processMs,
      fps: s.fps,
      boarded: crowd.boarded,
      alighted: crowd.alighted,
      transferred: crowd.transferred,
      transferring: crowd.agents.reduce((n, a) => n + (a.state === "transfer" ? 1 : 0), 0),
      usable,
      saturated,
      guarded: guarded && coverage < SATURATION_COVERAGE,
      load,
      fused,
    });

    // Keyakinan & status jenuh kamera ikut ke dasbor (Isyarat Peron: "tidak pasti").
    if (now - s.lastMeta > 1000) {
      s.lastMeta = now;
      useThemisStore.getState().setCameraMeta(lab.carId, confidence, usable && saturated);
    }

    // 4) Mode kendali manual: angka kamera dipakai dasbor (bila yakin).
    //    Hanya bila angkanya berubah ≥0,5 poin: setiap override menghitung
    //    ulang seluruh dasbor, jadi pembaruan kecil yang tak terlihat dilewati.
    if (lab.mode === "manual" && usable && now - s.lastSync > 1000) {
      const store = useThemisStore.getState();
      const next = Math.min(1.25, measured);
      const cur = store.overrides[lab.carId];
      if (cur == null || Math.abs(cur - next) >= 0.005) {
        s.lastSync = now;
        store.setOverride(lab.carId, next);
      }
    }
  });

  return null;
}
