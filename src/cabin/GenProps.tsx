import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { genBus, WHEELCHAIR } from "@/cabin/generalization";
import { genPropsRef } from "@/cabin/shared";

const MAX_CASES = 120;

/** Koper di lantai + kursi roda untuk uji generalisasi. Tidak tampil di luar uji. */
export function GenProps() {
  const group = useRef<THREE.Group>(null);
  const cases = useRef<THREE.InstancedMesh>(null);
  const chair = useRef<THREE.Mesh>(null);
  const last = useRef<unknown>(null);
  useLayoutEffect(() => {
    genPropsRef.current = group.current;
    return () => {
      genPropsRef.current = null;
    };
  }, []);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const p = genBus.active ? genBus.placement : null;
    g.visible = !!p;
    if (!p || last.current === p) return;
    last.current = p;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const n = Math.min(MAX_CASES, p.suitcases.length);
    for (let i = 0; i < n; i++) {
      const s = p.suitcases[i];
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw);
      m.compose(new THREE.Vector3(s.x, 0.33, s.z), q, new THREE.Vector3(1, 1, 1));
      cases.current?.setMatrixAt(i, m);
    }
    if (cases.current) {
      cases.current.count = n;
      cases.current.instanceMatrix.needsUpdate = true;
    }
    if (chair.current) chair.current.visible = p.wheelchair;
  });
  return (
    <group ref={group} visible={false}>
      <instancedMesh ref={cases} args={[undefined, undefined, MAX_CASES]} frustumCulled={false}>
        <boxGeometry args={[0.42, 0.66, 0.26]} />
        <meshStandardMaterial color="#3a4250" roughness={0.6} />
      </instancedMesh>
      <mesh ref={chair} position={[WHEELCHAIR.x, WHEELCHAIR.h / 2, WHEELCHAIR.z]}>
        <boxGeometry args={[WHEELCHAIR.l, WHEELCHAIR.h, WHEELCHAIR.w]} />
        <meshStandardMaterial color="#2b3a55" roughness={0.5} />
      </mesh>
    </group>
  );
}
