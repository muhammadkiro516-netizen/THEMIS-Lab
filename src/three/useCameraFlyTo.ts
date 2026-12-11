import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Mesin animasi kamera yang dapat dipakai ulang (diekstrak dari IntroCamera).
 * `fly(keys)` menjalankan rangkaian keyframe posisi + target dengan easing,
 * menonaktifkan OrbitControls selama berjalan, lalu menyerahkan kembali.
 * Tanpa alokasi per frame.
 */

export interface CamKey {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  /** Durasi segmen menuju key ini (detik). Key pertama boleh 0. */
  dur: number;
}

interface ControlsLike {
  target: THREE.Vector3;
  enabled: boolean;
  update: () => void;
}

interface Run {
  keys: CamKey[];
  total: number;
  start: number | null;
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function useCameraFlyTo() {
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const camera = useThree((s) => s.camera);
  const runRef = useRef<Run | null>(null);
  const pos = useRef(new THREE.Vector3());
  const tgt = useRef(new THREE.Vector3());

  useFrame((state) => {
    const run = runRef.current;
    if (!run || !controls) return;
    if (run.start == null) {
      run.start = state.clock.elapsedTime;
      controls.enabled = false;
    }
    const t = state.clock.elapsedTime - run.start;

    if (t >= run.total) {
      const last = run.keys[run.keys.length - 1];
      camera.position.copy(last.pos);
      controls.target.copy(last.target);
      controls.enabled = true;
      controls.update();
      runRef.current = null;
      return;
    }

    let acc = 0;
    for (let i = 1; i < run.keys.length; i++) {
      const seg = run.keys[i].dur;
      if (t < acc + seg || i === run.keys.length - 1) {
        const e = easeInOutCubic(seg > 0 ? Math.min(1, Math.max(0, (t - acc) / seg)) : 1);
        pos.current.copy(run.keys[i - 1].pos).lerp(run.keys[i].pos, e);
        tgt.current.copy(run.keys[i - 1].target).lerp(run.keys[i].target, e);
        camera.position.copy(pos.current);
        controls.target.copy(tgt.current);
        controls.update();
        break;
      }
      acc += seg;
    }
  });

  /** Terbang dari posisi kamera saat ini melewati `keys`. */
  const fly = (keys: CamKey[], fromCurrent = true) => {
    if (!controls) return false;
    // Gerak dikurangi → potong langsung ke posisi akhir.
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const last = keys[keys.length - 1];
      if (last) keys = [{ ...last, dur: 0.001 }];
      fromCurrent = false;
    }
    const seq = fromCurrent
      ? [{ pos: camera.position.clone(), target: controls.target.clone(), dur: 0 }, ...keys]
      : keys;
    runRef.current = { keys: seq, total: seq.reduce((s, k) => s + k.dur, 0), start: null };
    return true;
  };

  return { fly, ready: !!controls, isFlying: () => runRef.current != null };
}
