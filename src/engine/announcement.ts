import { isLocked } from "@/engine/platformCue";
import type { Announcement, RedistributionResult } from "@/types";
import { WOMEN_CARS } from "@/lib/constants";

/**
 * Announcement engine — mirror dari `backend/app/ai/announcement_engine.py`,
 * namun versi twin ini menghasilkan dua bahasa sekaligus:
 *
 *   - text / textId : bahasa Indonesia (diucapkan lebih dulu)
 *   - textEn        : bahasa Inggris (diucapkan setelahnya)
 *
 * Nada dibuat natural seperti pengumuman di dalam kereta (tidak kaku), tetap
 * informatif: menyebut gerbong asal, gerbong tujuan, sisa ruang, dan catatan
 * gerbong khusus wanita bila relevan.
 */
export function generateAnnouncement(
  redistribution: RedistributionResult | null,
  /** Flag jenuh/terkunci dari pipeline kamera, per gerbong. */
  saturated: Record<number, boolean> = {},
): Announcement | null {
  if (!redistribution) return null;
  if (
    redistribution.action !== "REDISTRIBUTION" &&
    redistribution.action !== "GLOBAL_REDISTRIBUTION"
  ) {
    return null;
  }
  const to = redistribution.toCarId;
  const from = redistribution.fromCarId;
  if (to == null) return null;

  const free = Math.round((1 - redistribution.toOccupancy) * 100);
  const womenId = WOMEN_CARS.has(to) ? " Gerbong tujuan khusus penumpang wanita." : "";
  const womenEn = WOMEN_CARS.has(to) ? " This is a women-only carriage." : "";

  // Gerbong asal yang terkunci pengaman saturasi tidak disebut "padat": kamera tidak bisa memastikan.
  const locked = isLocked(saturated[from]);
  const label = redistribution.fromOccupancy >= 0.7 ? "padat" : "cukup ramai";
  const labelEn = redistribution.fromOccupancy >= 0.7 ? "crowded" : "fairly busy";
  const textId = locked
    ? `Perhatian, Bapak dan Ibu penumpang. Untuk kenyamanan, penumpang di gerbong ${from} dapat beralih ke gerbong ${to}, ` +
      `tersisa sekitar ${free} persen ruang kosong.` +
      womenId +
      ` Terima kasih.`
    : `Perhatian, Bapak dan Ibu penumpang. Gerbong ${from} ${label}. ` +
      `Silakan beralih ke gerbong ${to}, tersisa sekitar ${free} persen ruang kosong.` +
      womenId +
      ` Terima kasih.`;

  const textEn = locked
    ? `Attention, passengers. For more space, passengers in carriage ${from} may move to carriage ${to}, ` +
      `about ${free} percent of the space is still free.` +
      womenEn +
      ` Thank you.`
    : `Attention, passengers. Carriage ${from} is ${labelEn}. ` +
      `Please move to carriage ${to}, about ${free} percent of the space is still free.` +
      womenEn +
      ` Thank you.`;

  return {
    type: "REDISTRIBUTION",
    text: textId,
    textId,
    textEn,
    fromCarId: from,
    toCarId: to,
    priority: "HIGH",
  };
}

/**
 * Naskah pengumuman peron (spec 10). Status sama dengan label: Lega/Sedang/Padat.
 * `legaCars` = gerbong berstatus Lega, urut dari yang paling lega.
 */
export interface PlatformScript {
  id: string;
  en: string;
  legaCars: number[];
}

export function platformScript(destination: string, minutes: number, legaCars: number[]): PlatformScript {
  const n = Math.max(1, Math.round(minutes));
  const [a, b] = legaCars;
  let id: string;
  let en: string;
  const headId = `Kereta tujuan ${destination} tiba sekitar ${n} menit lagi.`;
  const headEn = `The train to ${destination} arrives in about ${n} minute${n === 1 ? "" : "s"}.`;
  if (a != null && b != null) {
    id = `${headId} Gerbong ${a} dan ${b} masih lega. Silakan bergeser selagi menunggu.`;
    en = `${headEn} Cars ${a} and ${b} still have space. Please move along the platform while you wait.`;
  } else if (a != null) {
    id = `${headId} Gerbong ${a} masih lega. Silakan bergeser selagi menunggu.`;
    en = `${headEn} Car ${a} still has space. Please move along the platform while you wait.`;
  } else {
    id = `${headId} Belum ada gerbong yang lega. Silakan tetap di posisi dan beri jalan bagi penumpang yang turun.`;
    en = `${headEn} No car has much space yet. Please stay where you are and let passengers get off first.`;
  }
  return { id, en, legaCars: legaCars.slice(0, 2) };
}
