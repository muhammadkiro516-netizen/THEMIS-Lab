import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { CAR_STRIDE, carX } from "@/three/models";
import { SLOTS, type Figure } from "@/three/peron/sim";
import { CARS, peronClock, tickPeron, usePeron } from "@/three/peron/usePeron";
import { BRAND, SCENE, tint } from "@/lib/theme";
import { DENSITY_COLOR } from "@/lib/format";
import { tt, useLang } from "@/lib/lang";

/** Peron depan: tepi di dekat kereta, tangga dan panel lantai di dekat kamera. */
export const FRONT = { y: 0.36, near: 1.15, far: 7.5, left: -29.2, right: 39.4 };
const slotX = (s: number) => carX(1) + s * CAR_STRIDE;
const FAR_AWAY = -96;
const DOORS = [-1.95, -0.65, 0.65, 1.95];
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const clamp = (v: number) => Math.max(0, Math.min(1, v));

const SKIN = ["#8d6246", "#b98a63", "#d9ad84", "#6f4a35"];
const CLOTH = ["#5b62a8", "#7a86c9", "#8c93b5", "#4b5583", "#a7aed0", "#6d7596"].map((c) => new THREE.Color(c));
const GO = new THREE.Color("#12b76a");
const RUN = new THREE.Color("#ff5a36");
const tmp = new THREE.Object3D();
const flat = new THREE.Object3D();
flat.rotation.x = -Math.PI / 2;
const col = new THREE.Color();

export function PeronHidup() {
  const on = usePeron((s) => s.on);
  const act = usePeron((s) => s.act);
  const phase = usePeron((s) => s.phase);
  const out = usePeron((s) => s.out[s.act]);
  const body = useRef<THREE.InstancedMesh>(null);
  const head = useRef<THREE.InstancedMesh>(null);
  const shade = useRef<THREE.InstancedMesh>(null);
  const n = out.figures.length;

  useLayoutEffect(() => {
    const h = head.current;
    if (!h) return;
    for (let i = 0; i < n; i++) h.setColorAt(i, col.set(SKIN[(i * 7) % SKIN.length]));
    if (h.instanceColor) h.instanceColor.needsUpdate = true;
  }, [n]);

  useFrame((state, dt) => {
    tickPeron(Math.min(dt, 0.4));
    const { t, dur } = peronClock;
    const p = on ? clamp(t / Math.min(dur, 60)) : 0;
    const here = phase === "datang" || phase === "naik" || phase === "hasil" || phase === "banding";
    peronClock.trainX = !on || (here && phase !== "datang") ? 0 : phase === "datang" ? FAR_AWAY * (1 - p) ** 2.4 : FAR_AWAY;

    const b = body.current;
    const h = head.current;
    const sh = shade.current;
    if (!b || !h || !sh) return;
    const time = state.clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const f = out.figures[i];
      const c = place(f, i, on, phase, p, t, time);
      tmp.position.set(c.x, FRONT.y + 0.27 * c.s + c.bob, c.z);
      tmp.rotation.set(0, c.turn, 0);
      tmp.scale.setScalar(Math.max(0.0001, c.s));
      tmp.updateMatrix();
      b.setMatrixAt(i, tmp.matrix);
      tmp.position.y = FRONT.y + 0.62 * c.s + c.bob;
      tmp.updateMatrix();
      h.setMatrixAt(i, tmp.matrix);
      flat.position.set(c.x + 0.03, FRONT.y + 0.014, c.z - 0.03);
      flat.scale.setScalar(Math.max(0.0001, c.s));
      flat.updateMatrix();
      sh.setMatrixAt(i, flat.matrix);
      b.setColorAt(i, c.mark === "go" ? GO : c.mark === "run" ? RUN : CLOTH[(i * 5) % CLOTH.length]);
    }
    b.instanceMatrix.needsUpdate = true;
    h.instanceMatrix.needsUpdate = true;
    sh.instanceMatrix.needsUpdate = true;
    if (b.instanceColor) b.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <FrontPlatform />
      <instancedMesh key={`b${n}`} ref={body} args={[undefined, undefined, n]} frustumCulled={false}>
        <capsuleGeometry args={[0.125, 0.3, 4, 10]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
      <instancedMesh key={`s${n}`} ref={shade} args={[undefined, undefined, n]} frustumCulled={false}>
        <circleGeometry args={[0.2, 16]} />
        <meshBasicMaterial color="#1b1a45" transparent opacity={0.2} depthWrite={false} />
      </instancedMesh>
      <instancedMesh key={`h${n}`} ref={head} args={[undefined, undefined, n]} frustumCulled={false}>
        <sphereGeometry args={[0.092, 12, 10]} />
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
      {on && act === "dengan" && phase !== "tunggu" && <FloorPanels />}
      {on && phase !== "banding" && <Bubble />}
    </group>
  );
}

/** Tempat satu sosok pada saat ini. */
function place(f: Figure, i: number, on: boolean, phase: string, p: number, t: number, time: number) {
  const at = (s: number) => slotX(s) + f.dx * CAR_STRIDE * 0.92;
  const z0 = 1.95 + f.dz * 2.75;
  let x = at(f.start);
  let z = z0;
  let s = 1;
  let bob = Math.sin(time * 1.3 + i) * 0.006;
  let turn = Math.sin(i * 12.9) * 1.2;
  let mark: "" | "go" | "run" = "";
  const moves = f.stand !== f.start;
  if (!on) return { x, z, s, bob, turn, mark };
  if (phase === "isyarat" && moves) mark = "go";
  if (phase === "jalan" && moves) {
    const k = ease(clamp((t - (i % 11) * 0.12) / 3.4));
    x = THREE.MathUtils.lerp(at(f.start), at(f.stand), k);
    z = z0 + Math.sin(k * Math.PI) * 0.5;
    if (k > 0 && k < 1) bob = Math.abs(Math.sin(t * 9 + i)) * 0.045;
    turn = f.stand > f.start ? Math.PI / 2 : -Math.PI / 2;
    mark = "go";
  }
  if (phase === "datang" || phase === "naik" || phase === "hasil" || phase === "banding") {
    x = at(f.stand);
    turn = Math.PI;
    if (moves) mark = "go";
  }
  if (phase === "naik") {
    const far = Math.abs(f.stand - f.board);
    const door = carX(f.board + 1) + DOORS[i % 4];
    const k = clamp((t - (i % 13) * 0.1) / (1.5 + far * 0.6));
    x = THREE.MathUtils.lerp(x, door, ease(clamp(k * 1.25)));
    z = THREE.MathUtils.lerp(z0, 0.7, ease(k));
    s = k > 0.86 ? 1 - (k - 0.86) / 0.14 : 1;
    if (k > 0 && k < 1) bob = Math.abs(Math.sin(t * (far ? 13 : 9) + i)) * 0.045;
    // Tidak ada pintu di depannya: harus lari menyusul kereta.
    if (f.stand >= CARS) mark = "run";
  }
  if (phase === "hasil" || phase === "banding") s = 0;
  void p;
  return { x, z, s, bob, turn, mark };
}

function FrontPlatform() {
  useLang();
  const w = FRONT.right - FRONT.left;
  const cx = (FRONT.right + FRONT.left) / 2;
  const d = FRONT.far - FRONT.near;
  const cz = (FRONT.far + FRONT.near) / 2;
  return (
    <group>
      <mesh position={[cx, FRONT.y / 2, cz]}>
        <boxGeometry args={[w, FRONT.y, d]} />
        <meshStandardMaterial color={SCENE.platform} roughness={0.9} />
      </mesh>
      {/* garis aman */}
      <mesh position={[cx, FRONT.y + 0.011, FRONT.near + 0.42]}>
        <boxGeometry args={[w, 0.02, 0.2]} />
        <meshStandardMaterial color="#FFD400" roughness={0.7} />
      </mesh>
      {/* batas posisi gerbong */}
      {Array.from({ length: SLOTS + 1 }, (_, i) => (
        <mesh key={i} position={[slotX(i) - CAR_STRIDE / 2, FRONT.y + 0.008, cz]}>
          <boxGeometry args={[0.03, 0.012, d - 0.7]} />
          <meshStandardMaterial color={tint(BRAND.primary, 0.26)} />
        </mesh>
      ))}
      {[2, 8].map((s) => (
        <Stairs key={s} x={slotX(s)} />
      ))}
    </group>
  );
}

function Stairs({ x }: { x: number }) {
  return (
    <group position={[x, FRONT.y, 6.78]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[-1.05 + i * 0.5, 0.012 - i * 0.004, 0]}>
          <boxGeometry args={[0.46, 0.02, 1]} />
          <meshStandardMaterial color={tint(BRAND.ink, 0.75 - i * 0.12)} />
        </mesh>
      ))}
      {[-0.56, 0.56].map((z) => (
        <mesh key={z} position={[0, 0.07, z]}>
          <boxGeometry args={[2.6, 0.05, 0.05]} />
          <meshStandardMaterial color={BRAND.primary} />
        </mesh>
      ))}
      <Html center position={[0, 0.1, 0.9]} zIndexRange={[12, 0]} style={{ pointerEvents: "none" }}>
        <span className="whitespace-nowrap rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-white">{tt("Tangga", "Stairs")}</span>
      </Html>
    </group>
  );
}

type Tile = { kind: "go" | "full" | "none" | "ok" | "woman"; n: number };

/** Panel lantai THEMIS: menjawab "berdiri di mana" sebelum kereta datang. */
function FloorPanels() {
  const lang = useLang();
  const out = usePeron((s) => s.out);
  const late = usePeron((s) => s.phase === "naik" || s.phase === "hasil" || s.phase === "banding");
  const tiles = useMemo<Tile[]>(() => {
    const gain = Array(SLOTS).fill(0);
    for (const f of out.dengan.figures) {
      if (f.stand !== f.start) {
        gain[f.stand]++;
        gain[f.start]--;
      }
    }
    return gain.map((g, s) => ({
      n: s + 1,
      kind: s >= CARS ? "none" : s === 0 || s === CARS - 1 ? "woman" : g > 0 ? "go" : (late ? out.dengan : out.tanpa).after[s] > 70 ? "full" : "ok",
    }));
  }, [out, late]);
  return (
    <group>
      {tiles.map((t, s) => (
        <PanelTile key={s} tile={t} x={slotX(s)} lang={lang} />
      ))}
    </group>
  );
}

const LOOK: Record<Tile["kind"], { bg: string; fg: string }> = {
  go: { bg: "#0b9a59", fg: "#ffffff" },
  full: { bg: "#ffc766", fg: "#3d2500" },
  woman: { bg: "#a3125f", fg: "#ffffff" },
  ok: { bg: "#e3e6f6", fg: "#1d1b52" },
  none: { bg: "#3b4060", fg: "#ffffff" },
};

function PanelTile({ tile, x, lang }: { tile: Tile; x: number; lang: string }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 150;
    const g = c.getContext("2d")!;
    const look = LOOK[tile.kind];
    g.fillStyle = look.bg;
    g.beginPath();
    g.roundRect(4, 4, 504, 142, 22);
    g.fill();
    g.fillStyle = look.fg;
    g.textBaseline = "middle";
    g.font = "800 92px 'Plus Jakarta Sans', Arial, sans-serif";
    g.textAlign = "left";
    g.fillText(tile.kind === "none" ? "✕" : String(tile.n), 28, 82);
    const words = {
      go: tt("Ke sini", "Go here"),
      full: tt("Lebih padat", "Fuller"),
      woman: tt("Wanita", "Women"),
      ok: tt("Boleh", "Fine"),
      none: tt("Tak ada pintu", "No door"),
    }[tile.kind];
    g.font = `700 ${tile.kind === "none" || tile.kind === "full" ? 52 : 66}px 'Plus Jakarta Sans', Arial, sans-serif`;
    g.textAlign = "right";
    g.fillText(words, 488, 82);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
    // `lang` ikut menentukan kata pada panel
  }, [tile, lang]);
  useEffect(() => () => tex.dispose(), [tex]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    if (ref.current && tile.kind === "go") ref.current.position.y = FRONT.y + 0.03 + (Math.sin(s.clock.elapsedTime * 3) + 1) * 0.02;
  });
  return (
    <mesh ref={ref} position={[x, FRONT.y + 0.03, 5.3]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[CAR_STRIDE * 0.94, 1.5]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

/** Satu kalimat di atas titik yang sedang terjadi sesuatu. */
function Bubble() {
  useLang();
  const act = usePeron((s) => s.act);
  const phase = usePeron((s) => s.phase);
  const o = usePeron((s) => s.out[s.act]);
  const worst = o.after.indexOf(Math.max(...o.after));
  let at: [number, number, number] | null = null;
  let text = "";
  let tone: string = BRAND.primary;
  if (act === "tanpa" && phase === "tunggu") {
    at = [slotX(8), 1.6, 3.4];
    text = tt("Menumpuk di dekat tangga", "Everyone gathers by the stairs");
  } else if (phase === "naik" && o.noDoor > 0) {
    at = [slotX(10) - 1, 2.1, 1.6];
    text = tt(`${o.noDoor} orang tak punya pintu, harus lari`, `${o.noDoor} people have no door and must run`);
    tone = "#b3200f";
  } else if (phase === "jalan") {
    at = [slotX(5.5), 1.8, 3.4];
    text = tt(`${o.moved} orang pindah dengan tenang`, `${o.moved} people move calmly`);
    tone = "#087a45";
  } else if (phase === "hasil") {
    at = [slotX(worst), 2.9, 0];
    text = `${tt("Terpenuh", "Fullest")}: ${o.fullest}%`;
    tone = act === "tanpa" ? "#b3200f" : "#9a5800";
  }
  if (!at) return null;
  return (
    <Html center position={at} zIndexRange={[60, 50]} style={{ pointerEvents: "none" }}>
      <span
        className="block w-max max-w-[62vw] rounded-xl px-3 py-1.5 text-center text-[13px] font-bold leading-tight text-white shadow-float sm:max-w-none sm:whitespace-nowrap"
        style={{ background: tone, outline: `2px solid ${DENSITY_COLOR.GREEN}00` }}
      >
        {text}
      </span>
    </Html>
  );
}
