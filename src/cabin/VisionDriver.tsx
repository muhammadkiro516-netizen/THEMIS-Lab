import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CAMERAS, CAPACITY } from "@/cabin/layout";
import { crowdGroupRef, crowdRef, lightKey } from "@/cabin/shared";
import { useCabinLab, visionBus, type Lighting } from "@/cabin/useCabinLab";
import { FISH_SIZE, SATURATION_COVERAGE, SATURATION_FLOOR, THETA_MAX, calibrate, processFrame, type CamResult } from "@/cabin/vision";
import { useThemisStore } from "@/store/useThemisStore";

/**
 * Menjalankan kamera fisheye virtual + pipeline visi setiap bingkai.
 *
 * Kamera aktif: ±12 bingkai/dtk (tampil di umpan besar).
 * Tiga kamera lain: bergiliran, masing-masing ±2 bingkai/dtk.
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
    vec3 dir = vec3(sin(th)*cos(ph), -cos(th), sin(th)*sin(ph));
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
    lastActive: 0,
    lastOther: 0,
    rr: 0,
    lastPublish: 0,
    lastSync: 0,
    results: [null, null, null, null] as (CamResult | null)[],
    captureMs: 0,
    processMs: 0,
    frames: 0,
    fpsT: performance.now(),
    fps: 0,
    frameDt: 16,
  });

  const capture = (cam: number, fx: CamFx, out: Uint8Array) => {
    const [x, y, z] = CAMERAS[cam].position;
    rig.cubeCam.position.set(x, y, z);
    rig.cubeCam.updateMatrixWorld(true);
    rig.cubeCam.update(gl, scene);
    const u = rig.mat.uniforms;
    u.uExposure.value = fx.exposure;
    u.uNoise.value = fx.noise;
    u.uSeed.value = (performance.now() % 1000) * 0.137;
    u.uGlare.value = fx.glare;
    (u.uGlarePos.value as THREE.Vector2).set(fx.glarePos[0], fx.glarePos[1]);
    u.uObstruct.value = fx.obstruct;
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(rig.fishRT);
    gl.render(rig.quadScene, rig.quadCam);
    gl.readRenderTargetPixels(rig.fishRT, 0, 0, FISH_SIZE, FISH_SIZE, out);
    gl.setRenderTarget(prev);
  };

  useFrame((_, delta) => {
    const lab = useCabinLab.getState();
    const s = state.current;
    const now = performance.now();
    // Kualitas adaptif: laptop lambat → kamera di-sampling lebih jarang,
    // animasi 3D tetap mulus.
    s.frameDt = s.frameDt * 0.95 + delta * 1000 * 0.05;
    const slow = s.frameDt > 34;
    const key = `${lab.carId}:${lightKey(lab.lighting)}`;

    // 1) Bingkai acuan gerbong kosong untuk profil cahaya ini.
    if (s.refKey !== key) {
      const g = crowdGroupRef.current;
      if (!g) return;
      g.visible = false;
      for (let c = 0; c < CAMERAS.length; c++) capture(c, fxFor(lab.lighting, c, true), visionBus.refs[c]);
      g.visible = true;
      s.refKey = key;
      visionBus.hasRef = true;
      s.results = [null, null, null, null];
      return;
    }

    // 2) Kamera aktif ±12 fps, kamera lain bergiliran.
    const jobs: number[] = [];
    if (now - s.lastActive > (slow ? 180 : 80)) {
      jobs.push(lab.activeCam);
      s.lastActive = now;
    }
    if (now - s.lastOther > (slow ? 360 : 140)) {
      s.rr = (s.rr + 1) % CAMERAS.length;
      if (s.rr === lab.activeCam) s.rr = (s.rr + 1) % CAMERAS.length;
      jobs.push(s.rr);
      s.lastOther = now;
    }
    if (jobs.length === 0) return;

    for (const c of jobs) {
      const fx = fxFor(lab.lighting, c, false);
      const t0 = performance.now();
      capture(c, fx, visionBus.frames[c]);
      const t1 = performance.now();
      s.results[c] = processFrame(
        c,
        visionBus.frames[c],
        visionBus.refs[c],
        visionBus.masks[c],
        visionBus.cellOcc,
        visionBus.cellRead,
        visionBus.cellUnread,
        fx.noise,
      );
      visionBus.frameAt[c] = now;
      s.captureMs = s.captureMs * 0.8 + (t1 - t0) * 0.2;
      s.processMs = s.processMs * 0.8 + (s.results[c]!.ms) * 0.2;
      if (c === lab.activeCam) s.frames++;
    }
    visionBus.version++;

    if (now - s.fpsT > 1000) {
      s.fps = (s.frames * 1000) / (now - s.fpsT);
      s.frames = 0;
      s.fpsT = now;
    }

    // 3) Fusi 4 kamera + publikasi ke UI (4×/dtk).
    if (now - s.lastPublish < 250 || s.results.some((r) => !r)) return;
    s.lastPublish = now;
    const res = s.results as CamResult[];
    // Kalibrasi per zona lalu dirata-rata: kerumunan yang menumpuk di satu
    // ujung gerbong tidak "teredam" oleh zona yang kosong.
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
    const saturated = coverage >= SATURATION_COVERAGE;
    const measured = occW > 0 ? (saturated ? Math.max(SATURATION_FLOOR, occSum / occW) : occSum / occW) : 0;
    const crowd = crowdRef.current;
    const inside = crowd.insideCount();
    const usable = confidence >= 0.5;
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
      usable,
      saturated,
    });

    // 4) Mode kendali manual: angka kamera dipakai dasbor (bila yakin).
    if (lab.mode === "manual" && usable && now - s.lastSync > 1000) {
      s.lastSync = now;
      useThemisStore.getState().setOverride(lab.carId, Math.min(1.25, measured));
    }
  });

  return null;
}
