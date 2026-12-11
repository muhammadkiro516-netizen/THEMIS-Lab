import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { Train } from "@/three/Train";
import { Platform } from "@/three/Platform";
import { RedistributionFlow } from "@/three/RedistributionFlow";
import { CameraDirector } from "@/three/CameraDirector";
import { PlatformCues } from "@/three/PlatformCues";
import { useThemisStore } from "@/store/useThemisStore";
import { useCabinLab } from "@/cabin/useCabinLab";
import { useIsSmall } from "@/lib/useIsSmall";
import { BRAND, SCENE } from "@/lib/theme";

const CAM_TARGET: [number, number, number] = [0, 1.05, 0];

export function Scene() {
  const selectCar = useThemisStore((s) => s.selectCar);
  const small = useIsSmall();
  // Saat Lab Kamera terbuka, kanvas dasbor dijeda (tidak dilepas): GPU fokus ke
  // kabin, dan saat kembali model tidak perlu dimuat ulang.
  const labOpen = useCabinLab((s) => s.open);
  // Sudut samping-atas: seluruh 10 gerbong terlihat sejajar, mudah dibaca
  // sebagai "deret gerbong" (bukan diorama yang berputar).
  const camPos: [number, number, number] = small ? [10, 20, 46] : [8, 14, 36];

  return (
    <Canvas
      dpr={[1, 1.6]}
      frameloop={labOpen ? "never" : "always"}
      gl={{ antialias: !small, powerPreference: "high-performance" }}
      onPointerMissed={() => selectCar(null)}
      onCreated={(st) => {
        if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__scene = st.scene;
      }}
      style={{ background: "transparent" }}
    >
      <color attach="background" args={[SCENE.sky]} />
      <fog attach="fog" args={[SCENE.sky, 78, 200]} />

      <PerspectiveCamera makeDefault position={camPos} fov={small ? 46 : 40} />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.06}
        target={CAM_TARGET}
        minDistance={8}
        maxDistance={80}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI / 2 - 0.02}
        enablePan={false}
      />

      <CameraDirector cam={camPos} target={CAM_TARGET} />

      <Suspense fallback={null}>
        <ambientLight intensity={0.8} color={BRAND.white} />
        <hemisphereLight args={[BRAND.white, SCENE.hemiGround, 0.6]} />
        <directionalLight position={[30, 34, 16]} intensity={1.05} color={BRAND.white} />
        <directionalLight position={[-26, 14, -20]} intensity={0.35} color={SCENE.fill} />
        <Platform />
        <Train />
        <RedistributionFlow />
        <PlatformCues />
      </Suspense>
    </Canvas>
  );
}
