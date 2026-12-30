import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import * as THREE from "three";
import { carX } from "@/three/models";
import { useCameraFlyTo, type CamKey } from "@/three/useCameraFlyTo";
import { useThemisStore, type CameraFocus } from "@/store/useThemisStore";
import { useViewPrefs } from "@/store/useViewPrefs";

/**
 * Sutradara kamera dashboard. Menerjemahkan `cameraFocus` di store menjadi
 * gerakan kamera yang bermakna:
 *   sweep   → menyapu gerbong 1 → 10 lalu ke tampilan penuh (intro & tur)
 *   car     → mendekat ke satu gerbong (klik gerbong)
 *   pair    → membingkai gerbong sumber → tujuan rekomendasi
 *   default → tampilan penuh kereta (tombol reset)
 * Menunggu model selesai dimuat agar animasi tidak terbuang di balik overlay.
 */

let sweepPlayed = false;

interface Props {
  cam: [number, number, number];
  target: [number, number, number];
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function CameraDirector({ cam, target }: Props) {
  const focus = useThemisStore((s) => s.cameraFocus);
  const { fly, ready } = useCameraFlyTo();
  const pending = useRef<CameraFocus | null>(null);
  const mountedAt = useRef<number | null>(null);

  useEffect(() => {
    // Saat kembali ke dashboard, jangan ulang intro sapuan.
    // Mode uji: kamera bawaan tetap (tanpa sapuan / zoom ke gerbong).
    if (useViewPrefs.getState().testMode && focus.kind !== "pair") {
      pending.current = null;
      return;
    }
    pending.current = focus.kind === "sweep" && sweepPlayed ? { kind: "default" } : focus;
  }, [focus]);

  useFrame((state) => {
    if (!pending.current || !ready) return;
    if (mountedAt.current == null) mountedAt.current = state.clock.elapsedTime;
    const loading = useProgress.getState().active;
    if (loading && state.clock.elapsedTime - mountedAt.current < 9) return;

    const f = pending.current;
    if (fly(keysFor(f, cam, target))) {
      pending.current = null;
      if (f.kind === "sweep") sweepPlayed = true;
    }
  });

  return null;
}

function keysFor(f: CameraFocus, cam: Props["cam"], target: Props["target"]): CamKey[] {
  const def: CamKey = { pos: v(...cam), target: v(...target), dur: 1.6 };
  switch (f.kind) {
    case "sweep": {
      const a = carX(1);
      const b = carX(10);
      return [
        { pos: v(a, 4.2, 16), target: v(a, 1, 0), dur: 1.2 },
        { pos: v(b, 4.2, 16), target: v(b, 1, 0), dur: 2.8 },
        { ...def, dur: 2 },
      ];
    }
    case "shot": {
      // Layar tegak: mundur sedikit supaya adegan yang sama tetap muat.
      const k = cam[2] > 40 ? 1.45 : 1;
      const t = v(...f.target);
      return [{ pos: v(...f.pos).sub(t).multiplyScalar(k).add(t), target: t, dur: f.dur ?? 1.5 }];
    }
    case "car": {
      const x = carX(f.carId);
      return [{ pos: v(x + 4.5, 6.5, 15), target: v(x, 1.3, 0), dur: 1.3 }];
    }
    case "pair": {
      const x1 = carX(f.from);
      const x2 = carX(f.to);
      const mid = (x1 + x2) / 2;
      const span = Math.abs(x2 - x1) + 6;
      const dist = Math.max(12, span * 0.95);
      return [{ pos: v(mid + span * 0.2, 3.4 + dist * 0.27, dist * 0.98), target: v(mid, 1.1, 1), dur: 1.6 }];
    }
    case "peron": {
      // Setinggi mata orang di peron (±1,6 m): 3–4 papan + kereta yang masuk.
      const a = carX(3);
      return [{ pos: v(a - 4.2, 1.25, -5.6), target: v(carX(5) + 1.5, 1.2, -2.6), dur: 1.8 }];
    }
    default:
      return [def];
  }
}
