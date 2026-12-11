import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const speak = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  speak.mockReset();
  const store: Record<string, string> = {};
  Object.assign(globalThis, {
    localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v) },
    SpeechSynthesisUtterance: class {
      text: string;
      lang = "";
      rate = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    },
  });
  Object.assign(globalThis, {
    window: Object.assign(globalThis, {
      speechSynthesis: { speaking: false, speak, cancel: vi.fn(), getVoices: () => [] },
      setTimeout: globalThis.setTimeout,
    }),
  });
});
afterEach(() => vi.useRealTimers());

describe("mode pengumuman", () => {
  it("mode Petugas tidak memanggil speak tanpa klik; Otomatis hanya saat saran aktif, maks 1 per antarstasiun", async () => {
    const { useJourney } = await import("@/store/useJourney");
    const { useVoice, maybeAutoAnnounce } = await import("@/store/useVoice");
    useJourney.getState().jumpTo("RUNNING");
    const { j, segmentNo } = useJourney.getState();

    useVoice.getState().setMode("petugas");
    expect(maybeAutoAnnounce(j, segmentNo)).toBe(false);
    vi.runAllTimers();
    expect(speak).not.toHaveBeenCalled();

    useVoice.getState().setMode("otomatis");
    useJourney.getState().jumpTo("APPROACH");
    expect(maybeAutoAnnounce(useJourney.getState().j, segmentNo)).toBe(false);
    vi.runAllTimers();
    expect(speak).not.toHaveBeenCalled();

    useJourney.getState().jumpTo("RUNNING");
    expect(maybeAutoAnnounce(useJourney.getState().j, segmentNo)).toBe(true);
    vi.runAllTimers();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(maybeAutoAnnounce(useJourney.getState().j, segmentNo)).toBe(false);
  });
});
