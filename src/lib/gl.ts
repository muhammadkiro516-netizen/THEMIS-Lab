/** Apakah browser ini bisa membuat konteks WebGL. Dicek sekali; GlBoundary mematikannya bila kanvas gagal. */
let ok: boolean | null = null;
export function hasWebGL(): boolean {
  if (ok === null) {
    try {
      const c = document.createElement("canvas");
      ok = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      ok = false;
    }
  }
  return ok;
}
export const markNoWebGL = () => void (ok = false);
