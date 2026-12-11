import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import {
  AISLE_HALF,
  BENCH_SEGMENTS,
  CABIN,
  CAMERAS,
  CAPACITY,
  DOOR_X,
  HALF_L,
  HALF_W,
} from "@/cabin/layout";
import { Crowd, type Agent } from "@/cabin/crowd";
import {
  BENCH_INFO,
  WINDOWS,
  getDoorTexture,
  getFloorTexture,
  getWallTexture,
  getWindowTexture,
} from "@/cabin/textures";
import { useCabinLab, visionBus } from "@/cabin/useCabinLab";
import { VisionDriver } from "@/cabin/VisionDriver";
import { GenProps } from "@/cabin/GenProps";
import { HELPER_LAYER, LIGHT_PRESET, camLabelRefs, crowdGroupRef, crowdRef, lightKey } from "@/cabin/shared";
import { GX, GZ } from "@/cabin/vision";
import { useThemisStore } from "@/store/useThemisStore";
import { BRAND, CONTROL } from "@/lib/theme";
import { UNSURE_COLOR } from "@/lib/format";

export function CabinCanvas() {
  // Render adaptif: bila fps < 50, turunkan DPR dulu (jumlah penumpang dan
  // detail kabin tidak pernah dikurangi).
  const [dpr, setDpr] = useState(() => Math.min(1.5, window.devicePixelRatio || 1));
  return (
    <Canvas
      dpr={dpr}
      performance={{ min: 0.75 }}
      gl={{ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false }}
      camera={{ position: [-2.5, 9.6, 12.8], fov: 38, near: 0.1, far: 200 }}
      onCreated={({ camera, raycaster }) => {
        camera.layers.enable(HELPER_LAYER);
        raycaster.layers.enable(HELPER_LAYER);
      }}
    >
      <PerformanceMonitor
        bounds={(hz) => [Math.min(50, hz * 0.83), Math.min(58, hz * 0.97)]}
        flipflops={3}
        onDecline={() => setDpr((d) => Math.max(1, +(d - 0.25).toFixed(2)))}
        onIncline={() => setDpr((d) => Math.min(1.5, window.devicePixelRatio || 1, +(d + 0.25).toFixed(2)))}
        onFallback={() => setDpr(1)}
      />
      <AdaptiveDpr />
      <color attach="background" args={[CONTROL.panel]} />
      <CabinLights />
      <CabinShell />
      <CrowdMesh />
      <GenProps />
      <CameraRigs />
      <TransferFlow />
      <HeatOverlay />
      <GroundGrid />
      <CrowdDriver />
      <VisionDriver />
      <ViewDirector />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        target={[0, 0.3, 0.2]}
        minDistance={3}
        maxDistance={34}
        maxPolarAngle={Math.PI / 2 - 0.05}
      />
    </Canvas>
  );
}

/* ------------------------------------------------------------------ */
/* Cahaya                                                              */
/* ------------------------------------------------------------------ */

function CabinLights() {
  const lighting = useCabinLab((s) => s.lighting);
  const p = LIGHT_PRESET[lightKey(lighting)];
  const amb = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const d1 = useRef<THREE.DirectionalLight>(null);
  const d2 = useRef<THREE.DirectionalLight>(null);
  const warm = useMemo(() => new THREE.Color(), []);
  // Transisi cahaya 400 ms (bukan berganti tiba-tiba). Pipeline visi menunggu
  // transisi selesai sebelum merekam acuan lantai kosong (VisionDriver).
  useFrame((_, dt) => {
    const k = Math.min(1, dt / 0.13); // ±95% dalam 400 ms
    warm.set(p.warm);
    if (amb.current) {
      amb.current.intensity += (p.amb - amb.current.intensity) * k;
      amb.current.color.lerp(warm, k);
    }
    if (hemi.current) hemi.current.intensity += (p.hemi - hemi.current.intensity) * k;
    if (d1.current) {
      d1.current.intensity += (p.dir - d1.current.intensity) * k;
      d1.current.color.lerp(warm, k);
    }
    if (d2.current) d2.current.intensity += (p.dir * 0.35 - d2.current.intensity) * k;
  });
  return (
    <>
      <ambientLight ref={amb} intensity={p.amb} color={p.warm} />
      <hemisphereLight ref={hemi} args={["#ffffff", "#7b7f8c", p.hemi]} />
      <directionalLight ref={d1} position={[4, 10, 6]} intensity={p.dir} color={p.warm} />
      <directionalLight ref={d2} position={[-6, 6, -8]} intensity={p.dir * 0.35} color="#dfe6ff" />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Kabin                                                               */
/* ------------------------------------------------------------------ */

function CabinShell() {
  const lighting = useCabinLab((s) => s.lighting);
  const p = LIGHT_PRESET[lightKey(lighting)];

  const mats = useMemo(() => {
    const floor = new THREE.MeshStandardMaterial({ map: getFloorTexture(), roughness: 0.85 });
    const wall = new THREE.MeshStandardMaterial({ map: getWallTexture(), roughness: 0.7 });
    const endWall = new THREE.MeshStandardMaterial({ color: "#d9dce2", roughness: 0.6 });
    const win = new THREE.MeshBasicMaterial({ map: getWindowTexture(), toneMapped: false });
    const door = new THREE.MeshStandardMaterial({ map: getDoorTexture(), metalness: 0.35, roughness: 0.35 });
    const seat = new THREE.MeshStandardMaterial({ color: "#2f4fa0", roughness: 0.9 });
    const seatPri = new THREE.MeshStandardMaterial({ color: "#c2410c", roughness: 0.9 });
    const seatBase = new THREE.MeshStandardMaterial({ color: "#9aa1ad", roughness: 0.5, metalness: 0.4 });
    const steel = new THREE.MeshStandardMaterial({ color: "#d6dbe3", metalness: 0.8, roughness: 0.25 });
    const strap = new THREE.MeshStandardMaterial({ color: "#f1f2f4", roughness: 0.6 });
    const rack = new THREE.MeshStandardMaterial({ color: "#aab1bc", metalness: 0.6, roughness: 0.4, transparent: true, opacity: 0.85 });
    const lamp = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
    return { floor, wall, endWall, win, door, seat, seatPri, seatBase, steel, strap, rack, lamp };
  }, []);

  useFrame((_, dt) => {
    const k = Math.min(1, dt / 0.13);
    const w = mats.win.color.r + (p.window - mats.win.color.r) * k;
    mats.win.color.setScalar(w);
    const l = mats.lamp.color.r + (Math.min(1, p.strip) - mats.lamp.color.r) * k;
    mats.lamp.color.setScalar(l);
  });

  // Gantungan tangan (instanced) sepanjang rel di atas bangku.
  const straps = useMemo(() => {
    const out: [number, number][] = [];
    for (const side of [-1, 1]) {
      for (const [x0, x1] of BENCH_SEGMENTS) {
        for (let x = x0 + 0.25; x < x1 - 0.1; x += 0.38) out.push([x, side * (AISLE_HALF - 0.08)]);
      }
    }
    return out;
  }, []);
  const strapRef = useRef<THREE.InstancedMesh>(null);
  const ringRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    straps.forEach(([x, z], i) => {
      strapRef.current?.setMatrixAt(i, m.makeTranslation(x, 1.78, z));
      ringRef.current?.setMatrixAt(i, m.compose(new THREE.Vector3(x, 1.64, z), q, new THREE.Vector3(1, 1, 1)));
    });
    if (strapRef.current) strapRef.current.instanceMatrix.needsUpdate = true;
    if (ringRef.current) ringRef.current.instanceMatrix.needsUpdate = true;
  }, [straps]);

  const poleXs = useMemo(() => DOOR_X.flatMap((d) => [d - CABIN.doorWidth / 2 - 0.06, d + CABIN.doorWidth / 2 + 0.06]), []);

  return (
    <group>
      {/* Lantai */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={mats.floor}>
        <planeGeometry args={[CABIN.length, CABIN.width]} />
      </mesh>

      {/* Dinding samping menghadap ke dalam: dari luar otomatis transparan (efek rumah boneka). */}
      {[-1, 1].map((side) => (
        <group key={side} position={[0, CABIN.height / 2, side * HALF_W]} rotation={[0, side > 0 ? Math.PI : 0, 0]}>
          <mesh material={mats.wall}>
            <planeGeometry args={[CABIN.length, CABIN.height]} />
          </mesh>
          {WINDOWS.map((w, i) => (
            <mesh key={i} position={[side > 0 ? -w.x : w.x, 0.22, 0.01]} material={mats.win}>
              <planeGeometry args={[w.w, 0.82]} />
            </mesh>
          ))}
          {DOOR_X.map((d) => (
            <mesh key={d} position={[side > 0 ? -d : d, -0.2, 0.012]} material={mats.door}>
              <planeGeometry args={[CABIN.doorWidth, 1.92]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Dinding ujung (pintu sambungan) */}
      {[-1, 1].map((end) => (
        <group key={end} position={[end * HALF_L, CABIN.height / 2, 0]} rotation={[0, end > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
          <mesh material={mats.endWall}>
            <planeGeometry args={[CABIN.width, CABIN.height]} />
          </mesh>
          <mesh position={[0, -0.2, 0.01]} material={mats.door}>
            <planeGeometry args={[0.8, 1.92]} />
          </mesh>
        </group>
      ))}

      {/* Bangku panjang */}
      {[-1, 1].map((side) =>
        BENCH_INFO.map((b, i) => {
          const len = b.x1 - b.x0;
          const cx = (b.x0 + b.x1) / 2;
          const z = side * (HALF_W - CABIN.benchDepth / 2);
          const mat = b.priority ? mats.seatPri : mats.seat;
          return (
            <group key={`${side}-${i}`}>
              <mesh position={[cx, CABIN.benchHeight / 2 - 0.04, z]} material={mats.seatBase}>
                <boxGeometry args={[len, CABIN.benchHeight - 0.08, CABIN.benchDepth - 0.04]} />
              </mesh>
              <mesh position={[cx, CABIN.benchHeight - 0.03, z]} material={mat}>
                <boxGeometry args={[len, 0.1, CABIN.benchDepth]} />
              </mesh>
              <mesh position={[cx, CABIN.benchHeight + 0.24, side * (HALF_W - 0.05)]} material={mat}>
                <boxGeometry args={[len, 0.46, 0.08]} />
              </mesh>
              {/* sekat ujung bangku */}
              {[b.x0, b.x1].map((x) => (
                <mesh key={x} position={[x, 0.62, z]} material={mats.steel}>
                  <boxGeometry args={[0.035, 0.6, CABIN.benchDepth]} />
                </mesh>
              ))}
              {/* rak bagasi */}
              <mesh position={[cx, 1.86, side * (HALF_W - 0.17)]} material={mats.rack}>
                <boxGeometry args={[len, 0.025, 0.3]} />
              </mesh>
            </group>
          );
        }),
      )}

      {/* Tiang pegangan vertikal di sisi pintu */}
      {[-1, 1].map((side) =>
        poleXs.map((x) => (
          <mesh key={`${side}-${x}`} position={[x, CABIN.height / 2, side * (AISLE_HALF + 0.02)]} material={mats.steel}>
            <cylinderGeometry args={[0.018, 0.018, CABIN.height, 8]} />
          </mesh>
        )),
      )}

      {/* Rel gantungan */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 1.8, side * (AISLE_HALF - 0.08)]} rotation={[0, 0, Math.PI / 2]} material={mats.steel}>
          <cylinderGeometry args={[0.016, 0.016, CABIN.length - 0.4, 8]} />
        </mesh>
      ))}
      <instancedMesh ref={strapRef} args={[undefined, undefined, straps.length]} material={mats.strap}>
        <boxGeometry args={[0.025, 0.22, 0.01]} />
      </instancedMesh>
      <instancedMesh ref={ringRef} args={[undefined, undefined, straps.length]} material={mats.strap}>
        <torusGeometry args={[0.055, 0.009, 6, 16]} />
      </instancedMesh>

      {/* Lampu plafon */}
      {[-0.62, 0.62].map((z) => (
        <mesh key={z} position={[0, CABIN.height - 0.03, z]} material={mats.lamp}>
          <boxGeometry args={[CABIN.length - 1, 0.03, 0.16]} />
        </mesh>
      ))}
    </group>
  );
}

function GroundGrid() {
  return (
    <group position={[0, -0.02, 0]}>
      <gridHelper args={[60, 60, "#232C5E", "#171E47"]} layers={HELPER_LAYER} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} layers={HELPER_LAYER}>
        <planeGeometry args={[CABIN.length + 0.3, CABIN.width + 0.3]} />
        <meshBasicMaterial color="#060816" />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Kerumunan (instanced)                                               */
/* ------------------------------------------------------------------ */

const MAX_AGENTS = 340;

function CrowdMesh() {
  const torso = useRef<THREE.InstancedMesh>(null);
  const colorKey = useRef<number | null>(null);
  const head = useRef<THREE.InstancedMesh>(null);
  const hair = useRef<THREE.InstancedMesh>(null);
  const legs = useRef<THREE.InstancedMesh>(null);
  const bag = useRef<THREE.InstancedMesh>(null);
  const arms = useRef<THREE.InstancedMesh>(null);
  const group = useRef<THREE.Group>(null);

  const geos = useMemo(
    () => ({
      torso: new THREE.CapsuleGeometry(0.16, 0.34, 4, 10),
      head: new THREE.SphereGeometry(0.1, 12, 10),
      hair: new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hijab: new THREE.SphereGeometry(0.13, 12, 10),
      leg: new THREE.CapsuleGeometry(0.07, 0.56, 3, 8),
      arm: new THREE.CapsuleGeometry(0.05, 0.48, 3, 8),
      bag: new THREE.BoxGeometry(0.3, 0.36, 0.13),
    }),
    [],
  );
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }), []);

  useEffect(() => {
    // Simpan referensi grup agar VisionDriver bisa menyembunyikan
    // penumpang saat merekam bingkai acuan "gerbong kosong".
    crowdGroupRef.current = group.current;
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const agents = crowdRef.current.agents;
    const n = Math.min(agents.length, MAX_AGENTS);
    const base = new THREE.Matrix4();
    const local = new THREE.Matrix4();
    const out = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    const c = new THREE.Color();
    const key = rosterKey(agents);
    const recolor = key !== colorKey.current;
    colorKey.current = key;
    let hijabCount = 0;

    const put = (mesh: THREE.InstancedMesh | null, i: number, px: number, py: number, pz: number, rx = 0, sx = 1, sy = 1, sz = 1) => {
      if (!mesh) return;
      e.set(rx, 0, 0);
      q.setFromEuler(e);
      local.compose(v.set(px, py, pz), q, s.set(sx, sy, sz));
      out.multiplyMatrices(base, local);
      mesh.setMatrixAt(i, out);
    };

    let bags = 0;
    for (let i = 0; i < n; i++) {
      const a: Agent = agents[i];
      const seated = a.seat >= 0 && a.state === "idle" && a.path.length === 0;
      const h = a.height;
      const sway = Math.sin(t * 1.3 + a.phase) * 0.012 * (1 - a.walk);
      const stride = Math.sin(t * 9 * a.speed + a.phase) * a.walk;
      const bob = Math.abs(stride) * 0.03;
      base.makeRotationY(a.yaw + sway * 2);
      base.setPosition(a.x, bob, a.z);

      if (seated) {
        const hip = 0.48;
        put(torso.current, i, 0, hip + 0.3, -0.04, -0.08, 1.32, 1, 0.86);
        put(head.current, i, 0, hip + 0.68, -0.02);
        put(hair.current, i, 0, hip + 0.7, -0.03);
        put(legs.current, i * 2, -0.09, 0.3, 0.22, -0.95);
        put(legs.current, i * 2 + 1, 0.09, 0.3, 0.22, -0.95);
        put(arms.current, i * 2, -0.21, hip + 0.32, 0.1, -0.7);
        put(arms.current, i * 2 + 1, 0.21, hip + 0.32, 0.1, -0.7);
        if (a.backpack) put(bag.current, bags++, 0, hip + 0.16, 0.24, 0, 1, 0.8, 1);
      } else {
        const hip = h * 0.5;
        const legLen = hip - 0.07;
        const torsoY = hip + 0.29;
        put(torso.current, i, 0, torsoY + sway, 0, 0, 1.32, 1, 0.86);
        put(head.current, i, 0, h - 0.11 + sway, 0.01);
        put(hair.current, i, 0, h - 0.09 + sway, -0.005);
        // kaki berayun saat berjalan
        for (const [k, sgn] of [
          [0, -1],
          [1, 1],
        ] as const) {
          const ang = stride * 0.45 * sgn;
          const ly = hip - Math.cos(ang) * (legLen / 2);
          const lz = Math.sin(ang) * (legLen / 2);
          put(legs.current, i * 2 + k, sgn * 0.09, ly, lz, ang, 1, legLen / 0.7, 1);
        }
        // lengan: berayun saat jalan; penumpang dekat rel memegang gantungan
        const shoulder = h * 0.8;
        const holds = a.walk < 0.2 && a.seat < 0 && Math.abs(a.z) > 0.55 && hash01(a.id) < 0.7;
        for (const [k, sgn] of [
          [0, -1],
          [1, 1],
        ] as const) {
          const raised = holds && (a.z > 0 ? sgn * Math.cos(a.yaw) < 0 : sgn * Math.cos(a.yaw) > 0);
          if (raised) {
            put(arms.current, i * 2 + k, sgn * 0.2, shoulder + 0.26, 0, Math.PI, 1, 1, 1);
          } else {
            const ang = -stride * 0.4 * sgn;
            put(arms.current, i * 2 + k, sgn * 0.235, shoulder - 0.27 * Math.cos(ang), 0.27 * Math.sin(ang), ang);
          }
        }
        if (a.backpack) put(bag.current, bags++, 0, torsoY + 0.05 + sway, -0.2);
      }

      if (recolor) {
        torso.current?.setColorAt(i, c.setHex(a.shirt));
        head.current?.setColorAt(i, c.setHex(a.skin));
        hair.current?.setColorAt(i, c.setHex(a.hair));
        legs.current?.setColorAt(i * 2, c.setHex(a.pants));
        legs.current?.setColorAt(i * 2 + 1, c.setHex(a.pants));
        arms.current?.setColorAt(i * 2, c.setHex(a.shirt));
        arms.current?.setColorAt(i * 2 + 1, c.setHex(a.shirt));
      }
      if (a.hijab) hijabCount++;
    }
    void hijabCount;

    for (const m of [torso.current, head.current, hair.current]) {
      if (!m) continue;
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      if (recolor && m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (const m of [legs.current, arms.current]) {
      if (!m) continue;
      m.count = n * 2;
      m.instanceMatrix.needsUpdate = true;
      if (recolor && m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (bag.current) {
      bag.current.count = bags;
      bag.current.instanceMatrix.needsUpdate = true;
    }
  });

  // Hijab: rambut diganti kerudung — pakai geometri hair yang lebih besar
  // lewat skala per-instans tidak memungkinkan beda geometri, jadi kerudung
  // dirender sebagai mesh terpisah.
  return (
    <group ref={group}>
      <instancedMesh ref={torso} args={[geos.torso, mat, MAX_AGENTS]} frustumCulled={false} />
      <instancedMesh ref={head} args={[geos.head, mat, MAX_AGENTS]} frustumCulled={false} />
      <instancedMesh ref={hair} args={[geos.hair, mat, MAX_AGENTS]} frustumCulled={false} />
      <HijabMesh geo={geos.hijab} mat={mat} />
      <instancedMesh ref={legs} args={[geos.leg, mat, MAX_AGENTS * 2]} frustumCulled={false} />
      <instancedMesh ref={arms} args={[geos.arm, mat, MAX_AGENTS * 2]} frustumCulled={false} />
      <instancedMesh ref={bag} args={[geos.bag, undefined, MAX_AGENTS]} frustumCulled={false}>
        <meshStandardMaterial color="#2b2f3a" roughness={0.9} />
      </instancedMesh>
    </group>
  );
}

/** Sidik urutan agen: warna instans hanya ditulis ulang bila daftar agen berubah. */
function rosterKey(agents: Agent[]): number {
  let h = agents.length;
  for (let i = 0; i < agents.length; i++) h = (h * 31 + agents[i].id) | 0;
  return h;
}

function HijabMesh({ geo, mat }: { geo: THREE.BufferGeometry; mat: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const colorKey = useRef<number | null>(null);
  useFrame((state) => {
    const m = ref.current;
    if (!m) return;
    const t = state.clock.elapsedTime;
    const agents = crowdRef.current.agents;
    const base = new THREE.Matrix4();
    const local = new THREE.Matrix4();
    const c = new THREE.Color();
    const key = rosterKey(agents);
    const recolor = key !== colorKey.current;
    colorKey.current = key;
    let k = 0;
    for (const a of agents) {
      if (!a.hijab || k >= MAX_AGENTS) continue;
      const seated = a.seat >= 0 && a.state === "idle" && a.path.length === 0;
      const sway = Math.sin(t * 1.3 + a.phase) * 0.012 * (1 - a.walk);
      const stride = Math.sin(t * 9 * a.speed + a.phase) * a.walk;
      base.makeRotationY(a.yaw + sway * 2);
      base.setPosition(a.x, Math.abs(stride) * 0.03, a.z);
      const y = seated ? 0.48 + 0.66 : a.height - 0.13 + sway;
      local.makeScale(1.02, 1.12, 1.05).setPosition(0, y, -0.01);
      m.setMatrixAt(k, base.multiply(local));
      if (recolor) m.setColorAt(k, c.setHex(a.hair));
      k++;
    }
    m.count = k;
    m.instanceMatrix.needsUpdate = true;
    if (recolor && m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, MAX_AGENTS]} frustumCulled={false} />;
}


/* ------------------------------------------------------------------ */
/* Penggerak kerumunan                                                 */
/* ------------------------------------------------------------------ */

function CrowdDriver() {
  const carId = useCabinLab((s) => s.carId);
  const resetNonce = useCabinLab((s) => s.resetNonce);
  const transferReq = useCabinLab((s) => s.transferReq);

  // Ganti gerbong / reset → isi kabin langsung sesuai data gerbong.
  useEffect(() => {
    const car = useThemisStore.getState().cars[carId - 1];
    const crowd = new Crowd();
    crowd.fillInstant(Math.round((car?.occupancyRatio ?? 0) * CAPACITY));
    crowdRef.current = crowd;
    useThemisStore.getState().clearOverrides();
  }, [carId, resetNonce]);

  // Jalankan saran: k penumpang pindah lewat sambungan gerbong.
  useEffect(() => {
    if (!transferReq) return;
    const crowd = crowdRef.current;
    const moved = crowd.transfer(transferReq.k, transferReq.dir);
    const lab = useCabinLab.getState();
    lab.setManualCount(crowd.activeCount());
    const store = useThemisStore.getState();
    const target = store.cars[transferReq.toCarId - 1];
    if (target) {
      store.setOverride(transferReq.toCarId, Math.min(1.25, target.occupancyRatio + moved / CAPACITY));
    }
  }, [transferReq]);

  useFrame((_, dt) => {
    const lab = useCabinLab.getState();
    const crowd = crowdRef.current;
    if (lab.mode === "follow") {
      const car = useThemisStore.getState().cars[lab.carId - 1];
      crowd.setTarget(Math.round((car?.occupancyRatio ?? 0) * CAPACITY));
    } else {
      crowd.setTarget(lab.manualCount);
    }
    crowd.update(Math.min(dt, 0.05));
  });
  return null;
}

/* ------------------------------------------------------------------ */
/* Kamera plafon: kubah, kerucut pandang, cincin scan                  */
/* ------------------------------------------------------------------ */

/** Radius kerucut ≈ diagonal setengah zona → menutup seluruh lantai zona. */
const ZONE_R = Math.hypot(CABIN.length / 8, HALF_W);

const coneVert = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
`;
const coneFrag = /* glsl */ `
  uniform float uTime; uniform vec3 uColor; uniform float uActive;
  varying vec2 vUv;
  void main(){
    float y = vUv.y;                 // 0 = alas (lantai), 1 = puncak (kamera)
    float band = smoothstep(0.0, 0.08, fract(y * 6.0 - uTime * 0.9)) * (1.0 - smoothstep(0.08, 0.16, fract(y * 6.0 - uTime * 0.9)));
    float a = (0.035 + 0.075 * uActive) * (0.4 + y) + band * (0.08 + 0.22 * uActive);
    gl_FragColor = vec4(uColor, a);
  }
`;
const ringFrag = /* glsl */ `
  uniform float uTime; uniform vec3 uColor; uniform float uActive; uniform vec2 uHalf;
  varying vec2 vUv;
  void main(){
    vec2 p = vUv * 2.0 - 1.0;
    if (abs(p.x) > uHalf.x || abs(p.y) > uHalf.y) discard;   // hanya di lantai zona kamera
    float r = length(p);
    float wave = fract(uTime * 0.45);
    float ring = smoothstep(0.06, 0.0, abs(r - wave)) * (1.0 - wave);
    float edge = smoothstep(0.015, 0.0, abs(r - 0.985)) * 0.5;
    float a = (ring * 0.9 + edge) * (0.35 + 0.65 * uActive);
    if (r > 1.0) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

function CameraRigs() {
  // Preset kamera berganti → posisi rig digambar ulang (CAMERAS adalah binding hidup).
  useCabinLab((s) => s.camPreset);
  const activeCam = useCabinLab((s) => s.activeCam);
  const setActiveCam = useCabinLab((s) => s.setActiveCam);
  const stats = useCabinLab((s) => s.stats);

  const mats = useMemo(
    () =>
      CAMERAS.map(() => ({
        cone: new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(BRAND.accent) }, uActive: { value: 0 } },
          vertexShader: coneVert,
          fragmentShader: coneFrag,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        }),
        ring: new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(BRAND.accent) },
            uActive: { value: 0 },
            uHalf: { value: new THREE.Vector2(CABIN.length / 8 / ZONE_R, HALF_W / ZONE_R) },
          },
          vertexShader: coneVert,
          fragmentShader: ringFrag,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      })),
    [],
  );

  const proj = useMemo(() => new THREE.Vector3(), []);
  // Denyut lembut di kubah kamera aktif (halo oranye).
  const halos = useRef<(THREE.Mesh | null)[]>([null, null, null, null]);
  const haloMat = useMemo(
    () =>
      CAMERAS.map(
        () =>
          new THREE.MeshBasicMaterial({
            color: BRAND.accent,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
          }),
      ),
    [],
  );
  const reduced = useMemo(
    () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    halos.current.forEach((h, i) => {
      if (!h) return;
      const on = i === activeCam;
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 3.2);
      const m = haloMat[i];
      m.opacity += ((on ? 0.35 + 0.45 * pulse : 0) - m.opacity) * 0.15;
      const sc = on ? 1 + 0.35 * pulse : 1;
      h.scale.setScalar(sc);
      h.visible = m.opacity > 0.01;
    });
    // Label CAM: proyeksikan titik di atas kubah ke layar.
    const { width, height } = state.size;
    CAMERAS.forEach((cam, i) => {
      const el = camLabelRefs[i];
      if (!el) return;
      proj.set(cam.position[0], CABIN.camHeight + 0.42, 0).project(state.camera);
      const visible = proj.z < 1 && Math.abs(proj.x) < 1.05 && Math.abs(proj.y) < 1.05;
      el.style.opacity = "1";
      el.style.visibility = visible ? "visible" : "hidden";
      if (!visible) return;
      el.style.transform = `translate(-50%, -50%) translate(${((proj.x + 1) / 2) * width}px, ${((1 - proj.y) / 2) * height}px)`;
    });
    mats.forEach((m, i) => {
      const active = i === activeCam ? 1 : 0;
      const conf = stats?.perCam[i]?.confidence ?? 1;
      const col = conf < 0.5 ? UNSURE_COLOR : i === activeCam ? BRAND.accent : CONTROL.idle;
      for (const mm of [m.cone, m.ring]) {
        mm.uniforms.uTime.value = t + i * 0.37;
        mm.uniforms.uActive.value = THREE.MathUtils.lerp(mm.uniforms.uActive.value, active, 0.1);
        (mm.uniforms.uColor.value as THREE.Color).set(col);
      }
    });
  });

  const zoneR = ZONE_R;

  return (
    <group>
      {CAMERAS.map((cam, i) => (
        <group key={cam.id} position={[cam.position[0], 0, 0]}>
          <mesh position={[0, CABIN.camHeight / 2, 0]} material={mats[i].cone} layers={HELPER_LAYER} renderOrder={5}>
            <coneGeometry args={[zoneR, CABIN.camHeight, 48, 1, true]} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} material={mats[i].ring} layers={HELPER_LAYER} renderOrder={6}>
            <planeGeometry args={[zoneR * 2, zoneR * 2]} />
          </mesh>
          <group position={[0, CABIN.camHeight + 0.02, 0]}>
            <mesh layers={HELPER_LAYER}>
              <cylinderGeometry args={[0.12, 0.12, 0.05, 20]} />
              <meshStandardMaterial color="#f3f4f6" />
            </mesh>
            <mesh position={[0, -0.04, 0]} layers={HELPER_LAYER}>
              <sphereGeometry args={[0.075, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
              <meshStandardMaterial color="#0b0f1c" metalness={0.6} roughness={0.15} />
            </mesh>
            <mesh
              ref={(m) => {
                halos.current[i] = m;
              }}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, -0.05, 0]}
              layers={HELPER_LAYER}
              material={haloMat[i]}
              renderOrder={7}
            >
              <ringGeometry args={[0.14, 0.24, 32]} />
            </mesh>
            <mesh
              layers={HELPER_LAYER}
              onClick={(e) => {
                e.stopPropagation();
                setActiveCam(i);
              }}
              onPointerOver={() => (document.body.style.cursor = "pointer")}
              onPointerOut={() => (document.body.style.cursor = "auto")}
            >
              <sphereGeometry args={[0.45, 8, 8]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/** Label CAM (DOM biasa di atas kanvas), posisinya diatur CameraRigs. */
export function CamLabels() {
  const activeCam = useCabinLab((s) => s.activeCam);
  const stats = useCabinLab((s) => s.stats);
  return (
    <div className="pointer-events-none absolute inset-0 z-[30] overflow-hidden">
      {CAMERAS.map((cam, i) => (
        <span
          key={cam.id}
          ref={(el) => {
            camLabelRefs[i] = el;
          }}
          className="absolute left-0 top-0 whitespace-nowrap rounded-[5px] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider shadow"
          style={{
            opacity: 0,
            background: i === activeCam ? BRAND.accent : "rgba(7,11,26,0.88)",
            color: i === activeCam ? CONTROL.bg : "#fff",
          }}
        >
          CAM {cam.id}
          {stats?.perCam[i] && stats.perCam[i].confidence < 0.5 ? " · ?" : ""}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Aliran "Jalankan saran": chevron oranye di lorong menuju ujung      */
/* gerbong tujuan (alat bantu visual, tidak terlihat kamera visi)      */
/* ------------------------------------------------------------------ */

const flowFrag = /* glsl */ `
  uniform float uTime; uniform float uDir; uniform float uFade; uniform float uLen; uniform vec3 uColor;
  varying vec2 vUv;
  void main(){
    float X = (vUv.x - 0.5) * uLen;
    float Y = (vUv.y - 0.5) * 0.8;
    if (abs(Y) > 0.3) discard;
    float c = fract((X * uDir + abs(Y) * 0.9) / 0.9 - uTime * 1.7);
    float band = smoothstep(0.0, 0.06, c) * (1.0 - smoothstep(0.2, 0.3, c));
    float q = uDir > 0.0 ? vUv.x : 1.0 - vUv.x;          // 0 = ujung asal, 1 = ujung tujuan
    float a = band * smoothstep(0.02, 0.3, q) * uFade * 0.95;
    gl_FragColor = vec4(uColor, a);
  }
`;

function TransferFlow() {
  const req = useCabinLab((s) => s.transferReq);
  const mesh = useRef<THREE.Mesh>(null);
  const t0 = useRef(-1);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uDir: { value: 1 },
          uFade: { value: 0 },
          uLen: { value: CABIN.length },
          uColor: { value: new THREE.Color(BRAND.accent) },
        },
        vertexShader: coneVert,
        fragmentShader: flowFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => {
    if (!req) return;
    t0.current = performance.now();
    mat.uniforms.uDir.value = req.dir;
  }, [req, mat]);
  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;
    const e = t0.current < 0 ? 1e9 : (performance.now() - t0.current) / 1000;
    const fade = e < 0.25 ? e / 0.25 : e < 6 ? 1 : Math.max(0, 1 - (e - 6) / 0.8);
    m.visible = fade > 0;
    mat.uniforms.uFade.value = fade;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
  });
  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} material={mat} layers={HELPER_LAYER} renderOrder={7} visible={false}>
      <planeGeometry args={[CABIN.length, 0.8]} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Peta okupansi di lantai (hasil pipeline, bukan data agen)           */
/* ------------------------------------------------------------------ */

function HeatOverlay() {
  const showHeat = useCabinLab((s) => s.showHeat);
  const { tex, data } = useMemo(() => {
    const data = new Uint8Array(GX * GZ * 4);
    const tex = new THREE.DataTexture(data, GX, GZ, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return { tex, data };
  }, []);
  const lastVersion = useRef(-1);

  useFrame(() => {
    if (visionBus.version === lastVersion.current) return;
    lastVersion.current = visionBus.version;
    for (let i = 0; i < GX * GZ; i++) {
      const read = visionBus.cellRead[i];
      const unread = visionBus.cellUnread[i];
      const k = i * 4;
      if (read + unread <= 0) {
        data[k + 3] = 0;
        continue;
      }
      if (unread > read) {
        data[k] = 138;
        data[k + 1] = 147;
        data[k + 2] = 168;
        data[k + 3] = 170;
        continue;
      }
      const f = Math.max(0, Math.min(1, visionBus.cellOcc[i] / read));
      // hijau → kuning → merah (warna status THEMIS)
      const [r, g, b] = f < 0.5 ? lerp3([25, 210, 124], [255, 176, 32], f * 2) : lerp3([255, 176, 32], [255, 59, 48], (f - 0.5) * 2);
      data[k] = r;
      data[k + 1] = g;
      data[k + 2] = b;
      data[k + 3] = 60 + Math.round(f * 150);
    }
    tex.needsUpdate = true;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} layers={HELPER_LAYER} visible={showHeat} renderOrder={2}>
      <planeGeometry args={[GX * 0.25, GZ * 0.25]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function hash01(n: number) {
  const s = Math.sin(n * 91.3 + 7.1) * 43758.5453;
  return s - Math.floor(s);
}

function lerp3(a: number[], b: number[], t: number) {
  return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
}

/* ------------------------------------------------------------------ */
/* Arah kamera utama: terbang ke zona kamera aktif                     */
/* ------------------------------------------------------------------ */

function ViewDirector() {
  const activeCam = useCabinLab((s) => s.activeCam);
  const { camera, controls } = useThree() as unknown as {
    camera: THREE.PerspectiveCamera;
    controls: { target: THREE.Vector3; update: () => void } | null;
  };
  const anim = useRef<{ from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (!controls) return;
    if (first.current) {
      first.current = false;
      return;
    }
    const cx = CAMERAS[activeCam].position[0];
    anim.current = {
      from: camera.position.clone(),
      to: new THREE.Vector3(cx - 2.2, 5.2, 6.4),
      tFrom: controls.target.clone(),
      tTo: new THREE.Vector3(cx, 0.6, 0),
      t: 0,
    };
  }, [activeCam, camera, controls]);

  useFrame((_, dt) => {
    const a = anim.current;
    if (!a || !controls) return;
    a.t = Math.min(1, a.t + dt / 0.9);
    const k = 1 - Math.pow(1 - a.t, 3);
    camera.position.lerpVectors(a.from, a.to, k);
    controls.target.lerpVectors(a.tFrom, a.tTo, k);
    controls.update();
    if (a.t >= 1) anim.current = null;
  });
  return null;
}
