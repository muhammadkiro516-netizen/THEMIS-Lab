import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { NeutralToneMapping } from "three";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { Train } from "@/three/Train";
import { PeronHidup } from "@/three/peron/PeronHidup";
import { Platform } from "@/three/Platform";
import { RedistributionFlow } from "@/three/RedistributionFlow";
import { CameraDirector } from "@/three/CameraDirector";
import { PlatformCues } from "@/three/PlatformCues";
import { useThemisStore } from "@/store/useThemisStore";
import { useCabinLab } from "@/cabin/useCabinLab";
import { useIsSmall } from "@/lib/useIsSmall";
import { BRAND, SCENE } from "@/lib/theme";

const CAM_TARGET: [number, number, number] = [1.5, 0.7, 1.2];

export function Scene() {
  const selectCar = useThemisStore((s) => s.selectCar);
  const small = useIsSmall();
  // Saat Lab Kamera terbuka, kanvas dasbor dijeda (tidak dilepas): GPU fokus ke
  // kabin, dan saat kembali model tidak perlu dimuat ulang.
  const labOpen = useCabinLab((s) => s.open);
  // Sudut samping-atas: seluruh 10 gerbong terlihat sejajar, mudah dibaca
  // sebagai "deret gerbong" (bukan diorama yang berputar).
  const camPos: [number, number, number] = small ? [8, 17, 46] : [6, 10.5, 33];

  return (
    <Canvas
      dpr={[1, 1.6]}
      frameloop={labOpen ? "never" : "always"}
      gl={{ antialias: !small, powerPreference: "high-performance", toneMapping: NeutralToneMapping, toneMappingExposure: 1.02 }}
      onPointerMissed={() => selectCar(null)}
      onCreated={(st) => {
        if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__scene = st.scene;
      }}
      style={{ background: "transparent" }}
    >
      <color attach="background" args={[SCENE.sky]} />
      <fog attach="fog" args={[SCENE.sky, 46, 120]} />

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
        <ambientLight intensity={1.5} color={BRAND.white} />
        <hemisphereLight args={[BRAND.white, SCENE.hemiGround, 0.9]} />
        <directionalLight position={[30, 34, 22]} intensity={1.7} color="#fff4e2" />
        <directionalLight position={[-26, 14, -20]} intensity={0.35} color={SCENE.fill} />
        <Platform />
        <Train />
        <PeronHidup />
        <RedistributionFlow />
        <PlatformCues />
      </Suspense>
    </Canvas>
  );
}
