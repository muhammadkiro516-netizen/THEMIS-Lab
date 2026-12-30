/** Fase cerita di beranda, dipisah agar Hero tidak memuat three.js secara statis. */
export type StoryPhase = 0 | 1 | 2;
export const STORY_MS = [3200, 3800, 3600] as const;
