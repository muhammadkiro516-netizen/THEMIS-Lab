import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useStation, useThemisStore } from "@/store/useThemisStore";
import { BRAND, SCENE, tint } from "@/lib/theme";

const TRACK_LENGTH = 58;
/** Rel menerus ke kiri dan kanan supaya kereta benar-benar datang dari jauh. */
const RAIL_LENGTH = 190;
const SLEEPER_SPACING = 1.15;
const SLEEPER_COUNT = Math.floor(RAIL_LENGTH / SLEEPER_SPACING);

export function Platform() {
  const station = useStation();
  const peronView = useThemisStore((s) => s.cameraFocus.kind === "peron");

  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[220, 220]} />
        <meshStandardMaterial color={SCENE.ground} roughness={1} metalness={0} />
      </mesh>

      {/* track bed */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[RAIL_LENGTH, 0.08, 2.6]} />
        <meshStandardMaterial color={SCENE.trackBed} roughness={0.95} />
      </mesh>

      {/* rails */}
      {[-0.62, 0.62].map((z) => (
        <mesh key={z} position={[0, 0.1, z]}>
          <boxGeometry args={[RAIL_LENGTH, 0.06, 0.08]} />
          <meshStandardMaterial color={SCENE.rail} metalness={0.75} roughness={0.35} />
        </mesh>
      ))}

      {/* sleepers — instanced, satu draw call */}
      <Sleepers />

      {/* island platform behind the train */}
      <group position={[0, 0, -3.4]}>
        <mesh position={[0, 0.22, -1.6]}>
          <boxGeometry args={[TRACK_LENGTH, 0.44, 4.6]} />
          <meshStandardMaterial color={SCENE.platform} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.45, 0.55]}>
          <boxGeometry args={[TRACK_LENGTH, 0.02, 0.35]} />
          <meshStandardMaterial color={tint(BRAND.accent, 0.75)} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.32, 0.78]}>
          <boxGeometry args={[TRACK_LENGTH, 0.28, 0.22]} />
          <meshStandardMaterial color={SCENE.platformEdge} roughness={0.8} />
        </mesh>

        {/* pillars + lamp */}
        {[-22, -15, -8, 0, 8, 15, 22].map((x) => (
          <group key={x}>
            <mesh position={[x, 2.3, -2.6]}>
              <cylinderGeometry args={[0.1, 0.13, 3.7, 10]} />
              <meshStandardMaterial color={SCENE.pillar} metalness={0.3} roughness={0.5} />
            </mesh>
            <mesh position={[x, 3.62, -1.8]}>
              <boxGeometry args={[0.5, 0.08, 0.22]} />
              <meshStandardMaterial color={BRAND.white} emissive={BRAND.white} emissiveIntensity={0.6} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 4.15, -2.2]}>
          <boxGeometry args={[TRACK_LENGTH - 2, 0.16, 5.4]} />
          <meshStandardMaterial color={SCENE.roof} metalness={0.15} roughness={0.6} />
        </mesh>

        {/* station sign */}
        <group position={[0, 3.1, -0.6]}>
          <mesh>
            <boxGeometry args={[4.4, 0.95, 0.08]} />
            <meshStandardMaterial color={BRAND.primary} metalness={0.2} roughness={0.5} />
          </mesh>
{!peronView && <SignFace name={station.name} code={station.code} />}
        </group>
      </group>

      {/* peron depan beserta penumpangnya ada di PeronHidup.tsx */}

      {/* jalur sebelah, di belakang peron depan */}
      <mesh position={[0, 0.02, 9.9]}>
        <boxGeometry args={[RAIL_LENGTH, 0.06, 2.4]} />
        <meshStandardMaterial color={SCENE.trackBed} roughness={0.95} />
      </mesh>
      {[9.28, 10.52].map((z) => (
        <mesh key={z} position={[0, 0.08, z]}>
          <boxGeometry args={[RAIL_LENGTH, 0.06, 0.08]} />
          <meshStandardMaterial color={SCENE.rail} metalness={0.75} roughness={0.35} />
        </mesh>
      ))}

      <Skyline />
    </group>
  );
}

/** Papan nama stasiun: digambar ke tekstur supaya terbaca dari jarak mana pun. */
function SignFace({ name, code }: { name: string; code: string }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 220;
    const g = c.getContext("2d")!;
    g.fillStyle = BRAND.primary;
    g.fillRect(0, 0, 1024, 220);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${name.length > 14 ? 78 : 108}px 'Plus Jakarta Sans', Arial, sans-serif`;
    g.fillText(name, 512, 100, 960);
    g.font = "600 40px 'Plus Jakarta Sans', Arial, sans-serif";
    g.fillText(code, 512, 182);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [name, code]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={[0, 0, 0.045]}>
      <planeGeometry args={[4.4, 0.95]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

/** Siluet kota: satu draw call, tinggi beragam, makin jauh makin pucat. */
function Skyline() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const N = 64;
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const g = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1;
      const back = i % 2;
      const tall = 2.4 + h * 5 + back * 3.4;
      o.position.set(-95 + (i / N) * 190 + g * 3, tall / 2, -24 - back * 14 - g * 4);
      o.scale.set(2.6 + g * 3.6, tall, 3);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(tint(BRAND.primary, back ? 0.12 : 0.17 + h * 0.05)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={1} />
    </instancedMesh>
  );
}

function Sleepers() {
  const ref = useRef<THREE.InstancedMesh>(null);

  const positions = useMemo(() => {
    const arr: THREE.Matrix4[] = [];
    for (let i = 0; i < SLEEPER_COUNT; i++) {
      const x = -RAIL_LENGTH / 2 + 0.6 + i * SLEEPER_SPACING;
      arr.push(new THREE.Matrix4().setPosition(x, 0.05, 0));
    }
    return arr;
  }, []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    positions.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, SLEEPER_COUNT]}>
      <boxGeometry args={[0.22, 0.05, 1.7]} />
      <meshStandardMaterial color={SCENE.sleeper} roughness={0.9} />
    </instancedMesh>
  );
}
