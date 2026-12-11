/**
 * "Akses penuh" per posisi gerbong (diatur petugas peron & pengamanan di Ruang Kendali).
 * Selama aktif, posisi itu TIDAK PERNAH jadi tujuan saran: layar peron, papan 3D, dasbor, dan kartu operator.
 * Satu daftar bersama yang dibaca semua pemilih tujuan (rankTargets, recommendable).
 */
let blocked = new Set<number>();

export function setAccessBlocked(cars: Iterable<number>): void {
  blocked = new Set(cars);
}
export function isAccessBlocked(car: number): boolean {
  return blocked.has(car);
}
export function accessBlocked(): number[] {
  return [...blocked].sort((a, b) => a - b);
}
