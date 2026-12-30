/**
 * Satu aturan saran untuk semua layar.
 *
 * Penumpang hanya diarahkan bila gerbong tujuan TETAP di bawah 70% setelah
 * mereka tiba, dan tidak menjadi lebih penuh daripada gerbong asal.
 * Bila hanya segelintir orang yang muat, saran tidak dikeluarkan.
 */
export const COMFORT_MAX = 0.7;
export const SEATS_PER_CAR = 200;
export const MIN_GROUP = 8;

/** Jumlah orang yang aman dipindah dari `from` ke `to` (rasio 0..1). 0 = jangan sarankan. */
export function safeMove(from: number, to: number): number {
  const room = (COMFORT_MAX - 0.01 - to) * SEATS_PER_CAR;
  const even = ((from - to) / 2) * SEATS_PER_CAR;
  const n = Math.floor(Math.min(room, even));
  return n >= MIN_GROUP ? n : 0;
}

/** Isi kedua gerbong sesudah pemindahan. */
export function afterMove(from: number, to: number) {
  const n = safeMove(from, to);
  return { from: from - n / SEATS_PER_CAR, to: to + n / SEATS_PER_CAR, n };
}
