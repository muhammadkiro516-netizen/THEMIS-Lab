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

  const womenId = WOMEN_CARS.has(to) ? " Gerbong tujuan khusus penumpang wanita." : "";
  const womenEn = WOMEN_CARS.has(to) ? " This is a women-only carriage." : "";

  // Gerbong asal yang terkunci pengaman saturasi tidak disebut "padat": kamera tidak bisa memastikan.
  const locked = isLocked(saturated[from]);
  const textId =
    `Perhatian, Bapak dan Ibu penumpang. ${locked ? "" : `Gerbong ${from} sedang padat. `}` +
    `Bagi yang baru masuk peron, silakan menunggu di gerbong ${to}. Ruangnya masih ada.` +
    womenId +
    ` Terima kasih.`;

  const textEn =
    `Attention, passengers. ${locked ? "" : `Carriage ${from} is crowded. `}` +
    `If you are just entering the platform, please wait at carriage ${to}, where there is still room.` +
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

export function platformScript(destination: string, minutes: number, legaCars: number[], roomier?: number): PlatformScript {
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
  } else if (roomier) {
    // Tidak ada yang benar-benar lega, tetapi ada yang lebih longgar: sama dengan saran di layar.
    id = `${headId} Gerbong ${roomier} lebih lega dari yang lain. Silakan bergeser selagi menunggu.`;
    en = `${headEn} Car ${roomier} has more room than the others. Please move along the platform while you wait.`;
  } else {
    id = `${headId} Belum ada gerbong yang lega. Silakan tetap di posisi dan beri jalan bagi penumpang yang turun.`;
    en = `${headEn} No car has much space yet. Please stay where you are and let passengers get off first.`;
  }
  return { id, en, legaCars: legaCars.slice(0, 2) };
}
