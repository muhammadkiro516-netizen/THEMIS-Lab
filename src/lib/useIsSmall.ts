import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 1023px)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** true di bawah breakpoint `lg` — reaktif terhadap resize/rotasi. */
export function useIsSmall(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/** true di bawah 1280 px: panel kiri dilipat ke tab "Ringkasan" supaya 3D tetap lapang. */
const NARROW = "(max-width: 1279px)";
export function useIsNarrow(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(NARROW);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}
