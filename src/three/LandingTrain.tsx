import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, Line, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { buildTrainTemplate } from "@/three/trainTemplate";
import { MODEL_SCALE, MODEL_URLS } from "@/three/models";
import { GLOW_TEXTURE, SHADOW_TEXTURE } from "@/three/shadowTexture";
import { DENSITY_COLOR, DENSITY_LABEL } from "@/lib/format";
import { BRAND, SCENE } from "@/lib/theme";
import type { DensityIndicator } from "@/types";
import type { StoryPhase } from "@/three/story";
import { useIsSmall } from "@/lib/useIsSmall";

/**
 * Hero 3D landing = cerita singkat yang berulang (±9 detik):
 *   0 "detect"   : Gerbong 3 padat (merah) terdeteksi
 *   1 "suggest"  : THEMIS menyarankan pindah → busur ke Gerbong 7 (lega)
 *   2 "balanced" : Okupansi kedua gerbong jadi lebih merata
 * Fase dikirim ke luar lewat `onPhase` agar caption HTML di hero sinkron.
 */


const STRIDE = 5.7;

interface StoryCar {
  id: number;
  url: string;
  x: number;
  occ: [number, number, number];
}

const CARS: StoryCar[] = [
  { id: 3, url: MODEL_URLS.HIGH, x: -STRIDE, occ: [0.84, 0.84, 0.6] },
  { id: 5, url: MODEL_URLS.MEDIUM, x: 0, occ: [0.55, 0.55, 0.55] },
  { id: 7, url: MODEL_URLS.LOW, x: STRIDE, occ: [0.29, 0.29, 0.52] },
];

const levelOf = (o: number): DensityIndicator => (o > 0.7 ? "RED" : o >= 0.4 ? "YELLOW" : "GREEN");

function ShowcaseCarriage({ car, phase }: { car: StoryCar; phase: StoryPhase }) {
  const { scene } = useGLTF(car.url);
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

  const focus = (phase === 0 && car.id === 3) || (phase === 1 && car.id !== 5) || (phase === 2 && car.id !== 5);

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

      <Html position={[0, 1.6, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div
          className="whitespace-nowrap rounded-xl border bg-white/95 px-2.5 py-1 text-center shadow-card transition-all duration-500"
          style={{ opacity: focus ? 1 : 0.55, borderColor: DENSITY_COLOR[level] }}
        >
          <div className="font-mono text-label text-faint">Gerbong {car.id}</div>
          <div className="text-label font-semibold" style={{ color: DENSITY_COLOR[level] }}>
            {DENSITY_LABEL[level]} · {Math.round(occ * 100)}%
          </div>
        </div>
      </Html>
    </group>
  );
}

/** Busur "pindah penumpang" — titik bergerak merah → hijau di atas atap. */
function StoryArc({ visible }: { visible: boolean }) {
  const from = CARS[0].x;
  const to = CARS[2].x;
  const curve = useMemo(
    () =>
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(from, 1.15, 0),
        new THREE.Vector3((from + to) / 2, 3.6, 0),
        new THREE.Vector3(to, 1.15, 0),
      ),
    [from, to],
  );
  const points = useMemo(() => curve.getPoints(40).map((p) => [p.x, p.y, p.z] as [number, number, number]), [curve]);
  const dots = useRef<Array<THREE.Mesh | null>>([]);
  const group = useRef<THREE.Group>(null);
  const red = useMemo(() => new THREE.Color(DENSITY_COLOR.RED), []);
  const green = useMemo(() => new THREE.Color(DENSITY_COLOR.GREEN), []);

  useFrame((state) => {
    if (group.current) {
      const s = THREE.MathUtils.lerp(group.current.scale.x, visible ? 1 : 0.001, 0.12);
      group.current.scale.setScalar(s);
    }
    const t = state.clock.elapsedTime;
    dots.current.forEach((m, i) => {
      if (!m) return;
      const ph = (t / 1.5 + i / 7) % 1;
      m.position.copy(curve.getPointAt(ph));
      (m.material as THREE.MeshBasicMaterial).color.copy(red).lerp(green, ph);
    });
  });

  return (
    <group ref={group} scale={0.001}>
      <Line points={points} color={BRAND.accent} lineWidth={2.4} dashed dashSize={0.24} gapSize={0.16} />
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} ref={(el) => void (dots.current[i] = el)} scale={0.09}>
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function LandingTrain({ phase }: { phase: StoryPhase }) {
  const small = useIsSmall();
  return (
    <Canvas
      dpr={[1, 1.6]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: small ? [1.5, 9, 25] : [2, 5.6, 13.5], fov: 40 }}
      style={{ background: "transparent" }}
    >
      <ambientLight intensity={0.85} />
      <hemisphereLight args={[BRAND.white, SCENE.hemiGround, 0.7]} />
      <directionalLight position={[10, 14, 8]} intensity={1.15} />
      <directionalLight position={[-9, 7, -8]} intensity={0.35} color={SCENE.fill} />

      <Suspense fallback={null}>
        {CARS.map((c) => (
          <ShowcaseCarriage key={c.id} car={c} phase={phase} />
        ))}
        <StoryArc visible={phase === 1} />
      </Suspense>

      {/* Zoom dimatikan agar scroll halaman tidak "tertangkap" kanvas. */}
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.8}
        maxPolarAngle={1.3}
        minAzimuthAngle={-0.6}
        maxAzimuthAngle={0.6}
        target={[0, 0.8, 0]}
      />
    </Canvas>
  );
}
