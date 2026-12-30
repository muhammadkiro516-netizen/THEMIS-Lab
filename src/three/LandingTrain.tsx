import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildTrainTemplate } from "@/three/trainTemplate";
import { MODEL_SCALE, MODEL_URLS, useModel } from "@/three/models";
import { GLOW_TEXTURE, SHADOW_TEXTURE } from "@/three/shadowTexture";
import { DENSITY_COLOR, DENSITY_TEXT } from "@/lib/format";
import { tt, useLang } from "@/lib/lang";
import { BRAND, SCENE } from "@/lib/theme";
import type { DensityIndicator } from "@/types";
import type { StoryPhase } from "@/three/story";
import { useIsSmall } from "@/lib/useIsSmall";

/**
 * Hero 3D: isi kereta menjadi rata (sekitar 10 detik, berulang).
 *   0 satu gerbong sesak, sebelahnya lega; orang di peron ikut menumpuk di depannya
 *   1 THEMIS membagi: orang di peron menyebar
 *   2 isi semua gerbong mirip
 * Jumlah orangnya tetap (321 = 321).
 */
const STRIDE = 5.25;

interface StoryCar {
  id: number;
  url: string;
  x: number;
  occ: [number, number, number];
}

const CARS: StoryCar[] = [
  { id: 2, url: MODEL_URLS.MEDIUM, x: -2 * STRIDE, occ: [0.62, 0.62, 0.65] },
  { id: 3, url: MODEL_URLS.HIGH, x: -STRIDE, occ: [0.96, 0.88, 0.69] },
  { id: 4, url: MODEL_URLS.LOW, x: 0, occ: [0.38, 0.44, 0.6] },
  { id: 5, url: MODEL_URLS.MEDIUM, x: STRIDE, occ: [0.7, 0.7, 0.67] },
  { id: 6, url: MODEL_URLS.MEDIUM, x: 2 * STRIDE, occ: [0.55, 0.57, 0.6] },
];
const TAG = () => ({ RED: tt("Sesak", "Packed"), YELLOW: tt("Sedang", "Half full"), GREEN: tt("Lega", "Roomy") });

const levelOf = (o: number): DensityIndicator => (o > 0.7 ? "RED" : o >= 0.4 ? "YELLOW" : "GREEN");

/** Label gerbong = DOM biasa di atas kanvas (bukan drei Html: tidak ada root
 *  React terpisah yang dilepas saat pindah halaman). Posisinya diatur useFrame. */
const labelRefs: (HTMLDivElement | null)[] = CARS.map(() => null);

function ShowcaseCarriage({ car, phase, index }: { car: StoryCar; phase: StoryPhase; index: number }) {
  const { scene } = useModel(car.url);
  const anchor = useRef<THREE.Group>(null);
  const proj = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    const el = labelRefs[index];
    const a = anchor.current;
    if (!el || !a) return;
    a.getWorldPosition(proj).project(state.camera);
    const { width, height } = state.size;
    el.style.visibility = proj.z < 1 ? "visible" : "hidden";
    el.style.transform = `translate(-50%, -50%) translate(${((proj.x + 1) / 2) * width}px, ${((1 - proj.y) / 2) * height}px)`;
  });
  const template = useMemo(() => buildTrainTemplate(scene, car.url), [scene, car.url]);
  const occ = car.occ[phase];
  const level = levelOf(occ);
  const target = useMemo(() => new THREE.Color(DENSITY_COLOR[level]), [level]);

  const skinMat = useMemo(() => {
    const src = template.skinMaterial;
    if (!src) return null;
    const m = src.clone() as THREE.MeshStandardMaterial;
    m.emissiveIntensity = 0.24;
    return m;
  }, [template]);
  useEffect(() => () => skinMat?.dispose(), [skinMat]);

  const glowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: GLOW_TEXTURE,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => glowMat.dispose(), [glowMat]);

  // Warna status berubah halus antar fase (padat → sedang).
  const ready = useRef(false);
  useFrame(() => {
    if (!ready.current) {
      glowMat.color.copy(target);
      skinMat?.emissive.copy(target);
      ready.current = true;
    }
    glowMat.color.lerp(target, 0.06);
    skinMat?.emissive.lerp(target, 0.06);
  });


  return (
    <group position={[car.x, 0, 0]}>
      <group
        scale={MODEL_SCALE}
        position={[-template.center.x * MODEL_SCALE, -template.groundY * MODEL_SCALE, -template.center.z * MODEL_SCALE]}
      >
        {template.parts.map((part, i) => (
          <mesh key={i} geometry={part.geometry} material={part.isSkin && skinMat ? skinMat : part.material} />
        ))}
        {template.doors.map((d, i) => (
          <mesh key={`door-${i}`} geometry={d.geometry} material={d.material} position={d.position} quaternion={d.quaternion} />
        ))}
      </group>

      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6.0, 1.9]} />
        <meshBasicMaterial map={SHADOW_TEXTURE} transparent opacity={0.45} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6.2, 2.6]} />
        <primitive object={glowMat} attach="material" />
      </mesh>

      <group ref={anchor} position={[0, 1.6, 0]} />
    </group>
  );
}

/** Orang di peron: awalnya menumpuk di depan gerbong 3, lalu menyebar. */
const PEOPLE = Array.from({ length: 26 }, (_, i) => {
  const r = (k: number) => Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1;
  const goal = [0, -5.25, 0, 5.25, 0, -10.5, 0, 5.25][i % 8];
  return { from: -5.25 + (((i * 0.618) % 1) - 0.5) * 4.4, to: goal + (((i * 0.382 + 0.3) % 1) - 0.5) * 4, z: 1.85 + r(3) * 1.5, turn: (r(5) - 0.5) * 1.4, wait: r(4) * 0.9, moves: Math.abs(goal + 5.25) > 1, tone: i };
});
const CLOTH = ["#5b62a8", "#7a86c9", "#4b5583", "#8c93b5", "#2d2a70"].map((c) => new THREE.Color(c));
/** Sosok sederhana: badan, dua lengan, dua kaki. Satu geometri untuk semua orang. */
const PERSON = (() => {
  const cap = (r: number, l: number, x: number, y: number, z = 0, tilt = 0) => new THREE.CapsuleGeometry(r, l, 4, 10).rotateZ(tilt).translate(x, y, z);
  const torso = new THREE.CapsuleGeometry(0.085, 0.13, 6, 14).scale(1.25, 1, 0.8).translate(0, 0.41, 0);
  return mergeGeometries([torso, cap(0.04, 0.22, -0.055, 0.15), cap(0.04, 0.22, 0.055, 0.15), cap(0.03, 0.17, -0.135, 0.4, 0, -0.12), cap(0.03, 0.17, 0.135, 0.4, 0, 0.12)]);
})();
const WALK = new THREE.Color(BRAND.accent);
const obj = new THREE.Object3D();
const SIZE = 1.25;

function Peron({ phase }: { phase: StoryPhase }) {
  const body = useRef<THREE.InstancedMesh>(null);
  const head = useRef<THREE.InstancedMesh>(null);
  const k = useRef(PEOPLE.map(() => 0));
  const since = useRef(0);
  const last = useRef<StoryPhase>(phase);
  useFrame((state, dt) => {
    const b = body.current, h = head.current;
    if (!b || !h) return;
    if (last.current !== phase) { last.current = phase; since.current = 0; }
    since.current += Math.min(dt, 0.4);
    PEOPLE.forEach((p, i) => {
      // Kembali ke awal terjadi saat gambar sedang redup, jadi tidak ada orang yang berlari mundur.
      if (phase === 0) { if (since.current > 0.28) k.current[i] = 0; }
      else if (phase === 2 || since.current > p.wait) k.current[i] = Math.min(1, k.current[i] + Math.min(dt, 0.4) / 2.3);
      const q = k.current[i], e = q * q * (3 - 2 * q), going = p.moves && q > 0 && q < 1;
      const x = THREE.MathUtils.lerp(p.from, p.to, e), t = state.clock.elapsedTime * 9 + i, bob = going ? Math.abs(Math.sin(t)) * 0.03 : 0;
      obj.rotation.set(0, going ? (p.to > p.from ? Math.PI / 2 : -Math.PI / 2) : p.turn, going ? Math.sin(t) * 0.05 : 0);
      obj.scale.setScalar(SIZE);
      obj.position.set(x, 0.25 + bob, p.z);
      obj.updateMatrix();
      b.setMatrixAt(i, obj.matrix);
      obj.position.y = 0.25 + 0.64 * SIZE + bob;
      obj.updateMatrix();
      h.setMatrixAt(i, obj.matrix);
      b.setColorAt(i, p.moves && phase > 0 && q > 0 ? WALK : CLOTH[p.tone % CLOTH.length]);
    });
    b.instanceMatrix.needsUpdate = h.instanceMatrix.needsUpdate = true;
    if (b.instanceColor) b.instanceColor.needsUpdate = true;
  });
  return (
    <group>
      <mesh position={[0, 0, 7.05]}><boxGeometry args={[80, 0.5, 12]} /><meshStandardMaterial color={SCENE.platform} roughness={0.95} /></mesh>
      <mesh position={[0, 0.256, 1.42]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[80, 0.17]} /><meshBasicMaterial color="#ffd400" toneMapped={false} /></mesh>
      <instancedMesh ref={body} args={[undefined, undefined, PEOPLE.length]} frustumCulled={false}><primitive object={PERSON} attach="geometry" /><meshStandardMaterial roughness={0.7} /></instancedMesh>
      <instancedMesh ref={head} args={[undefined, undefined, PEOPLE.length]} frustumCulled={false}><sphereGeometry args={[0.075, 16, 14]} /><meshStandardMaterial color="#b98a63" roughness={0.7} /></instancedMesh>
    </group>
  );
}

export function LandingTrain({ phase, still = false }: { phase: StoryPhase; still?: boolean }) {
  useLang();
  const small = useIsSmall();
  const cars = small ? CARS.slice(0, 4) : CARS;
  const [dim, setDim] = useState(false);
  useEffect(() => {
    if (phase !== 0) return;
    setDim(true);
    const id = window.setTimeout(() => setDim(false), 380);
    return () => window.clearTimeout(id);
  }, [phase]);
  return (
    <div className="relative h-full w-full transition-opacity duration-300" style={{ opacity: dim ? 0 : 1 }}>
      <Canvas
        dpr={[1, small ? 1.4 : 1.6]}
        frameloop={still ? "demand" : "always"}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ position: small ? [-2.6, 4.6, 22] : [0.6, 3.6, 16.4], fov: 18 }}
        style={{ background: "transparent" }}
      >
        <ambientLight intensity={0.85} />
        <hemisphereLight args={[BRAND.white, SCENE.hemiGround, 0.7]} />
        <directionalLight position={[10, 14, 8]} intensity={1.15} />
        <directionalLight position={[-9, 7, -8]} intensity={0.35} color={SCENE.fill} />
        <Suspense fallback={null}>
          {cars.map((c) => (
            <ShowcaseCarriage key={c.id} car={c} phase={phase} index={CARS.indexOf(c)} />
          ))}
          <Peron phase={phase} />
        </Suspense>
        {/* Zoom dimatikan agar gulir halaman tidak tertangkap kanvas. */}
        <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={0.8} maxPolarAngle={1.35} minAzimuthAngle={-0.6} maxAzimuthAngle={0.6} target={small ? [-2.6, 0.9, 0] : [-0.9, 0.72, 0]} />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
        {cars.map((car) => {
          const occ = car.occ[phase];
          const level = levelOf(occ);
          return (
            <div
              key={car.id}
              ref={(el) => {
                labelRefs[CARS.indexOf(car)] = el;
              }}
              className="absolute left-0 top-0 whitespace-nowrap rounded-xl bg-white px-3 py-1.5 text-center shadow-card"
              style={{ visibility: "hidden" }}
            >
              <span className="tnum block text-[19px] font-extrabold leading-tight sm:text-[24px]" style={{ color: DENSITY_TEXT[level] }}>{Math.round(occ * 100)}%</span>
              <span className="block text-label font-bold text-muted">{TAG()[level]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
