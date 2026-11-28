import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge perlu tahu skala font kustom (display/body/label);
 * tanpa ini `text-display` dianggap warna dan terbuang saat digabung
 * dengan `text-ink`.
 */
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["display", "body", "label"] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
