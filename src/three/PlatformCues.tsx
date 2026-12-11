import { approvalState, approvedBest } from "@/engine/approval";
import { DASH_TRAIN, useOps } from "@/store/useOps";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { carX } from "@/three/models";
import { useJourney, useSnapshotCues } from "@/store/useJourney";
import { useViewPrefs } from "@/store/useViewPrefs";
import { WOMEN_CARS, TOTAL_CARS } from "@/lib/constants";
import { CUE } from "@/lib/theme";
import { LOCKED_NOTE, type CarCue } from "@/engine/platformCue";
import { stationAt } from "@/engine/stations";

/**
 * Isyarat Peron di 3D:
 *  1. Papan per posisi gerbong di peron (canvas texture, digambar ulang HANYA
 *     saat cue berubah).
 *  2. Bar LED tiga segmen di atas setiap pintu (satu InstancedMesh = satu draw call).
 * Data dari SNAPSHOT ukur mesin fase, bukan angka yang bergoyang tiap tick.
 */

const PLATFORM_Z = -2.98; // tepi peron (menghadap rel)
const BOARD_Y = 1.55;
const BOARD_W = 1.5;
const BOARD_H = 0.6;

const DOOR_OFFSETS = [-1.78, 0, 1.78];
const LED_Y = 0.97;
const LED_SIDE_Z = [-0.41, 0.41];
const SEG_W = 0.075;
const SEG_GAP = 0.02;

const reducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function levelColor(level: number | null): string {
  if (level == null) return CUE.uncertain;
  return level === 1 ? CUE.lega : level === 2 ? CUE.sedang : CUE.padat;
}

/* ------------------------------------------------------------------ */
/* Papan per gerbong                                                   */
/* ------------------------------------------------------------------ */

function drawBoard(ctx: CanvasRenderingContext2D, cue: CarCue | undefined, carId: number, best: boolean, disabled: boolean) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = CUE.pidBg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = best ? "#ffffff" : "#1E2742";
  ctx.fillRect(0, 0, W, 6);

  // nomor gerbong besar
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  ctx.font = "700 150px 'Barlow Semi Condensed', 'Barlow', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(carId), 105, 175);
  ctx.font = "600 26px 'Barlow', sans-serif";
  ctx.fillStyle = WOMEN_CARS.has(carId) ? "#C9B8FF" : "rgba(255,255,255,0.55)";
  ctx.fillText(WOMEN_CARS.has(carId) ? "WANITA" : "GERBONG", 105, 218);

  if (disabled) {
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "600 30px 'Barlow', sans-serif";
    ctx.fillText("Info gerbong", 220, 110);
    ctx.fillText("dinonaktifkan", 220, 148);
    ctx.fillText("sementara", 220, 186);
    return;
  }

  const level = cue?.level ?? null;
  const col = levelColor(level);
  // tiga segmen vertikal (bawah → atas)
  for (let i = 0; i < 3; i++) {
    const y = 160 - i * 46;
    const on = level != null && i < level;
    ctx.fillStyle = on ? col : CUE.off;
    ctx.fillRect(220, y, 92, 32);
    if (level == null) {
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = CUE.uncertain;
      ctx.lineWidth = 3;
      ctx.strokeRect(221.5, y + 1.5, 89, 29);
      ctx.setLineDash([]);
    }
  }
  // ikon orang
  const icons = level ?? 0;
  ctx.fillStyle = col;
  if (level == null) {
    ctx.font = "700 60px 'Barlow', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("?", 340, 120);
  }
  for (let i = 0; i < icons; i++) {
    const x = 346 + i * 40;
    ctx.beginPath();
    ctx.arc(x, 82, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x - 16, 98, 32, 40, [12, 12, 2, 2]);
    ctx.fill();
  }
  // tulisan status + persen
  ctx.textAlign = "left";
  ctx.font = "700 44px 'Barlow', sans-serif";
  ctx.fillStyle = col;
  ctx.fillText(cue?.label ?? "TIDAK PASTI", 334, 186);
  if (cue?.locked) {
    ctx.font = "700 28px 'Barlow', sans-serif";
    ctx.fillStyle = CUE.uncertain;
    ctx.fillText("TIDAK DISARANKAN", 334, 220);
    ctx.font = "500 20px 'Barlow', sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText(LOCKED_NOTE, 220, 246);
  } else {
    ctx.font = "600 30px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    const pct = cue?.percent == null ? "—" : `${cue.percent}%`;
    ctx.fillText(pct + (cue?.stale ? " · perkiraan" : ""), 334, 226);
  }
  if (best) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(W - 200, 14, 186, 34);
    ctx.fillStyle = CUE.pidBg;
    ctx.font = "700 22px 'Barlow', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PALING LEGA", W - 107, 39);
  }
}

function Board({ carId, cue, best, disabled }: { carId: number; cue: CarCue | undefined; best: boolean; disabled: boolean }) {
  const { tex, ctx } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 256;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { tex: t, ctx: c.getContext("2d")! };
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  // gambar ulang HANYA bila isi papan berubah
  const key = `${cue?.level}|${cue?.percent}|${cue?.stale}|${cue?.locked}|${best}|${disabled}`;
  useEffect(() => {
    const draw = () => {
      drawBoard(ctx, cue, carId, best, disabled);
      tex.needsUpdate = true;
    };
    draw();
    // font web mungkin belum siap saat gambar pertama
    if (typeof document !== "undefined" && document.fonts?.status !== "loaded") {
      document.fonts.ready.then(draw).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ctx, tex, carId]);

  const x = carX(carId);
  return (
    // Dimiringkan ±34° ke arah kedatangan: terbaca dari peron tanpa harus berdiri tepat di depannya.
    <group position={[x, 0, PLATFORM_Z]} rotation={[0, 0.6, 0]}>
      {/* tiang */}
      <mesh position={[0, (0.44 + BOARD_Y) / 2, -0.05]}>
        <cylinderGeometry args={[0.03, 0.03, BOARD_Y - 0.44, 8]} />
        <meshStandardMaterial color="#5B6178" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, BOARD_Y, -0.03]}>
        <boxGeometry args={[BOARD_W + 0.06, BOARD_H + 0.06, 0.05]} />
        <meshStandardMaterial color="#1A2033" roughness={0.6} />
      </mesh>
      {/* dua muka: terbaca dari peron (penumpang menunggu) dan dari sisi rel */}
      <mesh position={[0, BOARD_Y, 0.001]}>
        <planeGeometry args={[BOARD_W, BOARD_H]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, BOARD_Y, -0.061]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[BOARD_W, BOARD_H]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Bar LED pintu                                                       */
/* ------------------------------------------------------------------ */

const LED_COUNT = TOTAL_CARS * DOOR_OFFSETS.length * LED_SIDE_Z.length * 3;

function DoorLeds({ cues, frozen }: { cues: CarCue[]; frozen: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const col = useMemo(() => new THREE.Color(), []);
  const off = useMemo(() => new THREE.Color(CUE.off), []);
  // Hanya "tidak pasti" karena kamera (keyakinan rendah) yang berdenyut; gerbong terkunci tetap abu-abu diam.
  const hasUnsure = cues.some((c) => c.level == null && !c.locked);
  const grey = useMemo(() => new THREE.Color(CUE.uncertain), []);
  const reduced = useMemo(reducedMotion, []);

  // matriks statis — dihitung sekali
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const p = new THREE.Vector3();
    let i = 0;
    for (let car = 1; car <= TOTAL_CARS; car++) {
      for (const dx of DOOR_OFFSETS) {
        for (const z of LED_SIDE_Z) {
          for (let k = 0; k < 3; k++) {
            p.set(carX(car) + dx + (k - 1) * (SEG_W + SEG_GAP), LED_Y, z);
            m.compose(p, q, s);
            mesh.setMatrixAt(i++, m);
          }
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  const paint = (pulse: number) => {
    const mesh = ref.current;
    if (!mesh) return;
    let i = 0;
    for (let car = 1; car <= TOTAL_CARS; car++) {
      const cue = cues[car - 1];
      const level = cue?.level ?? null;
      const lit = new THREE.Color(levelColor(level));
      for (let d = 0; d < DOOR_OFFSETS.length * LED_SIDE_Z.length; d++) {
        for (let k = 0; k < 3; k++) {
          if (cue?.locked) col.copy(grey);
          else if (level == null) col.setRGB(0.85, 0.87, 0.92).multiplyScalar(0.25 + 0.45 * pulse);
          else if (k < level) col.copy(lit);
          else col.copy(off);
          mesh.setColorAt(i++, col);
        }
      }
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  // warna diperbarui hanya saat cue berubah
  const key = cues.map((c) => (c.locked ? "k" : c.level ?? "x")).join("");
  useLayoutEffect(() => paint(0.6), [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // denyut 1 Hz untuk "tidak pasti" — mati saat DWELL (dibekukan) & reduced-motion
  useFrame((state) => {
    if (!hasUnsure || frozen || reduced) return;
    paint(0.5 + 0.5 * Math.sin(state.clock.elapsedTime * Math.PI * 2));
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, LED_COUNT]} frustumCulled={false}>
      <boxGeometry args={[SEG_W, 0.035, 0.02]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

export function PlatformCues() {
  const on = useViewPrefs((s) => s.cues && !s.testMode);
  const cues = useSnapshotCues();
  const phase = useJourney((s) => s.j.phase);
  const toIndex = useJourney((s) => s.j.toIndex);
  const disabled = useJourney((s) => !!s.cueDisabled[stationAt(s.j.toIndex).id]);
  // DWELL: nilai dibekukan (snapshot memang tidak berubah), LED tidak berkedip.
  const frozen = phase === "DWELL";
  const rec = useOps((s) => s.approvals[DASH_TRAIN]);
  // Sorotan "paling lega" di papan 3D hanya setelah disetujui petugas peron.
  const best = approvedBest(cues, approvalState(rec, toIndex, phase));
  if (!on || cues.length === 0) return null;
  return (
    <group>
      {cues.map((c) => (
        <Board key={c.carId} carId={c.carId} cue={c} best={best === c.carId} disabled={disabled} />
      ))}
      <DoorLeds cues={cues} frozen={frozen} />
    </group>
  );
}
