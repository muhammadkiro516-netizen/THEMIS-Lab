import type { Station } from "@/types";

/**
 * `stairsAt`: posisi gerbong yang sejajar tangga/akses peron (perkiraan untuk
 * demo, bukan data resmi). Dipakai tampilan 2D dan simulasi peron.
 *
 * Demo route — realistic KRL Commuter Line naming so the digital twin has a
 * believable journey context (backend exposes no station list constant).
 */
export const STATIONS: Station[] = [
  { id: "jakk", code: "JAKK", name: "Jakarta Kota", distanceKm: 0, stairsAt: [5, 6] },
  { id: "jayk", code: "JAYK", name: "Jayakarta", distanceKm: 0.9, stairsAt: [4] },
  { id: "mgbs", code: "MGBS", name: "Mangga Besar", distanceKm: 2.1, stairsAt: [3] },
  { id: "swbr", code: "SWBR", name: "Sawah Besar", distanceKm: 3.2, stairsAt: [6] },
  { id: "juan", code: "JUAN", name: "Juanda", distanceKm: 4.3, stairsAt: [4, 5] },
  { id: "gdng", code: "GDNG", name: "Gondangdia", distanceKm: 5.6, stairsAt: [3] },
  { id: "ciki", code: "CIKI", name: "Cikini", distanceKm: 6.9, stairsAt: [7] },
  { id: "mri", code: "MRI", name: "Manggarai", distanceKm: 8.0, stairsAt: [4, 5] },
  { id: "tebt", code: "TEBT", name: "Tebet", distanceKm: 10.1, stairsAt: [3] },
  { id: "cwan", code: "CWAN", name: "Cawang", distanceKm: 11.4, stairsAt: [6] },
  { id: "drkl", code: "DRKL", name: "Duren Kalibata", distanceKm: 12.8, stairsAt: [5] },
  { id: "psmg", code: "PSMG", name: "Pasar Minggu", distanceKm: 15.1, stairsAt: [3, 4] },
  { id: "tntb", code: "TNTB", name: "Tanjung Barat", distanceKm: 16.4, stairsAt: [7] },
  { id: "lnag", code: "LNAG", name: "Lenteng Agung", distanceKm: 17.7, stairsAt: [6] },
  { id: "ctay", code: "CTAY", name: "Citayam", distanceKm: 24.0, stairsAt: [4] },
  { id: "boo", code: "BOO", name: "Bogor", distanceKm: 31.2, stairsAt: [1, 2] },
];

export const DEFAULT_STATION_INDEX = 7;

export function stationAt(index: number): Station {
  return STATIONS[Math.max(0, Math.min(STATIONS.length - 1, index))];
}
