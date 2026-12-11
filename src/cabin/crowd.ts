import {
  AISLE_HALF,
  DOOR_X,
  HALF_L,
  HALF_W,
  SEATS,
  STANDING_SLOTS,
  hash,
} from "@/cabin/layout";

/**
 * Simulasi kerumunan satu gerbong.
 *
 * Setiap penumpang adalah agen dengan tujuan (kursi atau titik berdiri).
 * Agen masuk lewat pintu, berjalan ke tempatnya, diam sambil bergoyang
 * kecil, lalu keluar lewat pintu terdekat atau pindah lewat sambungan
 * gerbong (saat saran redistribusi dijalankan). Jumlah agen di dalam
 * kabin adalah "kebenaran" (ground truth) yang nanti dibandingkan
 * dengan hasil pengukuran kamera.
 */

export type AgentState = "enter" | "idle" | "leave" | "transfer";

export interface Agent {
  id: number;
  x: number;
  z: number;
  yaw: number;
  state: AgentState;
  path: { x: number; z: number }[];
  seat: number; // indeks kursi, −1 bila berdiri
  slot: number; // indeks slot berdiri, −1 bila duduk
  height: number;
  shirt: number;
  pants: number;
  skin: number;
  hair: number;
  hijab: boolean;
  backpack: boolean;
  phase: number;
  speed: number;
  walk: number; // 0..1 — bobot animasi jalan
}

const SHIRTS = [
  0x2d2a70, 0x1f2937, 0xf3f4f6, 0x3b5b92, 0x8a1c1c, 0x4b5563, 0x0f766e, 0xd1d5db, 0x6d28d9, 0x9a3412,
  0x1e3a8a, 0xe5e7eb, 0x374151, 0xb45309, 0x065f46, 0xbe185d, 0x52525b, 0x0c4a6e,
];
const PANTS = [0x111827, 0x1f2937, 0x27272a, 0x1e3a5f, 0x3f3f46, 0x44403c, 0x0f172a];
const SKINS = [0xc69c7d, 0xb98a68, 0xa87856, 0xd3a988, 0x8d5f41, 0xe0b897];
const HAIRS = [0x111111, 0x1c1917, 0x292524, 0x3f2a1d];
const HIJABS = [0xf5f5f4, 0x1f2937, 0xbe185d, 0x7c3aed, 0x0f766e, 0xd6d3d1, 0x9a3412, 0x1e3a8a];

export class Crowd {
  agents: Agent[] = [];
  target = 0;
  private seatTaken = new Array<boolean>(SEATS.length).fill(false);
  private slotTaken = new Array<boolean>(STANDING_SLOTS.length).fill(false);
  private nextId = 1;
  private spawnAcc = 0;
  private leaveAcc = 0;
  private settleAcc = 0;
  /** Penumpang naik/turun selama sesi (untuk "arus" di UI). */
  boarded = 0;
  alighted = 0;
  transferred = 0;
  /** Uji generalisasi: penumpang diam di posisi akhir (tanpa naik/turun/bergeser). */
  frozen = false;

  /** Jumlah penumpang yang benar-benar berada di dalam kabin. */
  insideCount(): number {
    let n = 0;
    for (const a of this.agents) if (Math.abs(a.x) < HALF_L && Math.abs(a.z) < HALF_W) n++;
    return n;
  }

  /** Penumpang yang "milik" gerbong ini (tidak sedang keluar/pindah). */
  activeCount(): number {
    let n = 0;
    for (const a of this.agents) if (a.state === "enter" || a.state === "idle") n++;
    return n;
  }

  /** Isi langsung tanpa animasi (dipakai saat pertama dibuka). */
  fillInstant(n: number) {
    this.agents = [];
    this.seatTaken.fill(false);
    this.slotTaken.fill(false);
    this.target = n;
    for (let i = 0; i < n; i++) {
      const a = this.create(true);
      if (!a) break;
    }
  }

  setTarget(n: number) {
    this.target = Math.max(0, Math.round(n));
  }

  /** Pindahkan k penumpang lewat sambungan gerbong ke arah dir (+1 / −1). */
  transfer(k: number, dir: 1 | -1): number {
    const idle = this.agents
      .filter((a) => a.state === "idle" && a.seat < 0)
      .sort((a, b) => dir * (b.x - a.x)); // yang paling dekat ujung tujuan dulu
    const moving = idle.slice(0, k);
    for (const a of moving) {
      this.release(a);
      a.state = "transfer";
      const endX = dir * (HALF_L - 0.25);
      a.path = [
        { x: a.x + dir * 0.3, z: a.z * 0.4 },
        { x: endX, z: 0 },
        { x: dir * (HALF_L + 1.2), z: 0 },
      ];
    }
    this.transferred += moving.length;
    this.target = Math.max(0, this.target - moving.length);
    return moving.length;
  }

  update(dt: number) {
    if (this.frozen) return;
    const active = this.activeCount();
    const diff = this.target - active;
    // Laju naik/turun sebanding selisih: lonjakan besar cepat terkejar,
    // perubahan kecil tetap terlihat sebagai arus orang.
    const rate = Math.max(3, Math.abs(diff) * 0.9);
    if (diff > 0) {
      this.spawnAcc += rate * dt;
      while (this.spawnAcc >= 1 && this.activeCount() < this.target) {
        this.spawnAcc -= 1;
        if (!this.create(false)) {
          this.spawnAcc = 0;
          break;
        }
        this.boarded++;
      }
    } else this.spawnAcc = 0;

    if (diff < 0) {
      this.leaveAcc += rate * dt;
      while (this.leaveAcc >= 1 && this.activeCount() > this.target) {
        this.leaveAcc -= 1;
        if (!this.dismissOne()) break;
        this.alighted++;
      }
    } else this.leaveAcc = 0;

    this.resettle(dt);

    const keep: Agent[] = [];
    for (const a of this.agents) {
      this.step(a, dt);
      if (a.state !== "idle" && a.path.length === 0 && (a.state === "leave" || a.state === "transfer")) continue;
      keep.push(a);
    }
    this.agents = keep;
  }

  private step(a: Agent, dt: number) {
    if (a.path.length === 0) {
      if (a.state === "enter") a.state = "idle";
      a.walk = Math.max(0, a.walk - dt * 4);
      return;
    }
    const p = a.path[0];
    const dx = p.x - a.x;
    const dz = p.z - a.z;
    const d = Math.hypot(dx, dz);
    const stepLen = a.speed * dt;
    a.walk = Math.min(1, a.walk + dt * 5);
    if (d <= stepLen) {
      a.x = p.x;
      a.z = p.z;
      a.path.shift();
      if (a.path.length === 0 && (a.state === "enter" || a.state === "idle")) {
        a.yaw = a.seat >= 0 ? SEATS[a.seat].yaw : a.yaw;
      }
      return;
    }
    a.x += (dx / d) * stepLen;
    a.z += (dz / d) * stepLen;
    const want = Math.atan2(dx, dz);
    let dy = want - a.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    a.yaw += dy * Math.min(1, dt * 8);
  }

  private create(instant: boolean): Agent | null {
    // Kursi dulu (orang selalu cari duduk), lalu titik berdiri terdekat pintu.
    let seat = -1;
    let slot = -1;
    const freeSeats: number[] = [];
    for (let i = 0; i < SEATS.length; i++) if (!this.seatTaken[i]) freeSeats.push(i);
    if (freeSeats.length > 0) {
      seat = freeSeats[Math.floor(hash(this.nextId * 3.7) * freeSeats.length)];
      this.seatTaken[seat] = true;
    } else {
      for (let i = 0; i < STANDING_SLOTS.length; i++) {
        if (!this.slotTaken[i]) {
          slot = i;
          break;
        }
      }
      if (slot < 0) return null;
      this.slotTaken[slot] = true;
    }

    const id = this.nextId++;
    const r = (k: number) => hash(id * 17.3 + k * 91.7);
    const tx = seat >= 0 ? SEATS[seat].x : STANDING_SLOTS[slot].x + (r(1) - 0.5) * 0.08;
    const tz = seat >= 0 ? SEATS[seat].z : STANDING_SLOTS[slot].z + (r(2) - 0.5) * 0.08;
    const female = r(3) < 0.5;
    const hijab = female && r(4) < 0.62;
    const yawStand = (r(5) - 0.5) * Math.PI * 2;

    const a: Agent = {
      id,
      x: tx,
      z: tz,
      yaw: seat >= 0 ? SEATS[seat].yaw : yawStand,
      state: instant ? "idle" : "enter",
      path: [],
      seat,
      slot,
      height: (female ? 1.52 : 1.62) + r(6) * 0.16,
      shirt: SHIRTS[Math.floor(r(7) * SHIRTS.length)],
      pants: PANTS[Math.floor(r(8) * PANTS.length)],
      skin: SKINS[Math.floor(r(9) * SKINS.length)],
      hair: hijab ? HIJABS[Math.floor(r(10) * HIJABS.length)] : HAIRS[Math.floor(r(10) * HAIRS.length)],
      hijab,
      backpack: r(11) < 0.38,
      phase: r(12) * Math.PI * 2,
      speed: 1.15 + r(13) * 0.35,
      walk: 0,
    };

    if (!instant) {
      const door = nearestDoor(tx);
      const side = r(14) < 0.5 ? -1 : 1;
      a.x = door + (r(15) - 0.5) * 0.6;
      a.z = side * (HALF_W + 0.9);
      a.yaw = side > 0 ? Math.PI : 0;
      a.path = [
        { x: door + (r(16) - 0.5) * 0.4, z: side * (AISLE_HALF * 0.45) },
        { x: tx, z: tz },
      ];
    }
    this.agents.push(a);
    return a;
  }

  /**
   * Setelah ada yang turun, penumpang yang berdiri bergeser seperti di kereta
   * sungguhan: kursi kosong diduduki, lalu ruang lega dekat pintu diisi lagi.
   * Pola sebaran ini sama dengan saat gerbong terisi dari kosong.
   */
  private resettle(dt: number) {
    this.settleAcc += dt * 10; // paling banyak ±10 orang bergeser per detik
    if (this.settleAcc < 1) return;
    let budget = Math.floor(this.settleAcc);
    this.settleAcc -= budget;
    const standers = this.agents.filter((a) => a.state === "idle" && a.slot >= 0 && a.path.length === 0);
    if (standers.length === 0) return;

    // 1) Kursi kosong → penumpang berdiri terdekat duduk.
    for (let s = 0; s < SEATS.length && budget > 0; s++) {
      if (this.seatTaken[s]) continue;
      let best: Agent | null = null;
      let bd = Infinity;
      for (const a of standers) {
        if (a.slot < 0) continue;
        const d = Math.hypot(a.x - SEATS[s].x, a.z - SEATS[s].z);
        if (d < bd) {
          bd = d;
          best = a;
        }
      }
      if (!best) break;
      this.slotTaken[best.slot] = false;
      best.slot = -1;
      best.seat = s;
      this.seatTaken[s] = true;
      best.path = [{ x: SEATS[s].x, z: SEATS[s].z }];
      budget--;
    }

    // 2) Berdiri → titik berdiri yang lebih lega (peringkat lebih baik) di dekatnya.
    standers.sort((a, b) => b.slot - a.slot);
    for (const a of standers) {
      if (budget <= 0) break;
      if (a.slot < 0) continue;
      let target = -1;
      for (let i = 0; i < a.slot; i++) {
        if (!this.slotTaken[i] && Math.abs(STANDING_SLOTS[i].x - a.x) < 4.5) {
          target = i;
          break;
        }
      }
      if (target < 0) continue;
      this.slotTaken[a.slot] = false;
      this.slotTaken[target] = true;
      a.slot = target;
      a.path = [{ x: STANDING_SLOTS[target].x, z: STANDING_SLOTS[target].z }];
      budget--;
    }
  }

  /**
   * Pilih satu penumpang untuk turun, kebalikan urutan saat naik: slot berdiri
   * terakhir (paling jauh dari pintu) dulu, penumpang duduk paling akhir
   * (acak deterministik). Sebaran sisa penumpang jadi sama dengan saat gerbong
   * terisi dari kosong, sehingga kurva kalibrasi tetap cocok.
   */
  private dismissOne(): boolean {
    let best: Agent | null = null;
    let bestScore = -Infinity;
    for (const a of this.agents) {
      if (a.state !== "idle" && a.state !== "enter") continue;
      const score = a.slot >= 0 ? 1000 + a.slot : a.seat >= 0 ? hash(a.id * 5.1) : -1;
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    if (!best) return false;
    const side = best.z >= 0 ? 1 : -1;
    this.release(best);
    best.state = "leave";
    const door = nearestDoor(best.x);
    best.path = [
      { x: door, z: side * AISLE_HALF * 0.5 },
      { x: door, z: side * (HALF_W + 1.0) },
    ];
    return true;
  }

  private release(a: Agent) {
    if (a.seat >= 0) this.seatTaken[a.seat] = false;
    if (a.slot >= 0) this.slotTaken[a.slot] = false;
    a.seat = -1;
    a.slot = -1;
  }
}

export function nearestDoor(x: number): number {
  let best: number = DOOR_X[0];
  for (const d of DOOR_X) if (Math.abs(d - x) < Math.abs(best - x)) best = d;
  return best;
}
